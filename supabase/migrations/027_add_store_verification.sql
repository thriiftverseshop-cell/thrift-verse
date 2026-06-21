-- Store (seller) verification request flow.
--
-- Stores submit a verification request with their PAN number, an owner ID
-- document image (citizenship / passport / national ID) and a PAN document
-- image. An admin reviews the request and approves or rejects it. Approval
-- flips the existing `is_verified` flag (see migration 005) so the store
-- appears on the public explore page; rejection records a reason the store
-- sees in-app and is notified about.
--
-- The submitted documents and request state live directly on `profiles`
-- (no separate table) — the boolean `is_verified` / `verified_at` /
-- `verified_by` columns from migration 005 remain the source of truth for
-- "is this store live on explore".

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS pan_number TEXT,
  ADD COLUMN IF NOT EXISTS owner_id_type TEXT
    CHECK (owner_id_type IS NULL OR owner_id_type IN ('citizenship', 'passport', 'national_id')),
  ADD COLUMN IF NOT EXISTS owner_id_image TEXT,
  ADD COLUMN IF NOT EXISTS pan_doc_image TEXT,
  ADD COLUMN IF NOT EXISTS verification_submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verification_rejection_reason TEXT;

-- Lets the admin "Store Verification" queue list pending/rejected requests fast.
CREATE INDEX IF NOT EXISTS idx_profiles_verification_status
  ON public.profiles (verification_status)
  WHERE verification_status IN ('pending', 'rejected');

COMMENT ON COLUMN public.profiles.verification_status IS 'Store verification request state: unverified (never submitted), pending (awaiting admin review), approved, rejected.';
COMMENT ON COLUMN public.profiles.pan_number IS 'Store PAN (Permanent Account Number) submitted for verification.';
COMMENT ON COLUMN public.profiles.owner_id_type IS 'Type of owner identity document submitted: citizenship | passport | national_id.';
COMMENT ON COLUMN public.profiles.owner_id_image IS 'Image (S3 key / URL) of the owner identity document.';
COMMENT ON COLUMN public.profiles.pan_doc_image IS 'Image (S3 key / URL) of the PAN document.';
COMMENT ON COLUMN public.profiles.verification_submitted_at IS 'When the store last submitted a verification request.';
COMMENT ON COLUMN public.profiles.verification_rejection_reason IS 'Reason shown to the store when their last verification request was rejected.';
