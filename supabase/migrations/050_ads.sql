-- Ads & banners (admin-managed).
--
-- Replaces the hardcoded promo carousel on the buyer home with slides the
-- admin panel controls, and adds a banner at the top of Explore. One table
-- carries three kinds of ad:
--   * offer        -> our own promotions (free delivery, coins, sales)
--   * sponsored    -> a direct brand deal. The app ALWAYS labels it
--                     "Sponsored", and it must name the advertiser.
--   * announcement -> everything else (features, events, seller spotlights)
--
-- and two creative styles:
--   * ticket -> the admin types the copy; the app draws it with PromoTicket,
--               so it always matches the design system
--   * image  -> artwork uploaded through the admin cropper, one crop per
--               placement, stored in `creatives` keyed by placement
--
-- Placements and their crop sizes (the admin cropper enforces these):
--   * home_hero   -> 3:1, exported at 1080x360 (the 120pt home carousel)
--   * explore_top -> 2:1, exported at 1080x540 (one card atop Explore)
--
-- Built-in slides (free-delivery campaign, Thrift Coins) stay in app code and
-- are shown AFTER these ads.

-- ── Table: ads ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ads (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Internal name for the admin list; never shown to buyers.
  title             text NOT NULL,
  kind              text NOT NULL CHECK (kind IN ('offer', 'sponsored', 'announcement')),
  style             text NOT NULL CHECK (style IN ('ticket', 'image')),
  advertiser_name   text,

  -- Ticket copy. Mirrors PromoTicketProps: label pill, optional eyebrow,
  -- two-tone headline (headline + highlight), CTA, optional caption.
  label             text,
  eyebrow           text,
  headline          text,
  highlight         text,
  cta_label         text,
  caption           text,

  -- Image creatives: { "<placement>": { "url": text, "width": int, "height": int } }
  creatives         jsonb NOT NULL DEFAULT '{}'::jsonb,
  alt_text          text,

  placements        text[] NOT NULL,
  audience          text NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'guests', 'signed_in')),

  -- Where a tap goes. destination_value holds the id (product / store / reel),
  -- the category name, an in-app route ("/thriftcoin/buy") or an https URL.
  destination_type  text NOT NULL DEFAULT 'none'
                    CHECK (destination_type IN ('product', 'store', 'category', 'reel', 'route', 'external_url', 'none')),
  destination_value text,

  starts_at         timestamptz NOT NULL DEFAULT now(),
  ends_at           timestamptz,
  -- Higher shows first.
  priority          integer NOT NULL DEFAULT 0,
  status            text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused')),

  created_by        uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,

  CONSTRAINT ads_title_not_blank CHECK (btrim(title) <> ''),

  -- cardinality() rather than array_length(): array_length('{}') is NULL,
  -- which would make the CHECK pass for an ad that shows nowhere.
  CONSTRAINT ads_placements_shape CHECK (
    cardinality(placements) >= 1
    AND placements <@ ARRAY['home_hero', 'explore_top']::text[]
  ),

  CONSTRAINT ads_sponsored_has_advertiser CHECK (
    kind <> 'sponsored' OR (advertiser_name IS NOT NULL AND btrim(advertiser_name) <> '')
  ),

  CONSTRAINT ads_ticket_has_copy CHECK (
    style <> 'ticket'
    OR (label IS NOT NULL AND btrim(label) <> ''
        AND headline IS NOT NULL AND btrim(headline) <> ''
        AND cta_label IS NOT NULL AND btrim(cta_label) <> '')
  ),

  -- An image ad needs a crop for EVERY placement it targets (?& = all keys).
  CONSTRAINT ads_image_has_creatives CHECK (
    style <> 'image' OR creatives ?& placements
  ),

  CONSTRAINT ads_destination_shape CHECK (
    (destination_type = 'none' AND destination_value IS NULL)
    OR (destination_type = 'external_url' AND destination_value ~ '^https://')
    OR (destination_type = 'route' AND destination_value ~ '^/')
    OR (destination_type IN ('product', 'store', 'category', 'reel')
        AND destination_value IS NOT NULL AND btrim(destination_value) <> '')
  ),

  CONSTRAINT ads_window_order CHECK (ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS ads_live_lookup
  ON public.ads (status, starts_at, ends_at)
  WHERE deleted_at IS NULL;

-- ── Table: ad_placement_settings ───────────────────────────────────────────
-- Per-slot switches. network_fill_enabled lets an ad network (AdMob, phase 3)
-- fill the slot when no direct ad is live. Only explore_top may use it: the
-- home hero stays direct-only.
CREATE TABLE IF NOT EXISTS public.ad_placement_settings (
  placement              text PRIMARY KEY CHECK (placement IN ('home_hero', 'explore_top')),
  network_fill_enabled   boolean NOT NULL DEFAULT false,
  admob_unit_id_ios      text,
  admob_unit_id_android  text,
  updated_at             timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT ad_placement_network_explore_only CHECK (
    placement = 'explore_top' OR network_fill_enabled = false
  )
);

INSERT INTO public.ad_placement_settings (placement)
VALUES ('home_hero'), ('explore_top')
ON CONFLICT (placement) DO NOTHING;

-- ── Table: ad_daily_stats ──────────────────────────────────────────────────
-- One row per ad, per placement, per Nepal calendar day: enough for the admin
-- CTR column and a CSV for advertisers without storing every single event.
CREATE TABLE IF NOT EXISTS public.ad_daily_stats (
  ad_id        uuid NOT NULL REFERENCES public.ads(id) ON DELETE CASCADE,
  placement    text NOT NULL CHECK (placement IN ('home_hero', 'explore_top')),
  day          date NOT NULL,
  impressions  integer NOT NULL DEFAULT 0,
  clicks       integer NOT NULL DEFAULT 0,
  PRIMARY KEY (ad_id, placement, day)
);

-- RLS: buyers never read these tables directly — the app goes through the
-- SECURITY DEFINER functions below. The admin panel uses the service-role
-- client, which bypasses RLS entirely.
ALTER TABLE public.ads                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_placement_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_daily_stats        ENABLE ROW LEVEL SECURITY;

-- ── Buyer-facing: live ads for one placement ───────────────────────────────
-- Active, not deleted, inside its window, and aimed at this viewer. Highest
-- priority first; ties go to the most recently started.
CREATE OR REPLACE FUNCTION public.get_live_ads(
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
  destination_value text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.kind, a.style, a.advertiser_name,
         a.label, a.eyebrow, a.headline, a.highlight, a.cta_label, a.caption,
         a.creatives -> p_placement, a.alt_text,
         a.destination_type, a.destination_value
    FROM ads a
   WHERE a.status = 'active'
     AND a.deleted_at IS NULL
     AND p_placement = ANY (a.placements)
     AND a.starts_at <= now()
     AND (a.ends_at IS NULL OR a.ends_at > now())
     AND (a.audience = 'all'
          OR (a.audience = 'guests' AND p_is_guest)
          OR (a.audience = 'signed_in' AND NOT p_is_guest))
   ORDER BY a.priority DESC, a.starts_at DESC
   LIMIT 10;
$$;

-- ── Buyer-facing: record impressions and clicks ────────────────────────────
-- Takes a batch: [{ "ad_id": uuid, "placement": text, "type": "impression" | "click" }].
-- The app already counts each ad once per placement per session; the caps here
-- (100 events per call, each worth exactly one) keep a misbehaving client from
-- inflating an advertiser's numbers in a single request. Unknown ads and
-- malformed events are skipped rather than failing the whole batch.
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
         AND ev ->> 'placement' IN ('home_hero', 'explore_top')
         AND ev ->> 'type' IN ('impression', 'click')
    ) e
    JOIN ads a ON a.id = e.ad_id AND e.placement = ANY (a.placements)
   GROUP BY e.ad_id, e.placement
  ON CONFLICT (ad_id, placement, day) DO UPDATE
     SET impressions = s.impressions + EXCLUDED.impressions,
         clicks      = s.clicks + EXCLUDED.clicks;
END;
$$;

-- ── Buyer-facing: placement switches (for network fill, phase 3) ───────────
CREATE OR REPLACE FUNCTION public.get_ad_placement_settings()
RETURNS TABLE (
  placement             text,
  network_fill_enabled  boolean,
  admob_unit_id_ios     text,
  admob_unit_id_android text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT placement, network_fill_enabled, admob_unit_id_ios, admob_unit_id_android
    FROM ad_placement_settings;
$$;

REVOKE ALL ON FUNCTION public.get_live_ads(text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_ad_events(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_ad_placement_settings() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_live_ads(text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_ad_events(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_ad_placement_settings() TO anon, authenticated;
