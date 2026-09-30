-- =====================================================
-- 053 — Verified stores' products skip per-product review
-- =====================================================
-- Buyers see a product only when its seller is visible (profiles.
-- listing_visible, 050) AND an admin approved the product
-- (products.verification_status = 'verified'). For a store that was double
-- work: an admin already vetted the store before any of its listings could be
-- seen, then had to approve every product as well.
--
-- From here on:
--   • A VERIFIED STORE (seller_type = 'store' AND is_verified) gets its new
--     products approved on insert.
--   • When a store becomes verified, its pending products are approved.
--   • Closets are untouched — verified or not, every closet product is still
--     reviewed by an admin. Unverified stores are untouched too (and hidden).
--
-- Only 'pending' (or NULL) products are approved. A rejected product stays
-- rejected, and the insert-only trigger never overrides an admin who later
-- moves a product back to pending or rejected.
--
-- Each auto-approval appends a history entry (same shape the admin panel
-- writes) so the product's timeline shows why it went live.
--
-- Approving via UPDATE also fires trg_notify_reels_live (045), so reels
-- tagging these products get their "live" notification.
--
-- Safe to run multiple times.
-- =====================================================

-- The history entry the admin panel's product timeline reads.
CREATE OR REPLACE FUNCTION public.auto_verified_history_entry(p_from TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
  SELECT jsonb_build_object(
    'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'admin_email', 'auto: verified store',
    'action', 'verified',
    'changes', jsonb_build_array(
      jsonb_build_object('field', 'verification_status', 'from', COALESCE(p_from, 'pending'), 'to', 'verified')
    )
  );
$$;

-- =====================================================
-- 1. New products from a verified store go live on insert
-- =====================================================
CREATE OR REPLACE FUNCTION public.auto_verify_verified_store_product()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.verification_status, 'pending') = 'pending'
     AND EXISTS (
       SELECT 1 FROM public.profiles p
       WHERE p.id = NEW.store_id
         AND p.seller_type = 'store'
         AND COALESCE(p.is_verified, FALSE)
     ) THEN
    NEW.history := COALESCE(NEW.history, '[]'::jsonb)
      || jsonb_build_array(public.auto_verified_history_entry(NEW.verification_status::text));
    NEW.verification_status := 'verified';
    NEW.is_verified := TRUE;
    NEW.verified_at := now();
    NEW.verified_by := 'auto: verified store';
    NEW.rejected_reason := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_verify_verified_store_product ON public.products;
CREATE TRIGGER trg_auto_verify_verified_store_product
  BEFORE INSERT ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.auto_verify_verified_store_product();

-- =====================================================
-- 2. A store that becomes verified: approve its pending products
-- =====================================================
-- Fires from the admin "Approve store" action, and from a verified closet
-- switching to a store. A closet never matches.
CREATE OR REPLACE FUNCTION public.auto_verify_products_on_store_verified()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.seller_type = 'store'
     AND COALESCE(NEW.is_verified, FALSE)
     AND NOT (COALESCE(OLD.seller_type, 'closet') = 'store' AND COALESCE(OLD.is_verified, FALSE)) THEN
    UPDATE public.products
    SET history = COALESCE(history, '[]'::jsonb)
          || jsonb_build_array(public.auto_verified_history_entry(verification_status::text)),
        verification_status = 'verified',
        is_verified = TRUE,
        verified_at = now(),
        verified_by = 'auto: verified store',
        rejected_reason = NULL
    WHERE store_id = NEW.id
      AND COALESCE(verification_status, 'pending') = 'pending';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_verify_products_on_store_verified ON public.profiles;
CREATE TRIGGER trg_auto_verify_products_on_store_verified
  AFTER UPDATE OF is_verified, seller_type ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.auto_verify_products_on_store_verified();

-- =====================================================
-- 3. Backfill: stores already verified before this migration
-- =====================================================
UPDATE public.products pr
SET history = COALESCE(pr.history, '[]'::jsonb)
      || jsonb_build_array(public.auto_verified_history_entry(pr.verification_status::text)),
    verification_status = 'verified',
    is_verified = TRUE,
    verified_at = now(),
    verified_by = 'auto: verified store',
    rejected_reason = NULL
FROM public.profiles p
WHERE p.id = pr.store_id
  AND p.seller_type = 'store'
  AND COALESCE(p.is_verified, FALSE)
  AND COALESCE(pr.verification_status, 'pending') = 'pending';

-- =====================================================
-- Verify:
--   SELECT pr.title, pr.verification_status, pr.verified_by
--   FROM products pr JOIN profiles p ON p.id = pr.store_id
--   WHERE p.seller_type = 'store' AND p.is_verified;
--   → no 'pending' rows; closets' products unchanged.
-- =====================================================
