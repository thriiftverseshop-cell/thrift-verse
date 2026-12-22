-- =====================================================
-- 089 — Search that ignores hyphens, spaces and word order
-- =====================================================
-- Explore searched for the typed text as one piece (title ILIKE '%tshirt%'),
-- so "tshirt" missed "T-Shirt green" and "green tshirt" missed "tshirt green".
--
-- public.search_text(products) is the listing's searchable text squashed to
-- lowercase letters and digits: "T-Shirt Green" -> 'tshirtgreen'. Only ASCII
-- punctuation and spaces go; non-ASCII (Devanagari etc.) is kept as typed.
-- The app squashes each typed word the same way and asks for every word:
--   search_text=ilike.*tshirt*&search_text=ilike.*green*
--
-- It is a PostgREST computed field (a function taking the row), so it can be
-- filtered on but never comes back in select=*: listing payloads stay the same
-- size, and no product row is rewritten or touched by their triggers.
--
-- Looks in title, description, category and, once 075 is applied, brand_name:
-- the same fields Explore searched before. If 075 goes in after this, run this
-- file again so brand names are searched too.
--
-- The app's squash lives in lib/explore-search.ts (searchWords); keep the two
-- in step. Until this is applied the app falls back to the old search.
--
-- Depends on: nothing (075 optional). Safe to run twice. NOT applied — the
-- user applies it.
-- =====================================================

DO $do$
DECLARE
  v_brand text := '';
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'brand_name'
  ) THEN
    v_brand := $$ || ' ' || coalesce(p.brand_name, '')$$;
  END IF;

  EXECUTE format($fn$
    CREATE OR REPLACE FUNCTION public.search_text(p public.products)
    RETURNS text
    LANGUAGE sql
    IMMUTABLE
    PARALLEL SAFE
    AS $body$
      SELECT regexp_replace(
        lower(
          coalesce(p.title, '') || ' ' || coalesce(p.description, '') || ' ' || coalesce(p.category, '')%s
        ),
        '[^a-z0-9\u0080-\U0010FFFF]+', '', 'g'
      )
    $body$
  $fn$, v_brand);
END
$do$;

COMMENT ON FUNCTION public.search_text(public.products) IS
  'Title, description, category (and brand_name after 075) in lowercase with spaces and ASCII punctuation removed. Explore search filters on it. 089.';

GRANT EXECUTE ON FUNCTION public.search_text(public.products) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
