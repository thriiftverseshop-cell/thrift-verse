-- =====================================================
-- Campaigns: no popup once you've entered
-- =====================================================
-- The popup's "Participate now" kept showing to people who had already
-- entered the running campaign (user, 2026-10-26).
--
--   1. get_campaign_popup() — same as 061, but skips a campaign the signed-in
--      account already has an entry in (rejected ones too: their fix-and-
--      resubmit lives on the campaign screen). Guests have no auth.uid(), so
--      they still see it.
--
-- Idempotent and safe to re-run.
-- =====================================================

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
     AND NOT EXISTS (
           SELECT 1
             FROM discover_thriftverse_entries e
            WHERE e.campaign_id = c.id
              AND e.user_id = auth.uid()
         )
   ORDER BY c.starts_at DESC
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_campaign_popup() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_campaign_popup() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
