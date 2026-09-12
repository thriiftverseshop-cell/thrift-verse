-- =====================================================
-- Thriftverse Relief Donations
-- =====================================================
-- Backs the in-kind donation drive at /donate.
--
-- Donors pack essentials (blankets, raincoats, warm clothes),
-- create an NCM pickup from this page, and hand the parcel to
-- their nearest NCM branch. Every parcel is addressed to one
-- constant destination branch in Kathmandu, where Thriftverse
-- collects, sorts and convoys the goods to the affected wards.
--
-- One row per parcel. `ncm_order_id` is NCM's own order id and
-- is the join key used by the existing NCM webhook handler.
-- =====================================================

-- =====================================================
-- 1. CREATE TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.relief_donations (
  id                  UUID        DEFAULT gen_random_uuid() PRIMARY KEY,

  -- Which drive this parcel belongs to (future drives reuse the table)
  campaign_slug       TEXT        NOT NULL DEFAULT 'rasuwa-flood-2026',

  -- Donor details
  donor_name          TEXT        NOT NULL CHECK (char_length(donor_name) BETWEEN 2 AND 100),
  donor_phone         TEXT        NOT NULL CHECK (donor_phone ~ '^9[678]\d{8}$'),
  donor_phone2        TEXT        CHECK (donor_phone2 IS NULL OR donor_phone2 ~ '^9[678]\d{8}$'),
  donor_email         TEXT        CHECK (donor_email IS NULL OR donor_email ~* '^[^@]+@[^@]+\.[^@]+$'),

  -- Where the parcel starts. `pickup_address` is only meaningful for
  -- Door2Branch, where NCM collects from the donor's door.
  pickup_branch       TEXT        NOT NULL,
  pickup_address      TEXT,
  delivery_type       TEXT        NOT NULL DEFAULT 'Branch2Branch'
                                  CHECK (delivery_type IN ('Branch2Branch', 'Door2Branch')),

  -- Where every parcel ends up. Constant per campaign, stored per row
  -- so a later change of hub does not rewrite history.
  destination_branch  TEXT        NOT NULL,

  -- What is inside
  item_categories     TEXT[]      NOT NULL DEFAULT '{}',
  package_description TEXT,
  weight_kg           NUMERIC(6,2) NOT NULL DEFAULT 1 CHECK (weight_kg > 0 AND weight_kg <= 100),
  donor_note          TEXT        CHECK (donor_note IS NULL OR char_length(donor_note) <= 500),

  -- NCM shipment
  ncm_order_id        BIGINT      UNIQUE,
  ncm_delivery_charge NUMERIC(10,2),
  ncm_delivery_type   TEXT,
  ncm_delivery_status TEXT,

  -- Our own fulfilment tracking, independent of NCM's statuses
  status              TEXT        NOT NULL DEFAULT 'created'
                                  CHECK (status IN ('created', 'received', 'sorted', 'distributed', 'cancelled')),
  admin_notes         TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- A door pickup is useless to the courier without an address
  CONSTRAINT door_pickup_needs_address CHECK (
    delivery_type <> 'Door2Branch' OR (pickup_address IS NOT NULL AND char_length(pickup_address) >= 5)
  )
);

-- =====================================================
-- 2. INDEXES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_relief_donations_campaign
  ON public.relief_donations (campaign_slug, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_relief_donations_ncm_order_id
  ON public.relief_donations (ncm_order_id);

CREATE INDEX IF NOT EXISTS idx_relief_donations_status
  ON public.relief_donations (status);

CREATE INDEX IF NOT EXISTS idx_relief_donations_phone
  ON public.relief_donations (donor_phone);

-- =====================================================
-- 3. UPDATED_AT TRIGGER
-- =====================================================
CREATE OR REPLACE FUNCTION public.set_relief_donations_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_relief_donations_updated_at ON public.relief_donations;
CREATE TRIGGER trg_relief_donations_updated_at
  BEFORE UPDATE ON public.relief_donations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_relief_donations_updated_at();

-- =====================================================
-- 4. ROW LEVEL SECURITY
-- =====================================================
-- Donation rows carry donor phone numbers and home addresses, so
-- nothing is readable or writable by anon / authenticated clients.
-- Writes go exclusively through the server action, which uses the
-- service role key and bypasses RLS.
ALTER TABLE public.relief_donations ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 5. AGGREGATE COUNTER FOR THE PUBLIC PAGE
-- =====================================================
-- The landing page shows "N parcels pledged so far". That number must
-- be public without exposing a single donor row, so it is served by a
-- SECURITY DEFINER function that only ever returns counts.
CREATE OR REPLACE FUNCTION public.get_relief_donation_stats(p_campaign_slug TEXT)
RETURNS TABLE (parcel_count BIGINT, total_weight_kg NUMERIC)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COUNT(*)::BIGINT,
    COALESCE(SUM(weight_kg), 0)::NUMERIC
  FROM public.relief_donations
  WHERE campaign_slug = p_campaign_slug
    AND status <> 'cancelled';
$$;

GRANT EXECUTE ON FUNCTION public.get_relief_donation_stats(TEXT) TO anon, authenticated;

COMMENT ON TABLE public.relief_donations IS
  'In-kind relief parcels pledged through /donate. One row per NCM shipment.';
