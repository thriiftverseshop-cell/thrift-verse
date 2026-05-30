-- =====================================================
-- 015 — Sanitize store_username for subdomain routing
-- =====================================================
-- Goal: every profiles.store_username must be safe to use as
-- {store_username}.thriftverse.shop. Strips dots, underscores,
-- spaces, and any other non-alphanumeric chars; lowercases the
-- result; handles collisions; blocks reserved apex subdomains.
--
-- Safe to run multiple times. Run sections in order:
--   1) PREVIEW   — see what will change, change nothing
--   2) RESERVED  — create reserved subdomain list
--   3) APPLY     — rewrite existing rows (collision-aware)
--   4) ENFORCE   — add CHECK + trigger so future rows stay clean

-- -----------------------------------------------------
-- 1) PREVIEW — run this first, inspect the result
-- -----------------------------------------------------
WITH sanitized AS (
  SELECT
    id,
    store_username AS old_username,
    LOWER(REGEXP_REPLACE(store_username, '[^a-zA-Z0-9]', '', 'g')) AS new_username
  FROM public.profiles
)
SELECT id, old_username, new_username
FROM sanitized
WHERE old_username IS DISTINCT FROM new_username
ORDER BY old_username;

-- -----------------------------------------------------
-- 2) RESERVED — apex subdomains no store can claim
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reserved_subdomains (
  name TEXT PRIMARY KEY
);

INSERT INTO public.reserved_subdomains (name) VALUES
  ('www'), ('api'), ('admin'), ('app'), ('apps'),
  ('mail'), ('email'), ('smtp'),
  ('blog'), ('docs'), ('help'), ('support'), ('faq'),
  ('shop'), ('store'), ('cart'), ('checkout'),
  ('about'), ('contact'), ('terms'), ('privacy'), ('legal'),
  ('dashboard'), ('settings'), ('account'), ('profile'),
  ('login'), ('signup'), ('signin'), ('register'), ('auth'), ('oauth'),
  ('dev'), ('staging'), ('prod'), ('production'), ('test'), ('demo'),
  ('static'), ('cdn'), ('assets'), ('img'), ('images'), ('media'),
  ('ftp'), ('ssh'), ('vpn'), ('ns'), ('ns1'), ('ns2'), ('dns'),
  ('thriftverse'), ('tv')
ON CONFLICT (name) DO NOTHING;

-- -----------------------------------------------------
-- 3) APPLY — sanitize existing rows, suffix on collision
-- -----------------------------------------------------
DO $$
DECLARE
  rec RECORD;
  base TEXT;
  candidate TEXT;
  suffix INT;
BEGIN
  FOR rec IN
    SELECT
      id,
      store_username AS old_username,
      LOWER(REGEXP_REPLACE(store_username, '[^a-zA-Z0-9]', '', 'g')) AS new_username
    FROM public.profiles
    WHERE store_username IS DISTINCT FROM
          LOWER(REGEXP_REPLACE(store_username, '[^a-zA-Z0-9]', '', 'g'))
  LOOP
    base := rec.new_username;

    -- empty after sanitization → fall back to user<8-char id prefix>
    IF base = '' THEN
      base := 'user' || REPLACE(SUBSTRING(rec.id::text, 1, 8), '-', '');
    END IF;

    candidate := base;
    suffix := 1;

    -- bump suffix until candidate is free AND not reserved
    WHILE EXISTS (
      SELECT 1 FROM public.profiles
      WHERE store_username = candidate AND id <> rec.id
    ) OR EXISTS (
      SELECT 1 FROM public.reserved_subdomains WHERE name = candidate
    ) LOOP
      candidate := base || suffix;
      suffix := suffix + 1;
    END LOOP;

    UPDATE public.profiles
    SET store_username = candidate
    WHERE id = rec.id;
  END LOOP;
END $$;

-- -----------------------------------------------------
-- 4) ENFORCE — block bad values going forward
-- -----------------------------------------------------

-- Format: lowercase letters/digits only, 1–63 chars (DNS subdomain max)
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS store_username_format_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT store_username_format_check
  CHECK (store_username ~ '^[a-z0-9]{1,63}$');

-- Reject reserved subdomains via trigger (CHECK can't reference another table)
CREATE OR REPLACE FUNCTION public.check_store_username_reserved()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.reserved_subdomains WHERE name = NEW.store_username
  ) THEN
    RAISE EXCEPTION 'store_username "%" is reserved and cannot be used', NEW.store_username
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS check_store_username_reserved_trigger ON public.profiles;
CREATE TRIGGER check_store_username_reserved_trigger
  BEFORE INSERT OR UPDATE OF store_username ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.check_store_username_reserved();
