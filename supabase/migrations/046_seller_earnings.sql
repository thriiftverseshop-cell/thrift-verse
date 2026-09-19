-- =====================================================
-- 046 — Seller earnings: payout requests, atomic balance writes, period summary
-- =====================================================
-- The seller's money lives in two places:
--   * profiles.revenue (jsonb): { pendingAmount, confirmedAmount,
--     withdrawnAmount, withdrawalHistory[] } — the balance.
--   * payment_requests — one row per withdrawal the seller asks for; the admin
--     app approves, rejects or releases it.
--
-- Until now the app changed the balance by reading the jsonb, adding to it in
-- JavaScript and writing it back — from three places (shipping with a bill,
-- shipping with NCM, requesting a withdrawal). Two taps, or a tap racing an
-- admin action, could lose or double a credit. This file moves those writes
-- into the database, where a row lock makes them atomic:
--
--   seller_revenue_add_pending(order)  shipped order  → pendingAmount += net
--   request_withdrawal(amount, note)   new request    → confirmedAmount -= amount
--
-- and adds the read the new Earnings and Performance screens are built on:
--
--   get_seller_earnings_summary(from, to)  totals, a per-day series, the
--                                          previous period and top products
--
-- Every figure is orders.sellers_earning — what the seller nets after the 5%
-- platform fee set when the order is created (010, 035, 042).
--
-- Design notes:
--   * payment_requests was created in the dashboard and never had a migration.
--     The CREATE TABLE here documents it and is a no-op on the live database;
--     the ALTERs add the columns the admin app hedges on.
--   * The revenue jsonb keeps its shape. The admin app (mark order completed,
--     reject / release a payment request) reads and writes the same keys, so
--     every update here MERGES (defaults || current || patch) and never
--     replaces the object.
--   * The pending credit is NOT rounded. The admin's "completed" step subtracts
--     sellers_earning exactly; rounding on the way in left paisa behind.
--   * orders.revenue_pending_credited_at makes the credit idempotent — an order
--     shipped through both paths, or a double tap, is credited once.
--   * The INSERT policy on payment_requests is kept for app builds already in
--     the wild that still insert directly. Drop it once they are gone; new
--     builds only use request_withdrawal.
--   * Follow-up (admin app): move "completed", reject and release onto RPCs
--     with the same row lock.
--
-- Idempotent: safe to re-run.
-- =====================================================

-- =====================================================
-- 1. payment_requests — table, indexes, RLS
-- =====================================================
CREATE TABLE IF NOT EXISTS public.payment_requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount          numeric NOT NULL,
  -- pending (seller asked) | approved | rejected | released (money sent)
  status          text NOT NULL DEFAULT 'pending',
  payment_method  text,
  account_details jsonb,
  notes           text,
  admin_notes     text,
  attachments     text[] NOT NULL DEFAULT '{}',
  transaction_id  text,
  processed_by    uuid REFERENCES public.profiles(id),
  processed_at    timestamptz,
  released_at     timestamptz,
  history         jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- The live table predates this file.
ALTER TABLE public.payment_requests ADD COLUMN IF NOT EXISTS attachments text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.payment_requests ADD COLUMN IF NOT EXISTS history     jsonb  NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.payment_requests ADD COLUMN IF NOT EXISTS released_at timestamptz;

CREATE INDEX IF NOT EXISTS payment_requests_user_created_idx ON public.payment_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_requests_status_idx       ON public.payment_requests (status);

ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

-- A seller reads their own requests.
DROP POLICY IF EXISTS payment_requests_select_own ON public.payment_requests;
CREATE POLICY payment_requests_select_own ON public.payment_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Older app builds insert directly (see the note above).
DROP POLICY IF EXISTS payment_requests_insert_own ON public.payment_requests;
CREATE POLICY payment_requests_insert_own ON public.payment_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'pending');

-- No UPDATE / DELETE for clients: the admin app writes with the service role.

-- =====================================================
-- 2. orders.revenue_pending_credited_at — the once-only guard
-- =====================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS revenue_pending_credited_at timestamptz;

-- Orders shipped before this migration were already credited by the app.
UPDATE public.orders
   SET revenue_pending_credited_at = COALESCE(updated_at, now())
 WHERE revenue_pending_credited_at IS NULL
   AND status IN ('processing', 'completed', 'refund_requested', 'refunded');

-- =====================================================
-- 3. seller_revenue_add_pending(order) — credit a shipped order once
-- =====================================================
-- Called by the seller's app right after it moves an order to 'processing'.
-- Errors are stable tokens: ORDER_NOT_FOUND / NOT_YOUR_ORDER /
-- ORDER_NOT_PROCESSING. Returns the seller's revenue after the credit.
CREATE OR REPLACE FUNCTION public.seller_revenue_add_pending(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order   public.orders%ROWTYPE;
  v_earning numeric;
  v_revenue jsonb;
BEGIN
  SELECT * INTO v_order FROM orders WHERE orders.id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  IF auth.uid() IS NULL OR v_order.seller_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'NOT_YOUR_ORDER';
  END IF;

  IF v_order.status <> 'processing' THEN
    RAISE EXCEPTION 'ORDER_NOT_PROCESSING';
  END IF;

  -- Already credited: hand back the balance as it stands.
  IF v_order.revenue_pending_credited_at IS NOT NULL THEN
    SELECT revenue INTO v_revenue FROM profiles WHERE profiles.id = v_order.seller_id;
    RETURN v_revenue;
  END IF;

  v_earning := COALESCE(v_order.sellers_earning, v_order.amount - COALESCE(v_order.shipping_fee, 0), 0);

  UPDATE orders SET revenue_pending_credited_at = now() WHERE orders.id = p_order_id;

  UPDATE profiles
     SET revenue = jsonb_build_object(
                     'pendingAmount', 0, 'confirmedAmount', 0,
                     'withdrawnAmount', 0, 'withdrawalHistory', '[]'::jsonb)
                   || COALESCE(revenue, '{}'::jsonb)
                   || jsonb_build_object(
                     'pendingAmount', COALESCE((revenue ->> 'pendingAmount')::numeric, 0) + v_earning),
         updated_at = now()
   WHERE profiles.id = v_order.seller_id
  RETURNING revenue INTO v_revenue;

  RETURN v_revenue;
END;
$$;

REVOKE ALL ON FUNCTION public.seller_revenue_add_pending(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.seller_revenue_add_pending(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.seller_revenue_add_pending(uuid) TO authenticated;

-- =====================================================
-- 4. request_withdrawal(amount, note) — file a payout request
-- =====================================================
-- The request row and the balance move in one transaction, under a lock on the
-- seller's profile. Limits match lib/validations/withdraw.ts. Tokens:
-- NOT_SIGNED_IN / AMOUNT_OUT_OF_RANGE / PAYMENT_METHOD_MISSING /
-- INSUFFICIENT_BALANCE. Returns { request_id, revenue }.
CREATE OR REPLACE FUNCTION public.request_withdrawal(
  p_amount numeric,
  p_note   text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_profile   public.profiles%ROWTYPE;
  v_available numeric;
  v_request   uuid;
  v_revenue   jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_SIGNED_IN';
  END IF;

  IF p_amount IS NULL OR p_amount < 100 OR p_amount > 50000 THEN
    RAISE EXCEPTION 'AMOUNT_OUT_OF_RANGE';
  END IF;

  SELECT * INTO v_profile FROM profiles WHERE profiles.id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_SIGNED_IN';
  END IF;

  IF COALESCE(btrim(v_profile.payment_username), '') = '' THEN
    RAISE EXCEPTION 'PAYMENT_METHOD_MISSING';
  END IF;

  v_available := COALESCE((v_profile.revenue ->> 'confirmedAmount')::numeric, 0);
  IF p_amount > v_available THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
  END IF;

  INSERT INTO payment_requests (user_id, amount, status, payment_method, account_details, notes)
  VALUES (
    v_uid, p_amount, 'pending', v_profile.payment_username,
    jsonb_build_object(
      'payment_username', v_profile.payment_username,
      'payment_qr_image', v_profile.payment_qr_image),
    NULLIF(left(btrim(COALESCE(p_note, '')), 300), '')
  )
  RETURNING id INTO v_request;

  UPDATE profiles
     SET revenue = jsonb_build_object(
                     'pendingAmount', 0, 'confirmedAmount', 0,
                     'withdrawnAmount', 0, 'withdrawalHistory', '[]'::jsonb)
                   || COALESCE(revenue, '{}'::jsonb)
                   || jsonb_build_object('confirmedAmount', v_available - p_amount),
         updated_at = now()
   WHERE profiles.id = v_uid
  RETURNING revenue INTO v_revenue;

  RETURN jsonb_build_object('request_id', v_request, 'revenue', v_revenue);
END;
$$;

REVOKE ALL ON FUNCTION public.request_withdrawal(numeric, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_withdrawal(numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric, text) TO authenticated;

-- =====================================================
-- 5. get_seller_earnings_summary(from, to) — the numbers for a period
-- =====================================================
-- For the signed-in seller, orders created in [p_from, p_to):
--   * counted   pending / processing / completed / refund_requested
--   * refunded  reported apart, by when the refund happened (updated_at)
--   * cancelled ignored
-- Days are Nepal days (Asia/Kathmandu). A multi-item order's net is shared
-- between its items by their share of the order's item total.
--
-- Returns:
--   { totals:   { gross, fees, net, refunds, order_count, items_sold, aov,
--                 earned_net, ongoing_net },
--     previous: { net, order_count },          -- the same length, just before
--     series:   [ { day, net, orders } ],      -- one per day, zeros included
--     top_products: [ { product_id, title, cover_image, qty, net } ] }  -- top 10
CREATE OR REPLACE FUNCTION public.get_seller_earnings_summary(
  p_from timestamptz,
  p_to   timestamptz
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH counted AS (
  SELECT * FROM orders
   WHERE seller_id = auth.uid()
     AND created_at >= p_from AND created_at < p_to
     AND status IN ('pending', 'processing', 'completed', 'refund_requested')
),
refunded AS (
  SELECT * FROM orders
   WHERE seller_id = auth.uid()
     AND status = 'refunded'
     AND updated_at >= p_from AND updated_at < p_to
),
prev AS (
  SELECT * FROM orders
   WHERE seller_id = auth.uid()
     AND created_at >= p_from - (p_to - p_from) AND created_at < p_from
     AND status IN ('pending', 'processing', 'completed', 'refund_requested')
),
items AS (
  SELECT c.product_id, c.quantity AS qty, COALESCE(c.sellers_earning, 0) AS net
    FROM counted c
   WHERE c.product_id IS NOT NULL
  UNION ALL
  SELECT oi.product_id, oi.quantity,
         CASE WHEN COALESCE(c.discounted_items_total, c.items_subtotal, 0) > 0
              THEN COALESCE(c.sellers_earning, 0) * (oi.price * oi.quantity)
                   / COALESCE(c.discounted_items_total, c.items_subtotal)
              ELSE 0 END
    FROM counted c
    JOIN order_items oi ON oi.order_id = c.id
   WHERE c.product_id IS NULL
),
days AS (
  SELECT d::date AS day
    FROM generate_series(
           date_trunc('day', p_from AT TIME ZONE 'Asia/Kathmandu'),
           date_trunc('day', (p_to - interval '1 second') AT TIME ZONE 'Asia/Kathmandu'),
           interval '1 day') AS d
),
by_day AS (
  SELECT (created_at AT TIME ZONE 'Asia/Kathmandu')::date AS day,
         SUM(COALESCE(sellers_earning, 0)) AS net,
         COUNT(*) AS n
    FROM counted
   GROUP BY 1
)
SELECT jsonb_build_object(
  'totals', jsonb_build_object(
    'gross',       COALESCE((SELECT SUM(COALESCE(discounted_items_total, items_subtotal, amount - COALESCE(shipping_fee, 0))) FROM counted), 0),
    'fees',        COALESCE((SELECT SUM(COALESCE(platform_earnings, 0)) FROM counted), 0),
    'net',         COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM counted), 0),
    'refunds',     COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM refunded), 0),
    'order_count', (SELECT COUNT(*) FROM counted),
    'items_sold',  COALESCE((SELECT SUM(qty) FROM items), 0),
    'aov',         COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) / NULLIF(COUNT(*), 0) FROM counted), 0),
    'earned_net',  COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM counted WHERE status = 'completed'), 0),
    'ongoing_net', COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM counted WHERE status <> 'completed'), 0)
  ),
  'previous', jsonb_build_object(
    'net',         COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM prev), 0),
    'order_count', (SELECT COUNT(*) FROM prev)
  ),
  'series', (
    SELECT COALESCE(jsonb_agg(
             jsonb_build_object(
               'day', to_char(d.day, 'YYYY-MM-DD'),
               'net', COALESCE(b.net, 0),
               'orders', COALESCE(b.n, 0))
             ORDER BY d.day), '[]'::jsonb)
      FROM days d
      LEFT JOIN by_day b ON b.day = d.day
  ),
  'top_products', (
    SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.qty DESC, t.net DESC), '[]'::jsonb)
      FROM (
        SELECT i.product_id, p.title, p.cover_image,
               SUM(i.qty) AS qty,
               ROUND(SUM(i.net)) AS net
          FROM items i
          JOIN products p ON p.id = i.product_id
         GROUP BY i.product_id, p.title, p.cover_image
         ORDER BY SUM(i.qty) DESC, SUM(i.net) DESC
         LIMIT 10
      ) t
  )
);
$$;

REVOKE ALL ON FUNCTION public.get_seller_earnings_summary(timestamptz, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_seller_earnings_summary(timestamptz, timestamptz) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_seller_earnings_summary(timestamptz, timestamptz) TO authenticated;

-- =====================================================
-- Verify:
--   - select policyname, cmd from pg_policies where tablename = 'payment_requests';
--       → payment_requests_select_own (SELECT), payment_requests_insert_own (INSERT)
--   - orders has revenue_pending_credited_at, set for every order already past
--     'pending' (so nothing shipped before this file is credited twice)
--   - select proname from pg_proc where proname in ('seller_revenue_add_pending',
--       'request_withdrawal', 'get_seller_earnings_summary');  → 3 rows
--   - In the SQL Editor auth.uid() is null, so the summary returns zeros and the
--     two writers raise NOT_YOUR_ORDER / NOT_SIGNED_IN. Check real numbers from
--     the app: Settings → Earnings.
--   - From the app: shipping an order moves its net into Pending once, even if
--     both ship paths run; a withdrawal above the available balance fails with
--     INSUFFICIENT_BALANCE and leaves the balance untouched.
-- =====================================================
