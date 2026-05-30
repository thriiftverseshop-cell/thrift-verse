-- =====================================================
-- 019 — Buy products with ThriftCoin (coin payment)
-- =====================================================
-- Lets a logged-in buyer pay for an order entirely in ThriftCoin instead of
-- money. Rules (per product decisions):
--   * Coin cost = round((items_subtotal + shipping) * coins_per_npr) from the
--     admin settings row. No offer codes on coin payments.
--   * Coins are deducted atomically at order placement; the order fails if the
--     buyer's balance is short (RAISE 'insufficient_thriftcoin').
--   * The order is prepaid and looks like a normal COD order to the seller
--     (payment_method = 'cod'); only paid_with_thriftcoin / the admin screen
--     reveal it was coins. Seller revenue is credited by the normal flow.
--   * No reward coins are earned on a coin purchase (award RPC skips them).
--   * On cancellation/return, coins are refunded once (idempotent).
-- Safe to run multiple times.

-- =====================================================
-- 1. Order columns for coin payment + settlement
-- =====================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS paid_with_thriftcoin   BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS thriftcoin_spent       INTEGER NOT NULL DEFAULT 0,
  -- The buyer's profile id, captured so refunds credit the right user even
  -- when cancellation is triggered by the seller/webhook (no buyer id on orders).
  ADD COLUMN IF NOT EXISTS thriftcoin_buyer_id    UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS thriftcoin_refunded_at TIMESTAMPTZ,
  -- Admin settlement: when/who marked the seller paid for this coin order.
  ADD COLUMN IF NOT EXISTS thriftcoin_settled_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS thriftcoin_settled_by  UUID;

-- =====================================================
-- 2. create_buyer_coin_order(...) — place a coin-paid order
-- =====================================================
-- Mirrors create_buyer_cod_order (migration 010) but pays in ThriftCoin and
-- carries no offer code. Runs as the function owner (bypasses RLS) yet pins the
-- spend to the authenticated caller via auth.uid().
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
  v_total_amount   := v_items_subtotal + coalesce(p_shipping_fee, 0);
  v_platform_fee   := round(v_items_subtotal * 0.05);
  v_sellers_earning := v_items_subtotal - v_platform_fee;

  -- Coin cost = full order total (incl. shipping) * coins_per_npr.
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
    paid_with_thriftcoin, thriftcoin_spent, thriftcoin_buyer_id
  )
  VALUES (
    p_seller_id, p_product_id, p_quantity, p_buyer_email, p_buyer_name,
    v_shipping_address, NULL, NULL, v_total_amount,
    coalesce(p_shipping_fee, 0), v_items_subtotal, v_items_subtotal, p_shipping_option,
    'cod', 'pending', p_order_code, v_sellers_earning, v_platform_fee,
    true, v_coin_cost, v_buyer_id
  )
  RETURNING orders.id INTO v_order_id;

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

-- =====================================================
-- 3. refund_thriftcoin_for_order(...) — return coins on cancel/return
-- =====================================================
CREATE OR REPLACE FUNCTION public.refund_thriftcoin_for_order(p_order_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Only refund coin orders that are cancelled/returned, exactly once.
  IF NOT coalesce(v_order.paid_with_thriftcoin, false)
     OR v_order.thriftcoin_refunded_at IS NOT NULL
     OR v_order.status NOT IN ('cancelled', 'refunded')
     OR v_order.thriftcoin_buyer_id IS NULL
     OR coalesce(v_order.thriftcoin_spent, 0) <= 0 THEN
    RETURN 0;
  END IF;

  UPDATE public.profiles
     SET thriftcoin = thriftcoin + v_order.thriftcoin_spent,
         updated_at = now()
   WHERE id = v_order.thriftcoin_buyer_id;

  UPDATE public.orders
     SET thriftcoin_refunded_at = now()
   WHERE id = p_order_id;

  RETURN v_order.thriftcoin_spent;
END;
$$;

GRANT EXECUTE ON FUNCTION public.refund_thriftcoin_for_order(uuid)
  TO authenticated, service_role;

-- =====================================================
-- 4. award_thriftcoin_for_order(...) — skip coin-paid orders
-- =====================================================
-- Redefines the migration-018 function to grant no reward on coin purchases
-- (you don't earn coins for spending coins). Everything else is unchanged.
CREATE OR REPLACE FUNCTION public.award_thriftcoin_for_order(p_order_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order        public.orders%ROWTYPE;
  v_settings     public.thriftcoin_settings;
  v_percent      numeric;
  v_reward_coins integer;
  v_buyer_id     uuid;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Only completed orders, and only once (idempotent guard).
  IF v_order.status <> 'completed' OR v_order.thriftcoin_awarded_at IS NOT NULL THEN
    RETURN 0;
  END IF;

  -- No reward for orders paid with ThriftCoin. Mark processed so we don't rescan.
  IF coalesce(v_order.paid_with_thriftcoin, false) THEN
    UPDATE public.orders
       SET thriftcoin_awarded = 0,
           thriftcoin_awarded_at = NOW()
     WHERE id = p_order_id;
    RETURN 0;
  END IF;

  -- Resolve the buyer's profile from their email. Guests (no account) earn nothing.
  SELECT u.id INTO v_buyer_id
  FROM auth.users u
  WHERE lower(u.email) = lower(v_order.buyer_email)
  LIMIT 1;

  -- Reward percentage by payment method, from the single admin settings row.
  v_settings := public.get_thriftcoin_settings();
  v_percent := CASE
    WHEN lower(coalesce(v_order.payment_method, '')) LIKE '%esewa%'
      THEN v_settings.esewa_reward_percent
    ELSE v_settings.cod_reward_percent
  END;

  -- Reward base = full order total (incl. shipping).
  v_reward_coins := floor((coalesce(v_order.amount, 0) * v_percent) / 100)::integer;

  IF v_buyer_id IS NOT NULL AND v_reward_coins > 0 THEN
    UPDATE public.profiles
    SET thriftcoin = thriftcoin + v_reward_coins,
        updated_at = NOW()
    WHERE id = v_buyer_id;
  ELSE
    v_reward_coins := 0;
  END IF;

  UPDATE public.orders
  SET thriftcoin_awarded = v_reward_coins,
      thriftcoin_awarded_at = NOW()
  WHERE id = p_order_id;

  RETURN v_reward_coins;
END;
$$;

GRANT EXECUTE ON FUNCTION public.award_thriftcoin_for_order(uuid)
  TO authenticated, service_role;

-- =====================================================
-- Verify:
--   - orders has paid_with_thriftcoin / thriftcoin_spent / thriftcoin_buyer_id
--     / thriftcoin_refunded_at / thriftcoin_settled_at / thriftcoin_settled_by
--   - create_buyer_coin_order deducts coins atomically and fails with
--     'insufficient_thriftcoin' when the balance is short
--   - refund_thriftcoin_for_order credits coins back once on cancel/return
--   - award_thriftcoin_for_order returns 0 for paid_with_thriftcoin orders
-- =====================================================
