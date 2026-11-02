-- =====================================================
-- Campaigns: a "Coming soon" status
-- =====================================================
-- A campaign can now be announced before it opens:
--
--   1. campaigns.status gains 'coming_soon' (draft → coming_soon → live →
--      ended). It takes no entries — get_campaign's is_open and
--      submit_campaign_entry already require 'live' — and starts_at becomes
--      the date we expect to open.
--   2. get_live_ads shows a campaign's home banner while it is coming soon,
--      not only once it is open, and says so in a new `coming_soon` column
--      so the app can draw a "Coming soon" banner. A campaign ad's own
--      window is ignored: the campaign alone decides when its banner shows
--      (syncBanner copies the campaign's dates onto the ad anyway).
--
-- The return type changes, so get_live_ads is dropped and recreated. Older
-- app versions ignore the extra column.
--
-- Idempotent and safe to re-run.
-- =====================================================

-- ── 1. Status ───────────────────────────────────────────────────────────────
-- 054 declared the CHECK inline, so its name was generated; drop whichever
-- CHECK constrains status rather than guessing the name.
DO $$
DECLARE
  v_name text;
BEGIN
  FOR v_name IN
    SELECT con.conname
      FROM pg_constraint con
     WHERE con.conrelid = 'public.campaigns'::regclass
       AND con.contype = 'c'
       AND pg_get_constraintdef(con.oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.campaigns DROP CONSTRAINT %I', v_name);
  END LOOP;
END $$;

ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_status_valid
  CHECK (status IN ('draft', 'coming_soon', 'live', 'ended'));

COMMENT ON COLUMN public.campaigns.status IS
  'draft: hidden. coming_soon: banner and page show, no entries; starts_at is the expected opening. live: takes entries between starts_at and ends_at. ended: closed.';

-- ── 2. Live ads ─────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.get_live_ads(text, boolean);

CREATE FUNCTION public.get_live_ads(
  p_placement text,
  p_is_guest  boolean
)
RETURNS TABLE (
  id                uuid,
  kind              text,
  style             text,
  advertiser_name   text,
  label             text,
  eyebrow           text,
  headline          text,
  highlight         text,
  cta_label         text,
  caption           text,
  creative          jsonb,
  alt_text          text,
  destination_type  text,
  destination_value text,
  -- True for a campaign banner whose campaign hasn't opened yet.
  coming_soon       boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.kind, a.style, a.advertiser_name,
         a.label, a.eyebrow, a.headline, a.highlight, a.cta_label, a.caption,
         a.creatives -> p_placement, a.alt_text,
         a.destination_type, a.destination_value,
         coalesce(c.status = 'coming_soon', false)
    FROM ads a
    LEFT JOIN campaigns c
      ON a.destination_type = 'campaign'
     AND c.slug = a.destination_value
     AND c.deleted_at IS NULL
   WHERE a.status = 'active'
     AND a.deleted_at IS NULL
     AND p_placement = ANY (a.placements)
     AND (a.audience = 'all'
          OR (a.audience = 'guests' AND p_is_guest)
          OR (a.audience = 'signed_in' AND NOT p_is_guest))
     AND CASE
           WHEN a.destination_type = 'campaign' THEN
             -- Coming soon, or live and open; never past its close, never
             -- for store accounts.
             c.id IS NOT NULL
             AND c.ends_at > now()
             AND (c.status = 'coming_soon'
                  OR (c.status = 'live' AND c.starts_at <= now()))
             AND NOT EXISTS (
               SELECT 1 FROM profiles p
                WHERE p.id = auth.uid() AND p.seller_type = 'store'
             )
           ELSE
             a.starts_at <= now()
             AND (a.ends_at IS NULL OR a.ends_at > now())
         END
   ORDER BY a.priority DESC, a.starts_at DESC
   LIMIT 10;
$$;

REVOKE ALL ON FUNCTION public.get_live_ads(text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_ads(text, boolean) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- Verify:
--   UPDATE campaigns SET status = 'coming_soon' WHERE slug = 'lucky-lakh';
--   SELECT id, headline, coming_soon FROM get_live_ads('home_hero', true);  -- banner, coming_soon = true
--   SELECT get_campaign('lucky-lakh') -> 'campaign' ->> 'is_open';         -- false
