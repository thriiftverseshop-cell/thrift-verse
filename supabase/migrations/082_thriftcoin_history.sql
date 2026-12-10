-- =====================================================
-- 082 — ThriftCoin history (a ledger of every coin change)
-- =====================================================
-- Until now profiles.thriftcoin was a bare running balance (migration 017):
-- nobody could see HOW a user got to their number. This adds a history row
-- for every change, so the admin panel and the app can show it.
--
-- How it stays complete:
--   * ONE trigger on profiles.thriftcoin writes the history row. Every
--     earn/spend path already ends in an UPDATE of that column, so no existing
--     checkout / reward function is copied or changed here, and a future path
--     is still recorded (as 'other' until it is named below).
--   * The reason comes from WHICH function made the change (the trigger reads
--     the call stack): award_thriftcoin_for_order → cashback,
--     submit_seller_review → review, credit_thriftcoin_purchase → topup,
--     create_buyer_coin_order → purchase, refund_thriftcoin_for_order →
--     refund, admin_adjust_user_thriftcoin → admin, a new profile → welcome.
--   * The related order / top-up is attached by small triggers on orders and
--     coin_purchases, which fire in the same transaction as the coin change.
--
-- What it does:
--   1. thriftcoin_transactions — one row per change: signed amount, the
--      balance after it, reason, order / top-up link, admin note + who.
--      No direct read or write for app users (RLS on, no policies).
--   2. The recording trigger on profiles + the linking triggers.
--   3. Backfill: rebuilds past history from what was already stored (order
--      cashback, coin purchases, refunds, review rewards, top-ups, admin
--      adjustments in profiles.history). Whatever those don't explain — the
--      welcome bonus and older changes nothing recorded — becomes one
--      "Starting balance" row per user. Each user's history therefore adds up
--      to their real balance. Runs only while the table is empty.
--   4. admin_adjust_user_thriftcoin gains p_note + p_actor_id (so the history
--      shows why and who), and is now callable ONLY with the service-role key
--      — before this, Supabase's default grants let any signed-in app user
--      call it and set their own balance.
--   5. get_my_thriftcoin_history(limit, offset) — the app's history screen.
--      Leaves out the admin's note and who made the change.
--   6. get_thriftcoin_summary(from, to) — admin totals by reason, plus the
--      coins currently held by users.
--
-- Depends on: 017 (balance), 019 (coin orders), 021 (coin_purchases),
-- 033 (seller reviews). Admin repo 030 (admin_adjust_user_thriftcoin) is
-- replaced here.
--
-- NOT applied — the user applies it. Safe to run more than once. Every
-- statement stands alone (the SQL editor may run them on different
-- connections), so there are no temp tables.
-- =====================================================

-- Stop early, with a plain message, if an earlier migration hasn't run yet.
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'thriftcoin_buyer_id') THEN
    RAISE EXCEPTION 'Run 019_thriftcoin_purchase.sql before 082.';
  END IF;
  IF to_regclass('public.coin_purchases') IS NULL THEN
    RAISE EXCEPTION 'Run 021_thriftcoin_topup.sql before 082.';
  END IF;
  IF to_regclass('public.seller_reviews') IS NULL
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'review_reward_awarded_at') THEN
    RAISE EXCEPTION 'Run 033_seller_reviews.sql before 082.';
  END IF;
END
$guard$;

-- ── 1. The history table ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.thriftcoin_transactions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Signed: + earned / added, − spent / removed.
  amount           integer NOT NULL,
  -- The user's balance right after this change.
  balance_after    integer NOT NULL,
  -- opening = "Starting balance" written by the backfill (step 3).
  reason           text NOT NULL CHECK (reason IN (
                     'opening', 'welcome', 'cashback', 'review', 'topup',
                     'purchase', 'refund', 'admin', 'other'
                   )),
  order_id         uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  coin_purchase_id text REFERENCES public.coin_purchases(transaction_uuid) ON DELETE SET NULL,
  -- Admin adjustments: the reason the admin typed, and their auth user id.
  note             text,
  actor_id         uuid,
  -- true for rows rebuilt from older data by the backfill.
  backfilled       boolean NOT NULL DEFAULT false,
  -- The transaction that wrote the row; the linking triggers match on it.
  tx_id            bigint NOT NULL DEFAULT txid_current(),
  -- clock_timestamp, not now(): two changes in one transaction keep their order.
  created_at       timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS thriftcoin_transactions_user_created_idx
  ON public.thriftcoin_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS thriftcoin_transactions_created_idx
  ON public.thriftcoin_transactions (created_at DESC);
CREATE INDEX IF NOT EXISTS thriftcoin_transactions_reason_created_idx
  ON public.thriftcoin_transactions (reason, created_at DESC);
CREATE INDEX IF NOT EXISTS thriftcoin_transactions_order_idx
  ON public.thriftcoin_transactions (order_id) WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS thriftcoin_transactions_tx_idx
  ON public.thriftcoin_transactions (tx_id);

-- RLS on with no policies: app users go through get_my_thriftcoin_history
-- (step 5); the admin panel uses the service-role key.
ALTER TABLE public.thriftcoin_transactions ENABLE ROW LEVEL SECURITY;

-- ── 2a. Record every balance change ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.thriftcoin_record_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ctx          text;
  v_reason       text;
  v_old          integer := 0;
  v_order_id     uuid;
  v_note         text;
  v_actor        uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_old := coalesce(OLD.thriftcoin, 0);
  END IF;
  IF coalesce(NEW.thriftcoin, 0) = v_old THEN
    RETURN NULL;
  END IF;

  -- Which function made the change, from the call stack.
  GET DIAGNOSTICS v_ctx = PG_CONTEXT;
  v_reason := CASE
    WHEN TG_OP = 'INSERT'                                  THEN 'welcome'
    WHEN v_ctx ~ 'admin_adjust_user_thriftcoin\('          THEN 'admin'
    WHEN v_ctx ~ 'refund_thriftcoin_for_order\('           THEN 'refund'
    WHEN v_ctx ~ 'award_thriftcoin_for_order\('            THEN 'cashback'
    WHEN v_ctx ~ 'credit_thriftcoin_purchase\('            THEN 'topup'
    WHEN v_ctx ~ 'submit_seller_review\('                  THEN 'review'
    WHEN v_ctx ~ 'create_buyer_coin_order\('               THEN 'purchase'
    ELSE 'other'
  END;

  -- An order already stamped earlier in this transaction (a refund stamps the
  -- order before crediting). Used once, then cleared.
  IF nullif(current_setting('thriftcoin.order_reason', true), '') = v_reason THEN
    v_order_id := nullif(current_setting('thriftcoin.order_id', true), '')::uuid;
    PERFORM set_config('thriftcoin.order_id', '', true);
    PERFORM set_config('thriftcoin.order_reason', '', true);
  END IF;

  -- Admin note + who, set by admin_adjust_user_thriftcoin.
  IF v_reason = 'admin' THEN
    v_note  := nullif(current_setting('thriftcoin.note', true), '');
    v_actor := nullif(current_setting('thriftcoin.actor_id', true), '')::uuid;
    PERFORM set_config('thriftcoin.note', '', true);
    PERFORM set_config('thriftcoin.actor_id', '', true);
  END IF;

  INSERT INTO public.thriftcoin_transactions
    (user_id, amount, balance_after, reason, order_id, note, actor_id)
  VALUES
    (NEW.id, coalesce(NEW.thriftcoin, 0) - v_old, coalesce(NEW.thriftcoin, 0),
     v_reason, v_order_id, v_note, v_actor);

  RETURN NULL;
END;
$$;

-- ── 2b. Attach the order to its history row ─────────────────────────────────
-- Fires when an order is created as a coin order, or gets its cashback,
-- refund or review reward stamped. Patches a row this transaction already
-- wrote, and leaves a note for a row it is about to write.
CREATE OR REPLACE FUNCTION public.thriftcoin_link_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reason text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_reason := 'purchase';
  ELSIF OLD.thriftcoin_refunded_at IS NULL AND NEW.thriftcoin_refunded_at IS NOT NULL THEN
    v_reason := 'refund';
  ELSIF OLD.thriftcoin_awarded_at IS NULL AND NEW.thriftcoin_awarded_at IS NOT NULL THEN
    v_reason := 'cashback';
  ELSIF OLD.review_reward_awarded_at IS NULL AND NEW.review_reward_awarded_at IS NOT NULL THEN
    v_reason := 'review';
  ELSE
    RETURN NULL;
  END IF;

  UPDATE public.thriftcoin_transactions
     SET order_id = NEW.id
   WHERE tx_id = txid_current()
     AND reason = v_reason
     AND order_id IS NULL;

  PERFORM set_config('thriftcoin.order_id', NEW.id::text, true);
  PERFORM set_config('thriftcoin.order_reason', v_reason, true);
  RETURN NULL;
END;
$$;

-- ── 2c. Attach the top-up to its history row ────────────────────────────────
-- credit_thriftcoin_purchase credits the balance first, then stamps
-- processed_at, so the row always exists by now.
CREATE OR REPLACE FUNCTION public.thriftcoin_link_topup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.thriftcoin_transactions
     SET coin_purchase_id = NEW.transaction_uuid
   WHERE tx_id = txid_current()
     AND reason = 'topup'
     AND user_id = NEW.buyer_id
     AND coin_purchase_id IS NULL;
  RETURN NULL;
END;
$$;

-- Trigger functions are never called directly.
REVOKE ALL ON FUNCTION public.thriftcoin_record_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.thriftcoin_link_order() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.thriftcoin_link_topup() FROM PUBLIC, anon, authenticated;

-- ── 3. Backfill past history ────────────────────────────────────────────────
-- Runs BEFORE the triggers exist, and only while the table is empty, so a
-- re-run never doubles anything.
DO $backfill$
BEGIN
  IF EXISTS (SELECT 1 FROM public.thriftcoin_transactions) THEN
    RAISE NOTICE '082: thriftcoin_transactions already has rows, backfill skipped.';
    RETURN;
  END IF;

  WITH events AS (
    -- Cashback on completed orders. The buyer is found by email, exactly as
    -- award_thriftcoin_for_order does it.
    SELECT b.id AS user_id, o.thriftcoin_awarded AS amount, 'cashback'::text AS reason,
           o.id AS order_id, NULL::text AS coin_purchase_id, NULL::text AS note,
           o.thriftcoin_awarded_at AS at
      FROM public.orders o
      JOIN LATERAL (
        SELECT u.id FROM auth.users u
         WHERE lower(u.email) = lower(o.buyer_email)
         LIMIT 1
      ) b ON true
     WHERE o.thriftcoin_awarded > 0
       AND o.thriftcoin_awarded_at IS NOT NULL

    UNION ALL
    -- Orders paid with coins.
    SELECT o.thriftcoin_buyer_id, -o.thriftcoin_spent, 'purchase', o.id, NULL, NULL, o.created_at
      FROM public.orders o
     WHERE o.paid_with_thriftcoin
       AND o.thriftcoin_spent > 0
       AND o.thriftcoin_buyer_id IS NOT NULL

    UNION ALL
    -- Coins given back when a coin order was cancelled or returned.
    SELECT o.thriftcoin_buyer_id, o.thriftcoin_spent, 'refund', o.id, NULL, NULL, o.thriftcoin_refunded_at
      FROM public.orders o
     WHERE o.thriftcoin_refunded_at IS NOT NULL
       AND o.thriftcoin_spent > 0
       AND o.thriftcoin_buyer_id IS NOT NULL

    UNION ALL
    -- Seller review rewards.
    SELECT r.buyer_id, o.review_reward_awarded, 'review', o.id, NULL, NULL, o.review_reward_awarded_at
      FROM public.orders o
      JOIN public.seller_reviews r ON r.order_id = o.id
     WHERE o.review_reward_awarded > 0
       AND o.review_reward_awarded_at IS NOT NULL

    UNION ALL
    -- eSewa top-ups.
    SELECT cp.buyer_id, cp.coins, 'topup', NULL, cp.transaction_uuid, NULL, cp.processed_at
      FROM public.coin_purchases cp
     WHERE cp.processed_at IS NOT NULL
       AND cp.coins > 0

    UNION ALL
    -- Admin adjustments, from the audit entries the admin panel wrote to
    -- profiles.history: { timestamp, admin_email, changes: [{ field:
    -- 'thriftcoin', from, to }, { field: 'reason', to }] }.
    SELECT p.id,
           (c->>'to')::integer - (c->>'from')::integer,
           'admin',
           NULL,
           NULL,
           concat_ws(' · ',
             (SELECT r->>'to' FROM jsonb_array_elements(h->'changes') r
               WHERE r->>'field' = 'reason' LIMIT 1),
             'by ' || nullif(h->>'admin_email', '')),
           (h->>'timestamp')::timestamptz
      FROM public.profiles p
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(to_jsonb(p.history)) = 'array' THEN to_jsonb(p.history) ELSE '[]'::jsonb END
      ) h
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(h->'changes') = 'array' THEN h->'changes' ELSE '[]'::jsonb END
      ) c
     WHERE c->>'field' = 'thriftcoin'
       AND c->>'from' ~ '^-?[0-9]+$'
       AND c->>'to'   ~ '^-?[0-9]+$'
       AND h->>'timestamp' IS NOT NULL
  ),
  valid AS (
    SELECT e.*
      FROM events e
      JOIN public.profiles p ON p.id = e.user_id
     WHERE e.amount <> 0
       AND e.at IS NOT NULL
  ),
  sums AS (
    SELECT user_id, sum(amount)::integer AS total, min(at) AS first_at
      FROM valid
     GROUP BY user_id
  ),
  -- What the records above don't explain: the welcome bonus and older
  -- changes nothing recorded. One row, just before the user's first event.
  opening AS (
    SELECT p.id AS user_id,
           p.thriftcoin - coalesce(s.total, 0) AS amount,
           'opening'::text AS reason,
           NULL::uuid AS order_id,
           NULL::text AS coin_purchase_id,
           'Balance before coin history began: the welcome bonus and any earlier changes'::text AS note,
           least(coalesce(p.created_at, now()), coalesce(s.first_at, 'infinity'::timestamptz)) - interval '1 second' AS at
      FROM public.profiles p
      LEFT JOIN sums s ON s.user_id = p.id
     WHERE p.thriftcoin - coalesce(s.total, 0) <> 0
  ),
  all_rows AS (
    SELECT *, 0 AS sort_key FROM opening
    UNION ALL
    SELECT *, 1 AS sort_key FROM valid
  )
  INSERT INTO public.thriftcoin_transactions
    (user_id, amount, balance_after, reason, order_id, coin_purchase_id, note, backfilled, created_at)
  SELECT user_id,
         amount,
         sum(amount) OVER (
           PARTITION BY user_id
           ORDER BY at, sort_key, reason
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
         )::integer,
         reason,
         order_id,
         coin_purchase_id,
         nullif(note, ''),
         true,
         at
    FROM all_rows;
END
$backfill$;

-- ── 2d. Turn the triggers on (after the backfill) ──────────────────────────
DROP TRIGGER IF EXISTS thriftcoin_record_insert ON public.profiles;
CREATE TRIGGER thriftcoin_record_insert
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  WHEN (coalesce(NEW.thriftcoin, 0) <> 0)
  EXECUTE FUNCTION public.thriftcoin_record_change();

DROP TRIGGER IF EXISTS thriftcoin_record_update ON public.profiles;
CREATE TRIGGER thriftcoin_record_update
  AFTER UPDATE OF thriftcoin ON public.profiles
  FOR EACH ROW
  WHEN (OLD.thriftcoin IS DISTINCT FROM NEW.thriftcoin)
  EXECUTE FUNCTION public.thriftcoin_record_change();

DROP TRIGGER IF EXISTS thriftcoin_link_order_insert ON public.orders;
CREATE TRIGGER thriftcoin_link_order_insert
  AFTER INSERT ON public.orders
  FOR EACH ROW
  WHEN (NEW.paid_with_thriftcoin AND NEW.thriftcoin_spent > 0)
  EXECUTE FUNCTION public.thriftcoin_link_order();

DROP TRIGGER IF EXISTS thriftcoin_link_order_update ON public.orders;
CREATE TRIGGER thriftcoin_link_order_update
  AFTER UPDATE OF thriftcoin_awarded_at, thriftcoin_refunded_at, review_reward_awarded_at ON public.orders
  FOR EACH ROW
  WHEN (
       (OLD.thriftcoin_awarded_at    IS NULL AND NEW.thriftcoin_awarded_at    IS NOT NULL)
    OR (OLD.thriftcoin_refunded_at   IS NULL AND NEW.thriftcoin_refunded_at   IS NOT NULL)
    OR (OLD.review_reward_awarded_at IS NULL AND NEW.review_reward_awarded_at IS NOT NULL)
  )
  EXECUTE FUNCTION public.thriftcoin_link_order();

DROP TRIGGER IF EXISTS thriftcoin_link_topup ON public.coin_purchases;
CREATE TRIGGER thriftcoin_link_topup
  AFTER UPDATE OF processed_at ON public.coin_purchases
  FOR EACH ROW
  WHEN (OLD.processed_at IS NULL AND NEW.processed_at IS NOT NULL)
  EXECUTE FUNCTION public.thriftcoin_link_topup();

-- ── 4. Admin adjustment: note + who, service role only ─────────────────────
-- Same body as admin repo 030, plus the note / actor handed to the history
-- trigger. The old 3-argument version is dropped so calls are never ambiguous.
DROP FUNCTION IF EXISTS public.admin_adjust_user_thriftcoin(uuid, text, integer);

CREATE OR REPLACE FUNCTION public.admin_adjust_user_thriftcoin(
  p_user_id  uuid,
  p_mode     text,
  p_amount   integer,
  p_note     text DEFAULT NULL,
  p_actor_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current integer;
  v_new     integer;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user id is required';
  END IF;
  IF p_mode IS NULL OR p_mode NOT IN ('add', 'set') THEN
    RAISE EXCEPTION 'mode must be add or set';
  END IF;
  IF p_amount IS NULL THEN
    RAISE EXCEPTION 'amount is required';
  END IF;

  -- Lock the row so a concurrent order/reward can't race the balance write.
  SELECT thriftcoin INTO v_current
    FROM public.profiles
   WHERE id = p_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user not found';
  END IF;

  IF p_mode = 'add' THEN
    v_new := v_current + p_amount;
  ELSE
    v_new := p_amount;
  END IF;

  IF v_new < 0 THEN
    RAISE EXCEPTION 'resulting balance cannot be negative (current %, requested %)', v_current, p_amount;
  END IF;

  -- Read by thriftcoin_record_change for this one update.
  PERFORM set_config('thriftcoin.note', coalesce(left(btrim(p_note), 500), ''), true);
  PERFORM set_config('thriftcoin.actor_id', coalesce(p_actor_id::text, ''), true);

  UPDATE public.profiles
     SET thriftcoin = v_new,
         updated_at = now()
   WHERE id = p_user_id;

  RETURN v_new;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_adjust_user_thriftcoin(uuid, text, integer, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_user_thriftcoin(uuid, text, integer, text, uuid) TO service_role;

-- ── 5. The app's history screen ─────────────────────────────────────────────
-- The signed-in user's own rows, newest first, with the order code. Leaves
-- out the admin's note and who made the change.
CREATE OR REPLACE FUNCTION public.get_my_thriftcoin_history(
  p_limit  integer DEFAULT 30,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id            uuid,
  amount        integer,
  balance_after integer,
  reason        text,
  order_id      uuid,
  order_code    text,
  created_at    timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.id, t.amount, t.balance_after, t.reason, t.order_id, o.order_code, t.created_at
    FROM public.thriftcoin_transactions t
    LEFT JOIN public.orders o ON o.id = t.order_id
   WHERE t.user_id = auth.uid()
   ORDER BY t.created_at DESC, t.id
   LIMIT least(greatest(coalesce(p_limit, 30), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;

REVOKE ALL ON FUNCTION public.get_my_thriftcoin_history(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_thriftcoin_history(integer, integer) TO authenticated;

-- ── 6. Admin totals ─────────────────────────────────────────────────────────
-- Coins in and out by reason for a date range (NULL = all time), plus the
-- coins users hold right now. Starting-balance rows are left out of the
-- reason totals: they are not events in the range.
CREATE OR REPLACE FUNCTION public.get_thriftcoin_summary(
  p_from timestamptz DEFAULT NULL,
  p_to   timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'in_circulation', (SELECT coalesce(sum(thriftcoin), 0) FROM public.profiles),
    'holders',        (SELECT count(*) FROM public.profiles WHERE thriftcoin > 0),
    'by_reason', coalesce((
      SELECT jsonb_object_agg(reason, jsonb_build_object(
               'credited', credited, 'debited', debited, 'count', n))
        FROM (
          SELECT reason,
                 coalesce(sum(amount) FILTER (WHERE amount > 0), 0)::bigint  AS credited,
                 coalesce(-sum(amount) FILTER (WHERE amount < 0), 0)::bigint AS debited,
                 count(*) AS n
            FROM public.thriftcoin_transactions
           WHERE reason <> 'opening'
             AND (p_from IS NULL OR created_at >= p_from)
             AND (p_to   IS NULL OR created_at <  p_to)
           GROUP BY reason
        ) r
    ), '{}'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_thriftcoin_summary(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_thriftcoin_summary(timestamptz, timestamptz) TO service_role;

-- =====================================================
-- Verify:
--   -- Every user's history adds up to their balance (expect 0 rows):
--   SELECT p.id, p.thriftcoin, coalesce(sum(t.amount), 0) AS history_total
--     FROM profiles p
--     LEFT JOIN thriftcoin_transactions t ON t.user_id = p.id
--    GROUP BY p.id, p.thriftcoin
--   HAVING p.thriftcoin <> coalesce(sum(t.amount), 0);
--
--   -- An admin adjustment writes a row with the note:
--   SELECT admin_adjust_user_thriftcoin('<user-uuid>', 'add', 10, 'test');
--   SELECT * FROM thriftcoin_transactions WHERE user_id = '<user-uuid>'
--    ORDER BY created_at DESC LIMIT 1;   -- reason 'admin', note 'test'
-- =====================================================
