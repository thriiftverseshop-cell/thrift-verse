-- =====================================================
-- 031 — Buyer-initiated order cancellation
-- =====================================================
-- Lets a logged-in buyer cancel their own order while the seller has NOT yet
-- moved it to NCM (Nepal Can Move). Rules (per product decisions):
--   * Cancellable window = status 'pending' AND ncm_order_id IS NULL. Once the
--     seller creates an NCM pickup (or confirms manual shipping), the order is
--     'processing' and cancellation is locked.
--   * Logged-in buyers only, matched by JWT email (same rule as the buyer
--     SELECT policy in migration 011). Guests must contact support.
--   * Prepaid orders (eSewa/FonePay — money already captured) are cancelled
--     immediately but flagged refund_due = true for a MANUAL admin refund;
--     there is no gateway refund API. Coin orders refund automatically via
--     refund_thriftcoin_for_order; COD collected nothing.
--   * Restock happens via the existing trigger (migration 022, fixed below
--     for custom orders); the seller gets an in-app notification atomically.
-- Also hardens two pre-existing paths every cancellation depends on:
--   * refund_thriftcoin_for_order had a read-then-write race (double credit).
--   * restock trigger over-restocked mobile "custom" orders, which set
--     product_id + a summed quantity AND insert order_items rows.
--   * coin refunds now run from a status trigger, so admin-panel cancels
--     (which never called the refund RPC) behave like webhook cancels.
-- Safe to run multiple times.

-- =====================================================
-- 1. Cancellation columns
-- =====================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS cancelled_at        TIMESTAMPTZ,
  -- who triggered the cancellation: 'buyer' today; 'seller'/'admin'/'ncm' reserved
  ADD COLUMN IF NOT EXISTS cancelled_by        TEXT,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  -- prepaid order cancelled before shipping: admin must refund manually
  -- (no eSewa/FonePay refund API). Cleared by admin "Mark refund completed".
  ADD COLUMN IF NOT EXISTS refund_due          BOOLEAN NOT NULL DEFAULT false,
  -- defensive: ncm_order_id was added via the dashboard and has no migration;
  -- the RPC below references it, so make this file runnable on a clean DB.
  ADD COLUMN IF NOT EXISTS ncm_order_id        BIGINT;

-- =====================================================
-- 2. refund_thriftcoin_for_order — close the double-credit race
-- =====================================================
-- The 019 version read thriftcoin_refunded_at with a plain SELECT before
-- crediting, so two concurrent callers (e.g. buyer cancel + NCM webhook) could
-- both pass the guard and credit twice. Claim-then-credit: atomically stamp
-- thriftcoin_refunded_at first; only the caller whose UPDATE claimed the row
-- pays out. Signature and return value are unchanged for existing callers.
CREATE OR REPLACE FUNCTION public.refund_thriftcoin_for_order(p_order_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_spent    integer;
  v_buyer_id uuid;
BEGIN
  UPDATE public.orders
     SET thriftcoin_refunded_at = now()
   WHERE id = p_order_id
     AND coalesce(paid_with_thriftcoin, false)
     AND thriftcoin_refunded_at IS NULL
     AND status IN ('cancelled', 'refunded')
     AND thriftcoin_buyer_id IS NOT NULL
     AND coalesce(thriftcoin_spent, 0) > 0
  RETURNING thriftcoin_spent, thriftcoin_buyer_id
       INTO v_spent, v_buyer_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  UPDATE public.profiles
     SET thriftcoin = thriftcoin + v_spent,
         updated_at = now()
   WHERE id = v_buyer_id;

  RETURN v_spent;
END;
$$;

GRANT EXECUTE ON FUNCTION public.refund_thriftcoin_for_order(uuid)
  TO authenticated, service_role;

-- =====================================================
-- 3. Coin refund on any cancellation path (trigger)
-- =====================================================
-- Today only the NCM webhook calls refund_thriftcoin_for_order; admin-panel
-- and other status updates strand the buyer's coins. Same choke-point idea as
-- the 022 restock trigger: fire on the transition into cancelled/refunded.
-- refund_thriftcoin_for_order is idempotent, so webhook double-calls are safe.
-- The claim UPDATE inside it only sets thriftcoin_refunded_at (not status),
-- so this AFTER UPDATE OF status trigger cannot recurse.
CREATE OR REPLACE FUNCTION public.refund_thriftcoin_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.refund_thriftcoin_for_order(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_refund_thriftcoin_on_order_cancel ON public.orders;

CREATE TRIGGER trg_refund_thriftcoin_on_order_cancel
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  WHEN (
    NEW.status IN ('cancelled', 'refunded')
    AND OLD.status IS DISTINCT FROM NEW.status
    AND OLD.status NOT IN ('cancelled', 'refunded')
    AND NEW.paid_with_thriftcoin
  )
  EXECUTE FUNCTION public.refund_thriftcoin_on_order_cancel();

-- =====================================================
-- 4. Restock trigger — fix custom orders (over-restock)
-- =====================================================
-- Mobile custom orders (createCustomOrder) set product_id to the FIRST item
-- and quantity to the SUMMED quantity, while also inserting order_items rows.
-- The 022 function branched on product_id, so cancelling such an order
-- restocked the first product by the whole order's quantity and skipped the
-- rest. Prefer order_items whenever rows exist; the single-product branch is
-- now only the fallback. Trigger definition (022) is unchanged.
CREATE OR REPLACE FUNCTION public.restock_products_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM order_items WHERE order_id = NEW.id) THEN
    -- Multi-product or custom order: restock each line item.
    UPDATE products p
       SET availability_count = COALESCE(p.availability_count, 0) + oi.qty,
           status = 'available',
           updated_at = now()
      FROM (
        SELECT product_id, SUM(quantity) AS qty
          FROM order_items
         WHERE order_id = NEW.id
         GROUP BY product_id
      ) oi
     WHERE p.id = oi.product_id;
  ELSIF NEW.product_id IS NOT NULL THEN
    -- Single-product order: add this order's quantity back to the product.
    UPDATE products
       SET availability_count = COALESCE(availability_count, 0) + NEW.quantity,
           status = 'available',
           updated_at = now()
     WHERE id = NEW.product_id;
  END IF;

  RETURN NEW;
END;
$$;

-- =====================================================
-- 5. cancel_order_by_buyer(...) — the buyer cancel RPC
-- =====================================================
-- Buyers have SELECT-only RLS on orders (011), so the write happens here,
-- SECURITY DEFINER, with the ownership check inside — same pattern as
-- create_buyer_cod_order (010). FOR UPDATE serializes against a concurrent
-- Send-to-NCM: whichever transaction wins, the loser sees the new state.
-- Errors are stable tokens the client maps to friendly messages:
--   not_authenticated / order_not_found / not_your_order /
--   already_cancelled / cancel_locked
CREATE OR REPLACE FUNCTION public.cancel_order_by_buyer(
  p_order_id uuid,
  p_reason   text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email        text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_order        public.orders%ROWTYPE;
  v_reason       text := nullif(left(btrim(coalesce(p_reason, '')), 500), '');
  v_refund_due   boolean;
  v_product_name text;
  v_items_count  integer;
  v_order_code   text;
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_order FROM orders WHERE orders.id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  -- Empty buyer_email rows can never match (v_email is non-empty here).
  IF lower(coalesce(v_order.buyer_email, '')) IS DISTINCT FROM v_email THEN
    RAISE EXCEPTION 'not_your_order';
  END IF;

  IF v_order.status IN ('cancelled', 'refunded') THEN
    RAISE EXCEPTION 'already_cancelled';
  END IF;

  -- The gate: the seller has not moved the order to NCM (or shipped it).
  IF v_order.status <> 'pending' OR v_order.ncm_order_id IS NOT NULL THEN
    RAISE EXCEPTION 'cancel_locked';
  END IF;

  -- Prepaid money orders (eSewa/FonePay) need a manual admin refund. Coin
  -- orders masquerade as 'cod' with paid_with_thriftcoin = true (019) and
  -- refund automatically via the trigger above; real COD collected nothing.
  v_refund_due :=
    NOT coalesce(v_order.paid_with_thriftcoin, false)
    AND lower(coalesce(v_order.payment_method, '')) NOT LIKE '%cod%'
    AND lower(coalesce(v_order.payment_method, '')) NOT LIKE '%cash%';

  UPDATE orders
     SET status = 'cancelled',   -- restock (022/§4) + coin refund (§3) fire here
         cancelled_at = now(),
         cancelled_by = 'buyer',
         cancellation_reason = v_reason,
         refund_due = v_refund_due,
         updated_at = now()
   WHERE orders.id = p_order_id;

  -- Product label for the seller notification, mirroring the NCM webhook
  -- (web/src/app/api/webhook/route.ts processOrderUpdate). Prefer order_items
  -- whenever rows exist: custom orders set product_id to the FIRST item while
  -- carrying multiple order_items (same reason as the restock fix above).
  SELECT count(*) INTO v_items_count FROM order_items WHERE order_id = p_order_id;
  IF coalesce(v_items_count, 0) > 0 THEN
    SELECT oi.product_name INTO v_product_name
      FROM order_items oi
     WHERE oi.order_id = p_order_id
     ORDER BY oi.created_at ASC
     LIMIT 1;
    IF v_items_count > 1 THEN
      v_product_name := v_product_name || ' + ' || (v_items_count - 1) || ' more';
    END IF;
  ELSIF v_order.product_id IS NOT NULL THEN
    SELECT p.title INTO v_product_name FROM products p WHERE p.id = v_order.product_id;
  END IF;
  v_product_name := coalesce(v_product_name, 'Order item');

  -- Mobile order codes already start with '#' (e.g. '#TV-...'): strip it so
  -- the title prefix doesn't double up.
  v_order_code := coalesce(
    nullif(ltrim(v_order.order_code, '#'), ''),
    left(v_order.id::text, 8)
  );

  -- In-app seller notification, atomic with the cancel. Push is intentionally
  -- not sent here (mobile-originated events send no push today); the
  -- notifications realtime channel updates the seller's badge instantly.
  INSERT INTO notifications (user_id, title, body, type, data)
  VALUES (
    v_order.seller_id,
    'Order Cancelled · #' || v_order_code,
    '"' || v_product_name || '" worth Rs.'
        || to_char(round(coalesce(v_order.amount, 0)), 'FM999,999,999,999')
        || ' was cancelled by the buyer'
        || CASE WHEN v_reason IS NOT NULL
                THEN ': "' || left(v_reason, 120) || '"'
                ELSE '' END,
    'order_cancelled',
    jsonb_build_object(
      'href', '/order/' || v_order.id,
      'order_id', v_order.id,
      'status', 'cancelled',
      'cancelled_by', 'buyer',
      'reason', coalesce(v_reason, ''),
      'product_title', v_product_name,
      'buyer_name', coalesce(v_order.buyer_name, ''),
      'amount', v_order.amount::text
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'refund_due', v_refund_due,
    'thriftcoin_refunded', coalesce(v_order.paid_with_thriftcoin, false)
  );
END;
$$;

-- Logged-in buyers only. Postgres grants EXECUTE to PUBLIC by default and 010
-- deliberately granted anon for guest checkout — cancel must NOT follow that.
REVOKE ALL ON FUNCTION public.cancel_order_by_buyer(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_order_by_buyer(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_order_by_buyer(uuid, text) TO authenticated;

-- =====================================================
-- Verify:
--   - orders has cancelled_at / cancelled_by / cancellation_reason / refund_due
--   - cancel_order_by_buyer succeeds only for the order's buyer on a pending,
--     not-yet-NCM order; errors with the tokens above otherwise
--   - cancelling restocks stock (per order_items when rows exist), refunds
--     ThriftCoin once, inserts one 'order_cancelled' notification for the
--     seller, and sets refund_due = true only for eSewa/FonePay orders
--   - admin-panel cancel of a coin-paid order now refunds coins (trigger §3)
-- =====================================================
