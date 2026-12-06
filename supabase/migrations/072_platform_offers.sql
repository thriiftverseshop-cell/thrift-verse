-- =====================================================
-- 072 — Thriftverse offers (automatic + code)
-- =====================================================
-- A Thriftverse offer is a discount THRIFTVERSE pays for, aimed at categories
-- and sub-categories:
--   * mode 'auto' — the sale price shows on products, no code needed;
--   * mode 'code' — the buyer types the code at checkout.
-- Percent (1–90) or fixed Rs off PER ITEM UNIT, an optional Rs cap per unit
-- for percent offers, rounded to whole rupees (half up), never leaving an item
-- below Rs 1. Optional min order (full item subtotal), dates, total uses,
-- per-buyer uses and a Rs budget. Optionally part of a campaign: then it only
-- runs while that campaign is live too.
--
-- What it does:
--   1. Tables platform_offers, platform_offer_targets, platform_offer_usages
--      (RLS on, no client policies — the admin panel uses the service role).
--   2. New columns: products.price_changed_at (+ trigger, backfilled from
--      created_at), orders.platform_offer_id / platform_offer_discount,
--      order_items.discount_amount, payment_metadata.platform_offer_id /
--      platform_offer_discount / platform_offer_lines.
--   3. RPCs: get_live_platform_offers, quote_platform_offer,
--      validate_platform_offer_code (clients), record_platform_offer_usage
--      (service role). Internal helpers start with an underscore.
--   4. Cancel / refund gives the use (and the Rs) back (trigger on orders).
--   5. create_buyer_cod_order gains p_platform_offer_code (17 args; older app
--      builds that send 16 keep working through the default) and
--      create_buyer_coin_order applies the best automatic offer. Bodies are
--      068 verbatim plus the offer logic.
--   6. get_seller_earnings_summary: a Thriftverse-paid discount no longer
--      shrinks the seller's gross (046).
--
-- Stacking (one item discount per order):
--   * an accepted make-an-offer price → no Thriftverse offer, no code;
--   * the single AUTO offer with the biggest total discount on this order;
--   * a typed code (seller code → Thriftverse code → promo code) replaces it
--     only when it gives MORE (tie → the automatic offer). Never both;
--   * free delivery always stacks; coin orders get auto offers, never codes.
-- Money (same as admin promo codes, 068):
--   sellers_earning   = items_subtotal - round(items_subtotal*0.05, 2)
--   platform_earnings = round(items_subtotal*0.05, 2) - discount - delivery discount
--
-- Lock order everywhere: admin_offer_codes → platform_offers →
-- free_delivery_campaigns.
--
-- Depends on: 042, 054 (campaigns), 067–069 (price offers, order RPCs),
-- 071 (subcategories, products.category_id / subcategory_id).
-- Safe to run twice. NOT applied — the user applies it.
-- =====================================================

-- Stop early, with a plain message, if an earlier migration hasn't run yet.
DO $guard$
BEGIN
  IF to_regclass('public.campaigns') IS NULL THEN
    RAISE EXCEPTION 'Run 054_campaigns.sql before 072.';
  END IF;
  IF to_regclass('public.subcategories') IS NULL OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'subcategory_id') THEN
    RAISE EXCEPTION 'Run 071_subcategories.sql before 072 (it creates the sub-categories 072 points at).';
  END IF;
END
$guard$;

-- =====================================================
-- 1. Tables
-- =====================================================

CREATE TABLE IF NOT EXISTS public.platform_offers (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text NOT NULL CHECK (btrim(name) <> ''),
  mode                 text NOT NULL CHECK (mode IN ('auto', 'code')),
  code                 text,
  code_normalized      text GENERATED ALWAYS AS (upper(btrim(code))) STORED,
  discount_type        text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  value                numeric(10,2) NOT NULL CHECK (value > 0),
  max_discount         numeric(10,2) CHECK (max_discount IS NULL OR max_discount > 0),
  min_order            numeric(10,2) CHECK (min_order IS NULL OR min_order >= 0),
  all_categories       boolean NOT NULL DEFAULT false,
  only_existing_prices boolean NOT NULL DEFAULT true,
  starts_at            timestamptz,
  ends_at              timestamptz,
  max_uses             integer CHECK (max_uses IS NULL OR max_uses > 0),
  per_user_limit       integer CHECK (per_user_limit IS NULL OR per_user_limit > 0),
  budget               numeric(12,2) CHECK (budget IS NULL OR budget > 0),
  use_count            integer NOT NULL DEFAULT 0,
  total_given          numeric(12,2) NOT NULL DEFAULT 0,
  status               text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused')),
  campaign_id          uuid REFERENCES public.campaigns(id) ON DELETE SET NULL,
  created_by           uuid,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  deleted_at           timestamptz,
  CONSTRAINT platform_offers_percent_range
    CHECK (discount_type <> 'percent' OR (value >= 1 AND value <= 90)),
  CONSTRAINT platform_offers_code_shape
    CHECK (mode <> 'code' OR (code IS NOT NULL AND upper(btrim(code)) ~ '^[A-Z0-9_-]{4,24}$')),
  CONSTRAINT platform_offers_window
    CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

COMMENT ON TABLE public.platform_offers IS
  'Thriftverse-funded discounts (072). mode auto = sale price on products; code = typed at checkout.';
COMMENT ON COLUMN public.platform_offers.only_existing_prices IS
  'Price-gaming guard: a product qualifies only if products.price_changed_at < coalesce(starts_at, created_at).';
COMMENT ON COLUMN public.platform_offers.campaign_id IS
  'When set, the offer only runs while that campaign is live (status live, not deleted, inside its dates).';

-- One live code per text (a deleted offer frees its code).
CREATE UNIQUE INDEX IF NOT EXISTS platform_offers_code_key
  ON public.platform_offers (code_normalized)
  WHERE mode = 'code' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_platform_offers_live
  ON public.platform_offers (mode, status)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_platform_offers_campaign
  ON public.platform_offers (campaign_id)
  WHERE campaign_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.platform_offer_targets (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id       uuid NOT NULL REFERENCES public.platform_offers(id) ON DELETE CASCADE,
  category_id    uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  -- NULL = the whole category.
  subcategory_id uuid REFERENCES public.subcategories(id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS platform_offer_targets_key
  ON public.platform_offer_targets (
    offer_id, category_id, coalesce(subcategory_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );
CREATE INDEX IF NOT EXISTS idx_platform_offer_targets_offer
  ON public.platform_offer_targets (offer_id);

CREATE TABLE IF NOT EXISTS public.platform_offer_usages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id        uuid NOT NULL REFERENCES public.platform_offers(id) ON DELETE CASCADE,
  order_id        uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  buyer_user_id   uuid,
  buyer_email     text,
  discount_amount numeric(12,2) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_platform_offer_usages_offer_user
  ON public.platform_offer_usages (offer_id, buyer_user_id);
CREATE INDEX IF NOT EXISTS idx_platform_offer_usages_offer_email
  ON public.platform_offer_usages (offer_id, lower(buyer_email));

-- Clients never touch these tables directly; the RPCs below are SECURITY
-- DEFINER and the admin panel uses the service role.
ALTER TABLE public.platform_offers        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_offer_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_offer_usages  ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_offers, public.platform_offer_targets, public.platform_offer_usages
  FROM anon, authenticated;
GRANT ALL ON public.platform_offers, public.platform_offer_targets, public.platform_offer_usages
  TO service_role;

-- =====================================================
-- 2. New columns
-- =====================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS platform_offer_id uuid REFERENCES public.platform_offers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS platform_offer_discount numeric(12,2);
COMMENT ON COLUMN public.orders.platform_offer_discount IS
  'Rs off this order paid by Thriftverse (072). The seller is paid on the full items_subtotal.';

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS discount_amount numeric(12,2) NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.order_items.discount_amount IS
  'Rs off this LINE (unit discount × quantity) from a Thriftverse offer (072).';

ALTER TABLE public.payment_metadata
  ADD COLUMN IF NOT EXISTS platform_offer_id uuid REFERENCES public.platform_offers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS platform_offer_discount numeric(12,2),
  ADD COLUMN IF NOT EXISTS platform_offer_lines jsonb;

-- Price-gaming guard: when was this price set?
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS price_changed_at timestamptz;
COMMENT ON COLUMN public.products.price_changed_at IS
  'When the price was last set (insert or any change). Maintained by trigger (072); clients cannot set it.';

-- Backfill BEFORE the trigger exists (the trigger keeps the old value on
-- updates that don't touch the price). A re-run finds no NULL rows.
UPDATE public.products
   SET price_changed_at = coalesce(created_at, now())
 WHERE price_changed_at IS NULL;

CREATE OR REPLACE FUNCTION public.products_track_price_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.price_changed_at := now();
  ELSIF NEW.price IS DISTINCT FROM OLD.price THEN
    NEW.price_changed_at := now();
  ELSIF OLD.price_changed_at IS NOT NULL THEN
    -- Nobody can back-date it by hand.
    NEW.price_changed_at := OLD.price_changed_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_price_changed_at ON public.products;
CREATE TRIGGER trg_products_price_changed_at
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.products_track_price_change();

-- =====================================================
-- 3. Internal helpers (no client access)
-- =====================================================

-- THE "is this offer running right now" check — used by every RPC below.
-- Status, dates, uses / budget left, not deleted, and its campaign (if any)
-- is live.
CREATE OR REPLACE FUNCTION public._platform_offer_live(o public.platform_offers, p_now timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.deleted_at IS NULL
     AND o.status = 'active'
     AND (o.starts_at IS NULL OR o.starts_at <= p_now)
     AND (o.ends_at IS NULL OR o.ends_at > p_now)
     AND (o.max_uses IS NULL OR o.use_count < o.max_uses)
     AND (o.budget IS NULL OR o.total_given < o.budget)
     AND (
       o.campaign_id IS NULL
       OR EXISTS (
         SELECT 1 FROM public.campaigns c
          WHERE c.id = o.campaign_id
            AND c.status = 'live'
            AND c.deleted_at IS NULL
            AND (c.starts_at IS NULL OR c.starts_at <= p_now)
            AND (c.ends_at IS NULL OR c.ends_at > p_now)
       )
     );
$$;

-- Rs off ONE unit of a product (0 = doesn't apply). Mirrors
-- lib/platform-offers.ts productUnitDiscount (app) and its web copy.
CREATE OR REPLACE FUNCTION public._platform_offer_unit_discount(
  o public.platform_offers,
  p_price numeric,
  p_category_id uuid,
  p_subcategory_id uuid,
  p_price_changed_at timestamptz
)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw numeric;
BEGIN
  IF p_price IS NULL OR p_price <= 1 OR o.value IS NULL OR o.value <= 0 THEN
    RETURN 0;
  END IF;

  IF NOT o.all_categories AND NOT EXISTS (
    SELECT 1 FROM public.platform_offer_targets t
     WHERE t.offer_id = o.id
       AND (
         (t.subcategory_id IS NULL AND t.category_id = p_category_id)
         OR (t.subcategory_id IS NOT NULL AND t.subcategory_id = p_subcategory_id)
       )
  ) THEN
    RETURN 0;
  END IF;

  IF o.only_existing_prices
     AND (p_price_changed_at IS NULL OR p_price_changed_at >= coalesce(o.starts_at, o.created_at)) THEN
    RETURN 0;
  END IF;

  IF o.discount_type = 'percent' THEN
    v_raw := p_price * o.value / 100;
    IF o.max_discount IS NOT NULL AND o.max_discount > 0 THEN
      v_raw := least(v_raw, o.max_discount);
    END IF;
  ELSE
    v_raw := o.value;
  END IF;

  -- Whole rupees, half up; the item never drops below Rs 1.
  RETURN greatest(0, least(floor(v_raw + 0.5), floor(p_price - 1)));
END;
$$;

-- One offer over a basket [{product_id, quantity}], prices read from products.
-- → { items_subtotal, total_discount, lines: [{product_id, quantity,
--     unit_price, unit_discount, line_discount}] }
CREATE OR REPLACE FUNCTION public._platform_offer_evaluate(o public.platform_offers, p_items jsonb)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH it AS (
    SELECT x.ord,
           (x.e->>'product_id')::uuid AS product_id,
           greatest(coalesce((x.e->>'quantity')::int, 1), 0) AS quantity
      FROM jsonb_array_elements(
             CASE WHEN jsonb_typeof(p_items) = 'array' THEN p_items ELSE '[]'::jsonb END
           ) WITH ORDINALITY AS x(e, ord)
  ),
  priced AS (
    SELECT it.ord, it.product_id, it.quantity,
           coalesce(p.price, 0) AS unit_price,
           CASE WHEN p.id IS NULL THEN 0
                ELSE public._platform_offer_unit_discount(
                       o, p.price, p.category_id, p.subcategory_id, p.price_changed_at)
           END AS unit_discount
      FROM it
      LEFT JOIN public.products p ON p.id = it.product_id
  )
  SELECT jsonb_build_object(
    'items_subtotal', coalesce(sum(unit_price * quantity), 0),
    'total_discount', coalesce(sum(unit_discount * quantity), 0),
    'lines', coalesce(jsonb_agg(jsonb_build_object(
               'product_id',    product_id,
               'quantity',      quantity,
               'unit_price',    unit_price,
               'unit_discount', unit_discount,
               'line_discount', unit_discount * quantity
             ) ORDER BY ord), '[]'::jsonb)
  )
  FROM priced;
$$;

-- How many times this buyer used the offer. Signed-in buyers are matched by
-- account OR email (so a guest checkout with the same email still counts);
-- guests by email.
CREATE OR REPLACE FUNCTION public._platform_offer_user_uses(
  p_offer_id uuid,
  p_buyer_user_id uuid,
  p_buyer_email text
)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
    FROM public.platform_offer_usages u
   WHERE u.offer_id = p_offer_id
     AND (
       (p_buyer_user_id IS NOT NULL AND u.buyer_user_id = p_buyer_user_id)
       OR (nullif(btrim(p_buyer_email), '') IS NOT NULL
           AND lower(u.buyer_email) = lower(btrim(p_buyer_email)))
     );
$$;

-- The picker every path uses.
--   p_code blank → the single best live AUTO offer that fits all caps (no row
--                  when none). Biggest total discount; tie → earlier start,
--                  then id.
--   p_code given → that CODE offer only, always one row: reason NULL when it
--                  applies, else NOT_FOUND / NOT_LIVE / USED_UP /
--                  ALREADY_USED / MIN_ORDER / NOT_ELIGIBLE.
--   p_lock      → rows are locked FOR UPDATE (order RPCs), so caps can't be
--                  raced; candidates are locked in id order.
-- An order that would go over max_uses or the budget doesn't get the offer
-- (never a partial discount).
CREATE OR REPLACE FUNCTION public._pick_platform_offer(
  p_items jsonb,
  p_code text,
  p_buyer_user_id uuid,
  p_buyer_email text,
  p_lock boolean
)
RETURNS TABLE (
  offer_id uuid,
  offer_name text,
  mode text,
  discount_type text,
  value numeric,
  min_order numeric,
  items_subtotal numeric,
  total_discount numeric,
  lines jsonb,
  reason text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now   timestamptz := now();
  v_code  text := upper(btrim(coalesce(p_code, '')));
  o       public.platform_offers%ROWTYPE;
  v_best  public.platform_offers%ROWTYPE;
  v_eval  jsonb;
  v_beval jsonb;
  v_total numeric;
  v_sub   numeric;
  v_btotal numeric := 0;
  v_ids   uuid[];
BEGIN
  -- ── A typed code ──────────────────────────────────────────────────────
  IF v_code <> '' THEN
    IF p_lock THEN
      SELECT po.* INTO o FROM public.platform_offers po
       WHERE po.code_normalized = v_code AND po.mode = 'code' AND po.deleted_at IS NULL
       LIMIT 1
       FOR UPDATE;
    ELSE
      SELECT po.* INTO o FROM public.platform_offers po
       WHERE po.code_normalized = v_code AND po.mode = 'code' AND po.deleted_at IS NULL
       LIMIT 1;
    END IF;
    IF NOT FOUND THEN
      reason := 'NOT_FOUND';
      RETURN NEXT;
      RETURN;
    END IF;

    v_eval := public._platform_offer_evaluate(o, p_items);
    offer_id       := o.id;
    offer_name     := o.name;
    mode           := o.mode;
    discount_type  := o.discount_type;
    value          := o.value;
    min_order      := o.min_order;
    items_subtotal := (v_eval->>'items_subtotal')::numeric;
    total_discount := (v_eval->>'total_discount')::numeric;
    lines          := v_eval->'lines';

    IF NOT public._platform_offer_live(o, v_now) THEN
      reason := CASE
        WHEN o.status = 'active' AND o.deleted_at IS NULL
             AND ((o.max_uses IS NOT NULL AND o.use_count >= o.max_uses)
                  OR (o.budget IS NOT NULL AND o.total_given >= o.budget))
        THEN 'USED_UP'
        ELSE 'NOT_LIVE'
      END;
    ELSIF o.per_user_limit IS NOT NULL
          AND public._platform_offer_user_uses(o.id, p_buyer_user_id, p_buyer_email) >= o.per_user_limit THEN
      reason := 'ALREADY_USED';
    ELSIF o.min_order IS NOT NULL AND o.min_order > 0 AND items_subtotal < o.min_order THEN
      reason := 'MIN_ORDER';
    ELSIF total_discount <= 0 THEN
      reason := 'NOT_ELIGIBLE';
    ELSIF o.budget IS NOT NULL AND o.total_given + total_discount > o.budget THEN
      reason := 'USED_UP';
    ELSE
      reason := NULL;
    END IF;
    RETURN NEXT;
    RETURN;
  END IF;

  -- ── Automatic offers ──────────────────────────────────────────────────
  SELECT array_agg(po.id ORDER BY po.id) INTO v_ids
    FROM public.platform_offers po
   WHERE po.mode = 'auto' AND public._platform_offer_live(po, v_now);
  IF v_ids IS NULL THEN
    RETURN;
  END IF;
  IF p_lock THEN
    PERFORM 1 FROM public.platform_offers po
      WHERE po.id = ANY (v_ids)
      ORDER BY po.id
      FOR UPDATE;
  END IF;

  FOR o IN
    SELECT po.* FROM public.platform_offers po
     WHERE po.id = ANY (v_ids)
     ORDER BY coalesce(po.starts_at, po.created_at), po.id
  LOOP
    -- Re-read after the lock: another order may have used the last slot.
    CONTINUE WHEN NOT public._platform_offer_live(o, v_now);
    CONTINUE WHEN o.per_user_limit IS NOT NULL
      AND public._platform_offer_user_uses(o.id, p_buyer_user_id, p_buyer_email) >= o.per_user_limit;
    v_eval  := public._platform_offer_evaluate(o, p_items);
    v_sub   := (v_eval->>'items_subtotal')::numeric;
    v_total := (v_eval->>'total_discount')::numeric;
    CONTINUE WHEN o.min_order IS NOT NULL AND o.min_order > 0 AND v_sub < o.min_order;
    CONTINUE WHEN v_total <= 0;
    CONTINUE WHEN o.budget IS NOT NULL AND o.total_given + v_total > o.budget;
    -- Strictly bigger: on a tie the earlier offer (loop order) stays.
    IF v_total > v_btotal THEN
      v_btotal := v_total;
      v_best   := o;
      v_beval  := v_eval;
    END IF;
  END LOOP;

  IF v_btotal > 0 THEN
    offer_id       := v_best.id;
    offer_name     := v_best.name;
    mode           := v_best.mode;
    discount_type  := v_best.discount_type;
    value          := v_best.value;
    min_order      := v_best.min_order;
    items_subtotal := (v_beval->>'items_subtotal')::numeric;
    total_discount := v_btotal;
    lines          := v_beval->'lines';
    reason         := NULL;
    RETURN NEXT;
  END IF;
END;
$$;

-- Writes the usage row + counters. Idempotent per order. Never refuses over
-- a cap (the web settles orders the buyer has ALREADY paid at this price);
-- the order RPCs check caps under lock before calling it.
CREATE OR REPLACE FUNCTION public.record_platform_offer_usage(
  p_offer_id uuid,
  p_order_id uuid,
  p_buyer_user_id uuid,
  p_buyer_email text,
  p_discount numeric
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status   text;
  v_discount numeric := round(coalesce(p_discount, 0), 2);
BEGIN
  IF p_offer_id IS NULL OR p_order_id IS NULL OR v_discount <= 0 THEN
    RETURN false;
  END IF;

  PERFORM 1 FROM public.platform_offers WHERE id = p_offer_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF EXISTS (SELECT 1 FROM public.platform_offer_usages WHERE order_id = p_order_id) THEN
    RETURN true;
  END IF;

  SELECT o.status INTO v_status FROM public.orders o WHERE o.id = p_order_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  -- A cancelled / refunded order doesn't use the offer up.
  IF v_status IN ('cancelled', 'refunded') THEN
    RETURN false;
  END IF;

  INSERT INTO public.platform_offer_usages (offer_id, order_id, buyer_user_id, buyer_email, discount_amount)
  VALUES (p_offer_id, p_order_id, p_buyer_user_id, nullif(lower(btrim(p_buyer_email)), ''), v_discount)
  ON CONFLICT (order_id) DO NOTHING;
  IF NOT FOUND THEN
    RETURN true;
  END IF;

  UPDATE public.platform_offers
     SET use_count   = use_count + 1,
         total_given = total_given + v_discount,
         updated_at  = now()
   WHERE id = p_offer_id;

  UPDATE public.orders
     SET platform_offer_id       = p_offer_id,
         platform_offer_discount = v_discount
   WHERE id = p_order_id
     AND platform_offer_id IS NULL;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public._platform_offer_live(public.platform_offers, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._platform_offer_unit_discount(public.platform_offers, numeric, uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._platform_offer_evaluate(public.platform_offers, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._platform_offer_user_uses(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._pick_platform_offer(jsonb, text, uuid, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_platform_offer_usage(uuid, uuid, uuid, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_platform_offer_usage(uuid, uuid, uuid, text, numeric) TO service_role;

-- =====================================================
-- 4. Client RPCs
-- =====================================================

-- Live AUTOMATIC offers, small list. App + web cache it and work out sale
-- prices locally (lib/platform-offers.ts).
CREATE OR REPLACE FUNCTION public.get_live_platform_offers()
RETURNS TABLE (
  id uuid,
  name text,
  discount_type text,
  value numeric,
  max_discount numeric,
  min_order numeric,
  all_categories boolean,
  category_ids uuid[],
  subcategory_ids uuid[],
  only_existing_prices boolean,
  effective_start timestamptz,
  ends_at timestamptz,
  campaign_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT po.id, po.name, po.discount_type, po.value, po.max_discount, po.min_order,
         po.all_categories,
         coalesce((SELECT array_agg(DISTINCT t.category_id) FROM public.platform_offer_targets t
                    WHERE t.offer_id = po.id AND t.subcategory_id IS NULL), '{}'::uuid[]),
         coalesce((SELECT array_agg(DISTINCT t.subcategory_id) FROM public.platform_offer_targets t
                    WHERE t.offer_id = po.id AND t.subcategory_id IS NOT NULL), '{}'::uuid[]),
         po.only_existing_prices,
         coalesce(po.starts_at, po.created_at),
         po.ends_at,
         po.campaign_id
    FROM public.platform_offers po
   WHERE po.mode = 'auto'
     AND public._platform_offer_live(po, now())
   ORDER BY coalesce(po.starts_at, po.created_at), po.id;
$$;
REVOKE ALL ON FUNCTION public.get_live_platform_offers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_platform_offers() TO anon, authenticated, service_role;

-- Read-only preview. Without a code: the best automatic offer for the basket.
-- With a code: only that code offer (the caller compares it with the auto
-- one). No row = nothing applies. A signed-in caller is always checked as
-- themselves.
CREATE OR REPLACE FUNCTION public.quote_platform_offer(
  p_items jsonb,
  p_code text DEFAULT NULL,
  p_buyer_user_id uuid DEFAULT NULL,
  p_buyer_email text DEFAULT NULL
)
RETURNS TABLE (
  offer_id uuid,
  offer_name text,
  mode text,
  discount_type text,
  value numeric,
  items_subtotal numeric,
  total_discount numeric,
  lines jsonb
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.offer_id, r.offer_name, r.mode, r.discount_type, r.value,
         r.items_subtotal, r.total_discount, r.lines
    FROM public._pick_platform_offer(
           p_items, p_code, coalesce(auth.uid(), p_buyer_user_id), p_buyer_email, false
         ) r
   WHERE r.reason IS NULL;
$$;
REVOKE ALL ON FUNCTION public.quote_platform_offer(jsonb, text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quote_platform_offer(jsonb, text, uuid, text) TO anon, authenticated, service_role;

-- The checkout code field: does this Thriftverse code work on this basket?
CREATE OR REPLACE FUNCTION public.validate_platform_offer_code(
  p_code text,
  p_items jsonb,
  p_buyer_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN nullif(btrim(coalesce(p_code, '')), '') IS NULL
      THEN jsonb_build_object('valid', false, 'reason', 'NOT_FOUND')
    ELSE (
      SELECT jsonb_build_object(
        'valid',          r.reason IS NULL,
        'reason',         r.reason,
        'offer_id',       r.offer_id,
        'name',           r.offer_name,
        'discount_type',  r.discount_type,
        'value',          r.value,
        'min_order',      r.min_order,
        'items_subtotal', r.items_subtotal,
        'total_discount', CASE WHEN r.reason IS NULL THEN r.total_discount ELSE 0 END,
        'lines',          coalesce(r.lines, '[]'::jsonb)
      )
      FROM public._pick_platform_offer(p_items, p_code, auth.uid(), p_buyer_email, false) r
      LIMIT 1
    )
  END;
$$;
REVOKE ALL ON FUNCTION public.validate_platform_offer_code(text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_platform_offer_code(text, jsonb, text) TO anon, authenticated, service_role;

-- =====================================================
-- 5. Cancel / refund gives the use back
-- =====================================================
CREATE OR REPLACE FUNCTION public.platform_offer_release_on_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_offer    uuid;
  v_discount numeric;
BEGIN
  IF NEW.status IN ('cancelled', 'refunded') AND OLD.status IS DISTINCT FROM NEW.status THEN
    DELETE FROM public.platform_offer_usages
     WHERE order_id = NEW.id
    RETURNING offer_id, discount_amount INTO v_offer, v_discount;
    IF FOUND THEN
      UPDATE public.platform_offers
         SET use_count   = greatest(use_count - 1, 0),
             total_given = greatest(total_given - v_discount, 0),
             updated_at  = now()
       WHERE id = v_offer;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_offer_release_on_cancel() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_platform_offer_release_on_cancel ON public.orders;
CREATE TRIGGER trg_platform_offer_release_on_cancel
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  WHEN (NEW.status IN ('cancelled', 'refunded'))
  EXECUTE FUNCTION public.platform_offer_release_on_cancel();

-- =====================================================
-- 6. Order RPCs (068 + Thriftverse offers)
-- =====================================================
-- The 16-argument COD function from 068 is dropped so PostgREST sees exactly
-- one; the new 17th argument has a default, so older app builds keep working.
DROP FUNCTION IF EXISTS public.create_buyer_cod_order(
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, text, text, uuid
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
  p_price_offer_id uuid DEFAULT NULL,
  p_platform_offer_code text DEFAULT NULL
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
  -- Thriftverse offer state (072).
  v_has_platform_code boolean := p_platform_offer_code IS NOT NULL AND btrim(p_platform_offer_code) <> '';
  v_items jsonb;
  v_pcode record;
  v_pcode_ok boolean := false;
  v_pauto record;
  v_pauto_ok boolean := false;
  v_code_amount numeric := 0;
  v_platform_offer_id uuid := NULL;
  v_platform_discount numeric := 0;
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
       OR (p_admin_offer_code IS NOT NULL AND btrim(p_admin_offer_code) <> '')
       OR v_has_platform_code THEN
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
  -- Only considered when no seller code resolved (one code per order) and no
  -- Thriftverse code was sent. The row is locked FOR UPDATE so the cap check
  -- + increment can't be raced.
  IF v_discount_amount <= 0
     AND NOT v_has_platform_code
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

  -- ── Thriftverse offers (072) ────────────────────────────────────────────
  -- Never on a negotiated price. One discount per order: a code (seller,
  -- Thriftverse or promo) only beats the best automatic offer when it gives
  -- MORE; a tie keeps the automatic offer. Locks: platform_offers after
  -- admin_offer_codes, before free_delivery_campaigns.
  IF p_price_offer_id IS NULL THEN
    v_items := jsonb_build_array(jsonb_build_object('product_id', p_product_id, 'quantity', p_quantity));

    v_code_amount := v_discount_amount;
    IF v_discount_amount <= 0 AND v_has_platform_code THEN
      SELECT * INTO v_pcode
        FROM public._pick_platform_offer(v_items, p_platform_offer_code, v_buyer_id, p_buyer_email, true);
      IF FOUND THEN
        IF v_pcode.reason IS NULL AND v_pcode.total_discount > 0 THEN
          v_pcode_ok    := true;
          v_code_amount := v_pcode.total_discount;
        END IF;
      END IF;
    END IF;

    SELECT * INTO v_pauto
      FROM public._pick_platform_offer(v_items, NULL, v_buyer_id, p_buyer_email, true);
    IF FOUND THEN
      IF v_pauto.total_discount > 0 AND v_pauto.total_discount >= v_code_amount THEN
        v_pauto_ok := true;
      END IF;
    END IF;

    IF v_pauto_ok THEN
      -- The automatic offer wins: drop any code.
      v_platform_offer_id      := v_pauto.offer_id;
      v_platform_discount      := v_pauto.total_discount;
      v_discount_amount        := 0;
      v_is_admin_offer         := false;
      v_offer_code_id          := NULL;
      v_offer_code_text        := NULL;
      v_offer_discount_percent := NULL;
      v_admin_offer_code_id    := NULL;
    ELSIF v_pcode_ok THEN
      v_platform_offer_id := v_pcode.offer_id;
      v_platform_discount := v_pcode.total_discount;
    END IF;
  END IF;

  -- ── Free delivery (new) ─────────────────────────────────────────────────
  -- Independent of any offer code: a campaign discounts SHIPPING, a code
  -- discounts ITEMS, and an order can carry both. Resolved AFTER the codes so
  -- the campaign's minimum order is measured on the full item subtotal — the
  -- buyer's basket size, not what a code happened to knock off it.
  --
  -- Lock order across this function is always admin_offer_codes then
  -- platform_offers then free_delivery_campaigns, so two concurrent orders
  -- can never deadlock.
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
  v_discounted_items_total := v_items_subtotal - v_discount_amount - v_platform_discount;
  -- The buyer pays the PAYABLE fee; the waived part is the platform's cost.
  v_total_amount           := v_discounted_items_total + v_payable_shipping;

  IF v_is_admin_offer OR v_platform_discount > 0 THEN
    -- Platform funds the discount: seller earns on the FULL subtotal, and the
    -- discount is netted out of the platform's 5% cut.
    v_sellers_earning := v_items_subtotal - round(v_items_subtotal * 0.05, 2);
    v_platform_fee    := round(v_items_subtotal * 0.05, 2) - v_discount_amount - v_platform_discount;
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
    buyer_user_id, price_offer_id,
    platform_offer_id, platform_offer_discount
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
    v_buyer_id, p_price_offer_id,
    v_platform_offer_id,
    CASE WHEN v_platform_discount > 0 THEN v_platform_discount END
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

  -- Thriftverse offer (072): the row is already locked above.
  IF v_platform_offer_id IS NOT NULL THEN
    PERFORM public.record_platform_offer_usage(
      v_platform_offer_id, v_order_id, v_buyer_id, p_buyer_email, v_platform_discount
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
  uuid, uuid, integer, text, text, text, text, text, text, text, numeric, text, text, text, text, uuid, text
) TO anon, authenticated;

-- ── ThriftCoin orders ──────────────────────────────────────────────────────
-- Same signature as 068: the best automatic offer applies on its own; codes
-- still don't apply to coin payments.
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
  -- Thriftverse offer state (072).
  v_pauto record;
  v_platform_offer_id uuid := NULL;
  v_platform_discount numeric := 0;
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

  -- ── Thriftverse automatic offer (072) — never on a negotiated price ─────
  -- Locked before the free-delivery campaign (same lock order as COD).
  IF p_price_offer_id IS NULL THEN
    SELECT * INTO v_pauto
      FROM public._pick_platform_offer(
             jsonb_build_array(jsonb_build_object('product_id', p_product_id, 'quantity', p_quantity)),
             NULL, v_buyer_id, p_buyer_email, true
           );
    IF FOUND THEN
      IF v_pauto.total_discount > 0 THEN
        v_platform_offer_id := v_pauto.offer_id;
        v_platform_discount := v_pauto.total_discount;
      END IF;
    END IF;
  END IF;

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

  v_total_amount   := v_items_subtotal - v_platform_discount + v_payable_shipping;
  IF v_platform_discount > 0 THEN
    -- Thriftverse pays the offer: seller earns on the full subtotal.
    v_sellers_earning := v_items_subtotal - round(v_items_subtotal * 0.05, 2);
    v_platform_fee    := round(v_items_subtotal * 0.05, 2) - v_platform_discount;
  ELSE
    v_platform_fee   := round(v_items_subtotal * 0.05);
    v_sellers_earning := v_items_subtotal - v_platform_fee;
  END IF;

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
    buyer_user_id, price_offer_id,
    platform_offer_id, platform_offer_discount
  )
  VALUES (
    p_seller_id, p_product_id, p_quantity, p_buyer_email, p_buyer_name,
    v_shipping_address, NULL, NULL, v_total_amount,
    v_payable_shipping, v_items_subtotal, v_items_subtotal - v_platform_discount, p_shipping_option,
    'cod', 'pending', p_order_code, v_sellers_earning, v_platform_fee,
    true, v_coin_cost, v_buyer_id,
    v_free_delivery_campaign_id,
    CASE WHEN v_delivery_discount > 0 THEN v_delivery_discount END,
    v_buyer_id, p_price_offer_id,
    v_platform_offer_id,
    CASE WHEN v_platform_discount > 0 THEN v_platform_discount END
  )
  RETURNING orders.id INTO v_order_id;

  IF p_price_offer_id IS NOT NULL THEN
    PERFORM public._attach_price_offer_order(p_price_offer_id, v_order_id, v_unit_price);
  END IF;

  IF v_platform_offer_id IS NOT NULL THEN
    PERFORM public.record_platform_offer_usage(
      v_platform_offer_id, v_order_id, v_buyer_id, p_buyer_email, v_platform_discount
    );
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
-- 7. Seller earnings: a Thriftverse-paid discount isn't the seller's
-- =====================================================
-- 046 measured gross on discounted_items_total. For a discount Thriftverse
-- pays (a Thriftverse offer or an admin promo code) the seller sold at the
-- full price, so gross — and each item's share of a multi-item order — uses
-- items_subtotal. Otherwise identical to 046.
CREATE OR REPLACE FUNCTION public.get_seller_earnings_summary(
  p_from timestamptz,
  p_to   timestamptz
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH counted AS (
  SELECT o.*,
         CASE WHEN coalesce(o.platform_offer_discount, 0) > 0 OR o.offer_source = 'admin'
              THEN coalesce(o.items_subtotal, o.discounted_items_total)
              ELSE coalesce(o.discounted_items_total, o.items_subtotal)
         END AS seller_items_total
    FROM orders o
   WHERE o.seller_id = auth.uid()
     AND o.created_at >= p_from AND o.created_at < p_to
     AND o.status IN ('pending', 'processing', 'completed', 'refund_requested')
),
refunded AS (
  SELECT * FROM orders
   WHERE seller_id = auth.uid()
     AND status = 'refunded'
     AND updated_at >= p_from AND updated_at < p_to
),
prev AS (
  SELECT * FROM orders
   WHERE seller_id = auth.uid()
     AND created_at >= p_from - (p_to - p_from) AND created_at < p_from
     AND status IN ('pending', 'processing', 'completed', 'refund_requested')
),
items AS (
  SELECT c.product_id, c.quantity AS qty, COALESCE(c.sellers_earning, 0) AS net
    FROM counted c
   WHERE c.product_id IS NOT NULL
  UNION ALL
  SELECT oi.product_id, oi.quantity,
         CASE WHEN COALESCE(c.seller_items_total, 0) > 0
              THEN COALESCE(c.sellers_earning, 0) * (oi.price * oi.quantity)
                   / c.seller_items_total
              ELSE 0 END
    FROM counted c
    JOIN order_items oi ON oi.order_id = c.id
   WHERE c.product_id IS NULL
),
days AS (
  SELECT d::date AS day
    FROM generate_series(
           date_trunc('day', p_from AT TIME ZONE 'Asia/Kathmandu'),
           date_trunc('day', (p_to - interval '1 second') AT TIME ZONE 'Asia/Kathmandu'),
           interval '1 day') AS d
),
by_day AS (
  SELECT (created_at AT TIME ZONE 'Asia/Kathmandu')::date AS day,
         SUM(COALESCE(sellers_earning, 0)) AS net,
         COUNT(*) AS n
    FROM counted
   GROUP BY 1
)
SELECT jsonb_build_object(
  'totals', jsonb_build_object(
    'gross',       COALESCE((SELECT SUM(COALESCE(seller_items_total, amount - COALESCE(shipping_fee, 0))) FROM counted), 0),
    'fees',        COALESCE((SELECT SUM(COALESCE(platform_earnings, 0)) FROM counted), 0),
    'net',         COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM counted), 0),
    'refunds',     COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM refunded), 0),
    'order_count', (SELECT COUNT(*) FROM counted),
    'items_sold',  COALESCE((SELECT SUM(qty) FROM items), 0),
    'aov',         COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) / NULLIF(COUNT(*), 0) FROM counted), 0),
    'earned_net',  COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM counted WHERE status = 'completed'), 0),
    'ongoing_net', COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM counted WHERE status <> 'completed'), 0)
  ),
  'previous', jsonb_build_object(
    'net',         COALESCE((SELECT SUM(COALESCE(sellers_earning, 0)) FROM prev), 0),
    'order_count', (SELECT COUNT(*) FROM prev)
  ),
  'series', (
    SELECT COALESCE(jsonb_agg(
             jsonb_build_object(
               'day', to_char(d.day, 'YYYY-MM-DD'),
               'net', COALESCE(b.net, 0),
               'orders', COALESCE(b.n, 0))
             ORDER BY d.day), '[]'::jsonb)
      FROM days d
      LEFT JOIN by_day b ON b.day = d.day
  ),
  'top_products', (
    SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.qty DESC, t.net DESC), '[]'::jsonb)
      FROM (
        SELECT i.product_id, p.title, p.cover_image,
               SUM(i.qty) AS qty,
               ROUND(SUM(i.net)) AS net
          FROM items i
          JOIN products p ON p.id = i.product_id
         GROUP BY i.product_id, p.title, p.cover_image
         ORDER BY SUM(i.qty) DESC, SUM(i.net) DESC
         LIMIT 10
      ) t
  )
);
$$;

REVOKE ALL ON FUNCTION public.get_seller_earnings_summary(timestamptz, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_seller_earnings_summary(timestamptz, timestamptz) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_seller_earnings_summary(timestamptz, timestamptz) TO authenticated;

-- =====================================================
-- Verify after applying:
--   SELECT proname, pg_get_function_identity_arguments(oid)
--     FROM pg_proc WHERE proname IN ('create_buyer_cod_order', 'create_buyer_coin_order');
--     → one row each; cod ends with p_platform_offer_code text
--   SELECT count(*) FROM products WHERE price_changed_at IS NULL;  → 0
--   SELECT * FROM get_live_platform_offers();                        → [] until an offer is live
-- =====================================================
