-- =====================================================
-- 033 — Seller reviews (post-delivery "Rate your seller") + review reward
-- =====================================================
-- After an order is delivered (status = 'completed'), the buyer is shown a
-- "How was your experience?" modal to rate the seller (1–5 stars), leave an
-- optional comment, and pick quick tags. Submitting a valid review credits the
-- buyer with `thriftcoin_settings.review_reward` ThriftCoins — exactly once per
-- order.
--
-- Design notes (mirrors request_refund_by_buyer / award_thriftcoin_for_order):
--   * Logged-in buyers only, matched by JWT email (same rule as migration 011
--     SELECT policy, 031 cancel, and 032 refund). Guests can't review.
--   * profiles.id == auth.users.id, so the caller's auth.uid() IS the buyer's
--     profile id; we credit that row directly.
--   * One review per order — enforced by a UNIQUE constraint on order_id, so a
--     buyer can never farm points by resubmitting.
--   * The coin credit is separately idempotent via orders.review_reward_awarded_at,
--     so even a manual re-run never double-credits.
--   * The reward amount lives in the admin-managed thriftcoin_settings singleton
--     (admin migration 029), NOT hardcoded — admin can change it any time.
-- Safe to run multiple times.

-- =====================================================
-- 0. Defensive: ensure the admin-owned review_reward setting exists
-- =====================================================
-- Owned by admin migration 029, but guarded here so this migration is
-- self-sufficient regardless of apply order.
ALTER TABLE public.thriftcoin_settings
  ADD COLUMN IF NOT EXISTS review_reward INTEGER NOT NULL DEFAULT 100;

-- =====================================================
-- 1. Idempotency / audit columns on orders
-- =====================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS review_reward_awarded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_reward_awarded    INTEGER NOT NULL DEFAULT 0;

-- =====================================================
-- 2. seller_reviews table
-- =====================================================
CREATE TABLE IF NOT EXISTS public.seller_reviews (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  seller_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  buyer_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating     SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  tags       TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS seller_reviews_seller_id_idx ON public.seller_reviews(seller_id);
CREATE INDEX IF NOT EXISTS seller_reviews_buyer_id_idx  ON public.seller_reviews(buyer_id);

-- =====================================================
-- 3. Row Level Security
-- =====================================================
-- Reviews are public feedback about a seller (like product comments), so anyone
-- may READ them to render a store's rating. Writes go only through the
-- SECURITY DEFINER RPC below — no direct INSERT/UPDATE/DELETE policies.
ALTER TABLE public.seller_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view seller reviews" ON public.seller_reviews;
CREATE POLICY "Anyone can view seller reviews"
  ON public.seller_reviews
  FOR SELECT
  USING (TRUE);

GRANT SELECT ON public.seller_reviews TO anon, authenticated;

-- =====================================================
-- 4. submit_seller_review(...) — buyer rates the seller, earns coins
-- =====================================================
-- Returns jsonb: { success, coins, already_reviewed }.
CREATE OR REPLACE FUNCTION public.submit_seller_review(
  p_order_id uuid,
  p_rating   integer,
  p_comment  text   DEFAULT NULL,
  p_tags     text[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email    text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_buyer_id uuid := auth.uid();
  v_order    public.orders%ROWTYPE;
  v_comment  text := nullif(left(btrim(coalesce(p_comment, '')), 1000), '');
  v_tags     text[] := coalesce(p_tags, '{}');
  v_reward   integer;
  v_coins    integer := 0;
BEGIN
  IF v_buyer_id IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'invalid_rating';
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

  IF v_order.seller_id IS NULL THEN
    RAISE EXCEPTION 'no_seller';
  END IF;

  -- One review per order. The UNIQUE constraint is the hard guard; this returns
  -- a friendly flag instead of a constraint-violation error.
  IF EXISTS (SELECT 1 FROM seller_reviews WHERE order_id = p_order_id) THEN
    RETURN jsonb_build_object('success', false, 'already_reviewed', true, 'coins', 0);
  END IF;

  INSERT INTO seller_reviews (order_id, seller_id, buyer_id, rating, comment, tags)
  VALUES (p_order_id, v_order.seller_id, v_buyer_id, p_rating, v_comment, v_tags);

  -- Credit the review reward once. Idempotent on review_reward_awarded_at.
  IF v_order.review_reward_awarded_at IS NULL THEN
    SELECT review_reward INTO v_reward
      FROM public.get_thriftcoin_settings();
    v_coins := greatest(coalesce(v_reward, 0), 0);

    IF v_coins > 0 THEN
      UPDATE public.profiles
         SET thriftcoin = thriftcoin + v_coins,
             updated_at = NOW()
       WHERE id = v_buyer_id;
    END IF;

    UPDATE orders
       SET review_reward_awarded = v_coins,
           review_reward_awarded_at = NOW(),
           updated_at = NOW()
     WHERE orders.id = p_order_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'already_reviewed', false, 'coins', v_coins);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_seller_review(uuid, integer, text, text[])
  TO authenticated;

-- =====================================================
-- Verify:
--   - seller_reviews table + UNIQUE(order_id) exist
--   - orders has review_reward_awarded_at / review_reward_awarded
--   - as the buyer of a completed order:
--       SELECT public.submit_seller_review('<order-uuid>', 5, 'Great!', ARRAY['Fast shipping']);
--     inserts the review, credits profiles.thriftcoin once, returns coins > 0;
--     a second call returns { already_reviewed: true, coins: 0 }.
-- =====================================================
