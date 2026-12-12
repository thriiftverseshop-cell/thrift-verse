-- =====================================================
-- 081 — Department: who a listing is for (Men / Women / Kids / Unisex)
-- =====================================================
-- Buyers can narrow the app's Explore and the website's /shop to Men, Women
-- or Kids. Sellers say who the piece is for when they list it.
--
-- What it does:
--   1. categories.has_department: does this category ask for a department?
--      On for Clothing, Shoes, Accessories & Jewelry and Bags. The admin can
--      turn it on or off per category.
--   2. products.department: 'men' | 'women' | 'kids' | 'unisex', or NULL
--      (old listings, and categories that don't ask). The app makes it
--      required for NEW listings in a category that asks for it.
--   3. Backfill from the sub-categories that already say who they're for
--      (Men's Ethnic Wear, Saree & Lehenga, Kids' Clothing ...). Only blank
--      rows are filled, and only when 071's subcategory_id exists.
--
-- Filtering: "Men" shows men + unisex, "Women" shows women + unisex, "Kids"
-- shows kids only. That rule lives in the app and the website, not here.
--
-- Every statement stands on its own (the SQL editor may run them on different
-- connections). Safe to run twice. NOT applied — the user applies it.
-- =====================================================

-- =====================================================
-- 1. categories.has_department
-- =====================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'categories' AND column_name = 'has_department') THEN
    ALTER TABLE public.categories ADD COLUMN has_department boolean NOT NULL DEFAULT false;
    UPDATE public.categories SET has_department = TRUE
    WHERE name IN ('Clothing', 'Shoes', 'Accessories & Jewelry', 'Bags');
  END IF;
END $$;

COMMENT ON COLUMN public.categories.has_department IS
  'Listings in this category say who they are for: men, women, kids or unisex (products.department). 081.';

-- =====================================================
-- 2. products.department
-- =====================================================
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS department text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conname = 'products_department_check'
                   AND conrelid = 'public.products'::regclass) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_department_check
      CHECK (department IS NULL OR department IN ('men', 'women', 'kids', 'unisex'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_products_department ON public.products (department);

COMMENT ON COLUMN public.products.department IS
  'Who the piece is for: men, women, kids or unisex. NULL = not said (old listings, or a category without departments). 081.';

-- =====================================================
-- 3. Backfill from sub-categories that name who they're for
-- =====================================================
-- Dynamic SQL so this file still runs where 071 isn't applied yet. The
-- category_sync flag (071) keeps each product's updated_at as it was: this is
-- a system edit, not the seller's.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'subcategory_id') THEN
    PERFORM set_config('thriftverse.category_sync', 'on', TRUE);
    EXECUTE $sql$
      UPDATE public.products AS p
      SET department = CASE
            WHEN s.name ILIKE 'Kids%' THEN 'kids'
            WHEN s.name ILIKE 'Men''s%' THEN 'men'
            WHEN s.name IN ('Saree & Lehenga', 'Dresses & Skirts', 'Heels') THEN 'women'
          END
      FROM public.subcategories AS s
      WHERE p.subcategory_id = s.id
        AND p.department IS NULL
        AND (s.name ILIKE 'Kids%' OR s.name ILIKE 'Men''s%'
             OR s.name IN ('Saree & Lehenga', 'Dresses & Skirts', 'Heels'))
    $sql$;
    PERFORM set_config('thriftverse.category_sync', 'off', TRUE);
  END IF;
END $$;
