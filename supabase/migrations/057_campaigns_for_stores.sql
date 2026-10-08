-- =====================================================
-- Campaigns: open to store accounts
-- =====================================================
-- 054 kept store accounts out of campaigns. They're in now (user,
-- 2026-10-08): a store enters exactly like a shopper — same form, rules and
-- one entry per account and per WhatsApp number.
--
--   1. submit_campaign_entry no longer refuses a store account. Recreated
--      from 054 with only the `store_account` check removed; the error key
--      stays in the app for older builds.
--   2. get_live_ads shows campaign banners to store accounts too. Recreated
--      from 056 with only the store clause removed (same return type, so no
--      drop needed).
--
-- get_campaign still returns is_store; it's informational now, nothing
-- gates on it. Needs 056 applied first.
--
-- Idempotent and safe to re-run.
-- =====================================================

-- ── 1. Entry ────────────────────────────────────────────────────────────────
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

REVOKE ALL ON FUNCTION public.submit_campaign_entry(text, text, text, jsonb, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_campaign_entry(text, text, text, jsonb, text, text, text) TO authenticated;

-- ── 2. Live ads ─────────────────────────────────────────────────────────────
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
             -- Coming soon, or live and open; never past its close.
             c.id IS NOT NULL
             AND c.ends_at > now()
             AND (c.status = 'coming_soon'
                  OR (c.status = 'live' AND c.starts_at <= now()))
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

-- Verify (as a store account):
--   SELECT id, headline, coming_soon FROM get_live_ads('home_hero', false);  -- includes the campaign banner
--   SELECT submit_campaign_entry('lucky-lakh', ...) ->> 'error';              -- no longer 'store_account'
