-- =====================================================
-- Make an offer — checkout (the money part)
-- =====================================================
-- Needs 067_price_offers.sql first.
--
-- The app has no cart: every purchase is one product, and every server path
-- re-reads products.price itself. So an accepted offer only changes what the
-- buyer pays if the SERVER applies it. There are three such paths:
--
--   1. create_buyer_cod_order   (this file)
--   2. create_buyer_coin_order  (this file)
--   3. eSewa: the website's /api/esewa/intent/book route snapshots the price
--      into payment_metadata, and settlement trusts that snapshot. The route
--      calls get_price_offer_for_checkout() with the BUYER's own token, and
--      settlement calls settle_price_offer_payment() (service role).
--
-- Both order RPCs gain one optional argument, p_price_offer_id. Everything
-- else is migration 042 verbatim. The old signatures are dropped first so
-- PostgREST sees exactly one function each; because the new argument has a
-- default, older app builds (which never send it) keep working unchanged.
--
-- With p_price_offer_id the RPC also:
--   * requires a signed-in buyer who owns the offer (COD is otherwise open
--     to guests),
--   * locks the product row and refuses when stock is short (the normal path
--     still doesn't — unchanged behaviour),
--   * refuses discount codes on top of a negotiated price,
--   * charges LEAST(accepted price, current list price), quantity 1 only,
--   * marks the offer used and links it to the order (orders.price_offer_id).
--
-- Both RPCs now also record orders.buyer_user_id (auth.uid(), NULL for a
-- guest) so the 067 trigger can close the buyer's own open negotiation when
-- they buy at full price.
--
-- Idempotent.
-- =====================================================

-- =====================================================
-- 1. Helpers
-- =====================================================

-- Validates an accepted offer for checkout and returns the unit price to
-- charge. Does NOT consume. Raises a stable token when it can't be used:
--   OFFER_NOT_FOUND, NOT_YOUR_OFFER, OFFER_WRONG_PRODUCT, OFFER_NOT_ACCEPTED,
--   OFFER_EXPIRED, OFFER_QUANTITY
CREATE OR REPLACE FUNCTION public._price_offer_checkout_price(
  p_offer_id uuid,
  p_buyer_id uuid,
  p_product_id uuid,
  p_quantity integer,
  p_lock boolean
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o       public.price_offers%ROWTYPE;
  v_price numeric;
BEGIN
  IF p_lock THEN
    SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id FOR UPDATE;
  ELSE
    SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'OFFER_NOT_FOUND';
  END IF;
  IF p_buyer_id IS NULL OR o.buyer_id <> p_buyer_id THEN
    RAISE EXCEPTION 'NOT_YOUR_OFFER';
  END IF;
  IF o.product_id <> p_product_id THEN
    RAISE EXCEPTION 'OFFER_WRONG_PRODUCT';
  END IF;
  IF o.status <> 'accepted' THEN
    RAISE EXCEPTION 'OFFER_NOT_ACCEPTED';
  END IF;
  IF o.accept_expires_at IS NULL OR o.accept_expires_at <= now() THEN
    RAISE EXCEPTION 'OFFER_EXPIRED';
  END IF;
  IF coalesce(p_quantity, 0) <> 1 THEN
    RAISE EXCEPTION 'OFFER_QUANTITY';
  END IF;

  SELECT price INTO v_price FROM public.products WHERE id = o.product_id;
  -- If the seller dropped the list price below the deal, the buyer gets the
  -- lower one.
  RETURN least(o.accepted_amount, coalesce(v_price, o.accepted_amount));
END;
$$;
REVOKE ALL ON FUNCTION public._price_offer_checkout_price(uuid, uuid, uuid, integer, boolean)
  FROM PUBLIC, anon, authenticated;

-- Order RPCs: validate under lock and mark used. Returns the unit price.
CREATE OR REPLACE FUNCTION public._consume_price_offer(
  p_offer_id uuid,
  p_buyer_id uuid,
  p_product_id uuid,
  p_quantity integer
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_unit numeric;
BEGIN
  v_unit := public._price_offer_checkout_price(
    p_offer_id, p_buyer_id, p_product_id, p_quantity, true
  );
  UPDATE public.price_offers
     SET status = 'used', updated_at = now()
   WHERE id = p_offer_id;
  RETURN v_unit;
END;
$$;
REVOKE ALL ON FUNCTION public._consume_price_offer(uuid, uuid, uuid, integer)
  FROM PUBLIC, anon, authenticated;

-- After the order row exists: link it, log it on the thread, tell the seller.
CREATE OR REPLACE FUNCTION public._attach_price_offer_order(
  p_offer_id uuid,
  p_order_id uuid,
  p_unit_price numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o        public.price_offers%ROWTYPE;
  v_ptitle text;
BEGIN
  UPDATE public.price_offers
     SET used_order_id = p_order_id, updated_at = now()
   WHERE id = p_offer_id
  RETURNING * INTO o;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  PERFORM public._price_offer_log(o.id, 'buyer', 'purchase', p_unit_price);
  SELECT left(title, 60) INTO v_ptitle FROM public.products WHERE id = o.product_id;
  PERFORM public._price_offer_notify(
    o.seller_id, 'price_offer_purchased', 'Sold at your offer price',
    public._price_offer_display_name(o.buyer_id) || ' bought ' || coalesce(v_ptitle, 'your item')
      || ' at ' || public._price_offer_rs(p_unit_price) || '.',
    o.id, o.product_id
  );
END;
$$;
REVOKE ALL ON FUNCTION public._attach_price_offer_order(uuid, uuid, numeric)
  FROM PUBLIC, anon, authenticated;

-- App + eSewa booking: "may I check out with this offer, and at what price?"
-- Runs as the signed-in buyer (auth.uid()), so nobody can price-check
-- someone else's deal. Returns { unit_price, list_price, accept_expires_at }.
CREATE OR REPLACE FUNCTION public.get_price_offer_for_checkout(
  p_offer_id uuid,
  p_product_id uuid,
  p_quantity integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_unit numeric;
  o      public.price_offers%ROWTYPE;
  p      public.products%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  v_unit := public._price_offer_checkout_price(
    p_offer_id, auth.uid(), p_product_id, p_quantity, false
  );
  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id;
  SELECT * INTO p FROM public.products WHERE id = p_product_id;
  IF coalesce(p.availability_count, 0) < 1 OR p.status::text <> 'available' THEN
    RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
  END IF;
  RETURN jsonb_build_object(
    'offer_id', o.id,
    'unit_price', v_unit,
    'list_price', p.price,
    'seller_id', p.store_id,
    'accept_expires_at', o.accept_expires_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_price_offer_for_checkout(uuid, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_price_offer_for_checkout(uuid, uuid, integer) TO authenticated;

-- eSewa settlement (website, service role). The buyer has ALREADY PAID the
-- snapshotted price, so this never refuses: it marks the offer used and links
-- the order if it is still accepted (even if the 48h ran out between booking
-- and the gateway's confirmation). Already used by another order → false, and
-- the order stands at what was paid.
CREATE OR REPLACE FUNCTION public.settle_price_offer_payment(
  p_offer_id uuid,
  p_order_id uuid,
  p_unit_price numeric
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o public.price_offers%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  -- Idempotent: the same order settling twice is fine.
  IF o.status = 'used' AND o.used_order_id = p_order_id THEN
    RETURN true;
  END IF;
  IF o.status = 'used' THEN
    RETURN false;
  END IF;
  -- accepted, or expired by the sweep after booking: honour the payment.
  IF o.status NOT IN ('accepted', 'expired') OR o.accepted_amount IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.price_offers
     SET status = 'used', updated_at = now()
   WHERE id = o.id;
  UPDATE public.orders
     SET price_offer_id = o.id,
         buyer_user_id = coalesce(buyer_user_id, o.buyer_id)
   WHERE id = p_order_id;
  PERFORM public._attach_price_offer_order(o.id, p_order_id, p_unit_price);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.settle_price_offer_payment(uuid, uuid, numeric)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_price_offer_payment(uuid, uuid, numeric) TO service_role;

-- eSewa snapshot: which offer this payment was booked against.
ALTER TABLE public.payment_metadata
  ADD COLUMN IF NOT EXISTS price_offer_id uuid REFERENCES public.price_offers(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.payment_metadata.price_offer_id IS
  'Accepted make-an-offer deal this payment was booked at; consumed at settle.';

-- =====================================================
-- 2. Order RPCs (042 + p_price_offer_id)
-- =====================================================
-- Drop every older overload so exactly one function remains per name.
DROP FUNCTION IF EXISTS public.create_buyer_cod_order(
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, text
);
DROP FUNCTION IF EXISTS public.create_buyer_cod_order(
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, text, text
);
DROP FUNCTION IF EXISTS public.create_buyer_coin_order(
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text
);

-- ── COD orders ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_buyer_cod_order(
  p_product_id uuid,
  p_seller_id uuid,
  p_quantity integer,
  p_buyer_name text,
  p_buyer_email text,
  p_buyer_phone text,
  p_street text,
  p_city text,
  p_district text,
  p_shipping_option text,
  p_shipping_fee numeric,
  p_order_code text,
  p_buyer_notes text DEFAULT NULL,
  p_offer_code text DEFAULT NULL,
  p_admin_offer_code text DEFAULT NULL,
  p_price_offer_id uuid DEFAULT NULL
)
RETURNS TABLE (id uuid, order_code text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product products%ROWTYPE;
  v_items_subtotal numeric;
  v_discount_amount numeric := 0;
  v_offer record;
  v_offer_code_id uuid := NULL;
  v_offer_code_text text := NULL;
  v_offer_discount_percent numeric := NULL;
  v_discounted_items_total numeric;
  v_total_amount numeric;
  v_platform_fee numeric;
  v_sellers_earning numeric;
  v_shipping_address jsonb;
  v_order_id uuid;
  -- Admin code state.
  v_is_admin_offer boolean := false;
  v_admin_row admin_offer_codes%ROWTYPE;
  v_admin_offer_code_id uuid := NULL;
  v_admin_code_normalized text;
  v_now timestamptz := now();
  -- Free-delivery state.
  v_free_delivery record;
  v_free_delivery_campaign_id uuid := NULL;
  v_delivery_discount numeric := 0;
  v_payable_shipping numeric;
  -- Make-an-offer state (068).
  v_buyer_id uuid := auth.uid();
  v_unit_price numeric;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'invalid quantity';
  END IF;

  IF p_price_offer_id IS NULL THEN
    SELECT * INTO v_product FROM products WHERE products.id = p_product_id;
  ELSE
    -- Negotiated price: lock the product so the stock check below holds
    -- until this order is written.
    SELECT * INTO v_product FROM products WHERE products.id = p_product_id FOR UPDATE;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'product not found';
  END IF;

  -- Price is authoritative from the DB, never trusted from the client.
  v_unit_price := v_product.price;

  -- ── Make-an-offer price (068) ───────────────────────────────────────────
  -- The accepted price replaces the list price for THIS signed-in buyer only.
  -- _consume_price_offer checks owner, product, status, the 48h window and
  -- quantity 1 under a row lock, and marks the offer used.
  IF p_price_offer_id IS NOT NULL THEN
    IF v_buyer_id IS NULL THEN
      RAISE EXCEPTION 'NOT_AUTHENTICATED';
    END IF;
    IF (p_offer_code IS NOT NULL AND btrim(p_offer_code) <> '')
       OR (p_admin_offer_code IS NOT NULL AND btrim(p_admin_offer_code) <> '') THEN
      RAISE EXCEPTION 'OFFER_CODE_NOT_ALLOWED';
    END IF;
    IF p_seller_id IS DISTINCT FROM v_product.store_id THEN
      RAISE EXCEPTION 'SELLER_MISMATCH';
    END IF;
    IF coalesce(v_product.availability_count, 0) < p_quantity
       OR v_product.status::text <> 'available' THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
    END IF;
    v_unit_price := public._consume_price_offer(
      p_price_offer_id, v_buyer_id, p_product_id, p_quantity
    );
  END IF;

  v_items_subtotal := round(v_unit_price::numeric * p_quantity, 2);

  -- ── Seller offer code (unchanged path) ──────────────────────────────────
  IF p_offer_code IS NOT NULL AND btrim(p_offer_code) <> '' THEN
    SELECT *
      INTO v_offer
      FROM validate_offer_code_for_checkout(p_seller_id, p_offer_code, v_items_subtotal);
    IF FOUND THEN
      v_discount_amount        := v_offer.discount_amount;
      v_offer_code_id          := v_offer.offer_code_id;
      v_offer_code_text        := v_offer.code;
      v_offer_discount_percent := v_offer.discount_percent;
    END IF;
  END IF;

  -- ── Admin offer code (unchanged path) ───────────────────────────────────
  -- Only considered when no seller code resolved (one code per order). The row
  -- is locked FOR UPDATE so the cap check + increment can't be raced.
  IF v_discount_amount <= 0
     AND p_admin_offer_code IS NOT NULL
     AND btrim(p_admin_offer_code) <> '' THEN
    v_admin_code_normalized := upper(btrim(p_admin_offer_code));

    IF v_admin_code_normalized ~ '^[A-Z0-9_-]{4,24}$' THEN
      SELECT *
        INTO v_admin_row
        FROM admin_offer_codes
       WHERE code_normalized = v_admin_code_normalized
         AND deleted_at IS NULL
         AND is_active = true
       LIMIT 1
       FOR UPDATE;

      IF FOUND THEN
        -- Condition gate.
        IF v_admin_row.condition_type = 'usage_cap' THEN
          v_is_admin_offer := v_admin_row.max_uses IS NOT NULL
                              AND v_admin_row.use_count < v_admin_row.max_uses;
        ELSIF v_admin_row.condition_type = 'date_window' THEN
          v_is_admin_offer :=
            (v_admin_row.starts_at IS NULL OR v_now >= v_admin_row.starts_at)
            AND (v_admin_row.ends_at IS NULL OR v_now <= v_admin_row.ends_at);
        END IF;

        IF v_is_admin_offer THEN
          IF v_admin_row.discount_type = 'percent'
             AND v_admin_row.discount_percent IS NOT NULL
             AND v_admin_row.discount_percent > 0 THEN
            v_discount_amount := round(v_items_subtotal * (v_admin_row.discount_percent / 100.0), 2);
          ELSIF v_admin_row.discount_type = 'fixed'
             AND v_admin_row.discount_amount IS NOT NULL
             AND v_admin_row.discount_amount > 0 THEN
            v_discount_amount := round(v_admin_row.discount_amount, 2);
          ELSE
            v_is_admin_offer := false;
          END IF;

          IF v_discount_amount > v_items_subtotal THEN
            v_discount_amount := v_items_subtotal;
          END IF;

          IF v_discount_amount <= 0 THEN
            v_is_admin_offer := false;
          ELSE
            v_admin_offer_code_id    := v_admin_row.id;
            v_offer_code_text        := v_admin_row.code;
            -- Only percent codes have a percent to display.
            v_offer_discount_percent := CASE
              WHEN v_admin_row.discount_type = 'percent'
              THEN v_admin_row.discount_percent
              ELSE NULL
            END;
          END IF;
        END IF;
      END IF;
    END IF;
  END IF;

  -- ── Free delivery (new) ─────────────────────────────────────────────────
  -- Independent of any offer code: a campaign discounts SHIPPING, a code
  -- discounts ITEMS, and an order can carry both. Resolved AFTER the codes so
  -- the campaign's minimum order is measured on the full item subtotal — the
  -- buyer's basket size, not what a code happened to knock off it.
  --
  -- Lock order across this function is always admin_offer_codes then
  -- free_delivery_campaigns, so two concurrent orders can never deadlock.
  v_payable_shipping := coalesce(p_shipping_fee, 0);

  SELECT * INTO v_free_delivery
    FROM lock_free_delivery_for_order(
           v_items_subtotal, p_shipping_option, coalesce(p_shipping_fee, 0)
         );

  IF FOUND THEN
    v_free_delivery_campaign_id := v_free_delivery.campaign_id;
    v_delivery_discount         := v_free_delivery.delivery_discount_amount;
    v_payable_shipping          := v_free_delivery.payable_shipping_fee;
  END IF;

  -- ── Money math ───────────────────────────────────────────────────────────
  v_discounted_items_total := v_items_subtotal - v_discount_amount;
  -- The buyer pays the PAYABLE fee; the waived part is the platform's cost.
  v_total_amount           := v_discounted_items_total + v_payable_shipping;

  IF v_is_admin_offer THEN
    -- Platform funds the discount: seller earns on the FULL subtotal, and the
    -- discount is netted out of the platform's 5% cut.
    v_sellers_earning := v_items_subtotal - round(v_items_subtotal * 0.05, 2);
    v_platform_fee    := round(v_items_subtotal * 0.05, 2) - v_discount_amount;
  ELSE
    -- Seller code (or no code): seller absorbs the discount (original math).
    v_platform_fee    := round(v_discounted_items_total * 0.05);
    v_sellers_earning := v_discounted_items_total - v_platform_fee;
  END IF;

  -- A covered delivery is a platform subsidy, so it comes out of the platform's
  -- cut — never the seller's. sellers_earning above is deliberately untouched.
  IF v_delivery_discount > 0 THEN
    v_platform_fee := v_platform_fee - v_delivery_discount;
  END IF;

  v_shipping_address := jsonb_build_object(
    'street',  p_street,
    'city',    p_city,
    'district', p_district,
    'country', 'Nepal',
    'phone',   p_buyer_phone
  );
  IF p_buyer_notes IS NOT NULL AND btrim(p_buyer_notes) <> '' THEN
    v_shipping_address := v_shipping_address || jsonb_build_object('notes', p_buyer_notes);
  END IF;

  INSERT INTO orders (
    seller_id, product_id, quantity, buyer_email, buyer_name,
    shipping_address, transaction_code, transaction_uuid, amount,
    shipping_fee, items_subtotal, discounted_items_total, shipping_option,
    payment_method, status, order_code, sellers_earning, platform_earnings,
    offer_code_id, offer_code_text, offer_discount_percent, offer_discount_amount,
    admin_offer_code_id, offer_source,
    free_delivery_campaign_id, delivery_discount_amount,
    buyer_user_id, price_offer_id
  )
  VALUES (
    p_seller_id, p_product_id, p_quantity, p_buyer_email, p_buyer_name,
    v_shipping_address, NULL, NULL, v_total_amount,
    -- shipping_fee is what the BUYER paid, so it is the payable fee, not the list fee.
    v_payable_shipping, v_items_subtotal, v_discounted_items_total, p_shipping_option,
    'cod', 'pending', p_order_code, v_sellers_earning, v_platform_fee,
    -- offer_code_id only ever references a SELLER code (FK-safe).
    CASE WHEN v_discount_amount > 0 AND NOT v_is_admin_offer THEN v_offer_code_id END,
    CASE WHEN v_discount_amount > 0 THEN v_offer_code_text END,
    CASE WHEN v_discount_amount > 0 THEN v_offer_discount_percent END,
    CASE WHEN v_discount_amount > 0 THEN v_discount_amount END,
    CASE WHEN v_is_admin_offer THEN v_admin_offer_code_id END,
    CASE
      WHEN v_discount_amount <= 0 THEN NULL
      WHEN v_is_admin_offer THEN 'admin'
      ELSE 'seller'
    END,
    v_free_delivery_campaign_id,
    CASE WHEN v_delivery_discount > 0 THEN v_delivery_discount END,
    v_buyer_id, p_price_offer_id
  )
  RETURNING orders.id INTO v_order_id;

  IF p_price_offer_id IS NOT NULL THEN
    PERFORM public._attach_price_offer_order(p_price_offer_id, v_order_id, v_unit_price);
  END IF;

  -- ── Usage recording ──────────────────────────────────────────────────────
  IF v_discount_amount > 0 AND v_is_admin_offer THEN
    PERFORM record_admin_offer_code_usage(
      v_admin_offer_code_id, v_order_id, NULL, p_buyer_email,
      v_items_subtotal, v_discount_amount, v_discounted_items_total, v_total_amount
    );
  ELSIF v_discount_amount > 0 THEN
    PERFORM record_offer_code_usage(
      v_offer_code_id, p_seller_id, v_order_id, p_buyer_email,
      v_items_subtotal, v_offer_discount_percent, v_discount_amount,
      v_discounted_items_total, v_total_amount
    );
  END IF;

  -- Independent of the code above — an order can burn both a code and a
  -- campaign slot. We already hold the campaign lock, so the increment inside
  -- is uncontended.
  IF v_free_delivery_campaign_id IS NOT NULL THEN
    PERFORM record_free_delivery_campaign_usage(
      v_free_delivery_campaign_id, v_order_id, NULL, p_buyer_email,
      v_items_subtotal, p_shipping_option, v_delivery_discount, v_total_amount
    );
  END IF;

  -- Non-blocking stock decrement (same guard as before).
  IF coalesce(v_product.availability_count, 0) >= p_quantity THEN
    UPDATE products
       SET availability_count = availability_count - p_quantity
     WHERE products.id = p_product_id;
  END IF;

  id := v_order_id;
  order_code := p_order_code;
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_buyer_cod_order(
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, text, text, uuid
) TO anon, authenticated;

-- ── ThriftCoin orders ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_buyer_coin_order(
  p_product_id uuid,
  p_seller_id uuid,
  p_quantity integer,
  p_buyer_name text,
  p_buyer_email text,
  p_buyer_phone text,
  p_street text,
  p_city text,
  p_district text,
  p_shipping_option text,
  p_shipping_fee numeric,
  p_order_code text,
  p_buyer_notes text DEFAULT NULL,
  p_price_offer_id uuid DEFAULT NULL
)
RETURNS TABLE (id uuid, order_code text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_buyer_id uuid := auth.uid();
  v_product products%ROWTYPE;
  v_items_subtotal numeric;
  v_total_amount numeric;
  v_platform_fee numeric;
  v_sellers_earning numeric;
  v_coins_per_npr integer;
  v_coin_cost integer;
  v_balance integer;
  v_shipping_address jsonb;
  v_order_id uuid;
  -- Free-delivery state.
  v_free_delivery record;
  v_free_delivery_campaign_id uuid := NULL;
  v_delivery_discount numeric := 0;
  v_payable_shipping numeric;
  -- Make-an-offer state (068).
  v_unit_price numeric;
BEGIN
  IF v_buyer_id IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'invalid quantity';
  END IF;

  IF p_price_offer_id IS NULL THEN
    SELECT * INTO v_product FROM products WHERE products.id = p_product_id;
  ELSE
    SELECT * INTO v_product FROM products WHERE products.id = p_product_id FOR UPDATE;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'product not found';
  END IF;

  -- Money is authoritative from the DB; no offer codes on coin payments.
  v_unit_price := v_product.price;

  -- ── Make-an-offer price (068) — same checks as the COD path ─────────────
  IF p_price_offer_id IS NOT NULL THEN
    IF p_seller_id IS DISTINCT FROM v_product.store_id THEN
      RAISE EXCEPTION 'SELLER_MISMATCH';
    END IF;
    IF coalesce(v_product.availability_count, 0) < p_quantity
       OR v_product.status::text <> 'available' THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
    END IF;
    v_unit_price := public._consume_price_offer(
      p_price_offer_id, v_buyer_id, p_product_id, p_quantity
    );
  END IF;

  v_items_subtotal := round(v_unit_price::numeric * p_quantity, 2);

  -- Free delivery applies to coin orders too — the campaign waives a courier
  -- fee, and it makes no difference to the platform's cost whether the buyer
  -- settled the rest in rupees or coins. Taken BEFORE the balance lock so the
  -- affordability check is made against the discounted total.
  v_payable_shipping := coalesce(p_shipping_fee, 0);

  SELECT * INTO v_free_delivery
    FROM lock_free_delivery_for_order(
           v_items_subtotal, p_shipping_option, coalesce(p_shipping_fee, 0)
         );

  IF FOUND THEN
    v_free_delivery_campaign_id := v_free_delivery.campaign_id;
    v_delivery_discount         := v_free_delivery.delivery_discount_amount;
    v_payable_shipping          := v_free_delivery.payable_shipping_fee;
  END IF;

  v_total_amount   := v_items_subtotal + v_payable_shipping;
  v_platform_fee   := round(v_items_subtotal * 0.05);
  v_sellers_earning := v_items_subtotal - v_platform_fee;

  -- The subsidy comes out of the platform's cut, never the seller's.
  IF v_delivery_discount > 0 THEN
    v_platform_fee := v_platform_fee - v_delivery_discount;
  END IF;

  -- Coin cost = full order total (incl. payable shipping) * coins_per_npr, so a
  -- waived fee is a cheaper order in coins as well.
  SELECT coins_per_npr INTO v_coins_per_npr FROM public.get_thriftcoin_settings();
  v_coin_cost := round(v_total_amount * v_coins_per_npr)::integer;

  -- Lock the buyer's balance row and verify funds before deducting.
  -- profiles.id is qualified: this function's RETURNS TABLE also exposes an
  -- output column named `id`, so a bare `id` here would be ambiguous.
  SELECT thriftcoin INTO v_balance
    FROM public.profiles
   WHERE profiles.id = v_buyer_id
   FOR UPDATE;

  IF v_balance IS NULL THEN
    RAISE EXCEPTION 'buyer profile not found';
  END IF;
  IF v_balance < v_coin_cost THEN
    RAISE EXCEPTION 'insufficient_thriftcoin';
  END IF;

  UPDATE public.profiles
     SET thriftcoin = thriftcoin - v_coin_cost,
         updated_at = now()
   WHERE profiles.id = v_buyer_id;

  v_shipping_address := jsonb_build_object(
    'street',   p_street,
    'city',     p_city,
    'district', p_district,
    'country',  'Nepal',
    'phone',    p_buyer_phone
  );
  IF p_buyer_notes IS NOT NULL AND btrim(p_buyer_notes) <> '' THEN
    v_shipping_address := v_shipping_address || jsonb_build_object('notes', p_buyer_notes);
  END IF;

  -- payment_method = 'cod' so the seller sees an ordinary order; the coin
  -- payment is recorded only in the thriftcoin_* columns.
  INSERT INTO orders (
    seller_id, product_id, quantity, buyer_email, buyer_name,
    shipping_address, transaction_code, transaction_uuid, amount,
    shipping_fee, items_subtotal, discounted_items_total, shipping_option,
    payment_method, status, order_code, sellers_earning, platform_earnings,
    paid_with_thriftcoin, thriftcoin_spent, thriftcoin_buyer_id,
    free_delivery_campaign_id, delivery_discount_amount,
    buyer_user_id, price_offer_id
  )
  VALUES (
    p_seller_id, p_product_id, p_quantity, p_buyer_email, p_buyer_name,
    v_shipping_address, NULL, NULL, v_total_amount,
    v_payable_shipping, v_items_subtotal, v_items_subtotal, p_shipping_option,
    'cod', 'pending', p_order_code, v_sellers_earning, v_platform_fee,
    true, v_coin_cost, v_buyer_id,
    v_free_delivery_campaign_id,
    CASE WHEN v_delivery_discount > 0 THEN v_delivery_discount END,
    v_buyer_id, p_price_offer_id
  )
  RETURNING orders.id INTO v_order_id;

  IF p_price_offer_id IS NOT NULL THEN
    PERFORM public._attach_price_offer_order(p_price_offer_id, v_order_id, v_unit_price);
  END IF;

  IF v_free_delivery_campaign_id IS NOT NULL THEN
    PERFORM record_free_delivery_campaign_usage(
      v_free_delivery_campaign_id, v_order_id, v_buyer_id, p_buyer_email,
      v_items_subtotal, p_shipping_option, v_delivery_discount, v_total_amount
    );
  END IF;

  -- Non-blocking stock decrement (same guard as the COD path).
  IF coalesce(v_product.availability_count, 0) >= p_quantity THEN
    UPDATE products
       SET availability_count = availability_count - p_quantity
     WHERE products.id = p_product_id;
  END IF;

  id := v_order_id;
  order_code := p_order_code;
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_buyer_coin_order(
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, uuid
) TO authenticated;

-- =====================================================
-- Verify
-- =====================================================
-- One function each, with the new argument last:
-- SELECT proname, pg_get_function_identity_arguments(oid)
--   FROM pg_proc WHERE proname IN ('create_buyer_cod_order', 'create_buyer_coin_order');
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name = 'payment_metadata' AND column_name = 'price_offer_id';
