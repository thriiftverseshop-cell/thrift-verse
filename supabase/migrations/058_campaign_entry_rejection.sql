-- =====================================================
-- Campaigns: rejecting an entry, and resubmitting it
-- =====================================================
-- An admin could already disqualify an entry, but the entrant never knew:
-- the app kept showing "You're officially in". Now (user, 2026-10-08):
--
--   1. discover_thriftverse_entries gains
--        rejection_reason - the reason the ENTRANT sees (admin_notes stays
--                           internal). Kept after a resubmit as history.
--        can_resubmit     - false for a final rejection (fraud, duplicate);
--                           true lets them fix the entry and send it again.
--        resubmit_count / resubmitted_at
--   2. get_campaign's entry carries its status ('entered' | 'rejected'), the
--      reason, whether it can be resubmitted, the entrant's own answers (to
--      prefill the fix) and the top-up behind it — so the app can say "your
--      top-up still counts, no need to pay again".
--   3. resubmit_campaign_entry(...) fixes the SAME row: same participation
--      code, same top-up kept attached, back to unjudged for review. Only
--      while the campaign is open, and only a rejected, resubmittable entry.
--
-- Rejecting and notifying stay in the admin panel (judgeCampaignEntry), which
-- writes these columns with the service role.
--
-- Idempotent and safe to re-run.
-- =====================================================

-- ── 1. Columns ──────────────────────────────────────────────────────────────
ALTER TABLE public.discover_thriftverse_entries
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS can_resubmit     boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS resubmit_count   integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS resubmitted_at   timestamptz;

ALTER TABLE public.discover_thriftverse_entries
  DROP CONSTRAINT IF EXISTS dt_entries_rejection_reason_len;
ALTER TABLE public.discover_thriftverse_entries
  ADD CONSTRAINT dt_entries_rejection_reason_len
  CHECK (rejection_reason IS NULL OR char_length(rejection_reason) <= 300);

COMMENT ON COLUMN public.discover_thriftverse_entries.rejection_reason IS
  'Shown to the entrant when is_disqualified. admin_notes stays internal.';
COMMENT ON COLUMN public.discover_thriftverse_entries.can_resubmit IS
  'With is_disqualified: true lets the entrant fix and resubmit; false is final.';

-- ── 2. get_campaign ─────────────────────────────────────────────────────────
-- As in 054, plus the entry fields above. The qualifying top-up (and the
-- pending flag) is also worked out for a rejected entry with no top-up of
-- its own, which may switch to the ThriftCoin activity when fixing.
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
  v_row      discover_thriftverse_entries%ROWTYPE;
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

    SELECT * INTO v_row
      FROM discover_thriftverse_entries e
     WHERE e.campaign_id = v_campaign.id AND e.user_id = v_uid;

    IF FOUND THEN
      v_entry := jsonb_build_object(
        'code',             v_row.participation_code,
        'full_name',        v_row.full_name,
        'whatsapp_phone',   v_row.whatsapp_phone,
        'activity',         v_row.activity,
        'created_at',       v_row.created_at,
        'status',           CASE WHEN v_row.is_disqualified THEN 'rejected' ELSE 'entered' END,
        'rejection_reason', CASE WHEN v_row.is_disqualified THEN v_row.rejection_reason END,
        'can_resubmit',     v_row.can_resubmit,
        'resubmit_count',   v_row.resubmit_count,
        'resubmitted_at',   v_row.resubmitted_at,
        'reel_url',         v_row.reel_url,
        'social_links',     jsonb_strip_nulls(jsonb_build_object(
                              'youtube',   v_row.youtube_url,
                              'instagram', v_row.instagram_url,
                              'facebook',  v_row.facebook_url,
                              'tiktok',    v_row.tiktok_url
                            )),
        -- The top-up behind this entry; it carries over to a resubmit.
        'topup',            (SELECT jsonb_build_object(
                                      'base_npr',   cp.base_npr,
                                      'coins',      cp.coins,
                                      'created_at', cp.created_at)
                               FROM coin_purchases cp
                              WHERE cp.transaction_uuid = v_row.coin_purchase_id)
      );
    END IF;

    IF v_entry IS NULL OR (v_row.is_disqualified AND v_row.coin_purchase_id IS NULL) THEN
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

REVOKE ALL ON FUNCTION public.get_campaign(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_campaign(text) TO anon, authenticated;

-- ── 3. resubmit_campaign_entry ──────────────────────────────────────────────
-- Fixes the viewer's rejected entry in place. Same checks as
-- submit_campaign_entry (054/057) for the fields; returns the same shape.
-- Extra error keys: not_entered, not_rejected, resubmit_not_allowed.
--
-- The top-up never has to be paid twice: an entry that already has one keeps
-- it, whichever activity it's resubmitted under. Only an entry with none that
-- switches to ThriftCoin needs a qualifying top-up, as on first entry.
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
      youtube_url      = CASE WHEN v_campaign.required_platforms ? 'youtube'   THEN btrim(v_links ->> 'youtube')   END,
      instagram_url    = CASE WHEN v_campaign.required_platforms ? 'instagram' THEN btrim(v_links ->> 'instagram') END,
      facebook_url     = CASE WHEN v_campaign.required_platforms ? 'facebook'  THEN btrim(v_links ->> 'facebook')  END,
      tiktok_url       = CASE WHEN v_campaign.required_platforms ? 'tiktok'    THEN btrim(v_links ->> 'tiktok')    END,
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

-- Verify:
--   UPDATE discover_thriftverse_entries
--      SET is_disqualified = true, rejection_reason = 'Instagram follow not found', can_resubmit = true
--    WHERE participation_code = '<code>';
--   SELECT get_campaign('lucky-lakh') -> 'entry';   -- status 'rejected' + reason, as that user
--   SELECT resubmit_campaign_entry('lucky-lakh', ...);  -- same code back; status 'entered' again
