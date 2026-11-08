-- =====================================================
-- Migration 065: Admin notification cleanup + withdraw
-- =====================================================
-- Run after 064.
--
-- 1. Nightly cleanup: admin announcements are promotional and go stale, and
--    each send adds one public.notifications row per recipient. Rows of type
--    'admin_announcement' older than 30 days are deleted every night.
--    Only this type is touched — order, payment, follow etc. are untouched.
--    The send log (admin_notification_broadcasts) is kept.
--
-- 2. Withdraw: an admin can pull a sent broadcast out of every user's in-app
--    list (push notifications can't be unsent). The notification rows are
--    soft-deleted (is_deleted = TRUE, as the app's swipe-to-delete and 049 do)
--    and the log row is marked 'withdrawn'.
-- =====================================================

-- ---------- 1. Nightly cleanup ----------
CREATE OR REPLACE FUNCTION public.purge_old_admin_announcements()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.notifications
   WHERE type = 'admin_announcement'
     AND created_at < now() - interval '30 days';
END;
$$;

-- 02:00 Nepal time (20:15 UTC). No-op if pg_cron is unavailable, so the
-- migration still applies; the job can then be scheduled by hand.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('purge-old-admin-announcements')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-old-admin-announcements');
    PERFORM cron.schedule(
      'purge-old-admin-announcements',
      '15 20 * * *',
      $cron$ SELECT public.purge_old_admin_announcements() $cron$
    );
  END IF;
END $$;

-- ---------- 2. Withdraw ----------
ALTER TABLE public.admin_notification_broadcasts
  DROP CONSTRAINT IF EXISTS admin_notification_broadcasts_status_check;
ALTER TABLE public.admin_notification_broadcasts
  ADD CONSTRAINT admin_notification_broadcasts_status_check
    CHECK (status IN ('sending', 'partial', 'completed', 'failed', 'withdrawn'));

ALTER TABLE public.admin_notification_broadcasts
  ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz,
  ADD COLUMN IF NOT EXISTS withdrawn_by_email text;

-- =====================================================
-- Verify (SQL Editor):
--   SELECT jobname, schedule FROM cron.job
--    WHERE jobname = 'purge-old-admin-announcements';
-- =====================================================
