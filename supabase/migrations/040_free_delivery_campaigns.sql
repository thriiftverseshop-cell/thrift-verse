-- Free-delivery campaigns (platform-wide).
--
-- A campaign waives the buyer's delivery fee on EVERY item, with no code to
-- type: if a campaign is live at checkout and the order matches its filters,
-- shipping is free. The PLATFORM funds it — ThriftVerse pays the courier on the
-- buyer's behalf — so the seller's earning is untouched and the waived amount
-- is booked as a platform subsidy (see `delivery_discount_amount` on orders).
--
-- Sits alongside `admin_offer_codes` (migrations 034 / 035) but is independent:
-- an admin code discounts the ITEM subtotal and needs a code; a campaign
-- discounts SHIPPING and applies automatically. An order can have both.
--
-- Two mutually-exclusive conditions decide when a campaign stops (same shape as
-- admin_offer_codes):
--   * usage_cap   -> free delivery for the first `max_uses` orders, then it ends
--   * date_window -> free delivery between `starts_at` and `ends_at` (dates, not
--                    times: the admin panel sends start-of-day / end-of-day)
--
-- On top of the condition, two optional filters narrow WHICH orders qualify.
-- Both NULL = free delivery on everything while the campaign is live:
--   * minimum order   -> min_order_amount (NULL = no minimum)
--   * delivery method -> delivery_methods, a subset of {home, branch}
--
-- Only ONE campaign can be active at a time (enforced by a partial unique
-- index); use admin_activate_free_delivery_campaign() to switch atomically.

-- ── Table: free_delivery_campaigns ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.free_delivery_campaigns (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text NOT NULL,
  -- Buyer-facing copy for the app/web banner (phase 2). Optional.
  description          text,
  condition_type       text NOT NULL CHECK (condition_type IN ('usage_cap', 'date_window')),
  -- Date-window campaigns only. Stored as timestamps but only ever set to the
  -- admin's local start-of-day / end-of-day, so a campaign "ending Sep 20"
  -- covers all of Sep 20.
  starts_at            timestamptz,
  ends_at              timestamptz,
  min_order_amount     numeric CHECK (min_order_amount IS NULL OR min_order_amount > 0),
  -- Usage-cap campaigns only.
  max_uses             integer CHECK (max_uses IS NULL OR max_uses > 0),
  use_count            integer NOT NULL DEFAULT 0,
  -- Running total of delivery fees the platform has covered under this
  -- campaign, so the admin list can show what it has cost without scanning
  -- the usages table.
  total_discount_given numeric NOT NULL DEFAULT 0,
  delivery_methods     text[] NOT NULL DEFAULT ARRAY['home', 'branch']::text[],
  is_active            boolean NOT NULL DEFAULT true,
  created_by           uuid,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  deleted_at           timestamptz,

  CONSTRAINT free_delivery_name_not_blank CHECK (btrim(name) <> ''),

  -- usage_cap campaigns must carry max_uses; date_window campaigns a start.
  CONSTRAINT free_delivery_condition_shape CHECK (
    (condition_type = 'usage_cap' AND max_uses IS NOT NULL)
    OR
    (condition_type = 'date_window' AND starts_at IS NOT NULL)
  ),

  -- A window's end (when set) must be after its start.
  CONSTRAINT free_delivery_window_order CHECK (
    ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at
  ),

  -- At least one method, and only methods the checkout actually offers.
  -- cardinality() (not array_length) because array_length is NULL for an empty
  -- array, which would make the whole CHECK NULL and let '{}' through — a
  -- campaign that covers nothing and silently never applies.
  CONSTRAINT free_delivery_methods_shape CHECK (
    cardinality(delivery_methods) >= 1
    AND delivery_methods <@ ARRAY['home', 'branch']::text[]
  )
);

-- ── Upgrade path for an earlier install of this migration ──────────────────
-- CREATE TABLE IF NOT EXISTS above is a no-op when the table already exists, so
-- a database that ran the FIRST version of this file (no condition_type; a
-- mandatory date window plus an optional cap) needs the new column and the
-- changed constraints applied explicitly. Every step is guarded, so this file
-- can be re-run safely on a fresh or an already-migrated database.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name   = 'free_delivery_campaigns'
       AND column_name  = 'condition_type'
  ) THEN
    ALTER TABLE public.free_delivery_campaigns ADD COLUMN condition_type text;

    -- Every v1 row carried a date window (starts_at was mandatory), so only a
    -- row with a cap and no end date is really a usage_cap campaign.
    UPDATE public.free_delivery_campaigns
       SET condition_type = CASE
             WHEN max_uses IS NOT NULL AND ends_at IS NULL THEN 'usage_cap'
             ELSE 'date_window'
           END
     WHERE condition_type IS NULL;

    ALTER TABLE public.free_delivery_campaigns
      ALTER COLUMN condition_type SET NOT NULL,
      ADD CONSTRAINT free_delivery_campaigns_condition_type_check
        CHECK (condition_type IN ('usage_cap', 'date_window'));
  END IF;
END
$$;

-- A usage_cap campaign has no dates at all, so a start is no longer mandatory.
-- (No-op when the column is already nullable.)
ALTER TABLE public.free_delivery_campaigns ALTER COLUMN starts_at DROP NOT NULL;

-- Re-assert the constraints whose definitions changed between versions. DROP
-- IF EXISTS then ADD is the idempotent form: on a fresh install these were just
-- created inline above and are replaced with identical definitions.
ALTER TABLE public.free_delivery_campaigns
  DROP CONSTRAINT IF EXISTS free_delivery_condition_shape,
  DROP CONSTRAINT IF EXISTS free_delivery_window_order,
  DROP CONSTRAINT IF EXISTS free_delivery_methods_shape;

ALTER TABLE public.free_delivery_campaigns
  ADD CONSTRAINT free_delivery_condition_shape CHECK (
    (condition_type = 'usage_cap' AND max_uses IS NOT NULL)
    OR
    (condition_type = 'date_window' AND starts_at IS NOT NULL)
  ),
  ADD CONSTRAINT free_delivery_window_order CHECK (
    ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at
  ),
  ADD CONSTRAINT free_delivery_methods_shape CHECK (
    cardinality(delivery_methods) >= 1
    AND delivery_methods <@ ARRAY['home', 'branch']::text[]
  );

-- At most one active (non-deleted) campaign platform-wide. Within the filtered
-- set `is_active` is always true, so making it the unique key means any second
-- active campaign collides with the first.
CREATE UNIQUE INDEX IF NOT EXISTS free_delivery_campaigns_single_active
  ON public.free_delivery_campaigns (is_active)
  WHERE is_active AND deleted_at IS NULL;

-- ── Table: free_delivery_campaign_usages ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.free_delivery_campaign_usages (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id              uuid NOT NULL REFERENCES public.free_delivery_campaigns(id),
  order_id                 uuid,
  client_user_id           uuid,
  client_email             text,
  items_subtotal           numeric NOT NULL DEFAULT 0,
  shipping_option          text,
  -- The delivery fee the buyer would have paid, now covered by the platform.
  delivery_discount_amount numeric NOT NULL DEFAULT 0,
  final_amount             numeric NOT NULL DEFAULT 0,
  used_at                  timestamptz NOT NULL DEFAULT now(),
  metadata                 jsonb
);

-- Idempotency: one usage row per order (mirrors admin_offer_code_usages). Left
-- non-partial so `ON CONFLICT (order_id)` can infer it as the arbiter.
CREATE UNIQUE INDEX IF NOT EXISTS free_delivery_campaign_usages_order_id_unique
  ON public.free_delivery_campaign_usages (order_id);

CREATE INDEX IF NOT EXISTS free_delivery_campaign_usages_campaign_idx
  ON public.free_delivery_campaign_usages (campaign_id, used_at DESC);

-- RLS: buyers never read these tables directly — checkout goes through the
-- SECURITY DEFINER functions below. The admin panel uses the service-role
-- client, which bypasses RLS entirely.
ALTER TABLE public.free_delivery_campaigns       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.free_delivery_campaign_usages ENABLE ROW LEVEL SECURITY;
-- (No permissive policies -> no anon/authenticated row access. Intentional.)

-- ── Columns on orders to record a covered delivery ─────────────────────────
-- `shipping_fee` stays the amount the BUYER paid (0 under a campaign);
-- `delivery_discount_amount` is what the platform covered, so a receipt can
-- show "Delivery NPR 170 — covered by ThriftVerse" and stats can total it.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS free_delivery_campaign_id uuid REFERENCES public.free_delivery_campaigns(id),
  ADD COLUMN IF NOT EXISTS delivery_discount_amount numeric;

-- ── Is a campaign still running? ───────────────────────────────────────────
-- The condition decides what "still running" means, so both readers below go
-- through this one definition rather than each spelling it out:
--   usage_cap   -> under the cap
--   date_window -> inside the window
-- Callers still check is_active / deleted_at themselves.
CREATE OR REPLACE FUNCTION public.free_delivery_campaign_is_live(
  p_condition_type text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_max_uses integer,
  p_use_count integer
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT CASE p_condition_type
    WHEN 'usage_cap' THEN
      p_max_uses IS NOT NULL AND coalesce(p_use_count, 0) < p_max_uses
    WHEN 'date_window' THEN
      (p_starts_at IS NULL OR now() >= p_starts_at)
      AND (p_ends_at IS NULL OR now() <= p_ends_at)
    ELSE false
  END;
$$;

-- ── Live-campaign lookup (buyer-facing, read-only) ─────────────────────────
-- Returns the one campaign that is currently running, or no rows. "Running"
-- means: active, not deleted, inside its date window, and under its usage cap.
-- The app/web use this to show the campaign banner.
CREATE OR REPLACE FUNCTION public.get_active_free_delivery_campaign()
RETURNS TABLE (
  campaign_id      uuid,
  name             text,
  description      text,
  min_order_amount numeric,
  delivery_methods text[],
  ends_at          timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.name, c.description, c.min_order_amount, c.delivery_methods, c.ends_at
    FROM free_delivery_campaigns c
   WHERE c.is_active
     AND c.deleted_at IS NULL
     AND free_delivery_campaign_is_live(
           c.condition_type, c.starts_at, c.ends_at, c.max_uses, c.use_count
         )
   LIMIT 1;
$$;

-- ── Checkout resolver (buyer-facing, read-only preview) ────────────────────
-- Given a cart, returns what the buyer actually pays for delivery and how much
-- the platform covers. Returns no rows when nothing applies, so the caller can
-- simply fall back to the full fee. Does NOT mutate use_count — the hard cap is
-- re-checked under a row lock at order time (phase 2, in create_buyer_cod_order).
CREATE OR REPLACE FUNCTION public.resolve_free_delivery_for_checkout(
  p_items_subtotal numeric,
  p_shipping_option text,
  p_shipping_fee numeric
)
RETURNS TABLE (
  campaign_id              uuid,
  name                     text,
  delivery_discount_amount numeric,
  payable_shipping_fee     numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign free_delivery_campaigns%ROWTYPE;
  v_fee numeric := coalesce(p_shipping_fee, 0);
BEGIN
  IF v_fee <= 0 THEN
    RETURN;
  END IF;

  SELECT * INTO v_campaign
    FROM free_delivery_campaigns c
   WHERE c.is_active
     AND c.deleted_at IS NULL
     AND free_delivery_campaign_is_live(
           c.condition_type, c.starts_at, c.ends_at, c.max_uses, c.use_count
         )
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Minimum order is measured on the ITEM subtotal, never on shipping.
  IF v_campaign.min_order_amount IS NOT NULL
     AND coalesce(p_items_subtotal, 0) < v_campaign.min_order_amount THEN
    RETURN;
  END IF;

  IF p_shipping_option IS NULL
     OR NOT (p_shipping_option = ANY (v_campaign.delivery_methods)) THEN
    RETURN;
  END IF;

  campaign_id              := v_campaign.id;
  name                     := v_campaign.name;
  delivery_discount_amount := v_fee;
  payable_shipping_fee     := 0;
  RETURN NEXT;
END;
$$;

-- ── Usage recording (internal) ─────────────────────────────────────────────
-- Called from the order RPC in phase 2, inside the order's transaction. Locks
-- the campaign row so the cap increment can't be raced, and is idempotent per
-- order so a retried order never double-counts.
CREATE OR REPLACE FUNCTION public.record_free_delivery_campaign_usage(
  p_campaign_id uuid,
  p_order_id uuid,
  p_client_user_id uuid,
  p_client_email text,
  p_items_subtotal numeric,
  p_shipping_option text,
  p_delivery_discount_amount numeric,
  p_final_amount numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows integer := 0;
BEGIN
  PERFORM 1 FROM free_delivery_campaigns WHERE id = p_campaign_id FOR UPDATE;

  INSERT INTO free_delivery_campaign_usages (
    campaign_id, order_id, client_user_id, client_email,
    items_subtotal, shipping_option, delivery_discount_amount, final_amount
  )
  VALUES (
    p_campaign_id, p_order_id, p_client_user_id, p_client_email,
    coalesce(p_items_subtotal, 0), p_shipping_option,
    coalesce(p_delivery_discount_amount, 0), coalesce(p_final_amount, 0)
  )
  ON CONFLICT (order_id) DO NOTHING;

  -- ROW_COUNT is 0 when the ON CONFLICT fired, i.e. this order was already
  -- recorded — skip the increment so a retry can't double-count.
  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows > 0 THEN
    UPDATE free_delivery_campaigns
       SET use_count            = use_count + 1,
           total_discount_given = total_discount_given + coalesce(p_delivery_discount_amount, 0),
           updated_at           = now()
     WHERE id = p_campaign_id;
  END IF;
END;
$$;

-- ── Admin: activate one campaign, exclusively ──────────────────────────────
-- The single-active unique index means "deactivate the rest, activate this one"
-- has to happen in one statement batch — doing it as two round-trips from the
-- admin panel would transiently violate the index. Returns false if the target
-- campaign doesn't exist (or is soft-deleted).
CREATE OR REPLACE FUNCTION public.admin_activate_free_delivery_campaign(
  p_campaign_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_exists boolean;
BEGIN
  SELECT true INTO v_exists
    FROM free_delivery_campaigns
   WHERE id = p_campaign_id AND deleted_at IS NULL;

  IF NOT coalesce(v_exists, false) THEN
    RETURN false;
  END IF;

  UPDATE free_delivery_campaigns
     SET is_active = false, updated_at = now()
   WHERE is_active AND deleted_at IS NULL AND id <> p_campaign_id;

  UPDATE free_delivery_campaigns
     SET is_active = true, updated_at = now()
   WHERE id = p_campaign_id AND deleted_at IS NULL;

  RETURN true;
END;
$$;

-- ── Grants ─────────────────────────────────────────────────────────────────
-- Buyer-facing readers are open; the mutating helpers are service-role only.
REVOKE ALL ON FUNCTION public.record_free_delivery_campaign_usage(
  uuid, uuid, uuid, text, numeric, text, numeric, numeric
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_activate_free_delivery_campaign(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.free_delivery_campaign_is_live(
  text, timestamptz, timestamptz, integer, integer
) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_free_delivery_campaign()
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_free_delivery_for_checkout(numeric, text, numeric)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_free_delivery_campaign_usage(
  uuid, uuid, uuid, text, numeric, text, numeric, numeric
) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_activate_free_delivery_campaign(uuid)
  TO service_role;
