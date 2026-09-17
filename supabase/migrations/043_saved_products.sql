-- =====================================================
-- 043 — Saved products (the heart on product cards + profile "Saved" tab)
-- =====================================================
-- A buyer hearts a listing to keep it; the closet profile's Saved tab lists
-- those finds, and a saved one-of-one that sells flips to "SOLD · Gone — see
-- similar" instead of vanishing (Flow 01, note 7).
--
-- Design notes:
--   * One row per (user, product) — the composite primary key makes a double
--     save impossible, and the app's upsert ignores duplicates.
--   * user_id references public.profiles(id) (NOT auth.users), like
--     product_comments (030): profiles.id IS auth.users.id, so auth.uid()
--     checks in RLS are unaffected.
--   * Saves are PRIVATE. Nobody can read another user's saved list, and
--     sellers never see who saved their item — only how many people did,
--     through get_my_listing_save_counts() below (for "3 saves" on the
--     seller's own listing cards).
--   * Deleting a product or profile removes its saves (ON DELETE CASCADE).
--
-- Idempotent: safe to re-run (IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS).
-- =====================================================

-- =====================================================
-- 1. Table + indexes
-- =====================================================
CREATE TABLE IF NOT EXISTS public.saved_products (
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, product_id)
);

-- Saved tab: newest saves first for one user.
CREATE INDEX IF NOT EXISTS idx_saved_products_user_created
  ON public.saved_products(user_id, created_at DESC);
-- Save counts per listing.
CREATE INDEX IF NOT EXISTS idx_saved_products_product_id
  ON public.saved_products(product_id);

-- =====================================================
-- 2. Row Level Security — your own saves only
-- =====================================================
ALTER TABLE public.saved_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their saved products" ON public.saved_products;
CREATE POLICY "Users can view their saved products"
  ON public.saved_products FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can save products" ON public.saved_products;
CREATE POLICY "Users can save products"
  ON public.saved_products FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unsave products" ON public.saved_products;
CREATE POLICY "Users can unsave products"
  ON public.saved_products FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
-- (No UPDATE policy — a save has nothing to edit.)

-- =====================================================
-- 3. Grants
-- =====================================================
GRANT SELECT, INSERT, DELETE ON public.saved_products TO authenticated;

-- =====================================================
-- 4. get_my_listing_save_counts() — "3 saves" on the seller's own cards
-- =====================================================
-- SECURITY DEFINER so it can count other users' private rows, but it only ever
-- returns totals for products the CALLER sells — never who saved them.
CREATE OR REPLACE FUNCTION public.get_my_listing_save_counts()
RETURNS TABLE (product_id UUID, saves INTEGER)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.product_id, COUNT(*)::INTEGER AS saves
  FROM public.saved_products s
  JOIN public.products p ON p.id = s.product_id
  WHERE p.store_id = auth.uid()
  GROUP BY s.product_id;
$$;

REVOKE ALL ON FUNCTION public.get_my_listing_save_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_listing_save_counts() TO authenticated;

-- =====================================================
-- Verify:
--   - A signed-in user can insert/delete rows where user_id = their id, and
--     can't read, insert or delete anyone else's.
--   - Inserting the same (user_id, product_id) twice fails on the primary key
--     (the app upserts with ignoreDuplicates, so it's a no-op there).
--   - get_my_listing_save_counts() returns counts only for the caller's listings.
-- =====================================================
