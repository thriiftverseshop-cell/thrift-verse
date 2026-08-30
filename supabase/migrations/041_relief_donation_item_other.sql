-- =====================================================
-- Relief donations: free-text "Other" item
-- =====================================================
-- The donation form offers a fixed list of categories plus an "Other" chip.
-- Picking it reveals a text box so a donor can say what else is in the box
-- (baby formula, a wheelchair, school bags) without us guessing every case.
--
-- `item_categories` gains the literal value 'other' so the row is still
-- filterable by category; `item_other` carries what the donor typed.
--
-- Idempotent and safe to re-run.
-- =====================================================

ALTER TABLE public.relief_donations
  ADD COLUMN IF NOT EXISTS item_other TEXT
    CHECK (item_other IS NULL OR char_length(item_other) <= 120);

COMMENT ON COLUMN public.relief_donations.item_other IS
  'Free text from the "Other" chip on the donation form. Null unless item_categories contains ''other''.';
