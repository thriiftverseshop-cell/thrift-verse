-- =====================================================
-- Campaigns: following without handing over handles
-- =====================================================
-- The entry form no longer asks for the entrant's YouTube / Instagram /
-- Facebook / TikTok profile. They tick "I've followed Thriftverse on ..."
-- (each channel linked) and winners are asked for their usernames when
-- they're contacted (user, 2026-10-09).
--
--   1. submit_campaign_entry  — recreated from 057; a required channel may be
--      left out. One that IS sent (older app builds) is still checked against
--      campaign_link_matches and stored as before; a missing one stores NULL.
--   2. resubmit_campaign_entry — recreated from 058 with the same change.
--
-- The *_url columns are already nullable (054) and their CHECKs only apply
-- to a value that's present. Signatures are unchanged, so no grants move.
-- Needs 057 applied first (this replaces its submit_campaign_entry).
--
-- Apply BEFORE shipping the app build without the follow fields: the old
-- functions refuse an entry without links ('invalid_link').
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

-- ── 2. Resubmit ─────────────────────────────────────────────────────────────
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

NOTIFY pgrst, 'reload schema';

-- Verify (as a signed-in entrant, campaign live):
--   SELECT submit_campaign_entry('lucky-lakh', 'Full Name', '98XXXXXXXX', '{}'::jsonb, 'reel', 'https://www.instagram.com/reel/x');
--     -- ok, no 'invalid_link'; the entry's *_url columns are NULL
--   SELECT submit_campaign_entry('lucky-lakh', ..., '{"instagram":"https://example.com/x"}'::jsonb, ...) ->> 'error';
--     -- still 'invalid_link' for a link on the wrong site
