-- =====================================================
-- 029 — Enforce the admin-configured onboarding bonus on EVERY new profile
-- =====================================================
-- Problem: new users were landing with 100 ThriftCoins instead of the
-- admin-configured amount (thriftcoin_settings.onboarding_bonus, e.g. 200).
--
-- Why: the app creates the profile row directly right after OTP verification
-- (app/(auth)/signup-step2.tsx) WITHOUT setting thriftcoin, so Postgres applied
-- the legacy column DEFAULT of 100 (migration 017). The auth trigger
-- handle_new_user_profile() (migration 028) does read onboarding_bonus, but it
-- never wins: the app's insert lands first, and the trigger's own insert then
-- hits ON CONFLICT DO UPDATE, which intentionally leaves thriftcoin untouched.
--
-- Fix: a BEFORE INSERT trigger on public.profiles that ALWAYS sets thriftcoin to
-- the configured onboarding_bonus for brand-new rows. This is authoritative
-- regardless of the insert path (app insert, auth trigger, admin, etc.) and,
-- because it overrides whatever value the client sent, it also prevents a
-- tampered client from granting itself an arbitrary starting balance.
--
-- Coins are only ever changed afterwards via UPDATEs (earn/spend/top-up RPCs),
-- so forcing the value on INSERT is safe.
--
-- Idempotent: CREATE OR REPLACE + DROP TRIGGER IF EXISTS. Safe to re-run.
-- =====================================================

-- Defensive: make sure the setting column exists (owned by admin migration /
-- app migration 028). No-op if already present.
ALTER TABLE public.thriftcoin_settings
  ADD COLUMN IF NOT EXISTS onboarding_bonus INTEGER NOT NULL DEFAULT 200;

-- Keep the column default aligned as a last-resort fallback (used only if the
-- settings row is somehow missing AND the trigger is disabled).
ALTER TABLE public.profiles
  ALTER COLUMN thriftcoin SET DEFAULT 200;

CREATE OR REPLACE FUNCTION public.set_profile_onboarding_bonus()
RETURNS TRIGGER AS $$
BEGIN
  -- Always grant exactly the admin-configured welcome amount on a new profile.
  -- Falls back to 200 if the settings row is missing.
  NEW.thriftcoin := COALESCE(
    (SELECT onboarding_bonus FROM public.thriftcoin_settings WHERE id = 1),
    200
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_profile_onboarding_bonus_trigger ON public.profiles;
CREATE TRIGGER set_profile_onboarding_bonus_trigger
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_profile_onboarding_bonus();

-- =====================================================
-- Verify:
--   - A brand-new signup lands with thriftcoin = thriftcoin_settings.onboarding_bonus
--   - An insert that tries to set thriftcoin to an arbitrary value is overridden
--   - Changing thriftcoin_settings.onboarding_bonus changes the amount the very
--     next new user receives (no code deploy needed)
-- =====================================================
