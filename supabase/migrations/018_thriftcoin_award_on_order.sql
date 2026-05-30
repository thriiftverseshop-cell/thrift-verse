-- =====================================================
-- 018 — Award ThriftCoin to the buyer when an order completes
-- =====================================================
-- When an order reaches status = 'completed' (NCM delivery confirmed), the
-- buyer earns ThriftCoin based on the admin-configured reward percentage for
-- the order's payment method (thriftcoin_settings, migration 020 in the admin
-- repo). Only the buyer is credited — never the seller.
--
-- Design notes:
--   * The buyer has no user-id on orders; identity is buyer_email. We resolve
--     it to a profile via auth.users → profiles. Guests (no account) earn 0.
--   * profiles can only be updated by their owner under RLS, and completion is
--     usually triggered by the seller's NCM sync, so the credit runs through a
--     SECURITY DEFINER RPC (owner-privileged, bypasses RLS).
--   * Idempotent: thriftcoin_awarded_at is stamped once, so repeated NCM syncs
--     never double-credit. The order is marked processed even when the buyer is
--     a guest (awarded 0), so we don't re-scan it forever.
--   * Reward base = full order total incl. shipping (orders.amount).
--     Reward coins = floor(amount * percent / 100) — matches the admin's
--     calculateReward() so app and portal stay consistent.
-- Safe to run multiple times.

-- 1. Idempotency / audit columns on orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS thriftcoin_awarded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS thriftcoin_awarded INTEGER NOT NULL DEFAULT 0;

-- 2. Award RPC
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

  -- Credit the buyer only when we have a matching profile and a positive reward.
  IF v_buyer_id IS NOT NULL AND v_reward_coins > 0 THEN
    UPDATE public.profiles
    SET thriftcoin = thriftcoin + v_reward_coins,
        updated_at = NOW()
    WHERE id = v_buyer_id;
  ELSE
    v_reward_coins := 0;
  END IF;

  -- Mark processed regardless, so we never double-award or re-scan this order.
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
--   - orders has thriftcoin_awarded_at / thriftcoin_awarded columns
--   - completing an order then calling
--       SELECT public.award_thriftcoin_for_order('<order-uuid>');
--     credits the buyer's profiles.thriftcoin once and returns the coin count;
--     a second call returns 0 and does not double-credit.
-- =====================================================
r