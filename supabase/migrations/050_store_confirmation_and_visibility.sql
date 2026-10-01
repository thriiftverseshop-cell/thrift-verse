-- =====================================================
-- 050 — Stores confirm they are stores; unverified stores are hidden
-- =====================================================
-- Old accounts could pick "store" in the legacy role picker without being a
-- business, and never gave the details the open-store flow now asks for.
--
--   * store_confirmed_at — when the owner answered "Yes, I run a store" (or
--     switched to a closet instead). NULL on every existing row, so every old
--     store is asked once. New open-store signups set it at account creation.
--   * listing_visible — whether buyers may see this seller's listings. A store
--     needs is_verified (set on admin approval); a closet is always visible.
--     Generated, so approve / reject / switch-to-closet keep it right with no
--     extra writes. Buyer queries filter on it through an inner embed.
--   * reel_has_live_item() also requires the tagged listing's seller to be
--     visible, so an unverified store's reels drop out of every buyer feed
--     (and show "in review" to the owner) along with its listings.
--
-- Apply BEFORE shipping the app build that reads listing_visible.
-- Idempotent: safe to re-run (IF NOT EXISTS / CREATE OR REPLACE).
-- =====================================================

-- =====================================================
-- 1. Columns
-- =====================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS store_confirmed_at TIMESTAMPTZ;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS listing_visible BOOLEAN
  GENERATED ALWAYS AS (
    COALESCE(seller_type, 'closet') <> 'store' OR COALESCE(is_verified, FALSE)
  ) STORED;

COMMENT ON COLUMN public.profiles.store_confirmed_at IS
  'When the owner confirmed the account is a store (or switched it to a closet). NULL on a store = ask on next launch.';
COMMENT ON COLUMN public.profiles.listing_visible IS
  'Buyers may see this seller''s listings: closets always, stores only once is_verified.';

-- =====================================================
-- 2. Reels — a live item must come from a visible seller
-- =====================================================
CREATE OR REPLACE FUNCTION public.reel_has_live_item(p_reel_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.reel_products rp
    JOIN public.products p ON p.id = rp.product_id
    JOIN public.profiles s ON s.id = p.store_id
    WHERE rp.reel_id = p_reel_id
      AND COALESCE(p.is_active, TRUE)
      AND COALESCE(p.verification_status, 'verified') = 'verified'
      AND s.listing_visible
  );
$$;

-- =====================================================
-- Checks
-- =====================================================
-- 1. SELECT seller_type, is_verified, listing_visible, count(*)
--      FROM profiles GROUP BY 1, 2, 3;
--    → store + not verified is the only listing_visible = false group.
-- 2. UPDATE profiles SET seller_type = 'closet' WHERE id = <unverified store>;
--    → its listing_visible flips to true.
-- 3. get_reels('for_you') contains no reel whose tagged items all belong to an
--    unverified store.
