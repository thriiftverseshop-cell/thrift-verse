-- =====================================================
-- 052 — Stop auth.users updates from wiping profile fields
-- =====================================================
-- handle_new_user_profile() fires AFTER INSERT OR UPDATE on auth.users, and
-- its ON CONFLICT branch copied name, store_username, profile_image and
-- address from the sign-up metadata onto the EXISTING profile. Auth updates
-- that row on every sign-in (last_sign_in_at), password change and email
-- confirmation, so every one of them overwrote what the user had saved since:
--
--   • address   → '' (no signup form puts it in metadata). A store's pickup
--                 address vanished at the next sign-in, so
--                 resumeOpenStoreRoute() saw "no presence" and sent the store
--                 back into onboarding on EVERY login.
--   • profile_image → NULL (never in metadata). Store logos and closet photos
--                 disappeared the same way.
--   • name / store_username → the values typed at signup, undoing edits.
--
-- This migration:
--   1. Keeps the INSERT exactly as 028 had it (onboarding bonus included).
--   2. Makes the ON CONFLICT branch fill BLANKS only — a value the user saved
--      always wins over the signup metadata.
--   3. Narrows the trigger to changes of raw_user_meta_data, so sign-ins and
--      password changes no longer touch profiles at all.
--
-- Data already wiped cannot be recovered from here; affected stores are asked
-- for the address once more by the presence step, and it now sticks.
--
-- Safe to run multiple times.
-- =====================================================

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
      -- Fill blanks only: the profile row is the source of truth once it
      -- exists. thriftcoin stays out, as in 028 — granted once, on insert.
      name = COALESCE(NULLIF(profiles.name, ''), EXCLUDED.name),
      store_username = COALESCE(NULLIF(profiles.store_username, ''), EXCLUDED.store_username),
      profile_image = COALESCE(NULLIF(profiles.profile_image, ''), EXCLUDED.profile_image),
      address = COALESCE(NULLIF(profiles.address, ''), EXCLUDED.address);

  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Fire on account creation and on metadata changes only — not on the
-- last_sign_in_at / password / confirmation updates auth makes all the time.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_profile();

-- =====================================================
-- Verify (run after applying):
--   SELECT tgname, pg_get_triggerdef(oid)
--     FROM pg_trigger WHERE tgname = 'on_auth_user_created';
--   → ... AFTER INSERT OR UPDATE OF raw_user_meta_data ON auth.users ...
-- Then sign out and back in as a store with a saved address: the address
-- and profile photo must still be there, and no setup screen appears.
-- =====================================================
