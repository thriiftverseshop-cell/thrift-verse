-- Extend create_buyer_cod_order to support platform-wide ADMIN offer codes,
-- alongside the existing per-seller offer codes. Purely additive:
--   * The seller-code path (p_offer_code) is unchanged.
--   * A new p_admin_offer_code param carries an admin code. Only one of the two
--     is ever set for a given order (one code per order).
--
-- Earnings difference for admin codes: the PLATFORM funds the discount, so the
-- seller is paid on the FULL item subtotal (0.95 * subtotal), and the discount
-- is absorbed by the platform's 5% cut (which can go negative on aggressive
-- codes). Seller codes keep the original behaviour (seller earns on the
-- discounted subtotal).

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
  p_admin_offer_code text DEFAULT NULL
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
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'invalid quantity';
  END IF;

  SELECT * INTO v_product FROM products WHERE products.id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'product not found';
  END IF;

  -- Price is authoritative from the DB, never trusted from the client.
  v_items_subtotal := round(v_product.price::numeric * p_quantity, 2);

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

  -- ── Admin offer code (new path) ─────────────────────────────────────────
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

  -- ── Money math ───────────────────────────────────────────────────────────
  v_discounted_items_total := v_items_subtotal - v_discount_amount;
  v_total_amount           := v_discounted_items_total + coalesce(p_shipping_fee, 0);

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
    admin_offer_code_id, offer_source
  )
  VALUES (
    p_seller_id, p_product_id, p_quantity, p_buyer_email, p_buyer_name,
    v_shipping_address, NULL, NULL, v_total_amount,
    coalesce(p_shipping_fee, 0), v_items_subtotal, v_discounted_items_total, p_shipping_option,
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
    END
  )
  RETURNING orders.id INTO v_order_id;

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
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, text, text
) TO anon, authenticated;
