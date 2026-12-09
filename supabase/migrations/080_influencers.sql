-- =====================================================
-- 080 — Influencers: apply in the app, admin reviews
-- =====================================================
-- Any signed-in user (closet or store) can apply to be a Thriftverse
-- influencer from the app. An admin approves or rejects the application (with
-- a reason) in the admin panel; a rejected applicant can fix it and resubmit.
-- Approval turns on profiles.is_influencer and also makes the person a
-- Founder Circle creator — the two programmes are the same people.
--
-- The admin can also set three percentages — the buyer discount, the
-- influencer's commission and the seller's share — as defaults in settings and
-- per influencer. They are SAVED ONLY for now: nothing in checkout reads them
-- yet. Influencer promo codes come in a later phase.
--
-- What it does:
--   1. influencer_settings — one row (id = 1) holding the default percentages.
--      Signed-in users may read it; writes: service role (admin panel).
--   2. influencer_applications — one row per user, re-used on resubmit.
--      status: pending → approved | rejected; approved → revoked.
--      Optional per-influencer percentage overrides (NULL = use the default).
--      The applicant reads their own row; writes go through the RPCs below.
--   3. profiles.is_influencer + influencer_approved_at. A guard trigger puts
--      them back if the app (anon / authenticated) tries to change them, so
--      only the review RPCs (service role) and the SQL editor can.
--   4. RPCs. App: submit_influencer_application.
--      Service role only: approve_influencer_application,
--      reject_influencer_application (pending → rejected, approved → revoked).
--
-- Depends on: profiles with the Founder Circle columns (is_founder,
-- is_founder_creator, founder_verified_at).
-- Safe to run twice. NOT applied — the user applies it.
-- Every statement stands alone (the SQL editor may use separate connections).
-- =====================================================

-- Stop early, with a plain message, if the Founder Circle columns are missing.
DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_founder_creator'
  ) THEN
    RAISE EXCEPTION 'profiles.is_founder_creator is missing — run the Founder Circle profile migration before 080.';
  END IF;
  IF to_regprocedure('public.handle_updated_at()') IS NULL THEN
    RAISE EXCEPTION 'public.handle_updated_at() is missing — run create-profiles-table.sql before 080.';
  END IF;
END
$guard$;

-- =====================================================
-- 1. influencer_settings (default percentages)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.influencer_settings (
  id                            integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  buyer_discount_percent        numeric(5,2) NOT NULL DEFAULT 0
    CHECK (buyer_discount_percent BETWEEN 0 AND 100),
  influencer_commission_percent numeric(5,2) NOT NULL DEFAULT 0
    CHECK (influencer_commission_percent BETWEEN 0 AND 100),
  seller_share_percent          numeric(5,2) NOT NULL DEFAULT 0
    CHECK (seller_share_percent BETWEEN 0 AND 100),
  updated_at                    timestamptz NOT NULL DEFAULT now(),
  updated_by                    uuid
);

INSERT INTO public.influencer_settings (id) VALUES (1)
  ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS set_updated_at ON public.influencer_settings;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.influencer_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.influencer_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Signed-in users read influencer settings" ON public.influencer_settings;
CREATE POLICY "Signed-in users read influencer settings"
  ON public.influencer_settings FOR SELECT
  TO authenticated
  USING (true);

GRANT SELECT ON public.influencer_settings TO authenticated;
GRANT ALL ON public.influencer_settings TO service_role;

-- =====================================================
-- 2. influencer_applications
-- =====================================================
CREATE TABLE IF NOT EXISTS public.influencer_applications (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                       uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- What the applicant sends. At least one link (checked below).
  instagram_url                 text,
  tiktok_url                    text,
  other_url                     text,
  follower_count                integer NOT NULL CHECK (follower_count >= 0),
  niche                         text NOT NULL CHECK (char_length(btrim(niche)) BETWEEN 1 AND 60),
  about                         text CHECK (about IS NULL OR char_length(about) <= 500),

  -- Review
  status                        text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
  rejection_reason              text,
  admin_notes                   text,
  submitted_at                  timestamptz NOT NULL DEFAULT now(),
  reviewed_at                   timestamptz,
  reviewed_by                   uuid,

  -- Per-influencer overrides of influencer_settings. NULL = use the default.
  buyer_discount_percent        numeric(5,2)
    CHECK (buyer_discount_percent IS NULL OR buyer_discount_percent BETWEEN 0 AND 100),
  influencer_commission_percent numeric(5,2)
    CHECK (influencer_commission_percent IS NULL OR influencer_commission_percent BETWEEN 0 AND 100),
  seller_share_percent          numeric(5,2)
    CHECK (seller_share_percent IS NULL OR seller_share_percent BETWEEN 0 AND 100),

  created_at                    timestamptz NOT NULL DEFAULT now(),
  updated_at                    timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT influencer_applications_one_link CHECK (
    nullif(btrim(coalesce(instagram_url, '')), '') IS NOT NULL
    OR nullif(btrim(coalesce(tiktok_url, '')), '') IS NOT NULL
    OR nullif(btrim(coalesce(other_url, '')), '') IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_influencer_applications_status_submitted
  ON public.influencer_applications (status, submitted_at DESC);

DROP TRIGGER IF EXISTS set_updated_at ON public.influencer_applications;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.influencer_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.influencer_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants read their own influencer application" ON public.influencer_applications;
CREATE POLICY "Applicants read their own influencer application"
  ON public.influencer_applications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

GRANT SELECT ON public.influencer_applications TO authenticated;
GRANT ALL ON public.influencer_applications TO service_role;

-- =====================================================
-- 3. profiles.is_influencer (+ guard)
-- =====================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_influencer boolean NOT NULL DEFAULT false;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS influencer_approved_at timestamptz;

-- The app updates profiles directly, so a signed-in user could otherwise make
-- themselves an influencer. Put the two columns back on any app write; the
-- service role (admin RPCs) and the SQL editor (no JWT role) pass through.
CREATE OR REPLACE FUNCTION public._guard_profile_influencer_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF coalesce(auth.role(), '') IN ('anon', 'authenticated') THEN
    NEW.is_influencer := OLD.is_influencer;
    NEW.influencer_approved_at := OLD.influencer_approved_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_influencer_columns ON public.profiles;
CREATE TRIGGER guard_profile_influencer_columns
  BEFORE UPDATE OF is_influencer, influencer_approved_at ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public._guard_profile_influencer_columns();

-- =====================================================
-- 4. RPCs
-- =====================================================

-- App: send (or resend) your application. Creates the row, or — while it is
-- pending, rejected or revoked — replaces the answers and puts it back to
-- pending. An approved influencer can't apply again.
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

-- Admin: approve. Turns on is_influencer and Founder Circle (creator), and
-- saves any percentage overrides (NULL = keep the default).
CREATE OR REPLACE FUNCTION public.approve_influencer_application(
  p_application_id                uuid,
  p_admin_id                      uuid,
  p_buyer_discount_percent        numeric DEFAULT NULL,
  p_influencer_commission_percent numeric DEFAULT NULL,
  p_seller_share_percent          numeric DEFAULT NULL
)
RETURNS public.influencer_applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.influencer_applications;
BEGIN
  SELECT * INTO v_row
  FROM public.influencer_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'application_not_found';
  END IF;
  IF v_row.status = 'approved' THEN
    RAISE EXCEPTION 'already_approved';
  END IF;

  UPDATE public.influencer_applications SET
    status                        = 'approved',
    rejection_reason              = NULL,
    reviewed_at                   = now(),
    reviewed_by                   = p_admin_id,
    buyer_discount_percent        = p_buyer_discount_percent,
    influencer_commission_percent = p_influencer_commission_percent,
    seller_share_percent          = p_seller_share_percent
  WHERE id = p_application_id
  RETURNING * INTO v_row;

  UPDATE public.profiles SET
    is_influencer          = true,
    influencer_approved_at = now(),
    is_founder             = true,
    is_founder_creator     = true,
    founder_verified_at    = coalesce(founder_verified_at, now())
  WHERE id = v_row.user_id;

  RETURN v_row;
END;
$$;

-- Admin: reject a pending application, or revoke an approved influencer.
-- Either way a reason is required and is shown to the user. Revoking turns
-- is_influencer off; the Founder badge stays (it is permanent).
CREATE OR REPLACE FUNCTION public.reject_influencer_application(
  p_application_id uuid,
  p_admin_id       uuid,
  p_reason         text
)
RETURNS public.influencer_applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_row    public.influencer_applications;
BEGIN
  IF v_reason IS NULL THEN
    RAISE EXCEPTION 'reason_required';
  END IF;

  SELECT * INTO v_row
  FROM public.influencer_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'application_not_found';
  END IF;
  IF v_row.status IN ('rejected', 'revoked') THEN
    RAISE EXCEPTION 'already_rejected';
  END IF;

  UPDATE public.influencer_applications SET
    status           = CASE WHEN v_row.status = 'approved' THEN 'revoked' ELSE 'rejected' END,
    rejection_reason = v_reason,
    reviewed_at      = now(),
    reviewed_by      = p_admin_id
  WHERE id = p_application_id
  RETURNING * INTO v_row;

  UPDATE public.profiles SET
    is_influencer          = false,
    influencer_approved_at = NULL
  WHERE id = v_row.user_id;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_influencer_application(text, text, text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_influencer_application(text, text, text, integer, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.approve_influencer_application(uuid, uuid, numeric, numeric, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_influencer_application(uuid, uuid, numeric, numeric, numeric) TO service_role;

REVOKE ALL ON FUNCTION public.reject_influencer_application(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reject_influencer_application(uuid, uuid, text) TO service_role;
