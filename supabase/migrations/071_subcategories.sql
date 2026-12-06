-- =====================================================
-- Migration 071: Sub-categories
-- =====================================================
-- What it does
--   1. New `subcategories` table: each row belongs to one category
--      (Clothing → Jackets & Coats). Everyone can read it; only the admin
--      panel (service role) writes it.
--   2. products.category_id (FK, backfilled from the category NAME) and
--      products.subcategory_id (FK, nullable — old listings stay blank).
--   3. A trigger keeps products.category (text) and products.category_id in
--      step, whichever one the client sent. Old app builds only send the text,
--      so they keep working. A sub-category that doesn't belong to the
--      product's category is quietly cleared, never an error.
--   4. Renaming a category in admin now renames it on every product too.
--   5. Seeds a starter list of sub-categories for the 13 live categories —
--      only for a category that has none yet, so re-runs and admin edits are
--      never overwritten.
--
-- Depends on: 013 + 014 (categories table and the 13 live categories),
-- the products table.
--
-- Safe to run twice. NOT applied — the user applies it.
-- =====================================================

-- =====================================================
-- 1. subcategories table
-- =====================================================

CREATE TABLE IF NOT EXISTS public.subcategories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    -- Optional line-icon name for the app/web; null = the category's icon.
    icon TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT subcategories_name_not_empty CHECK (btrim(name) <> ''),
    CONSTRAINT subcategories_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

-- One name and one slug per category ("Shirts" can live under Clothing and
-- under Sports, but not twice under Clothing).
CREATE UNIQUE INDEX IF NOT EXISTS subcategories_category_name_key
    ON public.subcategories (category_id, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS subcategories_category_slug_key
    ON public.subcategories (category_id, slug);
CREATE INDEX IF NOT EXISTS idx_subcategories_category_sort
    ON public.subcategories (category_id, is_active, sort_order);

DROP TRIGGER IF EXISTS set_subcategories_updated_at ON public.subcategories;
CREATE TRIGGER set_subcategories_updated_at
    BEFORE UPDATE ON public.subcategories
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Everyone reads every row (inactive ones too, so an old listing can still
-- show the name it was listed under). No write policies: the admin panel
-- writes with the service-role key, which bypasses RLS.
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view subcategories" ON public.subcategories;
CREATE POLICY "Anyone can view subcategories"
    ON public.subcategories
    FOR SELECT
    USING (TRUE);

GRANT SELECT ON public.subcategories TO anon, authenticated;

-- =====================================================
-- 2. products.category_id + products.subcategory_id
-- =====================================================
-- Deleting a category keeps its products (they keep the name as text), so the
-- link is just cleared. Deleting a sub-category clears it on products too; the
-- admin panel blocks that while products still use it.

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL;
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS subcategory_id UUID REFERENCES public.subcategories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory_id ON public.products (subcategory_id);

COMMENT ON COLUMN public.products.category_id IS
    'The category row. Kept in step with products.category (the name) by trg sync_product_category (071).';
COMMENT ON COLUMN public.products.subcategory_id IS
    'Optional sub-category; always one of category_id''s sub-categories (cleared otherwise). 071.';

-- =====================================================
-- 3. Keep category text <-> category_id in step
-- =====================================================
-- INSERT: category_id wins when sent; otherwise the text is looked up
--         (case-insensitive) and also tidied to the category's exact name.
-- UPDATE: whichever of the two changed wins (category_id if both did).
-- A sub-category from another category (or one that doesn't exist) is set to
-- NULL instead of raising, so no client ever fails on it.
--
-- When thriftverse.category_sync = 'on' (the backfill below and the rename
-- trigger) the product's updated_at is left alone: those are system edits,
-- not the seller's. The trigger is named zz_… so it runs after every other
-- BEFORE trigger on products (they fire in name order), including
-- set_updated_at.

CREATE OR REPLACE FUNCTION public.sync_product_category()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_name TEXT;
    v_id UUID;
    v_by_text BOOLEAN := FALSE;
BEGIN
    IF NEW.category_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id) THEN
        SELECT c.name INTO v_name FROM public.categories c WHERE c.id = NEW.category_id;
        IF v_name IS NOT NULL THEN
            NEW.category := v_name;
        END IF;
    ELSIF TG_OP = 'INSERT' THEN
        v_by_text := NEW.category IS NOT NULL;
    ELSIF NEW.category IS DISTINCT FROM OLD.category THEN
        v_by_text := TRUE;
    END IF;

    IF v_by_text THEN
        v_id := NULL;
        v_name := NULL;
        SELECT c.id, c.name INTO v_id, v_name
        FROM public.categories c
        WHERE lower(c.name) = lower(btrim(NEW.category))
        ORDER BY (c.name = NEW.category) DESC, c.is_active DESC
        LIMIT 1;
        NEW.category_id := v_id;
        IF v_name IS NOT NULL THEN
            NEW.category := v_name;
        END IF;
    END IF;

    IF NEW.subcategory_id IS NOT NULL AND (
        NEW.category_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM public.subcategories s
            WHERE s.id = NEW.subcategory_id AND s.category_id = NEW.category_id
        )
    ) THEN
        NEW.subcategory_id := NULL;
    END IF;

    IF TG_OP = 'UPDATE' AND current_setting('thriftverse.category_sync', TRUE) = 'on' THEN
        NEW.updated_at := OLD.updated_at;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zz_sync_product_category ON public.products;
CREATE TRIGGER zz_sync_product_category
    BEFORE INSERT OR UPDATE ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_product_category();

-- =====================================================
-- 4. Category rename → every product's category text
-- =====================================================

CREATE OR REPLACE FUNCTION public.propagate_category_rename()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM set_config('thriftverse.category_sync', 'on', TRUE);
    UPDATE public.products
    SET category = NEW.name
    WHERE category_id = NEW.id
      AND category IS DISTINCT FROM NEW.name;
    PERFORM set_config('thriftverse.category_sync', 'off', TRUE);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_propagate_category_rename ON public.categories;
CREATE TRIGGER trg_propagate_category_rename
    AFTER UPDATE OF name ON public.categories
    FOR EACH ROW
    WHEN (OLD.name IS DISTINCT FROM NEW.name)
    EXECUTE FUNCTION public.propagate_category_rename();

-- =====================================================
-- 5. Backfill products.category_id from the name
-- =====================================================
-- Only rows still missing it, so a re-run touches nothing. Old names that were
-- retired in 014 ('Accessories', 'Jewelry', 'Home & Decor') point at their
-- own (inactive) category rows — the listing's category is not changed.

SELECT set_config('thriftverse.category_sync', 'on', FALSE);

UPDATE public.products p
SET category_id = (
    SELECT c.id
    FROM public.categories c
    WHERE lower(c.name) = lower(btrim(p.category))
    ORDER BY (c.name = p.category) DESC, c.is_active DESC
    LIMIT 1
)
WHERE p.category_id IS NULL
  AND EXISTS (
    SELECT 1 FROM public.categories c WHERE lower(c.name) = lower(btrim(p.category))
  );

SELECT set_config('thriftverse.category_sync', 'off', FALSE);

-- =====================================================
-- 6. Starter sub-categories
-- =====================================================
-- Seeded only into a live category that has no sub-categories yet. Each list
-- ends with a catch-all so a seller is never stuck when the sub-category is
-- required. The admin panel can rename, reorder, hide or delete any of them.

INSERT INTO public.subcategories (category_id, name, slug, sort_order)
SELECT c.id,
       s.name,
       btrim(regexp_replace(lower(s.name), '[^a-z0-9]+', '-', 'g'), '-'),
       s.ord
FROM (VALUES
    ('Clothing', 'Jackets & Coats', 0),
    ('Clothing', 'Sweaters & Hoodies', 1),
    ('Clothing', 'T-shirts & Tops', 2),
    ('Clothing', 'Shirts', 3),
    ('Clothing', 'Jeans & Pants', 4),
    ('Clothing', 'Dresses & Skirts', 5),
    ('Clothing', 'Kurta & Suruwal', 6),
    ('Clothing', 'Saree & Lehenga', 7),
    ('Clothing', 'Kids'' Clothing', 8),
    ('Clothing', 'Other clothing', 9),

    ('Shoes', 'Sneakers', 0),
    ('Shoes', 'Boots', 1),
    ('Shoes', 'Sports Shoes', 2),
    ('Shoes', 'Formal Shoes', 3),
    ('Shoes', 'Heels', 4),
    ('Shoes', 'Sandals & Chappals', 5),
    ('Shoes', 'Kids'' Shoes', 6),
    ('Shoes', 'Other shoes', 7),

    ('Accessories & Jewelry', 'Watches', 0),
    ('Accessories & Jewelry', 'Necklaces & Pendants', 1),
    ('Accessories & Jewelry', 'Earrings', 2),
    ('Accessories & Jewelry', 'Rings & Bracelets', 3),
    ('Accessories & Jewelry', 'Sunglasses & Eyewear', 4),
    ('Accessories & Jewelry', 'Belts & Wallets', 5),
    ('Accessories & Jewelry', 'Hats & Caps', 6),
    ('Accessories & Jewelry', 'Scarves & Shawls', 7),
    ('Accessories & Jewelry', 'Hair Accessories', 8),
    ('Accessories & Jewelry', 'Other accessories', 9),

    ('Bags', 'Handbags', 0),
    ('Bags', 'Backpacks', 1),
    ('Bags', 'Tote Bags', 2),
    ('Bags', 'Shoulder & Crossbody', 3),
    ('Bags', 'Clutches & Purses', 4),
    ('Bags', 'Laptop Bags', 5),
    ('Bags', 'Travel & Luggage', 6),
    ('Bags', 'Other bags', 7),

    ('Electronics', 'Phones & Tablets', 0),
    ('Electronics', 'Laptops & Computers', 1),
    ('Electronics', 'Headphones & Earbuds', 2),
    ('Electronics', 'Speakers & Audio', 3),
    ('Electronics', 'Cameras', 4),
    ('Electronics', 'Smartwatches', 5),
    ('Electronics', 'Gaming', 6),
    ('Electronics', 'TV & Home Appliances', 7),
    ('Electronics', 'Chargers & Accessories', 8),
    ('Electronics', 'Other electronics', 9),

    ('Furniture', 'Sofas & Chairs', 0),
    ('Furniture', 'Tables & Desks', 1),
    ('Furniture', 'Beds & Mattresses', 2),
    ('Furniture', 'Wardrobes & Cabinets', 3),
    ('Furniture', 'Shelves & Racks', 4),
    ('Furniture', 'Office Furniture', 5),
    ('Furniture', 'Other furniture', 6),

    ('Books', 'Fiction', 0),
    ('Books', 'Non-fiction', 1),
    ('Books', 'Nepali Books', 2),
    ('Books', 'Textbooks', 3),
    ('Books', 'Exam Prep', 4),
    ('Books', 'Children''s Books', 5),
    ('Books', 'Comics & Manga', 6),
    ('Books', 'Other books', 7),

    ('Toys', 'Soft Toys', 0),
    ('Toys', 'Dolls & Action Figures', 1),
    ('Toys', 'Board Games & Puzzles', 2),
    ('Toys', 'Building Blocks', 3),
    ('Toys', 'Educational Toys', 4),
    ('Toys', 'Remote Control Toys', 5),
    ('Toys', 'Baby Toys', 6),
    ('Toys', 'Collectibles', 7),
    ('Toys', 'Other toys', 8),

    ('Sports', 'Football', 0),
    ('Sports', 'Cricket', 1),
    ('Sports', 'Badminton & Tennis', 2),
    ('Sports', 'Basketball & Volleyball', 3),
    ('Sports', 'Gym & Fitness', 4),
    ('Sports', 'Cycling', 5),
    ('Sports', 'Trekking & Camping', 6),
    ('Sports', 'Sportswear', 7),
    ('Sports', 'Other sports', 8),

    ('Home & Garden', 'Home Decor', 0),
    ('Home & Garden', 'Kitchen & Dining', 1),
    ('Home & Garden', 'Bedding & Curtains', 2),
    ('Home & Garden', 'Lighting', 3),
    ('Home & Garden', 'Carpets & Rugs', 4),
    ('Home & Garden', 'Handicrafts & Art', 5),
    ('Home & Garden', 'Plants & Gardening', 6),
    ('Home & Garden', 'Storage & Organisers', 7),
    ('Home & Garden', 'Other home items', 8),

    ('Beauty & Health', 'Skincare', 0),
    ('Beauty & Health', 'Makeup', 1),
    ('Beauty & Health', 'Haircare', 2),
    ('Beauty & Health', 'Fragrances', 3),
    ('Beauty & Health', 'Bath & Body', 4),
    ('Beauty & Health', 'Men''s Grooming', 5),
    ('Beauty & Health', 'Beauty Tools', 6),
    ('Beauty & Health', 'Health & Wellness', 7),
    ('Beauty & Health', 'Other beauty', 8),

    ('Automotive', 'Helmets & Riding Gear', 0),
    ('Automotive', 'Bike & Scooter Parts', 1),
    ('Automotive', 'Bike Accessories', 2),
    ('Automotive', 'Car Parts', 3),
    ('Automotive', 'Car Accessories', 4),
    ('Automotive', 'Tyres & Wheels', 5),
    ('Automotive', 'Tools & Equipment', 6),
    ('Automotive', 'Other automotive', 7),

    ('Other', 'Musical Instruments', 0),
    ('Other', 'Art & Collectibles', 1),
    ('Other', 'Stationery & Office', 2),
    ('Other', 'Baby Gear', 3),
    ('Other', 'Pet Supplies', 4),
    ('Other', 'Something else', 5)
) AS s(category_name, name, ord)
JOIN public.categories c ON c.name = s.category_name AND c.is_active
WHERE NOT EXISTS (
    SELECT 1 FROM public.subcategories existing WHERE existing.category_id = c.id
)
ON CONFLICT DO NOTHING;

-- =====================================================
-- Verify after applying:
--   SELECT c.name, count(s.*) FROM categories c
--     LEFT JOIN subcategories s ON s.category_id = c.id GROUP BY 1 ORDER BY 1;
--   SELECT count(*) FROM products WHERE category_id IS NULL;  -- names with no category row
-- =====================================================
