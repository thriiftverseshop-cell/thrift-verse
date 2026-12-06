-- =====================================================
-- 073 — Campaigns become umbrella events
-- =====================================================
-- A campaign is now a named EVENT (name, link name, dates, status, poster, a
-- short summary and its own page). Inside it the admin switches on mechanics:
--
--   * Offers        — platform_offers.campaign_id (072). Nothing new here
--                     beyond listing them on the campaign page.
--   * Free delivery — free_delivery_campaigns.campaign_id (new). A linked free
--                     delivery only applies while its campaign is live.
--   * Coin boost    — campaigns.coin_boost_multiplier (new). Cashback coins on
--                     orders placed inside a live campaign's window are
--                     multiplied.
--   * Giveaway      — campaigns.has_giveaway (new). The Lucky Lakh entry flow
--                     (entries, judging, rejection, resubmit) is unchanged but
--                     only runs for a campaign with a giveaway.
--
-- What this migration does:
--   1. campaigns gains has_giveaway (existing campaigns backfilled to true —
--      they are all giveaways), summary (<= 280 chars), coin_boost_multiplier
--      (1 < x <= 5) and ended_at (stamped by a trigger when the status turns
--      'ended', so a boost ended early stops at that moment).
--      The giveaway-only CHECK (at least one activity) now applies only when
--      has_giveaway.
--   2. Entries are unique PER CAMPAIGN: dt_entries_code_key becomes
--      (campaign_id, participation_code) and dt_entries_whatsapp_phone_key
--      becomes (campaign_id, whatsapp_phone). Same constraint names — the
--      entry functions, the web form and the admin panel match on them. So the
--      same WhatsApp number can enter a second giveaway.
--   3. check_campaign_whatsapp checks the one campaign asked about;
--      submit_campaign_entry / resubmit_campaign_entry (copied verbatim from
--      060) only accept a campaign with a giveaway.
--   4. free_delivery_campaigns.campaign_id + the "only while the campaign is
--      live" gate inside get_active_free_delivery_campaign (040),
--      resolve_free_delivery_for_checkout (040) and
--      lock_free_delivery_for_order (042). Bodies copied verbatim, gate added,
--      signatures unchanged. An unlinked free delivery behaves exactly as
--      before.
--   5. award_thriftcoin_for_order (latest: 019) multiplies the cashback by
--      the coin boost. Everything else identical.
--   6. campaigns.ad_id is no longer used: the poster (070) replaced the old
--      text banner. Old banner ads still active are paused here (the admin
--      panel used to do it on the first save). The column stays for history.
--   7. get_campaign_page(p_slug) — what the app and website campaign pages
--      read: basics, the linked LIVE offers and the linked free delivery.
--      get_live_campaign_slugs() — live campaign links for the sitemap.
--
-- Depends on: 054–062 (campaigns + entries), 040 + 042 (free delivery),
-- 019 (award_thriftcoin_for_order), 050 + 070 (ads, posters),
-- 072 (platform_offers + platform_offer_targets).
--
-- NOT applied — the user applies it. Idempotent: safe to run more than once.
-- =====================================================

-- Stop early, with a plain message, if an earlier migration hasn't run yet.
DO $guard$
BEGIN
  IF to_regclass('public.platform_offers') IS NULL OR to_regclass('public.platform_offer_targets') IS NULL THEN
    RAISE EXCEPTION 'Run 072_platform_offers.sql before 073.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ads' AND column_name = 'spots') THEN
    RAISE EXCEPTION 'Run 070_posters.sql before 073.';
  END IF;
END
$guard$;

-- ── 1. campaigns: event columns ─────────────────────────────────────────────
-- has_giveaway: added with DEFAULT true so every EXISTING row (Lucky Lakh) is
-- backfilled as a giveaway in the same step, then the default flips to false
-- for new campaigns. Guarded, so a re-run never flips a non-giveaway campaign.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name   = 'campaigns'
       AND column_name  = 'has_giveaway'
  ) THEN
    ALTER TABLE public.campaigns ADD COLUMN has_giveaway boolean NOT NULL DEFAULT true;
    ALTER TABLE public.campaigns ALTER COLUMN has_giveaway SET DEFAULT false;
  END IF;
END $$;

ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS summary text;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS coin_boost_multiplier numeric;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS ended_at timestamptz;

ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_summary_len;
ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_summary_len
  CHECK (summary IS NULL OR char_length(summary) <= 280);

ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_coin_boost_range;
ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_coin_boost_range
  CHECK (coin_boost_multiplier IS NULL OR (coin_boost_multiplier > 1 AND coin_boost_multiplier <= 5));

-- A campaign without a giveaway takes no entries, so it needs no activity.
-- The allowed values are unchanged.
ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_activities_shape;
ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_activities_shape CHECK (
    (NOT has_giveaway OR cardinality(activities) >= 1)
    AND activities <@ ARRAY['thriftcoins', 'reel']::text[]
  );

COMMENT ON COLUMN public.campaigns.has_giveaway IS
  'The campaign runs a giveaway (entries, judging, popup flow). Existing campaigns were giveaways (073 backfill).';
COMMENT ON COLUMN public.campaigns.summary IS
  'One or two lines under the name on the campaign page (<= 280 chars).';
COMMENT ON COLUMN public.campaigns.coin_boost_multiplier IS
  'Cashback coins on orders placed while the campaign is live are multiplied by this (1 < x <= 5). NULL = no boost.';
COMMENT ON COLUMN public.campaigns.ended_at IS
  'When the status last turned ended (trigger). Cuts the coin boost window short when ended early.';
COMMENT ON COLUMN public.campaigns.ad_id IS
  'Unused since 073: the poster (070) replaced the old text banner. Kept for history.';

-- ended_at follows the status: stamped when it turns 'ended', cleared when it
-- leaves 'ended'.
CREATE OR REPLACE FUNCTION public.campaigns_stamp_ended_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'ended' THEN
    IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'ended' OR NEW.ended_at IS NULL THEN
      NEW.ended_at := now();
    END IF;
  ELSE
    NEW.ended_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS campaigns_stamp_ended_at ON public.campaigns;
CREATE TRIGGER campaigns_stamp_ended_at
  BEFORE INSERT OR UPDATE OF status ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.campaigns_stamp_ended_at();

-- ── 2. Entries: unique per campaign ─────────────────────────────────────────
-- Same names as before (the create script's table-wide UNIQUEs): the entry
-- functions, the web form and the admin panel all match on them.
ALTER TABLE public.discover_thriftverse_entries
  DROP CONSTRAINT IF EXISTS dt_entries_code_key,
  DROP CONSTRAINT IF EXISTS dt_entries_whatsapp_phone_key;

ALTER TABLE public.discover_thriftverse_entries
  ADD CONSTRAINT dt_entries_code_key UNIQUE (campaign_id, participation_code),
  ADD CONSTRAINT dt_entries_whatsapp_phone_key UNIQUE (campaign_id, whatsapp_phone);

-- ── 3. Entry functions ──────────────────────────────────────────────────────
-- As in 054, but per campaign (the UNIQUE above is per campaign now). Only a
-- campaign with a giveaway can have entries, so any other slug says
-- "available".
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
  RETURN NOT EXISTS (
    SELECT 1
      FROM discover_thriftverse_entries e
      JOIN campaigns c ON c.id = e.campaign_id
     WHERE c.slug = p_slug
       AND c.deleted_at IS NULL
       AND e.whatsapp_phone = v_phone
       AND e.user_id IS DISTINCT FROM auth.uid()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_campaign_whatsapp(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_campaign_whatsapp(text, text) TO authenticated;

-- submit_campaign_entry and resubmit_campaign_entry: copied verbatim from 060,
-- with one change each — the campaign lookup also requires has_giveaway, so a
-- campaign without a giveaway answers 'not_found'. The participation code is
-- still retried on a dt_entries_code_key clash, now within the one campaign.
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

  -- 073: only a campaign with a giveaway takes entries.
  SELECT * INTO v_campaign
    FROM campaigns WHERE slug = p_slug AND deleted_at IS NULL AND has_giveaway;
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

  -- Optional now: a channel left out is fine, one sent must be on its platform.
  IF jsonb_typeof(v_links) <> 'object' THEN
    v_links := '{}'::jsonb;
  END IF;
  FOR v_platform IN SELECT jsonb_object_keys(v_campaign.required_platforms) LOOP
    v_link := btrim(coalesce(v_links ->> v_platform, ''));
    IF v_link <> '' AND NOT campaign_link_matches(v_platform, v_link) THEN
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
        CASE WHEN v_campaign.required_platforms ? 'youtube'   THEN nullif(btrim(v_links ->> 'youtube'), '')   END,
        CASE WHEN v_campaign.required_platforms ? 'instagram' THEN nullif(btrim(v_links ->> 'instagram'), '') END,
        CASE WHEN v_campaign.required_platforms ? 'facebook'  THEN nullif(btrim(v_links ->> 'facebook'), '')  END,
        CASE WHEN v_campaign.required_platforms ? 'tiktok'    THEN nullif(btrim(v_links ->> 'tiktok'), '')    END,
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

REVOKE ALL ON FUNCTION public.submit_campaign_entry(text, text, text, jsonb, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_campaign_entry(text, text, text, jsonb, text, text, text) TO authenticated;

-- resubmit_campaign_entry (060 + the has_giveaway lookup).
CREATE OR REPLACE FUNCTION public.resubmit_campaign_entry(
  p_slug         text,
  p_full_name    text,
  p_whatsapp     text,
  p_social_links jsonb,
  p_activity     text,
  p_reel_url     text DEFAULT NULL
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
  v_entry      discover_thriftverse_entries%ROWTYPE;
  v_name       text := btrim(coalesce(p_full_name, ''));
  v_phone      text := normalize_np_mobile(p_whatsapp);
  v_links      jsonb := coalesce(p_social_links, '{}'::jsonb);
  v_platform   text;
  v_link       text;
  v_reel_url   text := nullif(btrim(coalesce(p_reel_url, '')), '');
  v_coin_id    text;
  v_topup      coin_purchases%ROWTYPE;
  v_constraint text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_signed_in');
  END IF;

  -- 073: only a campaign with a giveaway takes entries.
  SELECT * INTO v_campaign
    FROM campaigns WHERE slug = p_slug AND deleted_at IS NULL AND has_giveaway;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;
  IF v_campaign.status = 'ended' OR now() >= v_campaign.ends_at THEN
    RETURN jsonb_build_object('ok', false, 'error', 'closed');
  END IF;
  IF v_campaign.status <> 'live' OR now() < v_campaign.starts_at THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_open');
  END IF;

  SELECT * INTO v_entry
    FROM discover_thriftverse_entries
   WHERE campaign_id = v_campaign.id AND user_id = v_uid
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_entered');
  END IF;
  IF NOT v_entry.is_disqualified THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_rejected');
  END IF;
  IF NOT v_entry.can_resubmit THEN
    RETURN jsonb_build_object('ok', false, 'error', 'resubmit_not_allowed');
  END IF;

  IF char_length(v_name) NOT BETWEEN 2 AND 100 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_name');
  END IF;
  IF v_phone IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_phone');
  END IF;

  -- Optional now, as in submit_campaign_entry above.
  IF jsonb_typeof(v_links) <> 'object' THEN
    v_links := '{}'::jsonb;
  END IF;
  FOR v_platform IN SELECT jsonb_object_keys(v_campaign.required_platforms) LOOP
    v_link := btrim(coalesce(v_links ->> v_platform, ''));
    IF v_link <> '' AND NOT campaign_link_matches(v_platform, v_link) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_link', 'field', v_platform);
    END IF;
  END LOOP;

  IF p_activity IS NULL OR NOT (p_activity = ANY (v_campaign.activities)) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_activity');
  END IF;

  v_coin_id := v_entry.coin_purchase_id;
  IF p_activity = 'reel' THEN
    IF v_reel_url IS NULL
       OR char_length(v_reel_url) > 500
       OR v_reel_url !~* '^https?://[^[:space:]]+\.[^[:space:]]+$' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_reel_url');
    END IF;
  ELSE
    v_reel_url := NULL;
    IF v_coin_id IS NULL THEN
      v_topup := campaign_qualifying_topup(v_campaign.id, v_uid);
      IF v_topup.transaction_uuid IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'topup_required');
      END IF;
      v_coin_id := v_topup.transaction_uuid;
    END IF;
  END IF;

  BEGIN
    UPDATE discover_thriftverse_entries SET
      full_name        = v_name,
      whatsapp_phone   = v_phone,
      youtube_url      = CASE WHEN v_campaign.required_platforms ? 'youtube'   THEN nullif(btrim(v_links ->> 'youtube'), '')   END,
      instagram_url    = CASE WHEN v_campaign.required_platforms ? 'instagram' THEN nullif(btrim(v_links ->> 'instagram'), '') END,
      facebook_url     = CASE WHEN v_campaign.required_platforms ? 'facebook'  THEN nullif(btrim(v_links ->> 'facebook'), '')  END,
      tiktok_url       = CASE WHEN v_campaign.required_platforms ? 'tiktok'    THEN nullif(btrim(v_links ->> 'tiktok'), '')    END,
      activity         = p_activity,
      reel_url         = v_reel_url,
      coin_purchase_id = v_coin_id,
      -- Back to unjudged. rejection_reason is kept as history for the admin.
      is_disqualified  = false,
      is_winner        = false,
      judged_by        = NULL,
      judged_at        = NULL,
      resubmit_count   = v_entry.resubmit_count + 1,
      resubmitted_at   = now(),
      updated_at       = now()
    WHERE id = v_entry.id;
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint = 'dt_entries_whatsapp_phone_key' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'whatsapp_taken');
    ELSIF v_constraint = 'dt_entries_coin_purchase_key' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'topup_used');
    END IF;
    RETURN jsonb_build_object('ok', false, 'error', 'failed');
  END;

  RETURN jsonb_build_object('ok', true, 'code', v_entry.participation_code, 'whatsapp_phone', v_phone);
END;
$$;

REVOKE ALL ON FUNCTION public.resubmit_campaign_entry(text, text, text, jsonb, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resubmit_campaign_entry(text, text, text, jsonb, text, text) TO authenticated;

-- ── 4. Free delivery linked to a campaign ───────────────────────────────────
-- One free delivery per campaign. ON DELETE SET NULL: a hard-deleted campaign
-- leaves an ordinary (unlinked) free delivery behind.
ALTER TABLE public.free_delivery_campaigns
  ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS free_delivery_campaigns_one_per_campaign
  ON public.free_delivery_campaigns (campaign_id)
  WHERE campaign_id IS NOT NULL AND deleted_at IS NULL;

COMMENT ON COLUMN public.free_delivery_campaigns.campaign_id IS
  'Linked campaign (073). When set, this free delivery only applies while that campaign is live.';

-- True for an unlinked free delivery, or when the linked campaign is live:
-- status live, not deleted, and now() inside its window.
CREATE OR REPLACE FUNCTION public.free_delivery_campaign_link_live(p_campaign_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_campaign_id IS NULL
      OR EXISTS (
           SELECT 1 FROM campaigns c
            WHERE c.id = p_campaign_id
              AND c.deleted_at IS NULL
              AND c.status = 'live'
              AND c.starts_at <= now()
              AND now() < c.ends_at
         );
$$;

REVOKE ALL ON FUNCTION public.free_delivery_campaign_link_live(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.free_delivery_campaign_link_live(uuid) TO anon, authenticated, service_role;

-- The three readers below are copied verbatim from 040 / 042 with only the
-- gate added. Signatures are unchanged, so grants stay as they were.

CREATE OR REPLACE FUNCTION public.get_active_free_delivery_campaign()
RETURNS TABLE (
  campaign_id      uuid,
  name             text,
  description      text,
  min_order_amount numeric,
  delivery_methods text[],
  ends_at          timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.name, c.description, c.min_order_amount, c.delivery_methods, c.ends_at
    FROM free_delivery_campaigns c
   WHERE c.is_active
     AND c.deleted_at IS NULL
     AND free_delivery_campaign_is_live(
           c.condition_type, c.starts_at, c.ends_at, c.max_uses, c.use_count
         )
     -- 073: a free delivery linked to a campaign runs only while that
     -- campaign is live.
     AND free_delivery_campaign_link_live(c.campaign_id)
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.resolve_free_delivery_for_checkout(
  p_items_subtotal numeric,
  p_shipping_option text,
  p_shipping_fee numeric
)
RETURNS TABLE (
  campaign_id              uuid,
  name                     text,
  delivery_discount_amount numeric,
  payable_shipping_fee     numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign free_delivery_campaigns%ROWTYPE;
  v_fee numeric := coalesce(p_shipping_fee, 0);
BEGIN
  IF v_fee <= 0 THEN
    RETURN;
  END IF;

  SELECT * INTO v_campaign
    FROM free_delivery_campaigns c
   WHERE c.is_active
     AND c.deleted_at IS NULL
     AND free_delivery_campaign_is_live(
           c.condition_type, c.starts_at, c.ends_at, c.max_uses, c.use_count
         )
     -- 073: a free delivery linked to a campaign runs only while that
     -- campaign is live.
     AND free_delivery_campaign_link_live(c.campaign_id)
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Minimum order is measured on the ITEM subtotal, never on shipping.
  IF v_campaign.min_order_amount IS NOT NULL
     AND coalesce(p_items_subtotal, 0) < v_campaign.min_order_amount THEN
    RETURN;
  END IF;

  IF p_shipping_option IS NULL
     OR NOT (p_shipping_option = ANY (v_campaign.delivery_methods)) THEN
    RETURN;
  END IF;

  campaign_id              := v_campaign.id;
  name                     := v_campaign.name;
  delivery_discount_amount := v_fee;
  payable_shipping_fee     := 0;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.lock_free_delivery_for_order(
  p_items_subtotal numeric,
  p_shipping_option text,
  p_shipping_fee numeric
)
RETURNS TABLE (
  campaign_id              uuid,
  delivery_discount_amount numeric,
  payable_shipping_fee     numeric
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign free_delivery_campaigns%ROWTYPE;
  v_fee numeric := coalesce(p_shipping_fee, 0);
BEGIN
  -- Nothing to waive on a zero fee (and a "free" free delivery would still burn
  -- a slot off the usage cap).
  IF v_fee <= 0 THEN
    RETURN;
  END IF;

  -- The partial unique index guarantees at most one active row, so this LIMIT 1
  -- is deterministic rather than arbitrary.
  SELECT * INTO v_campaign
    FROM free_delivery_campaigns c
   WHERE c.is_active
     AND c.deleted_at IS NULL
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- 073: a free delivery linked to a campaign runs only while that campaign
  -- is live. A cheap read, so it goes before the filters and the lock.
  IF NOT free_delivery_campaign_link_live(v_campaign.campaign_id) THEN
    RETURN;
  END IF;

  -- Cheap filters first, unlocked. Minimum order is measured on the ITEM
  -- subtotal, never on shipping.
  IF v_campaign.min_order_amount IS NOT NULL
     AND coalesce(p_items_subtotal, 0) < v_campaign.min_order_amount THEN
    RETURN;
  END IF;

  IF p_shipping_option IS NULL
     OR NOT (p_shipping_option = ANY (v_campaign.delivery_methods)) THEN
    RETURN;
  END IF;

  -- Only a usage cap needs the row lock, and only now that we know this order
  -- would actually consume a slot. Re-read under the lock: use_count may have
  -- moved while we waited, which is the whole point.
  IF v_campaign.condition_type = 'usage_cap' THEN
    SELECT * INTO v_campaign
      FROM free_delivery_campaigns c
     WHERE c.id = v_campaign.id
       AND c.is_active
       AND c.deleted_at IS NULL
     FOR UPDATE;

    -- Deactivated or deleted while we waited for the lock.
    IF NOT FOUND THEN
      RETURN;
    END IF;
  END IF;

  IF NOT free_delivery_campaign_is_live(
       v_campaign.condition_type, v_campaign.starts_at, v_campaign.ends_at,
       v_campaign.max_uses, v_campaign.use_count
     ) THEN
    RETURN;
  END IF;

  campaign_id              := v_campaign.id;
  delivery_discount_amount := v_fee;
  payable_shipping_fee     := 0;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.lock_free_delivery_for_order(numeric, text, numeric) FROM PUBLIC;

-- ── 5. Coin boost ───────────────────────────────────────────────────────────
-- award_thriftcoin_for_order, copied verbatim from 019 (its latest
-- definition) with only the boost added. Signature and grants unchanged.
CREATE OR REPLACE FUNCTION public.award_thriftcoin_for_order(p_order_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order        public.orders%ROWTYPE;
  v_settings     public.thriftcoin_settings;
  v_percent      numeric;
  v_reward_coins integer;
  v_buyer_id     uuid;
  -- 073: the biggest coin boost of a campaign that ran when the order was placed.
  v_boost        numeric;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Only completed orders, and only once (idempotent guard).
  IF v_order.status <> 'completed' OR v_order.thriftcoin_awarded_at IS NOT NULL THEN
    RETURN 0;
  END IF;

  -- No reward for orders paid with ThriftCoin. Mark processed so we don't rescan.
  IF coalesce(v_order.paid_with_thriftcoin, false) THEN
    UPDATE public.orders
       SET thriftcoin_awarded = 0,
           thriftcoin_awarded_at = NOW()
     WHERE id = p_order_id;
    RETURN 0;
  END IF;

  -- Resolve the buyer's profile from their email. Guests (no account) earn nothing.
  SELECT u.id INTO v_buyer_id
  FROM auth.users u
  WHERE lower(u.email) = lower(v_order.buyer_email)
  LIMIT 1;

  -- Reward percentage by payment method, from the single admin settings row.
  v_settings := public.get_thriftcoin_settings();
  v_percent := CASE
    WHEN lower(coalesce(v_order.payment_method, '')) LIKE '%esewa%'
      THEN v_settings.esewa_reward_percent
    ELSE v_settings.cod_reward_percent
  END;

  -- 073: coin boost. The largest multiplier among campaigns that went live
  -- with the order placed inside their window (cut short at ended_at when the
  -- admin ended it early); 1 when none.
  SELECT coalesce(max(c.coin_boost_multiplier), 1) INTO v_boost
    FROM public.campaigns c
   WHERE c.coin_boost_multiplier IS NOT NULL
     AND c.deleted_at IS NULL
     AND c.status IN ('live', 'ended')
     AND v_order.created_at >= c.starts_at
     AND v_order.created_at <  least(c.ends_at, coalesce(c.ended_at, c.ends_at));

  -- Reward base = full order total (incl. shipping), times the boost.
  v_reward_coins := floor((coalesce(v_order.amount, 0) * v_percent * v_boost) / 100)::integer;

  IF v_buyer_id IS NOT NULL AND v_reward_coins > 0 THEN
    UPDATE public.profiles
    SET thriftcoin = thriftcoin + v_reward_coins,
        updated_at = NOW()
    WHERE id = v_buyer_id;
  ELSE
    v_reward_coins := 0;
  END IF;

  UPDATE public.orders
  SET thriftcoin_awarded = v_reward_coins,
      thriftcoin_awarded_at = NOW()
  WHERE id = p_order_id;

  RETURN v_reward_coins;
END;
$$;

GRANT EXECUTE ON FUNCTION public.award_thriftcoin_for_order(uuid)
  TO authenticated, service_role;

-- ── 6. Old campaign banner ads ──────────────────────────────────────────────
-- The poster (070) replaced the text banner campaigns.ad_id pointed at. Pause
-- any that are still active (older app builds read them through get_live_ads).
-- Their view and tap numbers are kept; nothing writes campaigns.ad_id now.
UPDATE public.ads a
   SET status = 'paused', updated_at = now()
 WHERE a.status = 'active'
   AND a.id IN (SELECT c.ad_id FROM public.campaigns c WHERE c.ad_id IS NOT NULL);

-- ── 7. Campaign page ────────────────────────────────────────────────────────
-- Everything the app and website campaign pages show, in one call, for
-- guests too:
--   campaign      — basics + is_live / coming_soon / ended
--   offers        — the linked offers that are live right now (072's
--                   _platform_offer_live; only while the campaign itself is
--                   live). The code is shown only for a code offer.
--   free_delivery — the linked free delivery, or null; active = it applies
--                   right now.
-- Draft, deleted and unknown campaigns → null. The giveaway (entries, the
-- viewer's code) stays in get_campaign.
CREATE OR REPLACE FUNCTION public.get_campaign_page(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_c        campaigns%ROWTYPE;
  v_ended    boolean;
  v_live     boolean;
  v_offers   jsonb := '[]'::jsonb;
  v_delivery jsonb;
BEGIN
  SELECT * INTO v_c
    FROM campaigns
   WHERE slug = p_slug
     AND deleted_at IS NULL
     AND status <> 'draft';
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_ended := v_c.status = 'ended' OR now() >= v_c.ends_at;
  v_live  := NOT v_ended AND v_c.status = 'live' AND v_c.starts_at <= now();

  IF v_live THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
             'id',              o.id,
             'name',            o.name,
             'mode',            o.mode,
             'code',            CASE WHEN o.mode = 'code' THEN o.code END,
             'discount_type',   o.discount_type,
             'value',           o.value,
             'max_discount',    o.max_discount,
             'min_order',       o.min_order,
             'all_categories',  o.all_categories,
             'category_ids',    coalesce((
                                  SELECT jsonb_agg(DISTINCT t.category_id)
                                    FROM platform_offer_targets t
                                   WHERE t.offer_id = o.id AND t.subcategory_id IS NULL
                                ), '[]'::jsonb),
             'subcategory_ids', coalesce((
                                  SELECT jsonb_agg(DISTINCT t.subcategory_id)
                                    FROM platform_offer_targets t
                                   WHERE t.offer_id = o.id AND t.subcategory_id IS NOT NULL
                                ), '[]'::jsonb),
             'ends_at',         o.ends_at
           ) ORDER BY o.created_at), '[]'::jsonb)
      INTO v_offers
      FROM platform_offers o
     WHERE o.campaign_id = v_c.id
       -- 072's one "running right now" check: status, dates, uses, budget.
       AND _platform_offer_live(o, now());
  END IF;

  SELECT jsonb_build_object(
           'min_order_amount', f.min_order_amount,
           'delivery_methods', to_jsonb(f.delivery_methods),
           'active',           v_live
                               AND f.is_active
                               AND free_delivery_campaign_is_live(
                                     f.condition_type, f.starts_at, f.ends_at, f.max_uses, f.use_count
                                   )
         )
    INTO v_delivery
    FROM free_delivery_campaigns f
   WHERE f.campaign_id = v_c.id
     AND f.deleted_at IS NULL
   LIMIT 1;

  RETURN jsonb_build_object(
    'campaign', jsonb_build_object(
      'id',                    v_c.id,
      'slug',                  v_c.slug,
      'name',                  v_c.name,
      'summary',               v_c.summary,
      'tagline',               v_c.tagline,
      'poster_wide_url',       v_c.poster_wide_url,
      'poster_tile_url',       v_c.poster_tile_url,
      'starts_at',             v_c.starts_at,
      'ends_at',               v_c.ends_at,
      'status',                v_c.status,
      'is_live',               v_live,
      'coming_soon',           NOT v_ended AND NOT v_live,
      'ended',                 v_ended,
      'has_giveaway',          v_c.has_giveaway,
      'coin_boost_multiplier', v_c.coin_boost_multiplier,
      'updated_at',            v_c.updated_at
    ),
    'offers',        v_offers,
    'free_delivery', v_delivery
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_campaign_page(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_campaign_page(text) TO anon, authenticated;

-- Live campaigns' links, for the website sitemap. Nothing else.
CREATE OR REPLACE FUNCTION public.get_live_campaign_slugs()
RETURNS TABLE (slug text, updated_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.slug, c.updated_at
    FROM campaigns c
   WHERE c.deleted_at IS NULL
     AND c.status = 'live'
     AND c.starts_at <= now()
     AND now() < c.ends_at
   ORDER BY c.starts_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_live_campaign_slugs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_campaign_slugs() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- Verify:
--   SELECT get_campaign_page('lucky-lakh');               -- has_giveaway true, offers []
--   SELECT has_giveaway FROM campaigns;                    -- true for every pre-073 row
--   SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--    WHERE conname IN ('dt_entries_code_key', 'dt_entries_whatsapp_phone_key');
--     -- UNIQUE (campaign_id, participation_code) / (campaign_id, whatsapp_phone)
--   SELECT * FROM get_active_free_delivery_campaign();    -- empty while a linked campaign isn't live
