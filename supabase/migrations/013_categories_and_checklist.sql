-- =====================================================
-- Migration 013: Admin-managed categories + per-product quality checklist
-- =====================================================
-- Adds a `categories` table managed only by admins (via the service-role
-- client, which bypasses RLS). Each category carries an ordered checklist of
-- quality statements. Products store a SNAPSHOT of which checks the seller
-- confirmed at listing time, so later edits to a category never rewrite
-- already-listed products.
--
-- `products.category` stays a free TEXT field (no FK) so existing rows keep
-- working regardless of whether a matching category row exists.
-- =====================================================

-- =====================================================
-- 1. Categories table
-- =====================================================

CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    image_url TEXT,
    -- checklist: array of { "id": "<uuid>", "label": "<statement>" }
    checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT categories_name_not_empty CHECK (name <> ''),
    CONSTRAINT categories_checklist_is_array CHECK (jsonb_typeof(checklist) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_categories_active_sort
    ON public.categories(is_active, sort_order);

-- =====================================================
-- 2. updated_at trigger (reuse existing helper from products migration)
-- =====================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_categories_updated_at ON public.categories;
CREATE TRIGGER set_categories_updated_at
    BEFORE UPDATE ON public.categories
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================
-- 3. Row Level Security
-- =====================================================
-- Public read of ACTIVE categories only (app + web). No write policies are
-- created: admin server actions use the service-role key which bypasses RLS,
-- exactly like actions/products.ts.

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view active categories" ON public.categories;
CREATE POLICY "Anyone can view active categories"
    ON public.categories
    FOR SELECT
    USING (is_active = TRUE);

-- =====================================================
-- 4. Grants
-- =====================================================

GRANT SELECT ON public.categories TO anon, authenticated;

-- =====================================================
-- 5. Seed canonical categories (mobile app's list = source of truth)
-- =====================================================
-- Empty checklists; admins add quality statements from the admin panel.
-- ON CONFLICT keeps this migration idempotent / non-destructive.

INSERT INTO public.categories (name, sort_order) VALUES
    ('Clothing', 0),
    ('Shoes', 1),
    ('Accessories', 2),
    ('Bags', 3),
    ('Jewelry', 4),
    ('Home & Decor', 5),
    ('Electronics', 6),
    ('Books', 7),
    ('Other', 8)
ON CONFLICT (name) DO NOTHING;

-- =====================================================
-- 6. Per-product checklist confirmation snapshot
-- =====================================================
-- Array of { "label": "<statement>", "checked": true|false } captured at
-- create/edit time. Empty for legacy rows -> UI hides the section.

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS checklist_confirmations JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.products.checklist_confirmations IS
    'Snapshot of the category checklist the seller confirmed at listing time: [{ "label": string, "checked": boolean }]. Empty for legacy rows.';

-- =====================================================
-- Migration Complete!
-- Run in Supabase SQL Editor, then verify:
--   - categories table exists with 9 seeded rows
--   - anon can SELECT active categories, cannot INSERT/UPDATE/DELETE
--   - products.checklist_confirmations exists, defaults to '[]'
-- =====================================================
