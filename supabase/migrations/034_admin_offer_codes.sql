-- Admin (platform-wide) offer codes.
--
-- Distinct from the per-seller `offer_codes` system (migrations 008 / 010),
-- which stays completely untouched. Admin codes are created from the admin
-- panel, are NOT tied to any seller, and can be applied by any buyer on any
-- store at checkout. The platform funds the discount: the seller is still paid
-- on the FULL item price, and the discount comes out of the platform's cut
-- (see migration 035 for the earnings math in create_buyer_cod_order).
--
-- Two mutually-exclusive conditions per code:
--   * usage_cap  -> valid for the first `max_uses` redemptions across all users
--   * date_window-> valid only between `starts_at` and `ends_at`
--
-- Discount is either a percent of the item subtotal or a flat NPR amount.
--
-- Only one code per order (enforced by the client + order RPC): a buyer applies
-- either a seller code OR an admin code, never both.

-- ── Table: admin_offer_codes ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.admin_offer_codes (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code             text NOT NULL,
  code_normalized  text NOT NULL,
  discount_type    text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_percent numeric CHECK (discount_percent IS NULL OR (discount_percent > 0 AND discount_percent <= 90)),
  discount_amount  numeric CHECK (discount_amount IS NULL OR discount_amount > 0),
  condition_type   text NOT NULL CHECK (condition_type IN ('usage_cap', 'date_window')),
  max_uses         integer CHECK (max_uses IS NULL OR max_uses > 0),
  use_count        integer NOT NULL DEFAULT 0,
  starts_at        timestamptz,
  ends_at          timestamptz,
  is_active        boolean NOT NULL DEFAULT true,
  created_by       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,

  -- Percent codes must carry a percent; fixed codes must carry an amount.
  CONSTRAINT admin_offer_discount_shape CHECK (
    (discount_type = 'percent' AND discount_percent IS NOT NULL AND discount_amount IS NULL)
    OR
    (discount_type = 'fixed' AND discount_amount IS NOT NULL AND discount_percent IS NULL)
  ),

  -- usage_cap codes must carry max_uses; date_window codes must carry a start.
  CONSTRAINT admin_offer_condition_shape CHECK (
    (condition_type = 'usage_cap' AND max_uses IS NOT NULL)
    OR
    (condition_type = 'date_window' AND starts_at IS NOT NULL)
  ),

  -- A window's end (when set) must be after its start.
  CONSTRAINT admin_offer_window_order CHECK (
    ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at
  )
);

-- One live code per normalized string (ignores soft-deleted rows).
CREATE UNIQUE INDEX IF NOT EXISTS admin_offer_codes_code_normalized_unique
  ON public.admin_offer_codes (code_normalized)
  WHERE deleted_at IS NULL;

-- ── Table: admin_offer_code_usages ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.admin_offer_code_usages (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_offer_code_id    uuid NOT NULL REFERENCES public.admin_offer_codes(id),
  order_id               uuid,
  client_user_id         uuid,
  client_email           text,
  items_subtotal         numeric NOT NULL DEFAULT 0,
  discount_amount        numeric NOT NULL DEFAULT 0,
  discounted_items_total numeric NOT NULL DEFAULT 0,
  final_amount           numeric NOT NULL DEFAULT 0,
  used_at                timestamptz NOT NULL DEFAULT now(),
  metadata               jsonb
);

-- Idempotency: one usage row per order (mirrors offer_code_usages). Kept as a
-- plain (non-partial) unique index so `ON CONFLICT (order_id)` can infer it as
-- the arbiter. Multiple NULL order_ids are still allowed (NULLs are distinct in
-- a unique index), and in practice order_id is always set when we record usage.
CREATE UNIQUE INDEX IF NOT EXISTS admin_offer_code_usages_order_id_unique
  ON public.admin_offer_code_usages (order_id);

-- RLS: buyers never read these tables directly. Checkout goes through the
-- SECURITY DEFINER functions below (same pattern as migration 008). The admin
-- panel uses the service-role client, which bypasses RLS entirely.
ALTER TABLE public.admin_offer_codes      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_offer_code_usages ENABLE ROW LEVEL SECURITY;
-- (No permissive policies -> no anon/authenticated row access. Intentional.)

-- ── Columns on orders to record an applied admin code ──────────────────────
-- Kept separate from the seller offer_code_* columns so seller orders are
-- byte-for-byte unchanged. `offer_source` marks which system a discount came
-- from ('seller' | 'admin'); NULL for undiscounted orders.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS admin_offer_code_id uuid REFERENCES public.admin_offer_codes(id),
  ADD COLUMN IF NOT EXISTS offer_source text;

-- ── Validator (buyer-facing, read-only preview) ────────────────────────────
-- Returns the resolved discount for a code + subtotal, or no rows if invalid.
-- Does NOT mutate use_count; the hard cap is enforced under a row lock at order
-- time (migration 035). Mirrors validate_offer_code_for_checkout's shape.
CREATE OR REPLACE FUNCTION public.validate_admin_offer_code_for_checkout(
  p_code text,
  p_items_subtotal numeric
)
RETURNS TABLE (
  admin_offer_code_id uuid,
  code text,
  discount_type text,
  discount_percent numeric,
  discount_amount numeric,
  items_subtotal numeric,
  discounted_items_total numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_normalized text;
  v_row admin_offer_codes%ROWTYPE;
  v_subtotal numeric;
  v_discount numeric;
BEGIN
  v_normalized := upper(btrim(p_code));

  -- Same format guard as seller codes (^[A-Z0-9_-]{4,24}$).
  IF v_normalized !~ '^[A-Z0-9_-]{4,24}$' THEN
    RETURN;
  END IF;

  v_subtotal := round(coalesce(p_items_subtotal, 0)::numeric, 2);
  IF v_subtotal <= 0 THEN
    RETURN;
  END IF;

  SELECT *
    INTO v_row
    FROM admin_offer_codes
   WHERE code_normalized = v_normalized
     AND deleted_at IS NULL
     AND is_active = true
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Condition checks.
  IF v_row.condition_type = 'usage_cap' THEN
    IF v_row.max_uses IS NULL OR v_row.use_count >= v_row.max_uses THEN
      RETURN;
    END IF;
  ELSIF v_row.condition_type = 'date_window' THEN
    IF v_row.starts_at IS NOT NULL AND now() < v_row.starts_at THEN
      RETURN;
    END IF;
    IF v_row.ends_at IS NOT NULL AND now() > v_row.ends_at THEN
      RETURN;
    END IF;
  ELSE
    RETURN;
  END IF;

  -- Discount computation, clamped so it can never exceed the subtotal.
  IF v_row.discount_type = 'percent' THEN
    IF v_row.discount_percent IS NULL OR v_row.discount_percent <= 0 THEN
      RETURN;
    END IF;
    v_discount := round(v_subtotal * (v_row.discount_percent / 100.0), 2);
  ELSIF v_row.discount_type = 'fixed' THEN
    IF v_row.discount_amount IS NULL OR v_row.discount_amount <= 0 THEN
      RETURN;
    END IF;
    v_discount := round(v_row.discount_amount, 2);
  ELSE
    RETURN;
  END IF;

  IF v_discount > v_subtotal THEN
    v_discount := v_subtotal;
  END IF;

  IF v_discount <= 0 THEN
    RETURN;
  END IF;

  admin_offer_code_id := v_row.id;
  code := v_row.code;
  discount_type := v_row.discount_type;
  discount_percent := v_row.discount_percent;
  discount_amount := v_discount;
  items_subtotal := v_subtotal;
  discounted_items_total := round(v_subtotal - v_discount, 2);
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_admin_offer_code_for_checkout(text, numeric)
  TO anon, authenticated;

-- ── Record admin offer-code usage (idempotent + atomic use_count bump) ──────
-- Locks the code row, inserts the usage row (ignored if the order already has
-- one), and increments use_count only when a NEW usage row was created. Safe to
-- call from both the COD RPC and the eSewa settle path (which may poll/retry).
CREATE OR REPLACE FUNCTION public.record_admin_offer_code_usage(
  p_admin_offer_code_id uuid,
  p_order_id uuid,
  p_client_user_id uuid,
  p_client_email text,
  p_items_subtotal numeric,
  p_discount_amount numeric,
  p_discounted_items_total numeric,
  p_final_amount numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_locked_id uuid;
  v_inserted integer;
BEGIN
  -- Lock the code row for the duration of the transaction so concurrent orders
  -- can't race the use_count increment.
  SELECT id INTO v_locked_id
    FROM admin_offer_codes
   WHERE id = p_admin_offer_code_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO admin_offer_code_usages (
    admin_offer_code_id, order_id, client_user_id, client_email,
    items_subtotal, discount_amount, discounted_items_total, final_amount
  )
  VALUES (
    p_admin_offer_code_id, p_order_id, p_client_user_id, p_client_email,
    round(coalesce(p_items_subtotal, 0)::numeric, 2),
    round(coalesce(p_discount_amount, 0)::numeric, 2),
    round(coalesce(p_discounted_items_total, 0)::numeric, 2),
    round(coalesce(p_final_amount, 0)::numeric, 2)
  )
  ON CONFLICT (order_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted > 0 THEN
    UPDATE admin_offer_codes
       SET use_count = use_count + 1,
           updated_at = now()
     WHERE id = p_admin_offer_code_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_admin_offer_code_usage(
  uuid, uuid, uuid, text, numeric, numeric, numeric, numeric
) TO anon, authenticated;
