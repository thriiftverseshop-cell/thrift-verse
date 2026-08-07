-- Carry an applied ADMIN offer code through the deferred online-payment flow.
--
-- Online payments (eSewa / Fonepay) are two-phase: the discount is snapshotted
-- into payment_metadata at "book" time and honoured at "settle" time (the buyer
-- has already paid the booked amount, so we never re-resolve and re-charge).
-- Seller codes already ride the offer_code_* columns; admin codes need their own
-- id + a source marker so the settle path can tell the two systems apart and
-- apply platform-funded earnings.
--
-- Additive only: existing seller/no-offer metadata rows are unaffected (both
-- columns default NULL).

ALTER TABLE public.payment_metadata
  ADD COLUMN IF NOT EXISTS admin_offer_code_id uuid REFERENCES public.admin_offer_codes(id),
  ADD COLUMN IF NOT EXISTS offer_source text;
