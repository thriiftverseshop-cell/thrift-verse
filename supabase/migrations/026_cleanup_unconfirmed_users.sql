-- =====================================================
-- 026 — Purge abandoned unconfirmed signups (verify-then-create)
-- =====================================================
-- New signup flow: supabase.auth.signUp() creates an UNCONFIRMED auth.users row
-- and Supabase emails a 6-digit code. We only create the public.profiles row
-- AFTER the code is verified (signup-step2). So an unconfirmed user has no
-- profile and is just a placeholder Supabase needs to deliver the code.
--
-- Typo'd / abandoned emails leave such placeholders behind. Supabase does NOT
-- auto-delete them, so we purge rows that were never confirmed within 30 minutes.
-- Deleting from auth.users cascades to auth.identities/sessions; these rows have
-- no profiles row to worry about (profile is created post-verification).
--
-- Also drops the email_verifications table from the earlier custom-OTP approach
-- (no longer used — Supabase now sends the code itself).

DROP TABLE IF EXISTS public.email_verifications;

CREATE OR REPLACE FUNCTION public.purge_unconfirmed_users()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
BEGIN
  DELETE FROM auth.users
   WHERE email_confirmed_at IS NULL
     AND confirmed_at IS NULL
     AND created_at < now() - interval '30 minutes';
END;
$$;

-- Schedule every 15 minutes if pg_cron is available (no-op otherwise so the
-- migration still applies cleanly; the job can be scheduled later by hand).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('purge-unconfirmed-users')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-unconfirmed-users');
    PERFORM cron.schedule(
      'purge-unconfirmed-users',
      '*/15 * * * *',
      $cron$ SELECT public.purge_unconfirmed_users() $cron$
    );
  END IF;
END $$;
