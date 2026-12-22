-- =====================================================
-- 088 — Only verified accounts can apply to be an influencer
-- =====================================================
-- 080 let any signed-in user apply. Now the account (closet or store) must be
-- verified first: profiles.is_verified, set when an admin approves the
-- verification request. This also covers editing and resubmitting.
--
-- Only submit_influencer_application changes — it is the 080 version plus the
-- 'not_verified' check. Applications already sent and influencers already
-- approved are left alone.
--
-- Depends on: 080. Safe to run twice. NOT applied — the user applies it.
-- =====================================================

CREATE OR REPLACE FUNCTION public.submit_influencer_application(
  p_instagram_url  text,
  p_tiktok_url     text,
  p_other_url      text,
  p_follower_count integer,
  p_niche          text,
  p_about          text
)
RETURNS public.influencer_applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_instagram text := nullif(btrim(coalesce(p_instagram_url, '')), '');
  v_tiktok    text := nullif(btrim(coalesce(p_tiktok_url, '')), '');
  v_other     text := nullif(btrim(coalesce(p_other_url, '')), '');
  v_niche     text := nullif(btrim(coalesce(p_niche, '')), '');
  v_about     text := nullif(btrim(coalesce(p_about, '')), '');
  v_existing  public.influencer_applications;
  v_row       public.influencer_applications;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_signed_in' USING HINT = 'Sign in to apply.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = v_uid AND is_verified IS TRUE
  ) THEN
    RAISE EXCEPTION 'not_verified' USING HINT = 'Get your account verified before applying.';
  END IF;
  IF v_instagram IS NULL AND v_tiktok IS NULL AND v_other IS NULL THEN
    RAISE EXCEPTION 'link_required' USING HINT = 'Add at least one social media link.';
  END IF;
  IF p_follower_count IS NULL OR p_follower_count < 0 THEN
    RAISE EXCEPTION 'invalid_follower_count' USING HINT = 'Enter your follower count.';
  END IF;
  IF v_niche IS NULL OR char_length(v_niche) > 60 THEN
    RAISE EXCEPTION 'invalid_niche' USING HINT = 'Pick what you post about.';
  END IF;
  IF v_about IS NOT NULL AND char_length(v_about) > 500 THEN
    RAISE EXCEPTION 'about_too_long' USING HINT = 'Keep it under 500 characters.';
  END IF;

  SELECT * INTO v_existing
  FROM public.influencer_applications
  WHERE user_id = v_uid
  FOR UPDATE;

  IF FOUND AND v_existing.status = 'approved' THEN
    RAISE EXCEPTION 'already_influencer' USING HINT = 'You are already a Thriftverse influencer.';
  END IF;

  INSERT INTO public.influencer_applications AS a (
    user_id, instagram_url, tiktok_url, other_url, follower_count, niche, about,
    status, rejection_reason, submitted_at, reviewed_at, reviewed_by
  )
  VALUES (
    v_uid, v_instagram, v_tiktok, v_other, p_follower_count, v_niche, v_about,
    'pending', NULL, now(), NULL, NULL
  )
  ON CONFLICT (user_id) DO UPDATE SET
    instagram_url    = EXCLUDED.instagram_url,
    tiktok_url       = EXCLUDED.tiktok_url,
    other_url        = EXCLUDED.other_url,
    follower_count   = EXCLUDED.follower_count,
    niche            = EXCLUDED.niche,
    about            = EXCLUDED.about,
    status           = 'pending',
    rejection_reason = NULL,
    submitted_at     = now(),
    reviewed_at      = NULL,
    reviewed_by      = NULL
  RETURNING a.* INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_influencer_application(text, text, text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_influencer_application(text, text, text, integer, text, text) TO authenticated, service_role;

-- Verify (expect true):
-- SELECT prosrc LIKE '%not_verified%' FROM pg_proc WHERE proname = 'submit_influencer_application';
