-- =====================================================
-- Migration 064: Admin notification broadcasts (send log + progress)
-- =====================================================
-- Log for custom notifications sent from the admin panel's Notifications
-- page. One row per send, whatever the audience size. Each recipient still
-- gets their own row in public.notifications (type 'admin_announcement') so
-- it shows in the app's notification feed; this table records what was sent,
-- to whom, by whom, and how delivery is going.
--
-- Audience shapes:
--   * 'all'      -> every user
--   * 'category' -> audience_category in ('seller', 'influencer', 'buyer')
--                   (see admin src/lib/utils/user-category.ts)
--   * 'users'    -> the explicit user_ids list
--
-- Progress: sends are processed in paced batches inside a single request
-- (Vercel Hobby caps a request at 60s; Supabase free Realtime caps message
-- throughput), so a send can stop part-way and be resumed.
--   status          'sending'   -> in progress (or interrupted if stale)
--                   'partial'   -> stopped at the time budget; resumable
--                   'completed' -> every recipient has a notification row
--                   'failed'    -> errored; resumable
--   delivered_count  recipients that have their in-app notification row
--
-- Each notification row carries data->>'broadcast_id', which is how a resume
-- skips users who already got the message. The partial index keeps that
-- lookup cheap without touching any other notification type.
--
-- Written and read only by the admin server actions via the service-role key.
-- RLS is enabled with no policies, so anon/authenticated clients see nothing.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.admin_notification_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  href text,
  audience_type text NOT NULL
    CHECK (audience_type IN ('all', 'category', 'users')),
  audience_category text
    CHECK (audience_category IS NULL OR audience_category IN ('seller', 'influencer', 'buyer')),
  user_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'sending'
    CHECK (status IN ('sending', 'partial', 'completed', 'failed')),
  recipient_count integer NOT NULL DEFAULT 0,
  delivered_count integer NOT NULL DEFAULT 0,
  push_sent_count integer NOT NULL DEFAULT 0,
  push_failed_count integer NOT NULL DEFAULT 0,
  error text,
  sent_by uuid,
  sent_by_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT admin_notification_broadcasts_category_check CHECK (
    (audience_type = 'category') = (audience_category IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS admin_notification_broadcasts_created_at_idx
  ON public.admin_notification_broadcasts (created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_admin_broadcast_idx
  ON public.notifications ((data->>'broadcast_id'), user_id)
  WHERE type = 'admin_announcement';

ALTER TABLE public.admin_notification_broadcasts ENABLE ROW LEVEL SECURITY;
