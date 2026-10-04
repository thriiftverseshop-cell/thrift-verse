-- =====================================================
-- Drop the relief donation drive
-- =====================================================
-- The /donate in-kind relief drive has been retired and its web route,
-- components and actions removed. This drops everything migrations
-- 040_relief_donations.sql and 041_relief_donation_item_other.sql created.
--
-- Idempotent and safe to re-run.
-- =====================================================

DROP FUNCTION IF EXISTS public.get_relief_donation_stats(TEXT);

-- Dropping the table also drops its indexes and trigger.
DROP TABLE IF EXISTS public.relief_donations;

DROP FUNCTION IF EXISTS public.set_relief_donations_updated_at();
