-- 069 — two small follow-ups to make-an-offer (067 + 068). Apply after 068.
--
-- 1. Buyers can read the orders they placed from their account.
--    My Orders and the buyer RLS policy (011) matched purchases by email
--    only. The checkout email is editable (and used to carry over from the
--    previous account on the same phone), so an order placed under another
--    email never showed up in "Buying". Every app order records
--    buyer_user_id (068), so the buyer's account now reads them too. 011
--    stays for older and guest orders that only have an email.
--
-- 2. Offer notifications carry the product: data.product_title and
--    data.product_image (the cover's storage path), so the notification row
--    can show the listing's photo and name. Existing offer notifications are
--    back-filled.
--
-- Safe to re-run.

-- ── 1. Buyer orders by account ─────────────────────────────────────────────

DROP POLICY IF EXISTS "buyers can view orders from their account" ON public.orders;
CREATE POLICY "buyers can view orders from their account"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (buyer_user_id IS NOT NULL AND buyer_user_id = auth.uid());

CREATE INDEX IF NOT EXISTS orders_buyer_user_id_created_idx
  ON public.orders (buyer_user_id, created_at DESC)
  WHERE buyer_user_id IS NOT NULL;

-- ── 2. Product title + photo on offer notifications ───────────────────────

CREATE OR REPLACE FUNCTION public._price_offer_notify(
  p_user uuid,
  p_type text,
  p_title text,
  p_body text,
  p_offer_id uuid,
  p_product_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_title text;
  v_image text;
BEGIN
  IF p_user IS NULL THEN
    RETURN;
  END IF;
  SELECT p.title, p.cover_image INTO v_title, v_image
  FROM public.products p
  WHERE p.id = p_product_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    p_user, p_type, p_title, coalesce(p_body, ''),
    jsonb_strip_nulls(jsonb_build_object(
      'href', '/offers/' || p_offer_id,
      'price_offer_id', p_offer_id,
      'product_id', p_product_id,
      'product_title', v_title,
      'product_image', v_image
    ))
  );
END;
$$;
REVOKE ALL ON FUNCTION public._price_offer_notify(uuid, text, text, text, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Back-fill the offer notifications already sent.
UPDATE public.notifications n
SET data = n.data || jsonb_strip_nulls(jsonb_build_object(
  'product_title', p.title,
  'product_image', p.cover_image
))
FROM public.products p
WHERE n.type LIKE 'price\_offer\_%'
  AND n.data ? 'product_id'
  AND NOT (n.data ? 'product_image')
  AND p.id = (n.data ->> 'product_id')::uuid;
