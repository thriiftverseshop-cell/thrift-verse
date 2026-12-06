-- =====================================================
-- 074 — Thriftverse offers: website holds (no overselling)
-- =====================================================
-- The app's order RPCs lock an offer while they check its caps and write the
-- order (072), so they can never sell more uses / Rs than an offer has. The
-- website can't: it prices the order, creates it with the service role, and
-- only then records the use. Two buyers taking the LAST use at the same
-- moment both got it.
--
-- Fix: a short HOLD. Before a website order (or an eSewa / FonePay booking)
-- the website claims the offer — under the same lock and with the same picker
-- the app uses. A hold counts against max_uses, the budget and the per-buyer
-- limit while it is live, so the app and the website can't oversell each
-- other either. When the order exists the hold becomes the order's usage row;
-- if the buyer never finishes, the hold simply expires (nothing to sweep: the
-- checks only count holds that haven't expired).
--
-- What it does:
--   1. platform_offer_usages: order_id may be NULL for a hold; new hold_key
--      (unique; COD = a fresh uuid, eSewa / FonePay = the transaction id) and
--      hold_expires_at. A row is a hold while order_id IS NULL.
--   2. Helpers _platform_offer_held_uses / _platform_offer_held_amount.
--   3. _platform_offer_live, _platform_offer_user_uses and _pick_platform_offer
--      count live holds (072 bodies, only the cap checks changed).
--   4. claim_platform_offer / release_platform_offer_hold (service role).
--   5. record_platform_offer_hold_usage turns the hold into the order's usage
--      (falls back to 072's record_platform_offer_usage without a hold).
--
-- If 072 is ever re-run after this file, re-run this file too: 072 puts back
-- its own versions of the three checks in step 3.
--
-- Depends on: 072 only (073 touches none of these functions). Safe to run twice.
-- NOT applied — the user applies it.
-- =====================================================

-- Stop early, with a plain message, if an earlier migration hasn't run yet.
DO $guard$
BEGIN
  IF to_regclass('public.platform_offer_usages') IS NULL THEN
    RAISE EXCEPTION 'Run 072_platform_offers.sql before 074.';
  END IF;
END
$guard$;

-- =====================================================
-- 1. Holds live in the usages table
-- =====================================================
ALTER TABLE public.platform_offer_usages
  ALTER COLUMN order_id DROP NOT NULL;
ALTER TABLE public.platform_offer_usages
  ADD COLUMN IF NOT EXISTS hold_key text,
  ADD COLUMN IF NOT EXISTS hold_expires_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS platform_offer_usages_hold_key
  ON public.platform_offer_usages (hold_key)
  WHERE hold_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_platform_offer_usages_live_holds
  ON public.platform_offer_usages (offer_id, hold_expires_at)
  WHERE order_id IS NULL;

ALTER TABLE public.platform_offer_usages
  DROP CONSTRAINT IF EXISTS platform_offer_usages_hold_shape;
ALTER TABLE public.platform_offer_usages
  ADD CONSTRAINT platform_offer_usages_hold_shape
  CHECK (order_id IS NOT NULL OR (hold_key IS NOT NULL AND hold_expires_at IS NOT NULL));

COMMENT ON COLUMN public.platform_offer_usages.hold_key IS
  'Website checkout hold (074). order_id NULL = a hold, counted until hold_expires_at.';

-- =====================================================
-- 2. What live holds take out of an offer
-- =====================================================
CREATE OR REPLACE FUNCTION public._platform_offer_held_uses(p_offer_id uuid, p_now timestamptz)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
    FROM public.platform_offer_usages u
   WHERE u.offer_id = p_offer_id
     AND u.order_id IS NULL
     AND u.hold_expires_at > p_now;
$$;

CREATE OR REPLACE FUNCTION public._platform_offer_held_amount(p_offer_id uuid, p_now timestamptz)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(sum(u.discount_amount), 0)
    FROM public.platform_offer_usages u
   WHERE u.offer_id = p_offer_id
     AND u.order_id IS NULL
     AND u.hold_expires_at > p_now;
$$;

-- =====================================================
-- 3. The checks count live holds
-- =====================================================
-- 072's "is this offer running right now", with holds in the cap checks.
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
     AND (o.max_uses IS NULL
          OR o.use_count + public._platform_offer_held_uses(o.id, p_now) < o.max_uses)
     AND (o.budget IS NULL
          OR o.total_given + public._platform_offer_held_amount(o.id, p_now) < o.budget)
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

-- A buyer's uses: orders that used the offer plus their own live holds.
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
     AND (u.order_id IS NOT NULL OR u.hold_expires_at > now())
     AND (
       (p_buyer_user_id IS NOT NULL AND u.buyer_user_id = p_buyer_user_id)
       OR (nullif(btrim(p_buyer_email), '') IS NOT NULL
           AND lower(u.buyer_email) = lower(btrim(p_buyer_email)))
     );
$$;

-- 072's picker, verbatim except that the budget / max-uses checks add live holds.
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
             AND ((o.max_uses IS NOT NULL
                   AND o.use_count + public._platform_offer_held_uses(o.id, v_now) >= o.max_uses)
                  OR (o.budget IS NOT NULL
                   AND o.total_given + public._platform_offer_held_amount(o.id, v_now) >= o.budget))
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
    ELSIF o.budget IS NOT NULL
          AND o.total_given + public._platform_offer_held_amount(o.id, v_now) + total_discount > o.budget THEN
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
    CONTINUE WHEN o.budget IS NOT NULL
      AND o.total_given + public._platform_offer_held_amount(o.id, v_now) + v_total > o.budget;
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

-- =====================================================
-- 4. Website holds
-- =====================================================
-- Claims the offer this checkout gets — the best automatic offer (p_code
-- blank) or that Thriftverse code offer — under the offer lock, and holds it
-- for p_ttl_seconds (clamped to 1 minute … 2 hours). One row back:
--   reason NULL → held: offer_id + total_discount are what the order gets;
--   reason 'NONE' → no automatic offer applies any more;
--   otherwise the code's refusal (USED_UP, NOT_LIVE, ALREADY_USED, …).
-- Same hold key again while the hold (or its order) stands → the same answer,
-- without taking a second use.
CREATE OR REPLACE FUNCTION public.claim_platform_offer(
  p_hold_key text,
  p_items jsonb,
  p_code text,
  p_buyer_user_id uuid,
  p_buyer_email text,
  p_ttl_seconds integer
)
RETURNS TABLE (offer_id uuid, total_discount numeric, reason text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now   timestamptz := now();
  v_key   text := nullif(btrim(coalesce(p_hold_key, '')), '');
  v_ttl   integer := least(greatest(coalesce(p_ttl_seconds, 900), 60), 7200);
  v_row   public.platform_offer_usages%ROWTYPE;
  v_pick  record;
BEGIN
  IF v_key IS NULL THEN
    RAISE EXCEPTION 'hold key required';
  END IF;

  SELECT * INTO v_row FROM public.platform_offer_usages u WHERE u.hold_key = v_key;
  IF FOUND THEN
    IF v_row.order_id IS NOT NULL OR v_row.hold_expires_at > v_now THEN
      offer_id       := v_row.offer_id;
      total_discount := v_row.discount_amount;
      reason         := NULL;
      RETURN NEXT;
      RETURN;
    END IF;
    -- An expired hold under this key: start again.
    DELETE FROM public.platform_offer_usages u WHERE u.id = v_row.id;
  END IF;

  -- A new checkout by the same buyer replaces their unfinished one (an
  -- abandoned eSewa page must not count against "once per buyer" until it
  -- expires). If that earlier payment does complete, it still records.
  DELETE FROM public.platform_offer_usages u
   WHERE u.order_id IS NULL
     AND (
       (p_buyer_user_id IS NOT NULL AND u.buyer_user_id = p_buyer_user_id)
       OR (nullif(btrim(p_buyer_email), '') IS NOT NULL
           AND lower(u.buyer_email) = lower(btrim(p_buyer_email)))
     );

  -- Housekeeping: holds that expired a day ago are only noise.
  DELETE FROM public.platform_offer_usages u
   WHERE u.order_id IS NULL
     AND u.hold_expires_at < v_now - interval '1 day';

  SELECT * INTO v_pick
    FROM public._pick_platform_offer(p_items, p_code, p_buyer_user_id, p_buyer_email, true)
   LIMIT 1;

  IF NOT FOUND THEN
    reason := 'NONE';
    RETURN NEXT;
    RETURN;
  END IF;

  offer_id       := v_pick.offer_id;
  total_discount := v_pick.total_discount;
  reason         := v_pick.reason;
  IF reason IS NOT NULL OR coalesce(total_discount, 0) <= 0 THEN
    reason := coalesce(reason, 'NONE');
    RETURN NEXT;
    RETURN;
  END IF;

  INSERT INTO public.platform_offer_usages
    (offer_id, order_id, buyer_user_id, buyer_email, discount_amount, hold_key, hold_expires_at)
  VALUES
    (v_pick.offer_id, NULL, p_buyer_user_id, nullif(lower(btrim(p_buyer_email)), ''),
     round(v_pick.total_discount, 2), v_key, v_now + make_interval(secs => v_ttl));

  RETURN NEXT;
END;
$$;

-- Gives a hold back straight away (the order couldn't be created). Holds
-- that already became an order are left alone.
CREATE OR REPLACE FUNCTION public.release_platform_offer_hold(p_hold_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH gone AS (
    DELETE FROM public.platform_offer_usages u
     WHERE u.hold_key = nullif(btrim(coalesce(p_hold_key, '')), '')
       AND u.order_id IS NULL
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM gone);
$$;

-- =====================================================
-- 5. Turning a hold into the order's usage
-- =====================================================
-- Called once the order row exists. With a live (or expired, still unclaimed)
-- hold under p_hold_key for this offer, the hold row becomes the usage and
-- the counters move. Without one — swept, replaced by a newer checkout, or
-- the app's path — it falls back to 072's record_platform_offer_usage, which
-- never refuses over a cap: a paid eSewa order settles at the price the buyer
-- was charged. Idempotent per order. A separate function rather than a new
-- argument on record_platform_offer_usage, so 072's 5-argument calls can never
-- become ambiguous.
CREATE OR REPLACE FUNCTION public.record_platform_offer_hold_usage(
  p_hold_key text,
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
  v_key      text := nullif(btrim(coalesce(p_hold_key, '')), '');
  v_hold_id  uuid;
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

  IF v_key IS NOT NULL THEN
    SELECT u.id INTO v_hold_id
      FROM public.platform_offer_usages u
     WHERE u.hold_key = v_key
       AND u.order_id IS NULL
       AND u.offer_id = p_offer_id
     FOR UPDATE;
  END IF;

  IF v_hold_id IS NULL THEN
    RETURN public.record_platform_offer_usage(
      p_offer_id, p_order_id, p_buyer_user_id, p_buyer_email, v_discount
    );
  END IF;

  SELECT o.status INTO v_status FROM public.orders o WHERE o.id = p_order_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  -- A cancelled / refunded order doesn't use the offer up, and frees its hold.
  IF v_status IN ('cancelled', 'refunded') THEN
    DELETE FROM public.platform_offer_usages WHERE id = v_hold_id;
    RETURN false;
  END IF;

  UPDATE public.platform_offer_usages
     SET order_id        = p_order_id,
         hold_expires_at = NULL,
         discount_amount = v_discount,
         buyer_user_id   = coalesce(p_buyer_user_id, buyer_user_id),
         buyer_email     = coalesce(nullif(lower(btrim(p_buyer_email)), ''), buyer_email)
   WHERE id = v_hold_id;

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

-- =====================================================
-- 6. Access
-- =====================================================
REVOKE ALL ON FUNCTION public._platform_offer_held_uses(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._platform_offer_held_amount(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._platform_offer_live(public.platform_offers, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._platform_offer_user_uses(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._pick_platform_offer(jsonb, text, uuid, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_platform_offer(text, jsonb, text, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_platform_offer(text, jsonb, text, uuid, text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.release_platform_offer_hold(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_platform_offer_hold(text) TO service_role;
REVOKE ALL ON FUNCTION public.record_platform_offer_hold_usage(text, uuid, uuid, uuid, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_platform_offer_hold_usage(text, uuid, uuid, uuid, text, numeric) TO service_role;
