-- =====================================================
-- 083 — App analytics events (the weekly tracking report)
-- =====================================================
-- The app records what people do — searches, filters, product views,
-- checkouts, listings, referrals, failed requests — for the team's weekly
-- report ("Thriftverse — Mobile App Analytics Tracking"). Each event is one
-- row; its details are in `params`. Report queries:
-- supabase/analytics-weekly-report.sql.
--
-- What it does:
--   1. analytics_events — one row per event. The app sends rows in batches
--      (lib/analytics/sink.ts). Size limits keep a bad client from writing
--      huge rows.
--   2. A trigger sets user_id from the caller's login (auth.uid()) and
--      created_at from the server clock, so neither can be faked. Guests
--      have user_id NULL and are counted by anonymous_id (a random id kept
--      on the device).
--   3. RLS: the app (anon + authenticated) may only INSERT. Nobody reads
--      through the API; reports run in the SQL editor or with the service
--      role (admin panel).
--   4. Deleting an account keeps its events but blanks user_id.
--
-- Nothing private goes in: no email, phone, address, password or message
-- text. Search terms arrive lower-cased, with anything that looks like an
-- email or phone number replaced by "[redacted]".
--
-- Apply BEFORE shipping the app build that sends events; until then the
-- app's inserts fail quietly and the events are dropped.
-- Safe to run twice. NOT applied — the user applies it.
-- Every statement stands alone (the SQL editor may use separate connections).
-- =====================================================

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_name    text        NOT NULL,
  params        jsonb       NOT NULL DEFAULT '{}'::jsonb,
  user_id       uuid        REFERENCES auth.users (id) ON DELETE SET NULL,
  anonymous_id  text,
  session_id    text,
  platform      text,
  app_version   text,
  active_role   text,
  account_type  text,
  roles         text,
  screen        text,
  client_ts     timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT analytics_events_name_ok      CHECK (event_name ~ '^[a-z][a-z0-9_]{0,39}$'),
  CONSTRAINT analytics_events_params_obj   CHECK (jsonb_typeof(params) = 'object'),
  CONSTRAINT analytics_events_params_size  CHECK (pg_column_size(params) <= 4096),
  CONSTRAINT analytics_events_short_text   CHECK (
        coalesce(length(anonymous_id), 0) <= 100
    AND coalesce(length(session_id), 0)   <= 100
    AND coalesce(length(platform), 0)     <= 20
    AND coalesce(length(app_version), 0)  <= 50
    AND coalesce(length(active_role), 0)  <= 20
    AND coalesce(length(account_type), 0) <= 20
    AND coalesce(length(roles), 0)        <= 100
    AND coalesce(length(screen), 0)       <= 100
  )
);

COMMENT ON TABLE public.analytics_events IS
  'App analytics: one row per event (lib/analytics). Insert-only from the app; read in the SQL editor / service role. See supabase/analytics-weekly-report.sql.';

-- Reports filter by event and week.
CREATE INDEX IF NOT EXISTS analytics_events_name_time_idx
  ON public.analytics_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS analytics_events_time_idx
  ON public.analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS analytics_events_user_time_idx
  ON public.analytics_events (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

-- user_id and created_at come from the server, never from the app.
CREATE OR REPLACE FUNCTION public.analytics_events_stamp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $fn$
BEGIN
  NEW.user_id := auth.uid();
  NEW.created_at := now();
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS analytics_events_stamp ON public.analytics_events;

CREATE TRIGGER analytics_events_stamp
  BEFORE INSERT ON public.analytics_events
  FOR EACH ROW EXECUTE FUNCTION public.analytics_events_stamp();

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS analytics_events_insert ON public.analytics_events;

-- The trigger overwrites user_id, so any row the app sends is stamped with
-- the real caller.
CREATE POLICY analytics_events_insert ON public.analytics_events
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- Insert only: no reading, changing or deleting through the API.
REVOKE ALL ON public.analytics_events FROM anon, authenticated;

GRANT INSERT ON public.analytics_events TO anon, authenticated;
