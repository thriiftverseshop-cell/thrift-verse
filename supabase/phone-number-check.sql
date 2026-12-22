-- =====================================================
-- Phone number check (read-only, re-run any time)
-- =====================================================
-- A valid profile phone is a Nepali mobile: 10 digits starting 96, 97 or 98,
-- stored without +977 (migration 087). Works before 087 is applied too: it
-- uses the regex, not the phone_needs_update column.
-- Paste into the Supabase SQL editor; run each statement on its own.

-- 1. Summary by account type
SELECT
  COALESCE(seller_type, 'closet') AS seller_type,
  count(*) FILTER (WHERE phone_number ~ '^9[678][0-9]{8}$')          AS valid,
  count(*) FILTER (WHERE phone_number IS NOT NULL
                     AND phone_number !~ '^9[678][0-9]{8}$')         AS needs_update,
  count(*) FILTER (WHERE phone_number IS NULL)                       AS missing,
  count(*)                                                           AS total
FROM public.profiles
GROUP BY 1
ORDER BY 1;

-- 2. Users whose saved number is not a valid Nepali mobile.
--    The app shows them the blocking "Update your phone number" modal.
SELECT
  id,
  name,
  store_username,
  COALESCE(seller_type, 'closet') AS seller_type,
  phone_number,
  created_at
FROM public.profiles
WHERE phone_number IS NOT NULL
  AND phone_number !~ '^9[678][0-9]{8}$'
ORDER BY created_at DESC;
