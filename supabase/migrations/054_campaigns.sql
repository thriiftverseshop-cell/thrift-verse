-- Campaigns (admin-managed), starting with Lucky Lakh / Discover Thriftverse.
--
-- The campaign moves into the app, where entrants are signed in. That lets the
-- server fill in and verify what the web form could only ask for:
--   * the Thriftverse username comes from the account, not a text box
--   * the ThriftCoin activity is a real coin_purchases row owned by the
--     entrant, made after the campaign opened - not a typed eSewa code
--
-- What this migration does:
--   1. campaigns - one row of SETTINGS per campaign (dates, status, copy,
--      requirements). The admin edits it; the app only reads it. starts_at is
--      also the moment from which ThriftCoin top-ups count.
--   2. discover_thriftverse_entries - the EXISTING Lucky Lakh entries table is
--      kept (web entries and all) and gains user_id / channel /
--      coin_purchase_id / campaign_id / judging columns. Web inserts keep
--      working unchanged.
--   3. App functions: get_campaign, check_campaign_whatsapp,
--      submit_campaign_entry. The entries table stays closed to anon and
--      authenticated (RLS on, no policies); these SECURITY DEFINER functions
--      are the only way in from the app.
--   4. Ads gain a 'campaign' destination (value = campaign slug), and
--      get_live_ads hides a campaign's ad unless the campaign is live and open,
--      and never shows it to store accounts.
--
-- Safe to run more than once.

-- ── 1. campaigns ───────────────────────────────────────────────────────────
-- jsonb has no "keys are a subset of" operator, so the platform allowlist for
-- campaigns.required_platforms is checked with a helper.
CREATE OR REPLACE FUNCTION public.campaign_platforms_valid(p jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_typeof(p) = 'object'
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_each(p) e
        WHERE e.key NOT IN ('youtube', 'instagram', 'facebook', 'tiktok')
           OR jsonb_typeof(e.value) <> 'string'
           OR (e.value #>> '{}') !~ '^https://'
     );
$$;

CREATE TABLE IF NOT EXISTS public.campaigns (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The app route is /campaign/<slug>, and campaign ads point at the slug.
  slug                 text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name                 text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  tagline              text CHECK (tagline IS NULL OR char_length(tagline) <= 120),
  prize_headline       text CHECK (prize_headline IS NULL OR char_length(prize_headline) <= 60),
  prize_subline        text CHECK (prize_subline IS NULL OR char_length(prize_subline) <= 120),
  -- e.g. "Winners revealed over 5 days on WhatsApp"
  results_label        text CHECK (results_label IS NULL OR char_length(results_label) <= 120),
  whatsapp_channel_url text CHECK (whatsapp_channel_url IS NULL OR whatsapp_channel_url ~ '^https://'),
  rules                text[] NOT NULL DEFAULT '{}',

  -- Entries open at starts_at and close at ends_at. starts_at is ALSO the
  -- cutoff for the ThriftCoin activity: only top-ups made at or after it
  -- count, so coins loaded before launch can't be entered for free.
  starts_at            timestamptz NOT NULL,
  ends_at              timestamptz NOT NULL,

  -- Which channels an entrant must follow: { "<platform>": "<our profile url>" }.
  -- Platforms: youtube, instagram, facebook, tiktok.
  required_platforms   jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Which activities an entrant may pick (at least one).
  activities           text[] NOT NULL DEFAULT ARRAY['thriftcoins', 'reel'],

  -- 'Scheduled' is not stored: it is a live campaign whose starts_at is ahead.
  status               text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'ended')),

  -- The home banner, if the admin turned one on. Lives in ads so it reuses
  -- the carousel, scheduling and impression/click stats.
  ad_id                uuid REFERENCES public.ads(id) ON DELETE SET NULL,

  created_by           uuid,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  deleted_at           timestamptz,

  CONSTRAINT campaigns_window_order CHECK (ends_at > starts_at),
  CONSTRAINT campaigns_activities_shape CHECK (
    cardinality(activities) >= 1
    AND activities <@ ARRAY['thriftcoins', 'reel']::text[]
  ),
  CONSTRAINT campaigns_platforms_shape CHECK (public.campaign_platforms_valid(required_platforms))
);

CREATE INDEX IF NOT EXISTS campaigns_live_lookup
  ON public.campaigns (status, starts_at, ends_at)
  WHERE deleted_at IS NULL;

-- Shared helper (also used by founder_circle_applications and others).
-- Re-declared identically so this migration runs standalone.
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at ON public.campaigns;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Admin writes with the service role (bypasses RLS); the app goes through the
-- functions below. No policies on purpose.
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.campaigns FROM anon, authenticated;

-- Seed Lucky Lakh as a DRAFT. The admin sets the real launch date, then flips
-- it live. Copy mirrors the web campaign constants.
INSERT INTO public.campaigns (
  slug, name, tagline, prize_headline, prize_subline, results_label,
  whatsapp_channel_url, rules, starts_at, ends_at, required_platforms, activities
) VALUES (
  'lucky-lakh',
  'Lucky Lakh',
  'Explore the marketplace. Win while you do it.',
  'Prizes worth Rs. 1 Lakh',
  'Plus surprise drops for the reels we love most.',
  'Winners revealed over 5 days on WhatsApp',
  'https://whatsapp.com/channel/0029Vb8rjyDAojZ24HY99G0W',
  ARRAY[
    'One entry per person and per WhatsApp number. Open to residents of Nepal.',
    'Follow Thriftverse on every listed channel - we check each follow before picking winners.',
    'ThriftCoin entries need a top-up made after the campaign opened. Coins stay in your wallet and cannot be withdrawn to eSewa.',
    'Reels must be public and tag Thriftverse.',
    'Entries whose details don''t check out are disqualified at judging.',
    'Winners are chosen at Thriftverse''s discretion and announced on the Thriftverse WhatsApp channel.'
  ],
  now(),
  '2026-10-21T23:59:59+05:45',
  jsonb_build_object(
    'youtube',   'https://www.youtube.com/@thriftverse_shop',
    'instagram', 'https://www.instagram.com/thriftverse.shop',
    'facebook',  'https://www.facebook.com/profile.php?id=61576514767983',
    'tiktok',    'https://www.tiktok.com/@thriftverse.shop'
  ),
  ARRAY['thriftcoins', 'reel']
)
ON CONFLICT (slug) DO NOTHING;

-- ── 2. discover_thriftverse_entries: app columns ───────────────────────────
-- The web server action keeps inserting exactly as before: every new column
-- is nullable or defaulted, and campaign_id defaults to Lucky Lakh.
CREATE OR REPLACE FUNCTION public.lucky_lakh_campaign_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT id FROM public.campaigns WHERE slug = 'lucky-lakh';
$$;

ALTER TABLE public.discover_thriftverse_entries
  ADD COLUMN IF NOT EXISTS campaign_id      uuid REFERENCES public.campaigns(id),
  ADD COLUMN IF NOT EXISTS user_id          uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS channel          text NOT NULL DEFAULT 'web',
  ADD COLUMN IF NOT EXISTS coin_purchase_id text REFERENCES public.coin_purchases(transaction_uuid),
  ADD COLUMN IF NOT EXISTS judged_by        uuid,
  ADD COLUMN IF NOT EXISTS judged_at        timestamptz;

ALTER TABLE public.discover_thriftverse_entries
  ALTER COLUMN campaign_id SET DEFAULT public.lucky_lakh_campaign_id();

UPDATE public.discover_thriftverse_entries
   SET campaign_id = public.lucky_lakh_campaign_id()
 WHERE campaign_id IS NULL;

-- A campaign may require fewer than four channels, so the profile links are no
-- longer NOT NULL. submit_campaign_entry enforces the campaign's own list; the
-- existing https/length CHECKs still apply whenever a value is present.
ALTER TABLE public.discover_thriftverse_entries
  ALTER COLUMN youtube_url   DROP NOT NULL,
  ALTER COLUMN instagram_url DROP NOT NULL,
  ALTER COLUMN facebook_url  DROP NOT NULL,
  ALTER COLUMN tiktok_url    DROP NOT NULL;

ALTER TABLE public.discover_thriftverse_entries
  DROP CONSTRAINT IF EXISTS dt_entries_channel_valid,
  DROP CONSTRAINT IF EXISTS dt_entries_app_has_user,
  DROP CONSTRAINT IF EXISTS dt_entries_campaign_user_key,
  DROP CONSTRAINT IF EXISTS dt_entries_coin_purchase_key,
  -- The repo's create script and the live table disagree on the ThriftCoin
  -- proof (loaded-on date vs eSewa code). Drop whichever exists; the check
  -- below replaces both. It keeps the txn_required name because the web
  -- action maps that name to its friendly error copy.
  DROP CONSTRAINT IF EXISTS dt_entries_thriftcoins_date_required,
  DROP CONSTRAINT IF EXISTS dt_entries_thriftcoins_txn_required;

ALTER TABLE public.discover_thriftverse_entries
  ADD CONSTRAINT dt_entries_channel_valid CHECK (channel IN ('web', 'app')),
  ADD CONSTRAINT dt_entries_app_has_user CHECK (channel <> 'app' OR user_id IS NOT NULL),
  -- One entry per account per campaign. Web rows have no user_id, and NULLs
  -- never collide, so they are untouched; dt_entries_whatsapp_phone_key still
  -- makes it one entry per WhatsApp number across web AND app.
  ADD CONSTRAINT dt_entries_campaign_user_key UNIQUE (campaign_id, user_id),
  -- A top-up proves exactly one entry.
  ADD CONSTRAINT dt_entries_coin_purchase_key UNIQUE (coin_purchase_id),
  -- Web proves the ThriftCoin activity with a typed eSewa code, the app with
  -- the entrant's own coin_purchases row.
  ADD CONSTRAINT dt_entries_thriftcoins_txn_required CHECK (
    activity <> 'thriftcoins'
    OR (channel = 'web' AND thriftcoins_txn_code IS NOT NULL)
    OR (channel = 'app' AND coin_purchase_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS idx_dt_entries_campaign_created
  ON public.discover_thriftverse_entries (campaign_id, created_at DESC);

COMMENT ON COLUMN public.discover_thriftverse_entries.channel IS
  'Where the entry was made: web (unverified form) or app (signed-in, verified).';
COMMENT ON COLUMN public.discover_thriftverse_entries.coin_purchase_id IS
  'App entries on the ThriftCoin track: the entrant''s own successful top-up, made after the campaign opened.';

-- ── 3. App functions ───────────────────────────────────────────────────────

-- Every accepted spelling of a Nepali mobile -> +977XXXXXXXXXX, else NULL.
-- 977 is stripped only as a country code (13 digits), never from a local
-- number that happens to start 977.
CREATE OR REPLACE FUNCTION public.normalize_np_mobile(p_raw text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v text := regexp_replace(coalesce(p_raw, ''), '\D', '', 'g');
BEGIN
  IF length(v) = 13 AND left(v, 3) = '977' THEN
    v := substr(v, 4);
  END IF;
  IF length(v) = 11 AND left(v, 1) = '0' THEN
    v := substr(v, 2);
  END IF;
  IF v ~ '^9[678][0-9]{8}$' THEN
    RETURN '+977' || v;
  END IF;
  RETURN NULL;
END;
$$;

-- True when p_url is an https link on one of the platform's hosts (or a
-- subdomain, e.g. m.facebook.com). The app canonicalizes links before sending;
-- this is the gate that keeps a wrong-platform link out.
CREATE OR REPLACE FUNCTION public.campaign_link_matches(p_platform text, p_url text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_url IS NOT NULL
     AND char_length(p_url) BETWEEN 12 AND 300
     AND p_url ~* (
       '^https://([a-z0-9-]+\.)*(' ||
       CASE p_platform
         WHEN 'youtube'   THEN 'youtube\.com|youtu\.be'
         WHEN 'instagram' THEN 'instagram\.com|instagr\.am'
         WHEN 'facebook'  THEN 'facebook\.com|fb\.com|fb\.me|fb\.watch'
         WHEN 'tiktok'    THEN 'tiktok\.com'
         ELSE 'invalid\.invalid'
       END ||
       ')(/|\?|$)'
     );
$$;

-- The entrant's newest successful top-up that counts for this campaign and is
-- not already behind an entry. NULL when there is none.
CREATE OR REPLACE FUNCTION public.campaign_qualifying_topup(p_campaign_id uuid, p_user_id uuid)
RETURNS public.coin_purchases
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT cp.*
    FROM coin_purchases cp
    JOIN campaigns c ON c.id = p_campaign_id
   WHERE cp.buyer_id = p_user_id
     AND cp.status = 'success'
     AND cp.created_at >= c.starts_at
     AND cp.created_at <  c.ends_at
     AND NOT EXISTS (
       SELECT 1 FROM discover_thriftverse_entries e
        WHERE e.coin_purchase_id = cp.transaction_uuid
     )
   ORDER BY cp.created_at DESC
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.campaign_qualifying_topup(uuid, uuid) FROM PUBLIC;

-- Everything the campaign screen needs, in one call:
--   campaign  - settings plus is_open
--   entry     - the viewer's entry (code etc.), or null
--   topup     - the viewer's qualifying top-up, or null
--   topup_pending - a top-up started in the last 30 min is still pending
--   is_store  - the viewer is a store account (stores can't enter)
-- Guests get the campaign with entry/topup null. Returns null for an unknown
-- or deleted slug.
CREATE OR REPLACE FUNCTION public.get_campaign(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_campaign campaigns%ROWTYPE;
  v_entry    jsonb;
  v_topup    coin_purchases%ROWTYPE;
  v_pending  boolean := false;
  v_is_store boolean := false;
BEGIN
  SELECT * INTO v_campaign
    FROM campaigns
   WHERE slug = p_slug AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_uid IS NOT NULL THEN
    v_is_store := coalesce(
      (SELECT p.seller_type = 'store' FROM profiles p WHERE p.id = v_uid),
      false
    );

    SELECT jsonb_build_object(
             'code',           e.participation_code,
             'full_name',      e.full_name,
             'whatsapp_phone', e.whatsapp_phone,
             'activity',       e.activity,
             'created_at',     e.created_at
           )
      INTO v_entry
      FROM discover_thriftverse_entries e
     WHERE e.campaign_id = v_campaign.id AND e.user_id = v_uid;

    IF v_entry IS NULL THEN
      v_topup := campaign_qualifying_topup(v_campaign.id, v_uid);
      SELECT EXISTS (
        SELECT 1 FROM coin_purchases cp
         WHERE cp.buyer_id = v_uid
           AND cp.status = 'pending'
           AND cp.created_at >= greatest(v_campaign.starts_at, now() - interval '30 minutes')
      ) INTO v_pending;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'campaign', jsonb_build_object(
      'id',                   v_campaign.id,
      'slug',                 v_campaign.slug,
      'name',                 v_campaign.name,
      'tagline',              v_campaign.tagline,
      'prize_headline',       v_campaign.prize_headline,
      'prize_subline',        v_campaign.prize_subline,
      'results_label',        v_campaign.results_label,
      'whatsapp_channel_url', v_campaign.whatsapp_channel_url,
      'rules',                to_jsonb(v_campaign.rules),
      'starts_at',            v_campaign.starts_at,
      'ends_at',              v_campaign.ends_at,
      'required_platforms',   v_campaign.required_platforms,
      'activities',           to_jsonb(v_campaign.activities),
      'status',               v_campaign.status,
      'is_open',              v_campaign.status = 'live'
                              AND now() >= v_campaign.starts_at
                              AND now() <  v_campaign.ends_at
    ),
    'entry', v_entry,
    'topup', CASE WHEN v_topup.transaction_uuid IS NULL THEN NULL ELSE jsonb_build_object(
               'transaction_uuid', v_topup.transaction_uuid,
               'base_npr',         v_topup.base_npr,
               'coins',            v_topup.coins,
               'created_at',       v_topup.created_at
             ) END,
    'topup_pending', v_pending,
    'is_store', v_is_store
  );
END;
$$;

-- Has this WhatsApp number already entered? Answers yes/no for the one number
-- asked about and never returns rows. Advisory: the UNIQUE constraint on
-- insert is the real guarantee. An unparseable number answers "available";
-- format errors are the form's job.
CREATE OR REPLACE FUNCTION public.check_campaign_whatsapp(p_slug text, p_phone text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_phone text := normalize_np_mobile(p_phone);
BEGIN
  IF auth.uid() IS NULL OR v_phone IS NULL THEN
    RETURN true;
  END IF;
  -- dt_entries_whatsapp_phone_key is table-wide, so the check is too.
  RETURN NOT EXISTS (
    SELECT 1 FROM discover_thriftverse_entries e
     WHERE e.whatsapp_phone = v_phone
       AND e.user_id IS DISTINCT FROM auth.uid()
  );
END;
$$;

-- Submits the signed-in viewer's entry. Returns
--   { "ok": true,  "code": "123456", "whatsapp_phone": "+977..." }
--   { "ok": false, "error": "<key>", "field": "<platform>"? }
-- Error keys: not_signed_in, not_found, not_open, closed, store_account,
-- profile_incomplete, invalid_name, invalid_phone, whatsapp_taken,
-- already_entered, invalid_link (+ field), invalid_activity, invalid_reel_url,
-- topup_required, topup_used, failed.
--
-- The username comes from the account and the ThriftCoin proof is picked
-- server-side from the viewer's own top-ups - neither is ever taken from the
-- caller.
CREATE OR REPLACE FUNCTION public.submit_campaign_entry(
  p_slug         text,
  p_full_name    text,
  p_whatsapp     text,
  p_social_links jsonb,
  p_activity     text,
  p_reel_url     text DEFAULT NULL,
  p_source       text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_campaign   campaigns%ROWTYPE;
  v_profile    profiles%ROWTYPE;
  v_name       text := btrim(coalesce(p_full_name, ''));
  v_phone      text := normalize_np_mobile(p_whatsapp);
  v_links      jsonb := coalesce(p_social_links, '{}'::jsonb);
  v_platform   text;
  v_link       text;
  v_reel_url   text := nullif(btrim(coalesce(p_reel_url, '')), '');
  v_topup      coin_purchases%ROWTYPE;
  v_code       text;
  v_constraint text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_signed_in');
  END IF;

  SELECT * INTO v_campaign
    FROM campaigns WHERE slug = p_slug AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;
  IF v_campaign.status = 'ended' OR now() >= v_campaign.ends_at THEN
    RETURN jsonb_build_object('ok', false, 'error', 'closed');
  END IF;
  IF v_campaign.status <> 'live' OR now() < v_campaign.starts_at THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_open');
  END IF;

  SELECT * INTO v_profile FROM profiles WHERE id = v_uid;
  IF NOT FOUND OR char_length(coalesce(v_profile.store_username, '')) NOT BETWEEN 2 AND 50 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'profile_incomplete');
  END IF;
  IF v_profile.seller_type = 'store' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'store_account');
  END IF;

  IF EXISTS (
    SELECT 1 FROM discover_thriftverse_entries
     WHERE campaign_id = v_campaign.id AND user_id = v_uid
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_entered');
  END IF;

  IF char_length(v_name) NOT BETWEEN 2 AND 100 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_name');
  END IF;
  IF v_phone IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_phone');
  END IF;

  -- Every channel this campaign requires, each on its own platform.
  IF jsonb_typeof(v_links) <> 'object' THEN
    v_links := '{}'::jsonb;
  END IF;
  FOR v_platform IN SELECT jsonb_object_keys(v_campaign.required_platforms) LOOP
    v_link := btrim(coalesce(v_links ->> v_platform, ''));
    IF NOT campaign_link_matches(v_platform, v_link) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_link', 'field', v_platform);
    END IF;
  END LOOP;

  IF p_activity IS NULL OR NOT (p_activity = ANY (v_campaign.activities)) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_activity');
  END IF;

  IF p_activity = 'reel' THEN
    IF v_reel_url IS NULL
       OR char_length(v_reel_url) > 500
       OR v_reel_url !~* '^https?://[^[:space:]]+\.[^[:space:]]+$' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_reel_url');
    END IF;
  ELSE
    v_reel_url := NULL;
    v_topup := campaign_qualifying_topup(v_campaign.id, v_uid);
    IF v_topup.transaction_uuid IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'topup_required');
    END IF;
  END IF;

  -- Insert, retrying only on a participation-code clash (1M codes).
  FOR attempt IN 1..5 LOOP
    v_code := lpad(floor(random() * 1000000)::int::text, 6, '0');
    BEGIN
      INSERT INTO discover_thriftverse_entries (
        campaign_id, user_id, channel, participation_code,
        full_name, whatsapp_phone, thriftverse_username,
        youtube_url, instagram_url, facebook_url, tiktok_url,
        activity, reel_url, coin_purchase_id, source
      ) VALUES (
        v_campaign.id, v_uid, 'app', v_code,
        v_name, v_phone, v_profile.store_username,
        CASE WHEN v_campaign.required_platforms ? 'youtube'   THEN btrim(v_links ->> 'youtube')   END,
        CASE WHEN v_campaign.required_platforms ? 'instagram' THEN btrim(v_links ->> 'instagram') END,
        CASE WHEN v_campaign.required_platforms ? 'facebook'  THEN btrim(v_links ->> 'facebook')  END,
        CASE WHEN v_campaign.required_platforms ? 'tiktok'    THEN btrim(v_links ->> 'tiktok')    END,
        p_activity, v_reel_url, v_topup.transaction_uuid,
        left(nullif(btrim(coalesce(p_source, '')), ''), 200)
      );
      RETURN jsonb_build_object('ok', true, 'code', v_code, 'whatsapp_phone', v_phone);
    EXCEPTION WHEN unique_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      IF v_constraint = 'dt_entries_code_key' THEN
        CONTINUE;
      ELSIF v_constraint = 'dt_entries_whatsapp_phone_key' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'whatsapp_taken');
      ELSIF v_constraint = 'dt_entries_campaign_user_key' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'already_entered');
      ELSIF v_constraint = 'dt_entries_coin_purchase_key' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'topup_used');
      END IF;
      RETURN jsonb_build_object('ok', false, 'error', 'failed');
    END;
  END LOOP;

  RETURN jsonb_build_object('ok', false, 'error', 'failed');
END;
$$;

REVOKE ALL ON FUNCTION public.get_campaign(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_campaign_whatsapp(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_campaign_entry(text, text, text, jsonb, text, text, text) FROM PUBLIC;

-- Guests may read the campaign (so the screen can invite them to sign in);
-- only signed-in users may check a number or enter.
GRANT EXECUTE ON FUNCTION public.get_campaign(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_campaign_whatsapp(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_campaign_entry(text, text, text, jsonb, text, text, text) TO authenticated;

-- ── 4. Ads: 'campaign' destination ─────────────────────────────────────────
ALTER TABLE public.ads DROP CONSTRAINT IF EXISTS ads_destination_type_check;
ALTER TABLE public.ads
  ADD CONSTRAINT ads_destination_type_check CHECK (
    destination_type IN ('product', 'store', 'category', 'reel', 'route', 'external_url', 'campaign', 'none')
  );

ALTER TABLE public.ads DROP CONSTRAINT IF EXISTS ads_destination_shape;
ALTER TABLE public.ads
  ADD CONSTRAINT ads_destination_shape CHECK (
    (destination_type = 'none' AND destination_value IS NULL)
    OR (destination_type = 'external_url' AND destination_value ~ '^https://')
    OR (destination_type = 'route' AND destination_value ~ '^/')
    OR (destination_type IN ('product', 'store', 'category', 'reel', 'campaign')
        AND destination_value IS NOT NULL AND btrim(destination_value) <> '')
  );

-- Same as 050, plus: a campaign ad only shows while its campaign is live and
-- open (so ending or pausing the campaign pulls the banner even if the ad's
-- own window says otherwise), and never to store accounts.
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
     AND (a.destination_type <> 'campaign' OR (
           EXISTS (
             SELECT 1 FROM campaigns c
              WHERE c.slug = a.destination_value
                AND c.deleted_at IS NULL
                AND c.status = 'live'
                AND c.starts_at <= now()
                AND c.ends_at > now()
           )
           AND NOT EXISTS (
             SELECT 1 FROM profiles p
              WHERE p.id = auth.uid() AND p.seller_type = 'store'
           )
         ))
   ORDER BY a.priority DESC, a.starts_at DESC
   LIMIT 10;
$$;

REVOKE ALL ON FUNCTION public.get_live_ads(text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_ads(text, boolean) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- Verify:
--   SELECT get_campaign('lucky-lakh');                     -- draft settings
--   UPDATE campaigns SET status = 'live' WHERE slug = 'lucky-lakh';
--   As a closet user: submit_campaign_entry(...) returns a code once, then
--   already_entered; a store user gets store_account; a top-up older than
--   starts_at does not qualify; the same top-up can't back two entries.
