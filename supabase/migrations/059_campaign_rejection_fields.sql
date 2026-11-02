-- =====================================================
-- Campaigns: point a rejection at the answers to fix
-- =====================================================
-- 058 gave a rejected entry one overall reason. Now (user, 2026-10-08) the
-- admin can also flag the exact answers that need fixing, each with a short
-- note, so the entrant's fix form marks those fields:
--
--   rejection_fields jsonb, e.g.
--     { "instagram": "We couldn't find your follow", "reel_url": "This reel is private" }
--   Keys: full_name, whatsapp, youtube, instagram, facebook, tiktok,
--         reel_url, topup, mention. The admin panel writes it with the service
--         role and keeps it to those keys; the app ignores any it doesn't know.
--   Kept after a resubmit as history, like rejection_reason.
--
-- get_campaign is recreated from 058 with only 'rejection_fields' added to
-- the entry (empty unless the entry is rejected).
--
-- Needs 058. Idempotent and safe to re-run.
-- =====================================================

-- ── 1. Column ───────────────────────────────────────────────────────────────
ALTER TABLE public.discover_thriftverse_entries
  ADD COLUMN IF NOT EXISTS rejection_fields jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.discover_thriftverse_entries
  DROP CONSTRAINT IF EXISTS dt_entries_rejection_fields_object;
ALTER TABLE public.discover_thriftverse_entries
  ADD CONSTRAINT dt_entries_rejection_fields_object
  CHECK (jsonb_typeof(rejection_fields) = 'object');

COMMENT ON COLUMN public.discover_thriftverse_entries.rejection_fields IS
  'With is_disqualified: answer key -> note for the entrant, marking what to fix.';

-- ── 2. get_campaign ─────────────────────────────────────────────────────────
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
        -- Which answers to fix, each with the admin's note (059).
        'rejection_fields', CASE WHEN v_row.is_disqualified THEN v_row.rejection_fields ELSE '{}'::jsonb END,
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

NOTIFY pgrst, 'reload schema';

-- Verify:
--   UPDATE discover_thriftverse_entries
--      SET is_disqualified = true, rejection_reason = 'Two things to fix',
--          rejection_fields = '{"instagram": "Follow not found"}'
--    WHERE participation_code = '<code>';
--   SELECT get_campaign('lucky-lakh') -> 'entry' -> 'rejection_fields';  -- as that user
