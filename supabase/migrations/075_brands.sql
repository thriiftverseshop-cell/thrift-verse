-- =====================================================
-- 075 — Brands, "Is it original?" and seller suggestions
-- =====================================================
-- Sellers pick a brand from a list per sub-category (or "Unbranded / Local",
-- or type one under "Other"), say whether it's original, and can suggest a
-- missing sub-category. A typed brand / sub-category shows on the seller's
-- own listing straight away; it joins the public lists and filters only
-- after an admin approves it. Copies of branded items are not allowed, so
-- authenticity has exactly three values: original, unbranded, not_sure.
--
-- What it does:
--   1. subcategories: status (approved / pending / rejected), suggested_by,
--      merged_into_id. Pending or rejected is always hidden (is_active false).
--      The unique name / slug per category now ignores rejected rows. Read
--      rule: approved rows (hidden ones too, as before) + your own pending.
--   2. categories.brand_required (on for Clothing, Shoes, Bags, Accessories
--      & Jewelry, Electronics, Beauty & Health, Sports, Toys, Automotive —
--      only when the column is first added, so admin changes survive a re-run).
--   3. New tables brands + brand_subcategories (the pick-list and its order
--      per sub-category). Everyone reads approved + shown brands; a seller
--      also reads their own pending suggestions. Writes: service role / RPCs.
--   4. products: brand_id, brand_name (display copy kept by trigger),
--      authenticity, subcategory_name (display copy kept by trigger, so a
--      pending sub-category's name shows to everyone). Old app builds send
--      none of these and keep working; the trigger never raises.
--   5. Renames, merges and rejections flow to products by trigger.
--   6. RPCs for clients: suggest_brand, suggest_subcategory,
--      get_brand_options, search_brands, get_brand_counts.
--      Service role only: approve_brand, merge_brand, reject_brand,
--      approve_subcategory, merge_subcategory, reject_subcategory,
--      _backfill_product_brands (called by 076 after it seeds the brands).
--   7. categories.fields: the free-text brand questions go (the picker asks
--      now): "brand" removed; brand_model → model, toy_name_brand → toy_name,
--      product_name_brand → product_name, brand_type → product_type. Old
--      answers in products.details are left alone.
--
-- If 071 is ever re-run after this file, re-run this file too: 071 puts back
-- its "everyone reads every sub-category" policy.
--
-- Depends on: 013 + 014 (categories), 050 (profiles.listing_visible),
-- 071 (subcategories, products.category_id / subcategory_id).
-- Safe to run twice. NOT applied — the user applies it.
-- =====================================================

-- Stop early, with a plain message, if an earlier migration hasn't run yet.
DO $guard$
BEGIN
  IF to_regclass('public.subcategories') IS NULL THEN
    RAISE EXCEPTION 'Run 071_subcategories.sql before 075.';
  END IF;
END
$guard$;

-- =====================================================
-- 0. Slug helpers
-- =====================================================
-- "H&M" → "h-m", "Levi's" → "levi-s". The same rule 071 used for its seed.
CREATE OR REPLACE FUNCTION public._brand_slugify(p_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT btrim(regexp_replace(lower(coalesce(p_text, '')), '[^a-z0-9]+', '-', 'g'), '-');
$$;

-- The slug, or slug-2, slug-3 … when another live (not rejected) brand has it.
CREATE OR REPLACE FUNCTION public._free_brand_slug(p_base text, p_exclude uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_slug text := p_base;
  i int := 1;
BEGIN
  WHILE EXISTS (
    SELECT 1 FROM public.brands b
    WHERE b.slug = v_slug AND b.status <> 'rejected' AND b.id IS DISTINCT FROM p_exclude
  ) LOOP
    i := i + 1;
    v_slug := p_base || '-' || i;
  END LOOP;
  RETURN v_slug;
END;
$$;

-- =====================================================
-- 1. subcategories: status, suggested_by, merged_into_id
-- =====================================================
ALTER TABLE public.subcategories
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'approved'
    CONSTRAINT subcategories_status_check CHECK (status IN ('approved', 'pending', 'rejected'));
ALTER TABLE public.subcategories
  ADD COLUMN IF NOT EXISTS suggested_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.subcategories
  ADD COLUMN IF NOT EXISTS merged_into_id uuid REFERENCES public.subcategories(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.subcategories.status IS
  'approved (admin-made or approved suggestion), pending (a seller suggested it), rejected (refused or merged). Pending/rejected are always is_active = false. 075.';
COMMENT ON COLUMN public.subcategories.merged_into_id IS
  'Set when an admin merged this suggestion into another sub-category of the same category. 075.';

-- Pending / rejected ⇒ hidden. The trigger fixes it quietly; the CHECK is the backstop.
CREATE OR REPLACE FUNCTION public.subcategories_status_rules()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status <> 'approved' THEN
    NEW.is_active := FALSE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS subcategories_status_rules ON public.subcategories;
CREATE TRIGGER subcategories_status_rules
  BEFORE INSERT OR UPDATE ON public.subcategories
  FOR EACH ROW
  EXECUTE FUNCTION public.subcategories_status_rules();

ALTER TABLE public.subcategories DROP CONSTRAINT IF EXISTS subcategories_pending_hidden;
ALTER TABLE public.subcategories
  ADD CONSTRAINT subcategories_pending_hidden CHECK (status = 'approved' OR NOT is_active);

-- 071's unique name / slug per category, now ignoring rejected rows (so a
-- refused "Nkie" doesn't block anything). Rebuilt only while still the old shape.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public'
             AND indexname = 'subcategories_category_name_key' AND indexdef NOT LIKE '%WHERE%') THEN
    DROP INDEX public.subcategories_category_name_key;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public'
             AND indexname = 'subcategories_category_slug_key' AND indexdef NOT LIKE '%WHERE%') THEN
    DROP INDEX public.subcategories_category_slug_key;
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS subcategories_category_name_key
  ON public.subcategories (category_id, lower(name)) WHERE status <> 'rejected';
CREATE UNIQUE INDEX IF NOT EXISTS subcategories_category_slug_key
  ON public.subcategories (category_id, slug) WHERE status <> 'rejected';
CREATE INDEX IF NOT EXISTS idx_subcategories_suggested_by
  ON public.subcategories (suggested_by, created_at) WHERE suggested_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_subcategories_status
  ON public.subcategories (status) WHERE status <> 'approved';

CREATE OR REPLACE FUNCTION public._free_subcategory_slug(p_category_id uuid, p_base text, p_exclude uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_slug text := p_base;
  i int := 1;
BEGIN
  WHILE EXISTS (
    SELECT 1 FROM public.subcategories s
    WHERE s.category_id = p_category_id AND s.slug = v_slug
      AND s.status <> 'rejected' AND s.id IS DISTINCT FROM p_exclude
  ) LOOP
    i := i + 1;
    v_slug := p_base || '-' || i;
  END LOOP;
  RETURN v_slug;
END;
$$;

-- Read rule: approved rows (hidden approved ones too, as before — an old
-- listing can still name its own) plus the signed-in seller's own pending.
DROP POLICY IF EXISTS "Anyone can view subcategories" ON public.subcategories;
DROP POLICY IF EXISTS "Anyone can view approved subcategories" ON public.subcategories;
CREATE POLICY "Anyone can view approved subcategories"
  ON public.subcategories
  FOR SELECT
  USING (status = 'approved' OR (status = 'pending' AND suggested_by = auth.uid()));

-- =====================================================
-- 2. categories.brand_required
-- =====================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'categories' AND column_name = 'brand_required') THEN
    ALTER TABLE public.categories ADD COLUMN brand_required boolean NOT NULL DEFAULT false;
    UPDATE public.categories SET brand_required = TRUE
    WHERE name IN ('Clothing', 'Shoes', 'Bags', 'Accessories & Jewelry', 'Electronics',
                   'Beauty & Health', 'Sports', 'Toys', 'Automotive');
  END IF;
END $$;

COMMENT ON COLUMN public.categories.brand_required IS
  'Sellers must pick a brand (or "Unbranded / Local") for this category. 075.';

-- =====================================================
-- 3. brands + brand_subcategories
-- =====================================================
CREATE TABLE IF NOT EXISTS public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL,
  status text NOT NULL DEFAULT 'approved',
  is_active boolean NOT NULL DEFAULT true,
  suggested_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- The sub-category the seller was listing in when they suggested it, so the
  -- admin can tick it on approval. Never linked automatically.
  suggested_subcategory_id uuid REFERENCES public.subcategories(id) ON DELETE SET NULL,
  merged_into_id uuid REFERENCES public.brands(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT brands_name_length CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 40),
  CONSTRAINT brands_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT brands_status_check CHECK (status IN ('approved', 'pending', 'rejected')),
  CONSTRAINT brands_pending_hidden CHECK (status = 'approved' OR NOT is_active)
);

CREATE UNIQUE INDEX IF NOT EXISTS brands_name_key ON public.brands (lower(name)) WHERE status <> 'rejected';
CREATE UNIQUE INDEX IF NOT EXISTS brands_slug_key ON public.brands (slug) WHERE status <> 'rejected';
CREATE INDEX IF NOT EXISTS idx_brands_status ON public.brands (status, is_active);
CREATE INDEX IF NOT EXISTS idx_brands_suggested_by
  ON public.brands (suggested_by, created_at) WHERE suggested_by IS NOT NULL;

COMMENT ON TABLE public.brands IS
  'Brands sellers pick from. status pending = a seller typed it under "Other" (only they see it until an admin approves). 075.';

-- Tidy the name, fill a missing slug, keep pending / rejected hidden. A rename
-- also renames an auto-made slug (one an admin never set by hand).
CREATE OR REPLACE FUNCTION public.brands_before_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.name := btrim(regexp_replace(NEW.name, '\s+', ' ', 'g'));
  IF NEW.status <> 'approved' THEN
    NEW.is_active := FALSE;
  END IF;
  IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
    NEW.slug := public._free_brand_slug(public._brand_slugify(NEW.name), NEW.id);
  ELSIF TG_OP = 'UPDATE' AND NEW.name IS DISTINCT FROM OLD.name AND NEW.slug = OLD.slug
        AND OLD.slug ~ ('^' || public._brand_slugify(OLD.name) || '(-[0-9]+)?$') THEN
    NEW.slug := public._free_brand_slug(public._brand_slugify(NEW.name), NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS brands_before_write ON public.brands;
CREATE TRIGGER brands_before_write
  BEFORE INSERT OR UPDATE ON public.brands
  FOR EACH ROW
  EXECUTE FUNCTION public.brands_before_write();

DROP TRIGGER IF EXISTS set_brands_updated_at ON public.brands;
CREATE TRIGGER set_brands_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.brand_subcategories (
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  subcategory_id uuid NOT NULL REFERENCES public.subcategories(id) ON DELETE CASCADE,
  sort_order int NOT NULL DEFAULT 0,
  PRIMARY KEY (brand_id, subcategory_id)
);
CREATE INDEX IF NOT EXISTS idx_brand_subcategories_sub
  ON public.brand_subcategories (subcategory_id, sort_order);

ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_subcategories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view approved brands" ON public.brands;
CREATE POLICY "Anyone can view approved brands"
  ON public.brands
  FOR SELECT
  USING ((status = 'approved' AND is_active) OR (status = 'pending' AND suggested_by = auth.uid()));

DROP POLICY IF EXISTS "Anyone can view approved brand links" ON public.brand_subcategories;
CREATE POLICY "Anyone can view approved brand links"
  ON public.brand_subcategories
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.brands b
    WHERE b.id = brand_subcategories.brand_id
      AND ((b.status = 'approved' AND b.is_active) OR (b.status = 'pending' AND b.suggested_by = auth.uid()))
  ));

-- Clients read only; the admin panel writes with the service role.
REVOKE ALL ON public.brands, public.brand_subcategories FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.brands, public.brand_subcategories TO anon, authenticated;
GRANT ALL ON public.brands, public.brand_subcategories TO service_role;

-- =====================================================
-- 4. products: brand_id, brand_name, authenticity, subcategory_name
-- =====================================================
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL;
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS brand_name text;
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS authenticity text
    CONSTRAINT products_authenticity_check CHECK (authenticity IN ('original', 'unbranded', 'not_sure'));
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS subcategory_name text;

CREATE INDEX IF NOT EXISTS idx_products_brand_id ON public.products (brand_id);

COMMENT ON COLUMN public.products.brand_id IS 'The brand picked by the seller (may still be pending). 075.';
COMMENT ON COLUMN public.products.brand_name IS 'Display copy of brands.name, kept by trigger. Clients never write it. 075.';
COMMENT ON COLUMN public.products.authenticity IS
  'original | unbranded | not_sure. NULL = unknown (older listings). Copies are not allowed. 075.';
COMMENT ON COLUMN public.products.subcategory_name IS 'Display copy of subcategories.name, kept by trigger. 075.';

-- Runs after every other BEFORE trigger on products (zzz_ > zz_sync_product_category
-- > set_updated_at), so it sees the sub-category 071 already checked. Never raises:
--   * a brand that doesn't exist → no brand; a rejected / merged one → the
--     brand it was merged into (or none);
--   * brand set ⇒ authenticity original / not_sure ('not_sure' when none was
--     given for a newly picked brand, or when 'unbranded' came with a brand);
--   * 'unbranded' picked on an edit that kept the old brand ⇒ the brand goes;
--   * no brand ⇒ authenticity NULL or 'unbranded';
--   * brand_name / subcategory_name always copy the rows' names.
-- When thriftverse.brand_sync = 'on' (renames, merges, rejections, backfill)
-- the product's updated_at is left alone and a NULL authenticity stays NULL.
CREATE OR REPLACE FUNCTION public.sync_product_brand()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sys boolean := coalesce(current_setting('thriftverse.brand_sync', TRUE), '') = 'on';
  v_name text;
  v_status text;
  v_into uuid;
  v_cat uuid;
  v_hops int := 0;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.authenticity = 'unbranded' AND NEW.brand_id IS NOT NULL
     AND NEW.brand_id IS NOT DISTINCT FROM OLD.brand_id
     AND NEW.authenticity IS DISTINCT FROM OLD.authenticity THEN
    NEW.brand_id := NULL;
  END IF;

  WHILE NEW.brand_id IS NOT NULL LOOP
    SELECT b.name, b.status, b.merged_into_id INTO v_name, v_status, v_into
    FROM public.brands b WHERE b.id = NEW.brand_id;
    IF NOT FOUND THEN
      NEW.brand_id := NULL;
    ELSIF v_status = 'rejected' THEN
      v_hops := v_hops + 1;
      NEW.brand_id := CASE WHEN v_hops > 5 THEN NULL ELSE v_into END;
    ELSE
      EXIT;
    END IF;
  END LOOP;

  IF NEW.brand_id IS NULL THEN
    NEW.brand_name := NULL;
    IF NEW.authenticity IN ('original', 'not_sure') THEN
      NEW.authenticity := NULL;
    END IF;
  ELSE
    NEW.brand_name := v_name;
    IF NEW.authenticity = 'unbranded' THEN
      NEW.authenticity := 'not_sure';
    ELSIF NEW.authenticity IS NULL AND NOT v_sys
          AND (TG_OP = 'INSERT' OR NEW.brand_id IS DISTINCT FROM OLD.brand_id) THEN
      NEW.authenticity := 'not_sure';
    END IF;
  END IF;

  v_hops := 0;
  v_name := NULL;
  WHILE NEW.subcategory_id IS NOT NULL LOOP
    SELECT s.name, s.status, s.merged_into_id, s.category_id INTO v_name, v_status, v_into, v_cat
    FROM public.subcategories s WHERE s.id = NEW.subcategory_id;
    IF NOT FOUND OR v_cat IS DISTINCT FROM NEW.category_id THEN
      NEW.subcategory_id := NULL;
    ELSIF v_status = 'rejected' THEN
      v_hops := v_hops + 1;
      NEW.subcategory_id := CASE WHEN v_hops > 5 THEN NULL ELSE v_into END;
    ELSE
      EXIT;
    END IF;
  END LOOP;
  NEW.subcategory_name := CASE WHEN NEW.subcategory_id IS NULL THEN NULL ELSE v_name END;

  IF TG_OP = 'UPDATE' AND v_sys THEN
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zzz_sync_product_brand ON public.products;
CREATE TRIGGER zzz_sync_product_brand
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_product_brand();

-- =====================================================
-- 5. Renames / merges / rejections flow to products
-- =====================================================
CREATE OR REPLACE FUNCTION public.brands_after_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev text := current_setting('thriftverse.brand_sync', TRUE);
BEGIN
  PERFORM set_config('thriftverse.brand_sync', 'on', TRUE);
  IF NEW.status = 'rejected' THEN
    -- Listings move to the brand it was merged into, or lose the brand.
    UPDATE public.products SET brand_id = NEW.merged_into_id WHERE brand_id = NEW.id;
    -- Anything merged into this one follows it on.
    IF NEW.merged_into_id IS NOT NULL THEN
      UPDATE public.brands SET merged_into_id = NEW.merged_into_id
      WHERE merged_into_id = NEW.id AND id <> NEW.merged_into_id;
    END IF;
  ELSIF NEW.name IS DISTINCT FROM OLD.name THEN
    UPDATE public.products SET brand_name = NEW.name
    WHERE brand_id = NEW.id AND brand_name IS DISTINCT FROM NEW.name;
  END IF;
  PERFORM set_config('thriftverse.brand_sync', coalesce(v_prev, 'off'), TRUE);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS brands_after_write ON public.brands;
CREATE TRIGGER brands_after_write
  AFTER UPDATE OF name, status, merged_into_id ON public.brands
  FOR EACH ROW
  WHEN (NEW.status = 'rejected' OR OLD.name IS DISTINCT FROM NEW.name)
  EXECUTE FUNCTION public.brands_after_write();

CREATE OR REPLACE FUNCTION public.subcategories_after_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev text := current_setting('thriftverse.brand_sync', TRUE);
BEGIN
  PERFORM set_config('thriftverse.brand_sync', 'on', TRUE);
  IF NEW.status = 'rejected' THEN
    UPDATE public.products SET subcategory_id = NEW.merged_into_id WHERE subcategory_id = NEW.id;
    IF NEW.merged_into_id IS NOT NULL THEN
      UPDATE public.subcategories SET merged_into_id = NEW.merged_into_id
      WHERE merged_into_id = NEW.id AND id <> NEW.merged_into_id;
    END IF;
  ELSIF NEW.name IS DISTINCT FROM OLD.name THEN
    UPDATE public.products SET subcategory_name = NEW.name
    WHERE subcategory_id = NEW.id AND subcategory_name IS DISTINCT FROM NEW.name;
  END IF;
  PERFORM set_config('thriftverse.brand_sync', coalesce(v_prev, 'off'), TRUE);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS subcategories_after_write ON public.subcategories;
CREATE TRIGGER subcategories_after_write
  AFTER UPDATE OF name, status, merged_into_id ON public.subcategories
  FOR EACH ROW
  WHEN (NEW.status = 'rejected' OR OLD.name IS DISTINCT FROM NEW.name)
  EXECUTE FUNCTION public.subcategories_after_write();

-- Fill subcategory_name on listings that already have a sub-category (system
-- edit: updated_at untouched). Only rows that differ, so a re-run does nothing.
SELECT set_config('thriftverse.brand_sync', 'on', FALSE);
UPDATE public.products p
SET subcategory_name = s.name
FROM public.subcategories s
WHERE s.id = p.subcategory_id
  AND p.subcategory_name IS DISTINCT FROM s.name;
SELECT set_config('thriftverse.brand_sync', 'off', FALSE);

-- =====================================================
-- 6. RPCs
-- =====================================================

-- A seller types a brand under "Other". Returns the brand to put on the
-- listing: an existing approved / pending one with the same name, the brand a
-- refused typo was merged into, or a new pending suggestion.
CREATE OR REPLACE FUNCTION public.suggest_brand(p_name text, p_subcategory_id uuid)
RETURNS TABLE(id uuid, name text, status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_uid uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_row public.brands;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to suggest a brand.';
  END IF;
  IF char_length(v_name) NOT BETWEEN 2 AND 40 THEN
    RAISE EXCEPTION 'Brand names need 2 to 40 characters.';
  END IF;
  IF v_name !~ '^[A-Za-z0-9 &''.+-]+$' OR v_name !~ '[A-Za-z0-9]' THEN
    RAISE EXCEPTION 'Brand names can use letters, numbers, spaces and & '' . - + only.';
  END IF;

  -- One suggestion of a name at a time, and an exact count per seller.
  PERFORM pg_advisory_xact_lock(hashtextextended('brand-name:' || lower(v_name), 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('brand-suggest:' || v_uid::text, 0));

  SELECT * INTO v_row FROM public.brands b
  WHERE lower(b.name) = lower(v_name) AND b.status <> 'rejected'
  LIMIT 1;
  IF NOT FOUND THEN
    -- A refused typo that was merged ("Nkie" → Nike) answers with the real one.
    SELECT t.* INTO v_row
    FROM public.brands r JOIN public.brands t ON t.id = r.merged_into_id
    WHERE lower(r.name) = lower(v_name) AND r.status = 'rejected' AND t.status <> 'rejected'
    ORDER BY r.updated_at DESC
    LIMIT 1;
  END IF;
  IF FOUND THEN
    RETURN QUERY SELECT v_row.id, v_row.name, v_row.status;
    RETURN;
  END IF;

  IF (SELECT count(*) FROM public.brands b
      WHERE b.suggested_by = v_uid AND b.created_at > now() - interval '24 hours') >= 20 THEN
    RAISE EXCEPTION 'You have suggested a lot of brands today. Please try again tomorrow.';
  END IF;

  INSERT INTO public.brands (name, slug, status, is_active, suggested_by, suggested_subcategory_id)
  VALUES (v_name, NULL, 'pending', FALSE, v_uid,
          (SELECT s.id FROM public.subcategories s WHERE s.id = p_subcategory_id))
  RETURNING * INTO v_row;

  RETURN QUERY SELECT v_row.id, v_row.name, v_row.status;
END;
$$;

-- A seller suggests a missing sub-category of a category.
CREATE OR REPLACE FUNCTION public.suggest_subcategory(p_category_id uuid, p_name text)
RETURNS TABLE(id uuid, name text, status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_uid uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_row public.subcategories;
  v_sort int;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to suggest a sub-category.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.id = p_category_id AND c.is_active) THEN
    RAISE EXCEPTION 'Please pick a category first.';
  END IF;
  IF char_length(v_name) NOT BETWEEN 2 AND 30 THEN
    RAISE EXCEPTION 'Sub-category names need 2 to 30 characters.';
  END IF;
  IF v_name !~ '^[A-Za-z0-9 &''.+-]+$' OR v_name !~ '[A-Za-z0-9]' THEN
    RAISE EXCEPTION 'Sub-category names can use letters, numbers, spaces and & '' . - + only.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('sub-name:' || p_category_id::text || lower(v_name), 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('sub-suggest:' || v_uid::text, 0));

  SELECT * INTO v_row FROM public.subcategories s
  WHERE s.category_id = p_category_id AND lower(s.name) = lower(v_name) AND s.status <> 'rejected'
  LIMIT 1;
  IF NOT FOUND THEN
    SELECT t.* INTO v_row
    FROM public.subcategories r JOIN public.subcategories t ON t.id = r.merged_into_id
    WHERE r.category_id = p_category_id AND lower(r.name) = lower(v_name)
      AND r.status = 'rejected' AND t.status <> 'rejected'
    ORDER BY r.updated_at DESC
    LIMIT 1;
  END IF;
  IF FOUND THEN
    RETURN QUERY SELECT v_row.id, v_row.name, v_row.status;
    RETURN;
  END IF;

  IF (SELECT count(*) FROM public.subcategories s
      WHERE s.suggested_by = v_uid AND s.created_at > now() - interval '24 hours') >= 10 THEN
    RAISE EXCEPTION 'You have suggested a lot of sub-categories today. Please try again tomorrow.';
  END IF;

  SELECT coalesce(max(s.sort_order), -1) + 1 INTO v_sort
  FROM public.subcategories s WHERE s.category_id = p_category_id;

  INSERT INTO public.subcategories (category_id, name, slug, sort_order, is_active, status, suggested_by)
  VALUES (p_category_id, v_name,
          public._free_subcategory_slug(p_category_id, public._brand_slugify(v_name), NULL),
          v_sort, FALSE, 'pending', v_uid)
  RETURNING * INTO v_row;

  RETURN QUERY SELECT v_row.id, v_row.name, v_row.status;
END;
$$;

-- The pick-list of one sub-category, in the admin's order. Empty for NULL / none.
CREATE OR REPLACE FUNCTION public.get_brand_options(p_subcategory_id uuid)
RETURNS TABLE(id uuid, name text, slug text, sort_order int)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.id, b.name, b.slug, bs.sort_order
  FROM public.brand_subcategories bs
  JOIN public.brands b ON b.id = bs.brand_id
  WHERE bs.subcategory_id = p_subcategory_id
    AND b.status = 'approved' AND b.is_active
  ORDER BY bs.sort_order, lower(b.name);
$$;

-- "Search all brands": names containing the text (also ignoring punctuation,
-- so "levis" finds "Levi's"), names starting with it first. A blank query
-- lists brands A–Z. p_limit is held to 1–100.
CREATE OR REPLACE FUNCTION public.search_brands(p_query text, p_limit int DEFAULT 20)
RETURNS TABLE(id uuid, name text, slug text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH q AS (
    SELECT lower(btrim(regexp_replace(coalesce(p_query, ''), '\s+', ' ', 'g'))) AS t,
           replace(public._brand_slugify(p_query), '-', '') AS bare
  )
  SELECT b.id, b.name, b.slug
  FROM public.brands b, q
  WHERE b.status = 'approved' AND b.is_active
    AND (q.t = ''
         OR strpos(lower(b.name), q.t) > 0
         OR (q.bare <> '' AND strpos(replace(b.slug, '-', ''), q.bare) > 0))
  ORDER BY (q.t <> '' AND left(lower(b.name), char_length(q.t)) = q.t) DESC, lower(b.name)
  LIMIT greatest(1, least(coalesce(p_limit, 20), 100));
$$;

-- Brands of live listings buyers can see (the Explore query's rules: shown,
-- verified, available, in stock, seller visible — 050), in a category (NULL =
-- all) and optionally one sub-category. Approved, shown brands only.
CREATE OR REPLACE FUNCTION public.get_brand_counts(p_category text, p_subcategory_id uuid DEFAULT NULL)
RETURNS TABLE(brand_id uuid, name text, slug text, product_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.id, b.name, b.slug, count(*)::bigint
  FROM public.products p
  JOIN public.profiles s ON s.id = p.store_id
  JOIN public.brands b ON b.id = p.brand_id
  WHERE p.is_active = TRUE
    AND p.verification_status::text = 'verified'
    AND p.status::text = 'available'
    AND p.availability_count > 0
    AND s.listing_visible
    AND (nullif(btrim(p_category), '') IS NULL OR p.category = p_category)
    AND (p_subcategory_id IS NULL OR p.subcategory_id = p_subcategory_id)
    AND b.status = 'approved' AND b.is_active
  GROUP BY b.id, b.name, b.slug
  ORDER BY count(*) DESC, lower(b.name);
$$;

-- ---------- Admin (service role) ----------

-- Approve a brand (also: show a hidden one, or bring back a rejected one).
-- p_name renames it (spelling fix); p_subcategory_ids ADDS it to those
-- sub-categories' pick-lists, at the end. Returns the brand row.
CREATE OR REPLACE FUNCTION public.approve_brand(p_brand_id uuid, p_name text DEFAULT NULL, p_subcategory_ids uuid[] DEFAULT NULL)
RETURNS public.brands
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.brands;
  v_name text;
BEGIN
  SELECT * INTO v FROM public.brands WHERE id = p_brand_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Brand not found.';
  END IF;
  v_name := coalesce(nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), ''), v.name);
  IF char_length(v_name) > 40 OR public._brand_slugify(v_name) = '' THEN
    RAISE EXCEPTION 'Brand names need 1 to 40 characters, with a letter or number.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.brands b
             WHERE lower(b.name) = lower(v_name) AND b.status <> 'rejected' AND b.id <> p_brand_id) THEN
    RAISE EXCEPTION 'A brand called "%" already exists. Merge into it instead.', v_name;
  END IF;

  UPDATE public.brands b
  SET name = v_name,
      status = 'approved',
      is_active = TRUE,
      merged_into_id = NULL,
      slug = CASE
               WHEN v_name IS DISTINCT FROM v.name
                 OR EXISTS (SELECT 1 FROM public.brands o
                            WHERE o.slug = b.slug AND o.status <> 'rejected' AND o.id <> b.id)
               THEN NULL ELSE b.slug END
  WHERE b.id = p_brand_id
  RETURNING * INTO v;

  IF p_subcategory_ids IS NOT NULL THEN
    INSERT INTO public.brand_subcategories (brand_id, subcategory_id, sort_order)
    SELECT p_brand_id, s.id,
           coalesce((SELECT max(bs.sort_order) + 1 FROM public.brand_subcategories bs
                     WHERE bs.subcategory_id = s.id), 0)
    FROM public.subcategories s
    WHERE s.id = ANY (p_subcategory_ids)
    ON CONFLICT (brand_id, subcategory_id) DO NOTHING;
  END IF;

  RETURN v;
END;
$$;

-- Merge p_from into p_into (typos: "Nkie" → Nike): listings move over, its
-- sub-category links move over (duplicates skipped), p_from becomes rejected
-- + hidden with merged_into_id = p_into. Returns how many listings moved.
CREATE OR REPLACE FUNCTION public.merge_brand(p_from uuid, p_into uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_into public.brands;
  v_count integer;
BEGIN
  IF p_from IS NULL OR p_into IS NULL OR p_from = p_into THEN
    RAISE EXCEPTION 'Pick a different brand to merge into.';
  END IF;
  PERFORM 1 FROM public.brands WHERE id IN (p_from, p_into) ORDER BY id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.brands WHERE id = p_from) THEN
    RAISE EXCEPTION 'Brand not found.';
  END IF;
  SELECT * INTO v_into FROM public.brands WHERE id = p_into;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Brand not found.';
  END IF;
  IF v_into.status = 'rejected' THEN
    RAISE EXCEPTION 'You can''t merge into a rejected brand.';
  END IF;

  SELECT count(*) INTO v_count FROM public.products WHERE brand_id = p_from;

  INSERT INTO public.brand_subcategories (brand_id, subcategory_id, sort_order)
  SELECT p_into, bs.subcategory_id, bs.sort_order
  FROM public.brand_subcategories bs WHERE bs.brand_id = p_from
  ON CONFLICT (brand_id, subcategory_id) DO NOTHING;
  DELETE FROM public.brand_subcategories WHERE brand_id = p_from;

  -- brands_after_write moves the listings.
  UPDATE public.brands
  SET status = 'rejected', is_active = FALSE, merged_into_id = p_into
  WHERE id = p_from;

  RETURN v_count;
END;
$$;

-- Reject a brand: rejected + hidden, out of every pick-list, and listings
-- using it show no brand (brand_id, brand_name and an original / not sure
-- answer all cleared). Returns how many listings lost it.
CREATE OR REPLACE FUNCTION public.reject_brand(p_brand_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM 1 FROM public.brands WHERE id = p_brand_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Brand not found.';
  END IF;
  SELECT count(*) INTO v_count FROM public.products WHERE brand_id = p_brand_id;
  DELETE FROM public.brand_subcategories WHERE brand_id = p_brand_id;
  UPDATE public.brands
  SET status = 'rejected', is_active = FALSE, merged_into_id = NULL
  WHERE id = p_brand_id;
  RETURN v_count;
END;
$$;

-- Approve a sub-category (optionally fixing its name; the slug follows).
CREATE OR REPLACE FUNCTION public.approve_subcategory(p_id uuid, p_name text DEFAULT NULL)
RETURNS public.subcategories
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.subcategories;
  v_name text;
  v_slug text;
BEGIN
  SELECT * INTO v FROM public.subcategories WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sub-category not found.';
  END IF;
  v_name := coalesce(nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), ''), v.name);
  IF public._brand_slugify(v_name) = '' THEN
    RAISE EXCEPTION 'Sub-category names need a letter or number.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.subcategories s
             WHERE s.category_id = v.category_id AND lower(s.name) = lower(v_name)
               AND s.status <> 'rejected' AND s.id <> p_id) THEN
    RAISE EXCEPTION 'A sub-category called "%" already exists in this category. Merge into it instead.', v_name;
  END IF;

  v_slug := v.slug;
  IF v_name IS DISTINCT FROM v.name OR EXISTS (
       SELECT 1 FROM public.subcategories s
       WHERE s.category_id = v.category_id AND s.slug = v.slug AND s.status <> 'rejected' AND s.id <> p_id) THEN
    v_slug := public._free_subcategory_slug(v.category_id, public._brand_slugify(v_name), p_id);
  END IF;

  UPDATE public.subcategories
  SET name = v_name, slug = v_slug, status = 'approved', is_active = TRUE, merged_into_id = NULL
  WHERE id = p_id
  RETURNING * INTO v;
  RETURN v;
END;
$$;

-- Merge p_from into p_into (same category only). Listings and brand links
-- move over; p_from becomes rejected + hidden. Returns how many listings moved.
CREATE OR REPLACE FUNCTION public.merge_subcategory(p_from uuid, p_into uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_from public.subcategories;
  v_into public.subcategories;
  v_count integer;
BEGIN
  IF p_from IS NULL OR p_into IS NULL OR p_from = p_into THEN
    RAISE EXCEPTION 'Pick a different sub-category to merge into.';
  END IF;
  PERFORM 1 FROM public.subcategories WHERE id IN (p_from, p_into) ORDER BY id FOR UPDATE;
  SELECT * INTO v_from FROM public.subcategories WHERE id = p_from;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sub-category not found.';
  END IF;
  SELECT * INTO v_into FROM public.subcategories WHERE id = p_into;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sub-category not found.';
  END IF;
  IF v_from.category_id <> v_into.category_id THEN
    RAISE EXCEPTION 'Both sub-categories must be in the same category.';
  END IF;
  IF v_into.status = 'rejected' THEN
    RAISE EXCEPTION 'You can''t merge into a rejected sub-category.';
  END IF;

  SELECT count(*) INTO v_count FROM public.products WHERE subcategory_id = p_from;

  INSERT INTO public.brand_subcategories (brand_id, subcategory_id, sort_order)
  SELECT bs.brand_id, p_into, bs.sort_order
  FROM public.brand_subcategories bs WHERE bs.subcategory_id = p_from
  ON CONFLICT (brand_id, subcategory_id) DO NOTHING;
  DELETE FROM public.brand_subcategories WHERE subcategory_id = p_from;

  -- subcategories_after_write moves the listings.
  UPDATE public.subcategories
  SET status = 'rejected', is_active = FALSE, merged_into_id = p_into
  WHERE id = p_from;

  RETURN v_count;
END;
$$;

-- Reject a sub-category: rejected + hidden; listings using it lose it.
CREATE OR REPLACE FUNCTION public.reject_subcategory(p_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM 1 FROM public.subcategories WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sub-category not found.';
  END IF;
  SELECT count(*) INTO v_count FROM public.products WHERE subcategory_id = p_id;
  DELETE FROM public.brand_subcategories WHERE subcategory_id = p_id;
  UPDATE public.subcategories
  SET status = 'rejected', is_active = FALSE, merged_into_id = NULL
  WHERE id = p_id;
  RETURN v_count;
END;
$$;

-- Conservative brand backfill for listings made before brands existed (076
-- calls it after seeding; harmless to run again — only listings without a
-- brand are looked at). Approved, shown brands only:
--   1. details.brand equals a brand name (any case, spaces tidied);
--   2. else details.brand_model / toy_name_brand / product_name_brand /
--      brand_type equals a brand name or starts with "<brand name> "
--      (the longest matching name wins: "Calvin Klein Jeans" over "Calvin Klein").
-- authenticity stays NULL (unknown) and updated_at is left alone.
-- Returns how many listings got a brand.
CREATE OR REPLACE FUNCTION public._backfill_product_brands()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev text := current_setting('thriftverse.brand_sync', TRUE);
  v_exact integer;
  v_prefix integer;
BEGIN
  PERFORM set_config('thriftverse.brand_sync', 'on', TRUE);

  UPDATE public.products p
  SET brand_id = b.id
  FROM public.brands b
  WHERE p.brand_id IS NULL
    AND b.status = 'approved' AND b.is_active
    AND lower(b.name) = lower(btrim(regexp_replace(p.details->>'brand', '\s+', ' ', 'g')));
  GET DIAGNOSTICS v_exact = ROW_COUNT;

  WITH t AS (
    SELECT p.id, lower(btrim(regexp_replace(v.val, '\s+', ' ', 'g'))) AS txt
    FROM public.products p
    CROSS JOIN LATERAL (VALUES (p.details->>'brand_model'), (p.details->>'toy_name_brand'),
                               (p.details->>'product_name_brand'), (p.details->>'brand_type')) AS v(val)
    WHERE p.brand_id IS NULL AND v.val IS NOT NULL
  ), m AS (
    SELECT DISTINCT ON (t.id) t.id AS product_id, b.id AS brand_id
    FROM t
    JOIN public.brands b
      -- equal first words first (cheap join), then the exact rule
      ON split_part(lower(b.name), ' ', 1) = split_part(t.txt, ' ', 1)
     AND (t.txt = lower(b.name) OR left(t.txt, char_length(b.name) + 1) = lower(b.name) || ' ')
    WHERE b.status = 'approved' AND b.is_active
    ORDER BY t.id, char_length(b.name) DESC, lower(b.name)
  )
  UPDATE public.products p
  SET brand_id = m.brand_id
  FROM m
  WHERE p.id = m.product_id AND p.brand_id IS NULL;
  GET DIAGNOSTICS v_prefix = ROW_COUNT;

  PERFORM set_config('thriftverse.brand_sync', coalesce(v_prev, 'off'), TRUE);
  RETURN v_exact + v_prefix;
END;
$$;

-- ---------- Who may call what ----------
REVOKE ALL ON FUNCTION public.suggest_brand(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.suggest_subcategory(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggest_brand(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.suggest_subcategory(uuid, text) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.get_brand_options(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_brands(text, int) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_brand_counts(text, uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.approve_brand(uuid, text, uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.merge_brand(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_brand(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.approve_subcategory(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.merge_subcategory(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_subcategory(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._backfill_product_brands() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_brand(uuid, text, uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.merge_brand(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.reject_brand(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.approve_subcategory(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.merge_subcategory(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.reject_subcategory(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public._backfill_product_brands() TO service_role;

-- Internal helpers: not for clients.
REVOKE ALL ON FUNCTION public._free_brand_slug(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._free_subcategory_slug(uuid, text, uuid) FROM PUBLIC, anon, authenticated;

-- =====================================================
-- 7. categories.fields: drop the free-text brand questions
-- =====================================================
-- Only rows that still have one of the old keys are rewritten, so a re-run
-- (or a category the admin already edited) is left alone. Every other field,
-- and the order, stays. Other attributes of a renamed field are kept.
UPDATE public.categories c
SET fields = (
  SELECT coalesce(jsonb_agg(
           CASE e.elem->>'key'
             WHEN 'brand_model' THEN e.elem
               || jsonb_build_object('key', 'model', 'label', 'Model name (if any)', 'required', false)
               || CASE WHEN e.elem ? 'id' THEN '{"id":"model"}'::jsonb ELSE '{}'::jsonb END
             WHEN 'toy_name_brand' THEN e.elem
               || jsonb_build_object('key', 'toy_name', 'label', 'Toy name')
               || CASE WHEN e.elem ? 'id' THEN '{"id":"toy_name"}'::jsonb ELSE '{}'::jsonb END
             WHEN 'product_name_brand' THEN e.elem
               || jsonb_build_object('key', 'product_name', 'label', 'Product name')
               || CASE WHEN e.elem ? 'id' THEN '{"id":"product_name"}'::jsonb ELSE '{}'::jsonb END
             WHEN 'brand_type' THEN e.elem
               || jsonb_build_object('key', 'product_type', 'label', 'Product type')
               || CASE WHEN e.elem ? 'id' THEN '{"id":"product_type"}'::jsonb ELSE '{}'::jsonb END
             ELSE e.elem
           END ORDER BY e.ord), '[]'::jsonb)
  FROM jsonb_array_elements(c.fields) WITH ORDINALITY AS e(elem, ord)
  WHERE (e.elem->>'key') IS DISTINCT FROM 'brand'
)
WHERE jsonb_typeof(c.fields) = 'array'
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(c.fields) AS f(elem)
    WHERE f.elem->>'key' IN ('brand', 'brand_model', 'toy_name_brand', 'product_name_brand', 'brand_type')
  );

-- =====================================================
-- Verify after applying:
--   SELECT name, brand_required FROM categories ORDER BY sort_order;
--   SELECT name, jsonb_path_query_array(fields, '$[*].key') FROM categories;  -- no brand keys
--   SELECT status, count(*) FROM subcategories GROUP BY 1;                    -- all approved
--   SELECT count(*) FROM products WHERE subcategory_id IS NOT NULL AND subcategory_name IS NULL;  -- 0
-- Then 076 seeds the brands and runs SELECT _backfill_product_brands();
-- =====================================================
