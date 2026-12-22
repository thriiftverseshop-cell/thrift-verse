-- =====================================================
-- 087 — Profile phone must be a real Nepali mobile
-- =====================================================
-- 016 only checked "exactly 10 digits", so numbers like 5612345678 got in.
-- The rule is now the one checkout and normalize_np_mobile (054) already use:
-- 10 digits starting 96, 97 or 98. Stored without +977, as before.
--
--   * phone_needs_update — generated, read-only. TRUE when a saved number fails
--     the rule. Old bad numbers are flagged the moment this runs and the flag
--     clears itself once the number is fixed; no backfill needed. The app's
--     PhoneRequiredGate asks these users for a new number (blocking modal).
--   * A trigger rejects any NEW bad number. It only fires when phone_number
--     itself changes, so flagged rows can still be updated otherwise
--     (ThriftCoin ledger, name edits, ...). A NOT VALID CHECK would not allow that.
--
-- Check script: supabase/phone-number-check.sql. Safe to run more than once.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_needs_update BOOLEAN
  GENERATED ALWAYS AS (
    phone_number IS NOT NULL AND phone_number !~ '^9[678][0-9]{8}$'
  ) STORED;

COMMENT ON COLUMN public.profiles.phone_needs_update IS
  'Saved phone is not a valid Nepali mobile (^9[678][0-9]{8}$); the app asks the user to update it. Read-only.';

CREATE OR REPLACE FUNCTION public.enforce_profile_phone_format()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.phone_number IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.phone_number IS DISTINCT FROM OLD.phone_number)
     AND NEW.phone_number !~ '^9[678][0-9]{8}$' THEN
    RAISE EXCEPTION 'Phone number must be a valid Nepali mobile number (10 digits, starting with 96, 97 or 98)'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_phone_format ON public.profiles;

CREATE TRIGGER profiles_phone_format
  BEFORE INSERT OR UPDATE OF phone_number ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_profile_phone_format();

-- Verify:
-- SELECT phone_needs_update, count(*) FROM public.profiles GROUP BY 1;
--   → TRUE = users the app will ask for a new number.
-- UPDATE public.profiles SET phone_number = '5600000000' WHERE id = '<test user>';
--   → fails with check_violation.
