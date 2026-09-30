-- =====================================================
-- 051 — Shopping preferences for "Picked for you"
-- =====================================================
-- The buyer's picks: the categories they shop, their clothing size and their
-- shoe size. Asked once after sign-in (app/preferences.tsx), editable from
-- Home and Settings, and used by Home's "Picked for you" and its "See all".
--
--   shopping_preferences JSONB, shape:
--     {
--       "categories":   ["Clothing", "Bags"],   -- products.category values
--       "clothingSize": "M" | null,             -- XS · S · M · L · XL · XXL
--       "shoeSize":     "40" | null,            -- EU 36–45
--       "answeredAt":   "2026-09-27T…" | null   -- when they saved or skipped
--     }
--
-- NULL on every existing row, so every signed-in buyer is asked once. The app
-- only asks when the column is present, so shipping the build before this
-- migration is safe — it just never asks.
--
-- Written by the owner through the existing "update own profile" policy; no
-- new RLS. Idempotent: safe to re-run.
-- =====================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS shopping_preferences JSONB;

COMMENT ON COLUMN public.profiles.shopping_preferences IS
  'Buyer picks for Picked for you: {categories, clothingSize, shoeSize, answeredAt}. NULL = never asked.';
