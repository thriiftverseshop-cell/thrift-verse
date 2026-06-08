-- =====================================================
-- 021 — Buy ThriftCoin with eSewa (top-up)
-- =====================================================
-- Lets a logged-in buyer top up their ThriftCoin balance by paying real money
-- through the eSewa Intent flow. Rules (per product decisions):
--   * Buyer enters a coin VALUE in NPR (`base`). Coins credited = round(base *
--     coins_per_npr) — same 1:1 economy as spending (migration 019).
--   * eSewa deducts a merchant fee (~2%) from settlement, so the buyer is
--     charged a grossed-up total = ceil(base / (1 - gateway_fee_percent/100)).
--     The gateway fee is shown to the buyer and the platform nets the full base.
--   * The amount/coins/fee are computed SERVER-SIDE in the web book route; this
--     migration only stores the result and credits it atomically once paid.
--   * Credit is bound to the authenticated buyer (token-resolved on the web) and
--     applied EXACTLY ONCE (processed_at guard + row lock).
--   * A top-up creates NO order, so award_thriftcoin_for_order never runs — you
--     don't earn reward coins for buying coins (consistent with migration 019).
-- Safe to run multiple times.

-- =====================================================
-- 1. Settings: ensure the gateway fee knob exists
-- =====================================================
-- thriftcoin_settings already exists (used by migrations 018/019 + the app's
-- getThriftcoinSettings). These statements are defensive no-ops if so, and
-- create a minimal table if it is somehow missing. We DO NOT touch its RLS or
-- redefine get_thriftcoin_settings() to avoid clashing with the live schema.
CREATE TABLE IF NOT EXISTS public.thriftcoin_settings (
  id                   INTEGER PRIMARY KEY DEFAULT 1,
  coins_per_npr        INTEGER NOT NULL DEFAULT 100,
  cod_reward_percent   NUMERIC NOT NULL DEFAULT 0,
  esewa_reward_percent NUMERIC NOT NULL DEFAULT 0
);

-- The fee the buyer pays on top of the coin value to cover eSewa's MDR.
ALTER TABLE public.thriftcoin_settings
  ADD COLUMN IF NOT EXISTS gateway_fee_percent NUMERIC NOT NULL DEFAULT 2.0;

INSERT INTO public.thriftcoin_settings (id) VALUES (1)
  ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- 2. coin_purchases — one row per top-up attempt
-- =====================================================
CREATE TABLE IF NOT EXISTS public.coin_purchases (
  transaction_uuid text PRIMARY KEY,
  buyer_id         uuid NOT NULL REFERENCES public.profiles(id),
  base_npr         numeric NOT NULL,        -- coin value in NPR (what coins are worth)
  gateway_fee_npr  numeric NOT NULL,        -- fee added on top
  total_npr        numeric NOT NULL,        -- base + fee = charged via eSewa
  coins            integer NOT NULL,        -- coins to credit (base * coins_per_npr)
  status           text NOT NULL DEFAULT 'pending', -- pending | success | failed
  reference_code   text,                    -- eSewa reference once paid
  processed_at     timestamptz,             -- set the moment coins are credited
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS coin_purchases_buyer_id_idx
  ON public.coin_purchases (buyer_id);

-- RLS: buyers may read their own top-ups; all writes go through the service-role
-- client / SECURITY DEFINER RPC (which bypass RLS), so no user write policy.
ALTER TABLE public.coin_purchases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Buyers can read own coin purchases" ON public.coin_purchases;
CREATE POLICY "Buyers can read own coin purchases"
  ON public.coin_purchases
  FOR SELECT
  USING (auth.uid() = buyer_id);

-- =====================================================
-- 3. credit_thriftcoin_purchase(...) — credit coins exactly once
-- =====================================================
-- Called server-side (service role) from the eSewa Intent status route when the
-- payment reports SUCCESS. Idempotent: a second call after processing is a
-- no-op that just returns the current balance. Returns the buyer's new balance,
-- or NULL if the transaction is unknown.
CREATE OR REPLACE FUNCTION public.credit_thriftcoin_purchase(
  p_transaction_uuid text,
  p_reference_code text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase   public.coin_purchases%ROWTYPE;
  v_new_balance integer;
BEGIN
  -- Lock the row so concurrent poll + callback can't double-credit.
  SELECT * INTO v_purchase
    FROM public.coin_purchases
   WHERE transaction_uuid = p_transaction_uuid
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Already credited → return the current balance without crediting again.
  IF v_purchase.processed_at IS NOT NULL THEN
    SELECT thriftcoin INTO v_new_balance
      FROM public.profiles WHERE id = v_purchase.buyer_id;
    RETURN v_new_balance;
  END IF;

  UPDATE public.profiles
     SET thriftcoin = thriftcoin + v_purchase.coins,
         updated_at = now()
   WHERE id = v_purchase.buyer_id
   RETURNING thriftcoin INTO v_new_balance;

  UPDATE public.coin_purchases
     SET status = 'success',
         processed_at = now(),
         reference_code = COALESCE(p_reference_code, reference_code)
   WHERE transaction_uuid = p_transaction_uuid;

  RETURN v_new_balance;
END;
$$;

GRANT EXECUTE ON FUNCTION public.credit_thriftcoin_purchase(text, text)
  TO service_role;

-- =====================================================
-- Verify:
--   - thriftcoin_settings has gateway_fee_percent (default 2.0)
--   - coin_purchases exists with the columns above + buyer-read RLS
--   - credit_thriftcoin_purchase credits coins once (processed_at guard) and is
--     a no-op on a second call for the same transaction_uuid
-- =====================================================
