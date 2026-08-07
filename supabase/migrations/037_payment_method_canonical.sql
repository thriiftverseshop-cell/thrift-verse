-- =====================================================
-- 037 — Canonicalize orders.payment_method
-- =====================================================
-- Background: payment_method was a free-text string written differently by
-- every code path — mobile RPCs wrote 'cod', the web COD flow wrote
-- 'Cash on Delivery', eSewa/FonePay wrote 'eSewa'/'FonePay', and seller manual
-- orders wrote 'COD' / 'Online' / 'Manual/Cash Received'. The refund_due gate
-- was a DENYLIST ("anything not cod/cash is prepaid → refund_due = true"), so
-- any unrecognized spelling (e.g. 'Online') or a NULL flagged a manual refund
-- on an order that never took money. That is the "Refund due on a COD order"
-- bug.
--
-- This migration makes ONE canonical representation the source of truth:
--   COD      → 'COD'      (also coin orders, which set paid_with_thriftcoin)
--   eSewa    → 'eSewa'
--   FonePay  → 'FonePay'
-- and switches the refund gate to a positive ALLOWLIST: only real prepaid
-- gateways with no auto-refund API (eSewa, FonePay) can ever set refund_due.
-- Seller-manual values ('Online', 'Manual/Cash Received') are a separate domain
-- and are intentionally left untouched.
-- Safe to run multiple times.

-- =====================================================
-- 1. Normalization trigger — enforce canonical on every write
-- =====================================================
-- Single choke-point so no client, RPC, or future code path can reintroduce a
-- variant spelling. Only the three buyer-checkout methods are rewritten; any
-- other value (seller-manual, NULL, future methods) passes through unchanged.
CREATE OR REPLACE FUNCTION public.normalize_order_payment_method()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.payment_method IS NOT NULL THEN
    CASE
      WHEN lower(btrim(NEW.payment_method)) IN ('cod', 'cash on delivery')
        THEN NEW.payment_method := 'COD';
      WHEN lower(btrim(NEW.payment_method)) = 'esewa'
        THEN NEW.payment_method := 'eSewa';
      WHEN lower(btrim(NEW.payment_method)) = 'fonepay'
        THEN NEW.payment_method := 'FonePay';
      ELSE
        NULL; -- leave 'Online', 'Manual/Cash Received', etc. as-is
    END CASE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_order_payment_method ON public.orders;

CREATE TRIGGER trg_normalize_order_payment_method
  BEFORE INSERT OR UPDATE OF payment_method ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_order_payment_method();

-- =====================================================
-- 2. Backfill existing rows to canonical values
-- =====================================================
UPDATE public.orders
   SET payment_method = 'COD'
 WHERE lower(btrim(coalesce(payment_method, ''))) IN ('cod', 'cash on delivery')
   AND payment_method <> 'COD';

UPDATE public.orders
   SET payment_method = 'eSewa'
 WHERE lower(btrim(coalesce(payment_method, ''))) = 'esewa'
   AND payment_method <> 'eSewa';

UPDATE public.orders
   SET payment_method = 'FonePay'
 WHERE lower(btrim(coalesce(payment_method, ''))) = 'fonepay'
   AND payment_method <> 'FonePay';

-- =====================================================
-- 3. Clear false-positive refund_due flags
-- =====================================================
-- Only ever CLEAR here — never newly set true. A prepaid order whose manual
-- refund was already settled has refund_due = false, and we must not re-flag
-- it. Rows that are genuinely prepaid (eSewa/FonePay) and still flagged are
-- left exactly as they are.
UPDATE public.orders
   SET refund_due = false
 WHERE refund_due = true
   AND (
     coalesce(paid_with_thriftcoin, false)                                -- coin: auto-refunded
     OR lower(btrim(coalesce(payment_method, ''))) NOT IN ('esewa', 'fonepay')  -- COD / manual / null
   );

-- =====================================================
-- 4. cancel_order_by_buyer — switch refund gate to prepaid ALLOWLIST
-- =====================================================
-- Faithful reproduction of the 031 function; the ONLY behavioural change is
-- v_refund_due, which now flags a manual refund exclusively for eSewa/FonePay
-- (positive allowlist) instead of "anything that isn't cod/cash" (denylist).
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

  -- Manual refund is due ONLY for real prepaid gateways with no refund API
  -- (eSewa/FonePay). Coin orders masquerade as 'COD' with paid_with_thriftcoin
  -- = true and refund automatically via the §3 trigger in migration 031; real
  -- COD collected nothing. Positive allowlist — an unknown/NULL method never
  -- flags refund_due (was the source of the false-positive bug).
  v_refund_due :=
    NOT coalesce(v_order.paid_with_thriftcoin, false)
    AND lower(btrim(coalesce(v_order.payment_method, ''))) IN ('esewa', 'fonepay');

  UPDATE orders
     SET status = 'cancelled',   -- restock (022/§4) + coin refund (031/§3) fire here
         cancelled_at = now(),
         cancelled_by = 'buyer',
         cancellation_reason = v_reason,
         refund_due = v_refund_due,
         updated_at = now()
   WHERE orders.id = p_order_id;

  -- Product label for the seller notification, mirroring the NCM webhook.
  -- Prefer order_items whenever rows exist: custom orders set product_id to the
  -- FIRST item while carrying multiple order_items.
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

  -- Mobile order codes already start with '#': strip it so the title prefix
  -- doesn't double up.
  v_order_code := coalesce(
    nullif(ltrim(v_order.order_code, '#'), ''),
    left(v_order.id::text, 8)
  );

  -- In-app seller notification, atomic with the cancel.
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

REVOKE ALL ON FUNCTION public.cancel_order_by_buyer(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_order_by_buyer(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_order_by_buyer(uuid, text) TO authenticated;

-- =====================================================
-- Verify:
--   - SELECT DISTINCT payment_method FROM orders;  -- only 'COD','eSewa',
--     'FonePay' (+ any 'Online'/'Manual/Cash Received' seller-manual rows)
--   - no cancelled COD/coin order has refund_due = true
--   - inserting an order with payment_method 'cod' / 'Cash on Delivery' /
--     'esewa' stores the canonical value (trigger)
--   - cancelling a pending eSewa/FonePay order sets refund_due = true; a COD or
--     coin order sets refund_due = false
-- =====================================================
