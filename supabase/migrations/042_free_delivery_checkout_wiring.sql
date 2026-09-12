-- Free-delivery campaigns, phase 2: apply the waiver at ORDER time.
--
-- Numbered 042, not 041: dev already carries 041_relief_donation_item_other.sql
-- from a parallel branch. (040 is duplicated between free-delivery and relief
-- donations for the same reason; both are already applied, so they are left
-- alone rather than renumbered under a migration tracker.)
--
-- Migration 040 built the campaign tables plus two read-only helpers the
-- buyer-facing clients use to PREVIEW a waiver (get_active_free_delivery_campaign
-- for the banner, resolve_free_delivery_for_checkout for the checkout total).
-- Neither mutates anything, and no order path called them — so an active
-- campaign changed nothing about what a buyer actually paid.
--
-- This migration closes that loop:
--   * lock_free_delivery_for_order() — the same resolution as
--     resolve_free_delivery_for_checkout(), but under a row lock, so the usage
--     cap can't be raced by two concurrent orders.
--   * create_buyer_cod_order  — waives the fee, books the subsidy, records usage.
--   * create_buyer_coin_order — same, so a coin order costs fewer coins too.
--   * payment_metadata gains the snapshot columns the web's online-payment
--     "book" step needs, so an eSewa/FonePay order settles at the price the
--     buyer was quoted (mirrors migration 036 for admin offer codes).
--
-- What a waiver does to the money, in one place:
--   orders.shipping_fee              = what the BUYER paid (0 when covered)
--   orders.delivery_discount_amount  = what the PLATFORM covered
--   orders.amount                    = discounted items + payable shipping
--   sellers_earning / platform_earnings are computed from the ITEM subtotal and
--   are therefore untouched by a waiver — the platform eats the courier cost.

-- ── Order-time resolution ──────────────────────────────────────────────────
-- resolve_free_delivery_for_checkout() is STABLE and lock-free: right for a
-- preview, wrong for the commit. Two buyers taking the last slot of a
-- usage_cap campaign would both read use_count = max_uses - 1 and both get free
-- delivery. This variant closes that race with FOR UPDATE.
--
-- The lock is taken as late and as narrowly as possible, because it is a
-- PLATFORM-WIDE bottleneck: there is only ever one active campaign, so every
-- order that locks that row serializes against every other, for the rest of its
-- transaction. Hence the ordering below:
--   1. read the campaign unlocked,
--   2. reject on the cheap filters (minimum order, delivery method) — an order
--      that doesn't qualify must never touch the lock,
--   3. lock ONLY for usage_cap, the one condition with a check-then-act race.
--      A date_window campaign has no counter to lose: use_count is bumped with
--      `use_count + 1` inside record_free_delivery_campaign_usage, which is
--      atomic under the row lock UPDATE takes for itself.
--
-- Returns no rows when nothing applies, so callers just fall back to the full
-- fee. Kept internal (revoked from PUBLIC): the SECURITY DEFINER order RPCs run
-- as the owner and can call it, buyers cannot.
CREATE OR REPLACE FUNCTION public.lock_free_delivery_for_order(
  p_items_subtotal numeric,
  p_shipping_option text,
  p_shipping_fee numeric
)
RETURNS TABLE (
  campaign_id              uuid,
  delivery_discount_amount numeric,
  payable_shipping_fee     numeric
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign free_delivery_campaigns%ROWTYPE;
  v_fee numeric := coalesce(p_shipping_fee, 0);
BEGIN
  -- Nothing to waive on a zero fee (and a "free" free delivery would still burn
  -- a slot off the usage cap).
  IF v_fee <= 0 THEN
    RETURN;
  END IF;

  -- The partial unique index guarantees at most one active row, so this LIMIT 1
  -- is deterministic rather than arbitrary.
  SELECT * INTO v_campaign
    FROM free_delivery_campaigns c
   WHERE c.is_active
     AND c.deleted_at IS NULL
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Cheap filters first, unlocked. Minimum order is measured on the ITEM
  -- subtotal, never on shipping.
  IF v_campaign.min_order_amount IS NOT NULL
     AND coalesce(p_items_subtotal, 0) < v_campaign.min_order_amount THEN
    RETURN;
  END IF;

  IF p_shipping_option IS NULL
     OR NOT (p_shipping_option = ANY (v_campaign.delivery_methods)) THEN
    RETURN;
  END IF;

  -- Only a usage cap needs the row lock, and only now that we know this order
  -- would actually consume a slot. Re-read under the lock: use_count may have
  -- moved while we waited, which is the whole point.
  IF v_campaign.condition_type = 'usage_cap' THEN
    SELECT * INTO v_campaign
      FROM free_delivery_campaigns c
     WHERE c.id = v_campaign.id
       AND c.is_active
       AND c.deleted_at IS NULL
     FOR UPDATE;

    -- Deactivated or deleted while we waited for the lock.
    IF NOT FOUND THEN
      RETURN;
    END IF;
  END IF;

  IF NOT free_delivery_campaign_is_live(
       v_campaign.condition_type, v_campaign.starts_at, v_campaign.ends_at,
       v_campaign.max_uses, v_campaign.use_count
     ) THEN
    RETURN;
  END IF;

  campaign_id              := v_campaign.id;
  delivery_discount_amount := v_fee;
  payable_shipping_fee     := 0;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.lock_free_delivery_for_order(numeric, text, numeric) FROM PUBLIC;

-- ── COD orders ─────────────────────────────────────────────────────────────
-- Identical to migration 035 except for the free-delivery block, the payable
-- shipping fee in the money math / INSERT, and the usage recording at the end.
-- The signature is unchanged: a campaign needs no code, so the client keeps
-- sending the FULL fee and the server decides whether to waive it. That also
-- means a stale client (one that never previews the waiver) still gets the
-- right price.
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
  -- Free-delivery state.
  v_free_delivery record;
  v_free_delivery_campaign_id uuid := NULL;
  v_delivery_discount numeric := 0;
  v_payable_shipping numeric;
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
    free_delivery_campaign_id, delivery_discount_amount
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
    CASE WHEN v_delivery_discount > 0 THEN v_delivery_discount END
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
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, text, text
) TO anon, authenticated;

-- ── ThriftCoin orders ──────────────────────────────────────────────────────
-- Same waiver, and because the coin cost is derived from the order total, a
-- covered delivery means the buyer spends fewer coins. Everything else is
-- migration 019 verbatim.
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
  p_buyer_notes text DEFAULT NULL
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
BEGIN
  IF v_buyer_id IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'invalid quantity';
  END IF;

  SELECT * INTO v_product FROM products WHERE products.id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'product not found';
  END IF;

  -- Money is authoritative from the DB; no offer codes on coin payments.
  v_items_subtotal := round(v_product.price::numeric * p_quantity, 2);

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
    free_delivery_campaign_id, delivery_discount_amount
  )
  VALUES (
    p_seller_id, p_product_id, p_quantity, p_buyer_email, p_buyer_name,
    v_shipping_address, NULL, NULL, v_total_amount,
    v_payable_shipping, v_items_subtotal, v_items_subtotal, p_shipping_option,
    'cod', 'pending', p_order_code, v_sellers_earning, v_platform_fee,
    true, v_coin_cost, v_buyer_id,
    v_free_delivery_campaign_id,
    CASE WHEN v_delivery_discount > 0 THEN v_delivery_discount END
  )
  RETURNING orders.id INTO v_order_id;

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
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text
) TO authenticated;

-- ── payment_metadata snapshot columns (online payments) ────────────────────
-- eSewa / FonePay are book-then-settle: the buyer is quoted (and charged) a
-- total at book time, and the order row is written minutes later when the
-- gateway confirms. The campaign could end in between, so the waiver is
-- SNAPSHOTTED here at book time and honoured at settle — exactly what migration
-- 036 does for admin offer codes. Without this the settle path would recompute
-- the full 170/120 fee and the order total would disagree with what was paid.
ALTER TABLE public.payment_metadata
  ADD COLUMN IF NOT EXISTS free_delivery_campaign_id uuid REFERENCES public.free_delivery_campaigns(id),
  ADD COLUMN IF NOT EXISTS delivery_discount_amount numeric;

COMMENT ON COLUMN public.payment_metadata.free_delivery_campaign_id IS
  'Free-delivery campaign resolved at book time; its usage is recorded at settle.';
COMMENT ON COLUMN public.payment_metadata.delivery_discount_amount IS
  'Delivery fee the platform covers for this payment. The buyer was charged the fee MINUS this.';
