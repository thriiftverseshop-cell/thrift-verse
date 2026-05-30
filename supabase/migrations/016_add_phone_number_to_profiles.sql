-- =====================================================
-- 016 — Add phone_number to profiles
-- =====================================================
-- Adds a nullable phone_number column on profiles. NULL = legacy user;
-- the client (PhoneRequiredModal) prompts them to fill it on next launch.
--
-- Storage format: exactly 10 digits, no country code. UI prefixes "+977"
-- for display. Safe to run multiple times.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_number TEXT;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_phone_number_format_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_phone_number_format_check
  CHECK (phone_number IS NULL OR phone_number ~ '^[0-9]{10}$');
