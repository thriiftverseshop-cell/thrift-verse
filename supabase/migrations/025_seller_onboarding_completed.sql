-- =====================================================
-- 025 — Add seller_onboarding_completed to profiles
-- =====================================================
-- Decouples two previously-fused ideas:
--   * auth_completed             → account onboarding done, may ENTER the app
--   * seller_onboarding_completed→ seller details done, may LIST products + get a
--                                  public store URL
--
-- Why: with role-first onboarding, a "closet" (buy & sell personal items) user
-- finishes account onboarding immediately after picking their role and enters the
-- buyer dashboard WITHOUT providing store/eSewa details. Those details are now
-- collected just-in-time the first time they try to list a product. This flag is
-- the single source of truth for "can this user sell yet" (see
-- isSellerOnboardingComplete in lib/onboarding.ts).
--
-- Backfill: any existing user who already provided payment details (store sellers
-- and old-flow closet users who completed the full wizard) is marked complete so
-- they are NOT suddenly re-gated after deploy. Safe to run multiple times.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS seller_onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.profiles
   SET seller_onboarding_completed = TRUE
 WHERE seller_onboarding_completed = FALSE
   AND payment_username IS NOT NULL
   AND payment_qr_image IS NOT NULL;
