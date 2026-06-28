-- =====================================================
-- 028 — Grant the admin-configured onboarding bonus on signup
-- =====================================================
-- Until now every new profile got a HARDCODED 100 ThriftCoins via the column
-- default on profiles.thriftcoin (migration 017). The welcome amount is now an
-- admin-managed setting: thriftcoin_settings.onboarding_bonus (default 200, see
-- admin migration 028_thriftcoin_onboarding_bonus.sql).
--
-- This migration:
--   1. Redefines handle_new_user_profile() so a NEW profile is seeded with the
--      onboarding_bonus from settings (read live at signup time). Existing
--      profiles are never re-granted (the bonus is only set on INSERT, not on
--      the ON CONFLICT update path).
--   2. Backfills existing users UP TO the current onboarding bonus, so everyone
--      has at least the welcome amount. GREATEST(...) never reduces a balance,
--      so coins already earned or bought are preserved.
--
-- Safe to run multiple times (the backfill is idempotent given a fixed bonus).
-- Run order: the admin migration that owns the setting normally runs first, but
-- this defensive column-add makes either order work.
-- =====================================================

-- =====================================================
-- 0. Defensive: ensure the setting exists (owned by admin migration 028)
-- =====================================================
-- thriftcoin_settings already exists (admin migration 020 / app 021). Adding the
-- column here too is a no-op if the admin migration already ran, and removes the
-- ordering dependency for the reads below.
ALTER TABLE public.thriftcoin_settings
  ADD COLUMN IF NOT EXISTS onboarding_bonus INTEGER NOT NULL DEFAULT 200;

-- =====================================================
-- 1. Trigger: seed new profiles with the configured onboarding bonus
-- =====================================================
-- Keeps the full create-or-sync behaviour from add-address-to-profiles.sql and
-- only adds `thriftcoin` to the INSERT. It is intentionally NOT in the
-- ON CONFLICT ... DO UPDATE SET list, so re-firing this trigger for an existing
-- user (e.g. a later metadata update) never resets their balance.

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS TRIGGER AS $$
DECLARE
  v_onboarding_bonus INTEGER;
BEGIN
  -- Only create profile if user has completed signup and has metadata
  IF NEW.raw_user_meta_data->>'name' IS NOT NULL
     AND NEW.raw_user_meta_data->>'username' IS NOT NULL THEN

    -- Live welcome amount from admin settings; 200 if the row is missing.
    SELECT COALESCE(
             (SELECT onboarding_bonus FROM public.thriftcoin_settings WHERE id = 1),
             200
           )
      INTO v_onboarding_bonus;

    -- Insert profile record
    INSERT INTO public.profiles (
      id,
      name,
      store_username,
      bio,
      profile_image,
      currency,
      address,
      thriftcoin
    )
    VALUES (
      NEW.id,
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'username',
      COALESCE(NEW.raw_user_meta_data->>'bio', ''),
      NEW.raw_user_meta_data->>'profile_image',
      COALESCE(NEW.raw_user_meta_data->>'currency', 'NPR'),
      COALESCE(NEW.raw_user_meta_data->>'address', ''),
      v_onboarding_bonus
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      store_username = EXCLUDED.store_username,
      profile_image = EXCLUDED.profile_image,
      address = EXCLUDED.address,
      updated_at = NOW();
      -- NOTE: thriftcoin is deliberately omitted here — the bonus is granted
      -- once, on first insert, and never re-applied on metadata re-sync.

  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger definition is unchanged (still AFTER INSERT OR UPDATE on auth.users),
-- so no DROP/CREATE TRIGGER is needed.

-- =====================================================
-- 2. Backfill existing users up to the current onboarding bonus
-- =====================================================
-- Raise anyone below the welcome amount up to it; never reduce a higher balance.

UPDATE public.profiles
SET thriftcoin = GREATEST(
      thriftcoin,
      COALESCE(
        (SELECT onboarding_bonus FROM public.thriftcoin_settings WHERE id = 1),
        200
      )
    ),
    updated_at = NOW()
WHERE thriftcoin < COALESCE(
        (SELECT onboarding_bonus FROM public.thriftcoin_settings WHERE id = 1),
        200
      );

-- =====================================================
-- Verify:
--   - A brand-new signup lands with thriftcoin = thriftcoin_settings.onboarding_bonus
--   - Re-firing the trigger for an existing user does NOT change their balance
--   - All profiles now have thriftcoin >= onboarding_bonus
-- =====================================================
