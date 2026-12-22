-- =====================================================
-- 085 — Seller fees by seller type (admin Settings → Payments)
-- =====================================================
-- Thriftverse keeps a fee from every sale. Until now it was a fixed 5%,
-- written into every checkout. From here the admin sets three rates:
--   * store_fee_percent       — stores               (seller_type = 'store')
--   * influencer_fee_percent  — approved influencers (profiles.is_influencer)
--   * closet_fee_percent      — everyone else (closets)
-- A store that is also an influencer pays the STORE rate.
--
-- ONLY NEW ORDERS USE A NEW RATE. Every order already saves its own split
-- (sellers_earning, platform_earnings) when it is placed; this migration also
-- saves the rate itself in orders.platform_fee_percent. Changing a rate later
-- never touches an order that already exists, or any product price.
-- Old orders keep platform_fee_percent NULL: they were all charged 5%.
--
-- How the rate reaches the order: one BEFORE INSERT trigger on orders. Every
-- insert path (create_buyer_cod_order, create_buyer_coin_order, the website's
-- eSewa checkout, the app's manual and custom orders, older app builds) still
-- works out the split at 5%; the trigger re-does the fee part with the
-- seller's rate. Everything else about the split is kept exactly:
--   * a discount Thriftverse pays for (promo code, Thriftverse offer): the
--     seller is paid on the FULL item subtotal, and the discount stays out of
--     the platform's cut;
--   * a seller's own code, or no code: the fee is on the discounted total;
--   * a free delivery stays out of the platform's cut.
-- In both cases the fee moves between sellers_earning and platform_earnings
-- and nothing else changes — the buyer pays the same.
--
-- What it does:
--   1. platform_fee_settings — one row (id = 1). Starts at 5 / 5 / 5, so
--      nothing changes until an admin saves new rates. Anyone may read it
--      (the app can show the rate); writes: service role (admin panel).
--   2. orders.platform_fee_percent — the rate this order was charged.
--   3. seller_fee_percent(seller_id) — the rate for one seller right now.
--   4. Trigger orders_apply_seller_fee (BEFORE INSERT on orders).
--
-- Depends on: orders.items_subtotal / discounted_items_total (042),
-- orders.offer_source (035), orders.platform_offer_discount (072).
-- Reads profiles.is_influencer when it exists (080) — works without it.
-- Safe to run twice. NOT applied — the user applies it.
-- Every statement stands alone (the SQL editor may use separate connections).
-- =====================================================

-- Stop early, with a plain message, if an earlier migration hasn't run yet.
DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'platform_offer_discount'
  ) THEN
    RAISE EXCEPTION 'orders.platform_offer_discount is missing — run 072_platform_offers.sql before 085.';
  END IF;
  IF to_regprocedure('public.handle_updated_at()') IS NULL THEN
    RAISE EXCEPTION 'public.handle_updated_at() is missing — run create-profiles-table.sql before 085.';
  END IF;
END
$guard$;

-- =====================================================
-- 1. platform_fee_settings
-- =====================================================
CREATE TABLE IF NOT EXISTS public.platform_fee_settings (
  id                     integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_fee_percent      numeric(5,2) NOT NULL DEFAULT 5
    CHECK (store_fee_percent BETWEEN 0 AND 100),
  influencer_fee_percent numeric(5,2) NOT NULL DEFAULT 5
    CHECK (influencer_fee_percent BETWEEN 0 AND 100),
  closet_fee_percent     numeric(5,2) NOT NULL DEFAULT 5
    CHECK (closet_fee_percent BETWEEN 0 AND 100),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  updated_by             uuid
);

INSERT INTO public.platform_fee_settings (id) VALUES (1)
  ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS set_updated_at ON public.platform_fee_settings;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.platform_fee_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.platform_fee_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone reads platform fee settings" ON public.platform_fee_settings;
CREATE POLICY "Anyone reads platform fee settings"
  ON public.platform_fee_settings FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON public.platform_fee_settings TO anon, authenticated;
GRANT ALL ON public.platform_fee_settings TO service_role;

COMMENT ON TABLE public.platform_fee_settings IS
  'Thriftverse fee per seller type (admin Settings → Payments). Applied to NEW orders only; each order keeps its own rate in orders.platform_fee_percent.';

-- =====================================================
-- 2. orders.platform_fee_percent
-- =====================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS platform_fee_percent numeric(5,2);

COMMENT ON COLUMN public.orders.platform_fee_percent IS
  'The Thriftverse fee rate this order was charged, saved when it was placed. NULL = placed before 085 (5%).';

-- =====================================================
-- 3. seller_fee_percent(seller_id)
-- =====================================================
-- Store → store rate; else approved influencer → influencer rate; else the
-- closet rate. is_influencer is read through to_jsonb so this works whether
-- or not 080 has been applied.
CREATE OR REPLACE FUNCTION public.seller_fee_percent(p_seller_id uuid)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile jsonb;
  v_settings platform_fee_settings%ROWTYPE;
BEGIN
  SELECT * INTO v_settings FROM platform_fee_settings WHERE id = 1;
  IF NOT FOUND THEN
    RETURN 5;
  END IF;

  SELECT to_jsonb(p) INTO v_profile FROM profiles p WHERE p.id = p_seller_id;

  IF v_profile ->> 'seller_type' = 'store' THEN
    RETURN v_settings.store_fee_percent;
  END IF;
  IF coalesce((v_profile ->> 'is_influencer')::boolean, false) THEN
    RETURN v_settings.influencer_fee_percent;
  END IF;
  RETURN v_settings.closet_fee_percent;
END;
$$;

REVOKE ALL ON FUNCTION public.seller_fee_percent(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seller_fee_percent(uuid) TO anon, authenticated, service_role;

-- =====================================================
-- 4. Trigger: stamp the rate on every new order
-- =====================================================
CREATE OR REPLACE FUNCTION public.orders_apply_seller_fee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rate numeric;
  v_funded boolean;
  v_base numeric;
  v_old_fee numeric;
  v_new_fee numeric;
BEGIN
  v_rate := public.seller_fee_percent(NEW.seller_id);
  NEW.platform_fee_percent := v_rate;

  IF NEW.sellers_earning IS NULL THEN
    RETURN NEW;
  END IF;

  -- What the fee is charged on (same rule as every checkout):
  -- Thriftverse-paid discount → the full item subtotal; otherwise the
  -- discounted item total. Rows that don't carry those columns (the app's
  -- manual orders) fall back to amount minus shipping.
  v_funded := NEW.offer_source = 'admin' OR coalesce(NEW.platform_offer_discount, 0) > 0;
  IF v_funded THEN
    v_base := coalesce(NEW.items_subtotal, NEW.amount - coalesce(NEW.shipping_fee, 0));
  ELSE
    v_base := coalesce(NEW.discounted_items_total, NEW.items_subtotal, NEW.amount - coalesce(NEW.shipping_fee, 0));
  END IF;
  IF v_base IS NULL OR v_base <= 0 THEN
    RETURN NEW;
  END IF;

  -- The fee the inserting code charged, and the one this seller owes.
  v_old_fee := v_base - NEW.sellers_earning;
  v_new_fee := round(v_base * v_rate / 100.0, 2);

  -- Already charged at this rate (checkouts round 5% to whole rupees): keep
  -- the inserting code's numbers untouched.
  IF abs(v_new_fee - v_old_fee) < 0.5 THEN
    RETURN NEW;
  END IF;

  -- Move only the fee: the seller's share and the platform's cut change by
  -- the same amount, so discounts and free delivery stay where they were.
  NEW.sellers_earning   := v_base - v_new_fee;
  NEW.platform_earnings := coalesce(NEW.platform_earnings, 0) + (v_new_fee - v_old_fee);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.orders_apply_seller_fee() FROM PUBLIC;

DROP TRIGGER IF EXISTS orders_apply_seller_fee ON public.orders;
CREATE TRIGGER orders_apply_seller_fee
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.orders_apply_seller_fee();
