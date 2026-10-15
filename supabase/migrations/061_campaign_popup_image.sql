-- =====================================================
-- Campaigns: a popup image
-- =====================================================
-- The admin uploads one image per campaign; the app shows it in a popup when
-- Home opens, and tapping it opens the campaign (user, 2026-10-14).
--
--   1. campaigns.popup_image_url — null means no popup.
--   2. get_campaign_popup() — the running campaign's slug and popup image, for
--      guests too. Coming soon counts as running, like the home banner.
--
-- Idempotent and safe to re-run.
-- =====================================================

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS popup_image_url text
  CHECK (popup_image_url IS NULL OR popup_image_url ~ '^https://');

CREATE OR REPLACE FUNCTION public.get_campaign_popup()
RETURNS TABLE (slug text, popup_image_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.slug, c.popup_image_url
    FROM campaigns c
   WHERE c.deleted_at IS NULL
     AND c.popup_image_url IS NOT NULL
     AND c.ends_at > now()
     AND (c.status = 'coming_soon'
          OR (c.status = 'live' AND c.starts_at <= now()))
   ORDER BY c.starts_at DESC
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_campaign_popup() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_campaign_popup() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
