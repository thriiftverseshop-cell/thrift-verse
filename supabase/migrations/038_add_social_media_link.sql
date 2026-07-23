-- Verification: social media link (both cases) + reuse owner ID for closet.
--
-- Building on migration 027 (store verification). Two additions to the flow:
--   1. Every verification request (store AND closet) now includes a social
--      media profile link, stored in `social_media_link`.
--   2. Closet users provide a government-issued ID as their trust document.
--      This reuses the existing `owner_id_type` / `owner_id_image` columns
--      from migration 027 (no new column needed) — for closet these hold the
--      user's own government ID; for stores they hold the owner ID as before.
--
-- Sellers are unchanged except for the new social link: they still submit
-- PAN number + owner ID document + PAN document.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS social_media_link TEXT;

COMMENT ON COLUMN public.profiles.social_media_link IS 'Public social media profile link (Instagram/Facebook/TikTok/etc.) submitted with a verification request. Required for both store and closet cases.';
