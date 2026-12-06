-- =====================================================
-- Migration 070: Schedule admin notifications
-- =====================================================
-- An admin can queue a notification to go out later instead of sending it now.
-- A scheduled row sits in admin_notification_broadcasts with status 'scheduled'
-- and a scheduled_for time; the admin app's cron route
-- (/api/cron/scheduled-notifications) sends whatever is due, then the row moves
-- through the usual 'sending' -> 'completed' states. The audience is resolved
-- when it is SENT, not when it was scheduled.
--
--   scheduled  waiting for scheduled_for; nothing delivered yet
--   cancelled  an admin cancelled it before it went out
--
-- Requires 064 and 065. Written and read only by the admin server actions (service role).
-- =====================================================

ALTER TABLE public.admin_notification_broadcasts
  ADD COLUMN IF NOT EXISTS scheduled_for timestamptz;

ALTER TABLE public.admin_notification_broadcasts
  DROP CONSTRAINT IF EXISTS admin_notification_broadcasts_status_check;
ALTER TABLE public.admin_notification_broadcasts
  ADD CONSTRAINT admin_notification_broadcasts_status_check
    CHECK (status IN ('scheduled', 'sending', 'partial', 'completed', 'failed', 'withdrawn', 'cancelled'));

-- The cron looks for due rows every few minutes; only scheduled rows are indexed.
CREATE INDEX IF NOT EXISTS admin_notification_broadcasts_due_idx
  ON public.admin_notification_broadcasts (scheduled_for)
  WHERE status = 'scheduled';

COMMENT ON COLUMN public.admin_notification_broadcasts.scheduled_for IS
  'When a scheduled notification should go out. Set only for rows created with status scheduled.';

NOTIFY pgrst, 'reload schema';

-- =====================================================
-- Running the schedule (pick ONE; see the admin README / PR notes)
-- =====================================================
-- The app can only send when something calls its cron route. Options:
--   * Vercel Cron on a plan that allows sub-daily schedules
--       { "path": "/api/cron/scheduled-notifications", "schedule": "*/5 * * * *" }
--   * An external pinger (GitHub Actions, cron-job.org) hitting
--       https://<admin-host>/api/cron/scheduled-notifications  with  Authorization: Bearer <CRON_SECRET>
--   * Supabase pg_cron + pg_net (free plan friendly). Needs both extensions on:
--       select cron.schedule(
--         'send-scheduled-notifications', '*/5 * * * *',
--         $$ select net.http_post(
--              url := 'https://<admin-host>/api/cron/scheduled-notifications',
--              headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>')
--            ) $$
--       );
--     Remove it later with: select cron.unschedule('send-scheduled-notifications');
--
-- ROLLBACK:
--   DROP INDEX IF EXISTS public.admin_notification_broadcasts_due_idx;
--   UPDATE public.admin_notification_broadcasts SET status = 'failed' WHERE status IN ('scheduled', 'cancelled');
--   ALTER TABLE public.admin_notification_broadcasts DROP CONSTRAINT IF EXISTS admin_notification_broadcasts_status_check;
--   ALTER TABLE public.admin_notification_broadcasts ADD CONSTRAINT admin_notification_broadcasts_status_check
--     CHECK (status IN ('sending', 'partial', 'completed', 'failed', 'withdrawn'));
--   ALTER TABLE public.admin_notification_broadcasts DROP COLUMN IF EXISTS scheduled_for;
