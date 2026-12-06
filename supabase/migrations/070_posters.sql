-- =====================================================
-- 070 — Ads become posters
-- =====================================================
-- An ad is now just a POSTER: an image with a tap link, shown in the spots the
-- admin ticks. No text cards, kinds or audiences any more (the old columns stay
-- for history; the admin form stops writing them).
--
--   1. ads gains:
--        * spots text[]        — any of app_home, store_home, web_home, web_feed
--        * poster_wide_url     — 3:1 (1080×360): app Home, Store Home, web home
--        * poster_tile_url     — 4:5 (864×1080): the website /shop feed
--      The tap link reuses destination_type / destination_value. The form only
--      offers route (in-app path), external_url (https) and none; older rows
--      keep product/store/category/reel and the app still opens them.
--   2. Old CHECKs relaxed so a poster row (image style, no per-placement crop,
--      maybe no legacy placement) is valid. Old rows stay valid as they are.
--   3. Backfill: live or paused IMAGE ads with a home_hero crop become posters
--      on app_home, with that crop as the wide poster. Text (ticket) ads can't
--      be posters, so their spots stay empty.
--   4. campaigns gains poster_wide_url / poster_tile_url. A campaign with a
--      poster shows in every spot while it is coming soon or live.
--   5. get_posters(p_spot) — what the app and website read. Campaigns first,
--      then ads by priority.
--   6. record_ad_events also accepts the four spots (stats for new app builds).
--   7. ad_placement_settings + get_ad_placement_settings() dropped (AdMob was
--      never built; nothing reads them).
--
-- NOT dropped: get_live_ads, record_ad_events, ad_daily_stats. Older app builds
-- in the field still call get_live_ads('home_hero' | 'explore_top', ...). The
-- admin mirrors an app_home poster onto placements = {home_hero} with its wide
-- image as the home_hero crop, so those builds keep showing new posters too.
--
-- Depends on: 050_ads.sql, 054_campaigns.sql, 056_campaign_coming_soon.sql,
-- 057_campaigns_for_stores.sql.
--
-- NOT applied. Idempotent: safe to run more than once.
-- =====================================================

-- ── 1. Poster columns on ads ────────────────────────────────────────────────
ALTER TABLE public.ads ADD COLUMN IF NOT EXISTS spots text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.ads ADD COLUMN IF NOT EXISTS poster_wide_url text;
ALTER TABLE public.ads ADD COLUMN IF NOT EXISTS poster_tile_url text;

COMMENT ON COLUMN public.ads.spots IS
  'Where the poster shows: app_home, store_home, web_home, web_feed. Empty = nowhere (old text ads).';
COMMENT ON COLUMN public.ads.poster_wide_url IS
  '3:1 poster (1080x360) for app Home, Store Home and the website home.';
COMMENT ON COLUMN public.ads.poster_tile_url IS
  '4:5 poster (864x1080) for the website /shop feed. Required when web_feed is ticked.';

-- A poster row doesn't fill the legacy fields, so give them defaults.
ALTER TABLE public.ads ALTER COLUMN kind SET DEFAULT 'announcement';
ALTER TABLE public.ads ALTER COLUMN style SET DEFAULT 'image';
ALTER TABLE public.ads ALTER COLUMN placements SET DEFAULT '{}';

-- ── 2. Constraints ──────────────────────────────────────────────────────────
-- 050 required at least one legacy placement. A poster for the website only
-- has none, so the old placements may now be empty (still only the two values).
ALTER TABLE public.ads DROP CONSTRAINT IF EXISTS ads_placements_shape;
ALTER TABLE public.ads
  ADD CONSTRAINT ads_placements_shape CHECK (
    placements <@ ARRAY['home_hero', 'explore_top']::text[]
  );

ALTER TABLE public.ads DROP CONSTRAINT IF EXISTS ads_spots_shape;
ALTER TABLE public.ads
  ADD CONSTRAINT ads_spots_shape CHECK (
    spots <@ ARRAY['app_home', 'store_home', 'web_home', 'web_feed']::text[]
  );

-- Any spot needs the wide poster; the /shop feed also needs the tile.
ALTER TABLE public.ads DROP CONSTRAINT IF EXISTS ads_poster_has_images;
ALTER TABLE public.ads
  ADD CONSTRAINT ads_poster_has_images CHECK (
    (cardinality(spots) = 0 OR poster_wide_url IS NOT NULL)
    AND (NOT ('web_feed' = ANY (spots)) OR poster_tile_url IS NOT NULL)
  );

-- ads_ticket_has_copy, ads_image_has_creatives (creatives ?& '{}' is true),
-- ads_destination_shape and ads_window_order still hold for posters as-is.

-- Stats rows may now be keyed by a spot as well as a legacy placement. 050
-- declared that CHECK inline, so drop it by what it says, not by name.
DO $$
DECLARE
  v_name text;
BEGIN
  FOR v_name IN
    SELECT con.conname
      FROM pg_constraint con
     WHERE con.conrelid = 'public.ad_daily_stats'::regclass
       AND con.contype = 'c'
       AND pg_get_constraintdef(con.oid) ILIKE '%placement%'
  LOOP
    EXECUTE format('ALTER TABLE public.ad_daily_stats DROP CONSTRAINT %I', v_name);
  END LOOP;
END $$;

ALTER TABLE public.ad_daily_stats
  ADD CONSTRAINT ad_daily_stats_placement_valid CHECK (
    placement IN ('home_hero', 'explore_top', 'app_home', 'store_home', 'web_home', 'web_feed')
  );

-- ── 3. Backfill old image ads ───────────────────────────────────────────────
-- Only rows not converted yet (spots empty, no wide poster), so a re-run or an
-- admin who has since edited the poster is left alone.
UPDATE public.ads a
   SET poster_wide_url = a.creatives -> 'home_hero' ->> 'url',
       spots           = ARRAY['app_home']::text[]
 WHERE a.style = 'image'
   AND a.status IN ('active', 'paused')
   AND a.deleted_at IS NULL
   AND a.destination_type <> 'campaign'
   AND cardinality(a.spots) = 0
   AND a.poster_wide_url IS NULL
   AND coalesce(a.creatives -> 'home_hero' ->> 'url', '') <> '';

-- ── 4. Campaign posters ─────────────────────────────────────────────────────
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS poster_wide_url text;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS poster_tile_url text;

COMMENT ON COLUMN public.campaigns.poster_wide_url IS
  '3:1 poster (1080x360). Shown first in every app/website carousel while the campaign is coming soon or live.';
COMMENT ON COLUMN public.campaigns.poster_tile_url IS
  '4:5 poster (864x1080) for the website /shop feed.';

-- ── 5. get_posters ──────────────────────────────────────────────────────────
-- Posters for one spot. Campaigns first (coming soon, or live and open, with
-- the image this spot needs), then active ads ticked for the spot inside their
-- window, highest priority first. The tile is used for web_feed, the wide
-- poster everywhere else; a row without the image it needs is skipped.
--
-- link_type: 'campaign' (link_value = slug), or the ad's destination_type —
-- 'route' | 'external_url' | 'none' for new posters, and 'product' | 'store' |
-- 'category' | 'reel' on older rows.
CREATE OR REPLACE FUNCTION public.get_posters(p_spot text)
RETURNS TABLE (
  id          uuid,
  source      text,
  title       text,
  image_url   text,
  link_type   text,
  link_value  text,
  coming_soon boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.source, p.title, p.image_url, p.link_type, p.link_value, p.coming_soon
    FROM (
      SELECT c.id,
             'campaign'::text AS source,
             c.name AS title,
             CASE WHEN p_spot = 'web_feed' THEN c.poster_tile_url ELSE c.poster_wide_url END AS image_url,
             'campaign'::text AS link_type,
             c.slug AS link_value,
             (c.status = 'coming_soon') AS coming_soon,
             0 AS grp,
             0 AS priority,
             c.created_at
        FROM campaigns c
       WHERE c.deleted_at IS NULL
         AND c.ends_at > now()
         AND (c.status = 'coming_soon'
              OR (c.status = 'live' AND c.starts_at <= now()))

      UNION ALL

      SELECT a.id,
             'ad'::text,
             a.title,
             CASE WHEN p_spot = 'web_feed' THEN a.poster_tile_url ELSE a.poster_wide_url END,
             a.destination_type,
             a.destination_value,
             false,
             1,
             a.priority,
             a.created_at
        FROM ads a
       WHERE a.status = 'active'
         AND a.deleted_at IS NULL
         AND a.destination_type <> 'campaign'
         AND p_spot = ANY (a.spots)
         AND (a.starts_at IS NULL OR a.starts_at <= now())
         AND (a.ends_at IS NULL OR a.ends_at > now())
    ) p
   WHERE p_spot IN ('app_home', 'store_home', 'web_home', 'web_feed')
     AND coalesce(p.image_url, '') <> ''
   ORDER BY p.grp, p.priority DESC, p.created_at DESC
   LIMIT 10;
$$;

REVOKE ALL ON FUNCTION public.get_posters(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_posters(text) TO anon, authenticated;

-- ── 6. record_ad_events: spots too ──────────────────────────────────────────
-- Same as 050, but an event may name a spot (new builds) as well as a legacy
-- placement (old builds), and must match the ad's spots or placements.
CREATE OR REPLACE FUNCTION public.record_ad_events(p_events jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_day date := (now() AT TIME ZONE 'Asia/Kathmandu')::date;
BEGIN
  IF jsonb_typeof(p_events) <> 'array' THEN
    RETURN;
  END IF;

  INSERT INTO ad_daily_stats AS s (ad_id, placement, day, impressions, clicks)
  SELECT e.ad_id, e.placement, v_day,
         count(*) FILTER (WHERE e.type = 'impression'),
         count(*) FILTER (WHERE e.type = 'click')
    FROM (
      SELECT (ev ->> 'ad_id')::uuid AS ad_id,
             ev ->> 'placement'     AS placement,
             ev ->> 'type'          AS type
        FROM (SELECT ev FROM jsonb_array_elements(p_events) ev LIMIT 100) raw
       WHERE ev ->> 'ad_id' ~ '^[0-9a-fA-F-]{36}$'
         AND ev ->> 'placement' IN ('home_hero', 'explore_top',
                                    'app_home', 'store_home', 'web_home', 'web_feed')
         AND ev ->> 'type' IN ('impression', 'click')
    ) e
    JOIN ads a
      ON a.id = e.ad_id
     AND (e.placement = ANY (a.placements) OR e.placement = ANY (a.spots))
   GROUP BY e.ad_id, e.placement
  ON CONFLICT (ad_id, placement, day) DO UPDATE
     SET impressions = s.impressions + EXCLUDED.impressions,
         clicks      = s.clicks + EXCLUDED.clicks;
END;
$$;

REVOKE ALL ON FUNCTION public.record_ad_events(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_ad_events(jsonb) TO anon, authenticated;

-- ── 7. Unused AdMob settings ────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.get_ad_placement_settings();
DROP TABLE IF EXISTS public.ad_placement_settings;

NOTIFY pgrst, 'reload schema';

-- Verify:
--   SELECT * FROM get_posters('app_home');    -- live campaign posters, then ads
--   SELECT * FROM get_posters('web_feed');    -- tile images only
--   SELECT id, coming_soon FROM get_live_ads('home_hero', true);  -- old builds still work
