-- =====================================================
-- 032 — Post-delivery refund requests
-- =====================================================
-- Lets a logged-in buyer request a refund AFTER an NCM order is delivered
-- (status 'completed'), within a 2-day window. The request lands in the admin
-- portal, an admin approves/rejects it, and the order status reflects the case:
--
--   completed --buyer requests--> refund_requested --admin approve--> refunded
--                                     \--------------admin reject----> completed
--
-- Rules (per product decisions):
--   * Any completed NCM order is eligible while within 2 days of delivery; the
--     admin judges validity per case.
--   * Logged-in buyers only, matched by JWT email (same rule as the buyer
--     SELECT policy in migration 011 and cancel_order_by_buyer in 031).
--   * Only one open (pending) request per order.
--   * On admin approval the order moves to 'refunded': ThriftCoin auto-refunds
--     via the existing trigger (031 §3) and prepaid money orders are flagged
--     refund_due = true for the manual admin refund (same as a buyer cancel).
--     Admin approve/reject writes happen in the admin app via the service-role
--     client; only the buyer request path needs a SECURITY DEFINER RPC here.
-- Safe to run multiple times.

-- =====================================================
-- 0. Add the 'refund_requested' order status to the enum
-- =====================================================
-- orders.status is the Postgres enum `order_status` (pending / processing /
-- completed / cancelled / refunded), created via the dashboard. The buyer RPC
-- below moves an order to 'refund_requested', so that value must exist in the
-- enum first — otherwise the UPDATE fails with:
--   invalid input value for enum order_status: "refund_requested"
-- ADD VALUE IF NOT EXISTS is idempotent (Postgres 12+). It appends the value;
-- enum sort order does not affect correctness here.
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'refund_requested';

-- =====================================================
-- 1. completed_at — basis for the 2-day refund window
-- =====================================================
-- orders was created via the dashboard (no CREATE TABLE migration; see 031),
-- so add the column defensively and backfill existing completed orders. Prefer
-- the NCM "Delivered" timestamp from the cached status history; fall back to
-- updated_at. Kept current going forward by syncNCMOrderStatus / admin actions.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

UPDATE public.orders o
   SET completed_at = COALESCE(
     (
       SELECT (sh->>'added_time')::timestamptz
         FROM jsonb_array_elements(
                COALESCE(o.ncm_data -> 'status_history', '[]'::jsonb)
              ) AS sh
        WHERE lower(sh->>'status') = 'delivered'
        ORDER BY (sh->>'added_time')::timestamptz DESC
        LIMIT 1
     ),
     o.updated_at
   )
 WHERE o.status = 'completed'
   AND o.completed_at IS NULL;

-- =====================================================
-- 2. refund_requests table
-- =====================================================
CREATE TABLE IF NOT EXISTS public.refund_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  buyer_email  text NOT NULL,
  reason       text,
  photos       text[] NOT NULL DEFAULT '{}',
  -- pending (buyer submitted) | approved | rejected
  status       text NOT NULL DEFAULT 'pending',
  admin_note   text,
  resolved_by  text,
  resolved_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS refund_requests_status_idx   ON public.refund_requests (status);
CREATE INDEX IF NOT EXISTS refund_requests_order_id_idx ON public.refund_requests (order_id);
-- At most one open request per order (partial unique on pending rows).
CREATE UNIQUE INDEX IF NOT EXISTS refund_requests_one_open_per_order_idx
  ON public.refund_requests (order_id)
  WHERE status = 'pending';

-- =====================================================
-- 3. RLS — buyer & seller can read; writes go through RPC / service role
-- =====================================================
ALTER TABLE public.refund_requests ENABLE ROW LEVEL SECURITY;

-- The order's buyer (JWT email match) can read their own refund requests.
DROP POLICY IF EXISTS refund_requests_buyer_select ON public.refund_requests;
CREATE POLICY refund_requests_buyer_select ON public.refund_requests
  FOR SELECT TO authenticated
  USING (
    lower(buyer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- The order's seller can read refund requests against their orders.
DROP POLICY IF EXISTS refund_requests_seller_select ON public.refund_requests;
CREATE POLICY refund_requests_seller_select ON public.refund_requests
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
       WHERE o.id = refund_requests.order_id
         AND o.seller_id = auth.uid()
    )
  );

-- No INSERT/UPDATE/DELETE policies: buyers write via request_refund_by_buyer
-- (SECURITY DEFINER) and admins write via the service-role client, both of
-- which bypass RLS.

-- =====================================================
-- 4. request_refund_by_buyer(...) — the buyer request RPC
-- =====================================================
-- Same SECURITY DEFINER + JWT-email ownership pattern as cancel_order_by_buyer
-- (031). FOR UPDATE serializes against concurrent status changes. Errors are
-- stable tokens the client maps to friendly messages:
--   not_authenticated / order_not_found / not_your_order / not_completed /
--   refund_window_closed / already_requested
CREATE OR REPLACE FUNCTION public.request_refund_by_buyer(
  p_order_id uuid,
  p_reason   text   DEFAULT NULL,
  p_photos   text[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email        text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_order        public.orders%ROWTYPE;
  v_reason       text := nullif(left(btrim(coalesce(p_reason, '')), 1000), '');
  v_photos       text[] := coalesce(p_photos, '{}');
  v_completed_at timestamptz;
  v_request_id   uuid;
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

  IF lower(coalesce(v_order.buyer_email, '')) IS DISTINCT FROM v_email THEN
    RAISE EXCEPTION 'not_your_order';
  END IF;

  IF v_order.status <> 'completed' THEN
    RAISE EXCEPTION 'not_completed';
  END IF;

  -- 2-day window from delivery/completion (completed_at backfilled in §1).
  v_completed_at := coalesce(v_order.completed_at, v_order.updated_at);
  IF now() - v_completed_at > interval '2 days' THEN
    RAISE EXCEPTION 'refund_window_closed';
  END IF;

  -- One open request per order. The partial unique index is the hard guard;
  -- this gives a friendly token instead of a constraint-violation error.
  IF EXISTS (
    SELECT 1 FROM refund_requests
     WHERE order_id = p_order_id AND status = 'pending'
  ) THEN
    RAISE EXCEPTION 'already_requested';
  END IF;

  INSERT INTO refund_requests (order_id, buyer_email, reason, photos, status)
  VALUES (p_order_id, v_order.buyer_email, v_reason, v_photos, 'pending')
  RETURNING id INTO v_request_id;

  UPDATE orders
     SET status = 'refund_requested',
         updated_at = now()
   WHERE orders.id = p_order_id;

  -- Product label for the seller notification, mirroring cancel_order_by_buyer.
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

  v_order_code := coalesce(
    nullif(ltrim(v_order.order_code, '#'), ''),
    left(v_order.id::text, 8)
  );

  -- In-app seller notification, atomic with the request.
  INSERT INTO notifications (user_id, title, body, type, data)
  VALUES (
    v_order.seller_id,
    'Refund Requested · #' || v_order_code,
    'The buyer requested a refund for "' || v_product_name || '" worth Rs.'
        || to_char(round(coalesce(v_order.amount, 0)), 'FM999,999,999,999')
        || CASE WHEN v_reason IS NOT NULL
                THEN ': "' || left(v_reason, 120) || '"'
                ELSE '' END,
    'refund_requested',
    jsonb_build_object(
      'href', '/order/' || v_order.id,
      'order_id', v_order.id,
      'refund_request_id', v_request_id,
      'status', 'refund_requested',
      'reason', coalesce(v_reason, ''),
      'product_title', v_product_name,
      'buyer_name', coalesce(v_order.buyer_name, ''),
      'amount', v_order.amount::text
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'refund_request_id', v_request_id
  );
END;
$$;

-- Logged-in buyers only (never anon), matching cancel_order_by_buyer (031).
REVOKE ALL ON FUNCTION public.request_refund_by_buyer(uuid, text, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_refund_by_buyer(uuid, text, text[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.request_refund_by_buyer(uuid, text, text[]) TO authenticated;

-- =====================================================
-- Verify:
--   - orders has completed_at, backfilled for existing completed orders
--   - refund_requests exists with RLS; a buyer sees only their own rows and a
--     seller sees rows for their orders
--   - request_refund_by_buyer succeeds only for the order's buyer on a
--     'completed' order within 2 days with no open request; errors with the tokens
--     above otherwise. On success the order becomes 'refund_requested' and one
--     'refund_requested' notification is inserted for the seller.
--   - admin approve sets status 'refunded' (coin refund trigger §3 of 031 fires,
--     refund_due flagged for prepaid); reject returns status to 'completed'
-- =====================================================
