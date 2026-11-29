-- =====================================================
-- Make an offer / counter offer (mobile app only)
-- =====================================================
-- Plan: ~/.claude/plans/counter-offer-feature.md (agreed 2026-11-24).
--
-- A buyer offers below the list price; the seller accepts, rejects or counters
-- once; the buyer accepts, rejects or counters once; the seller then only
-- accepts or rejects. An accepted price belongs to that ONE buyer for 48 hours
-- and quantity 1. Everyone else keeps seeing and paying the list price.
--
-- Named price_offers / accepts_offers on purpose: "offer code" (discount
-- codes, offer_code_* columns) is a different, older feature.
--
--   1. products.accepts_offers           — seller's Fixed price / Open to offers
--   2. price_offers + price_offer_events — the negotiation and its timeline
--   3. RLS: participants read, nobody writes directly (RPCs only)
--   4. Helpers: amount limits, effective status, notify, close
--   5. RPCs: make / respond (seller, buyer) / withdraw
--   6. Read RPCs for the app (inbox, thread, product page, badge count)
--   7. Triggers that close offers (sold out, price drop, offers off, removed,
--      bought at full price)
--   8. Expiry sweep (+ pg_cron schedule when pg_cron is installed)
--   9. Realtime publication
--
-- Correctness never depends on the sweep: every RPC and the checkout check the
-- clock themselves. Money is enforced in 068_price_offer_checkout.sql.
--
-- Idempotent. Apply 067 before 068.
-- =====================================================

-- =====================================================
-- 1. Seller choice per product
-- =====================================================
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS accepts_offers boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.products.accepts_offers IS
  'Seller allows buyers to make price offers (mobile app). false = fixed price.';

-- =====================================================
-- 2. Tables
-- =====================================================
CREATE TABLE IF NOT EXISTS public.price_offers (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id        uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  buyer_id          uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id         uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- List price when the offer was made (display + audit; checkout reads live).
  list_price        numeric(10,2) NOT NULL,
  -- The amount on the table right now (last offer or counter).
  current_amount    numeric(10,2) NOT NULL,
  status            text NOT NULL DEFAULT 'pending_seller'
                    CHECK (status IN (
                      'pending_seller',  -- seller's turn
                      'pending_buyer',   -- buyer's turn (after a seller counter)
                      'accepted',        -- deal: buyer may buy at accepted_amount
                      'rejected',
                      'expired',
                      'withdrawn',       -- buyer took it back
                      'closed',          -- ended by the system, see closed_reason
                      'used'             -- bought at the offer price
                    )),
  closed_reason     text CHECK (closed_reason IS NULL OR closed_reason IN (
                      'sold_out', 'accepted_other_buyer', 'offers_turned_off',
                      'price_dropped', 'product_removed', 'bought_full_price'
                    )),
  buyer_countered   boolean NOT NULL DEFAULT false,
  seller_countered  boolean NOT NULL DEFAULT false,
  -- Deadline for whoever's turn it is (pending_* only).
  turn_expires_at   timestamptz,
  accepted_amount   numeric(10,2),
  accepted_at       timestamptz,
  accept_expires_at timestamptz,
  used_order_id     uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (buyer_id <> seller_id),
  CHECK (current_amount > 0)
);

COMMENT ON TABLE public.price_offers IS
  'Make-an-offer negotiations. Written only by SECURITY DEFINER RPCs (067/068).';

-- One live negotiation per buyer per product. Also what makes a double tap on
-- "Send offer" safe.
CREATE UNIQUE INDEX IF NOT EXISTS price_offers_one_active_per_buyer
  ON public.price_offers (product_id, buyer_id)
  WHERE status IN ('pending_seller', 'pending_buyer', 'accepted');

CREATE INDEX IF NOT EXISTS price_offers_seller_idx
  ON public.price_offers (seller_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS price_offers_buyer_idx
  ON public.price_offers (buyer_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS price_offers_product_active_idx
  ON public.price_offers (product_id)
  WHERE status IN ('pending_seller', 'pending_buyer', 'accepted');
CREATE INDEX IF NOT EXISTS price_offers_turn_due_idx
  ON public.price_offers (turn_expires_at)
  WHERE status IN ('pending_seller', 'pending_buyer');
CREATE INDEX IF NOT EXISTS price_offers_accept_due_idx
  ON public.price_offers (accept_expires_at)
  WHERE status = 'accepted';

CREATE TABLE IF NOT EXISTS public.price_offer_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id   uuid NOT NULL REFERENCES public.price_offers(id) ON DELETE CASCADE,
  actor      text NOT NULL CHECK (actor IN ('buyer', 'seller', 'system')),
  kind       text NOT NULL CHECK (kind IN (
               'offer', 'counter', 'accept', 'reject', 'withdraw',
               'expire', 'close', 'purchase'
             )),
  amount     numeric(10,2),
  -- For kind = 'close': the closed_reason. For 'expire': whose turn lapsed.
  note       text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS price_offer_events_offer_idx
  ON public.price_offer_events (offer_id, created_at);

-- =====================================================
-- 3. RLS — participants read, nobody writes directly
-- =====================================================
ALTER TABLE public.price_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_offer_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view their price offers" ON public.price_offers;
CREATE POLICY "Participants can view their price offers"
  ON public.price_offers FOR SELECT
  TO authenticated
  USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

DROP POLICY IF EXISTS "Participants can view their price offer events" ON public.price_offer_events;
CREATE POLICY "Participants can view their price offer events"
  ON public.price_offer_events FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.price_offers o
     WHERE o.id = price_offer_events.offer_id
       AND (auth.uid() = o.buyer_id OR auth.uid() = o.seller_id)
  ));

REVOKE ALL ON public.price_offers FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.price_offers FROM authenticated;
GRANT SELECT ON public.price_offers TO authenticated;
REVOKE ALL ON public.price_offer_events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.price_offer_events FROM authenticated;
GRANT SELECT ON public.price_offer_events TO authenticated;

-- =====================================================
-- 4. Helpers
-- =====================================================

-- Lowest allowed offer: 50% of the list price, rounded UP to whole rupees.
CREATE OR REPLACE FUNCTION public.price_offer_min_amount(p_price numeric)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$ SELECT ceil(coalesce(p_price, 0) * 0.5) $$;

-- What the status really is right now. A row whose deadline passed is expired
-- even before the sweep writes it down.
CREATE OR REPLACE FUNCTION public.price_offer_effective_status(
  p_status text,
  p_turn_expires_at timestamptz,
  p_accept_expires_at timestamptz
)
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN p_status IN ('pending_seller', 'pending_buyer')
         AND p_turn_expires_at IS NOT NULL AND p_turn_expires_at <= now()
      THEN 'expired'
    WHEN p_status = 'accepted'
         AND p_accept_expires_at IS NOT NULL AND p_accept_expires_at <= now()
      THEN 'expired'
    ELSE p_status
  END
$$;

-- Short display name for notification text.
CREATE OR REPLACE FUNCTION public._price_offer_display_name(p_user uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(nullif(btrim(name), ''), '@' || store_username, 'Someone')
    FROM public.profiles WHERE id = p_user
$$;
REVOKE ALL ON FUNCTION public._price_offer_display_name(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._price_offer_notify(
  p_user uuid,
  p_type text,
  p_title text,
  p_body text,
  p_offer_id uuid,
  p_product_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    p_user, p_type, p_title, coalesce(p_body, ''),
    jsonb_build_object(
      'href', '/offers/' || p_offer_id,
      'price_offer_id', p_offer_id,
      'product_id', p_product_id
    )
  );
END;
$$;
REVOKE ALL ON FUNCTION public._price_offer_notify(uuid, text, text, text, uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._price_offer_log(
  p_offer_id uuid,
  p_actor text,
  p_kind text,
  p_amount numeric,
  p_note text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.price_offer_events (offer_id, actor, kind, amount, note)
  VALUES (p_offer_id, p_actor, p_kind, p_amount, p_note)
$$;
REVOKE ALL ON FUNCTION public._price_offer_log(uuid, text, text, numeric, text) FROM PUBLIC, anon, authenticated;

-- "Rs 1,250" — whole rupees, Nepali-style grouping is overkill for a push line.
CREATE OR REPLACE FUNCTION public._price_offer_rs(p_amount numeric)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$ SELECT 'Rs ' || to_char(round(coalesce(p_amount, 0)), 'FM999,999,999') $$;

-- Close active offers on a product. p_statuses picks which (pending only, or
-- pending + accepted). Buyers are told; the seller caused it, so they aren't.
CREATE OR REPLACE FUNCTION public._close_price_offers(
  p_product_id uuid,
  p_statuses text[],
  p_reason text,
  p_except_offer uuid DEFAULT NULL,
  p_only_buyer uuid DEFAULT NULL,
  p_min_amount numeric DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row   record;
  v_title text;
  v_body  text;
  v_n     integer := 0;
BEGIN
  FOR v_row IN
    SELECT o.id, o.buyer_id, o.current_amount, p.title, p.price
      FROM public.price_offers o
      JOIN public.products p ON p.id = o.product_id
     WHERE o.product_id = p_product_id
       AND o.status = ANY (p_statuses)
       AND (p_except_offer IS NULL OR o.id <> p_except_offer)
       AND (p_only_buyer IS NULL OR o.buyer_id = p_only_buyer)
       AND (p_min_amount IS NULL OR o.current_amount >= p_min_amount)
     ORDER BY o.created_at
     FOR UPDATE OF o
  LOOP
    UPDATE public.price_offers
       SET status = 'closed', closed_reason = p_reason, updated_at = now()
     WHERE id = v_row.id;
    PERFORM public._price_offer_log(v_row.id, 'system', 'close', NULL, p_reason);
    v_n := v_n + 1;

    -- The buyer bought it themselves: nothing to tell them.
    CONTINUE WHEN p_reason = 'bought_full_price';

    v_title := CASE p_reason
      WHEN 'sold_out'             THEN 'Item sold'
      WHEN 'accepted_other_buyer' THEN 'Offer closed'
      WHEN 'offers_turned_off'    THEN 'Offer closed'
      WHEN 'price_dropped'        THEN 'Price dropped'
      ELSE 'Offer closed'
    END;
    v_body := CASE p_reason
      WHEN 'sold_out'             THEN left(v_row.title, 60) || ' has sold out, so your offer is closed.'
      WHEN 'accepted_other_buyer' THEN 'The seller accepted another offer on ' || left(v_row.title, 60) || '.'
      WHEN 'offers_turned_off'    THEN 'The seller no longer takes offers on ' || left(v_row.title, 60) || '.'
      WHEN 'price_dropped'        THEN left(v_row.title, 60) || ' is now ' || public._price_offer_rs(v_row.price) || ' — you can buy it at that price.'
      ELSE left(v_row.title, 60) || ' is no longer available.'
    END;
    PERFORM public._price_offer_notify(
      v_row.buyer_id, 'price_offer_closed', v_title, v_body, v_row.id, p_product_id
    );
  END LOOP;
  RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public._close_price_offers(uuid, text[], text, uuid, uuid, numeric) FROM PUBLIC, anon, authenticated;

-- Marks one row expired if its deadline passed. Returns true when it did.
-- Callers hold the row lock.
CREATE OR REPLACE FUNCTION public._price_offer_expire_if_due(p_offer_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o       public.price_offers%ROWTYPE;
  v_title text;
  v_ptitle text;
BEGIN
  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF public.price_offer_effective_status(o.status, o.turn_expires_at, o.accept_expires_at) <> 'expired'
     OR o.status = 'expired' THEN
    RETURN false;
  END IF;

  UPDATE public.price_offers
     SET status = 'expired', updated_at = now()
   WHERE id = o.id;

  SELECT left(title, 60) INTO v_ptitle FROM public.products WHERE id = o.product_id;
  v_ptitle := coalesce(v_ptitle, 'this item');

  IF o.status = 'accepted' THEN
    PERFORM public._price_offer_log(o.id, 'system', 'expire', o.accepted_amount, 'accepted');
    PERFORM public._price_offer_notify(
      o.buyer_id, 'price_offer_expired', 'Offer price ended',
      'Your ' || public._price_offer_rs(o.accepted_amount) || ' price for ' || v_ptitle || ' has ended.',
      o.id, o.product_id
    );
  ELSE
    PERFORM public._price_offer_log(
      o.id, 'system', 'expire', o.current_amount,
      CASE WHEN o.status = 'pending_seller' THEN 'seller' ELSE 'buyer' END
    );
    v_title := 'Offer expired';
    -- Tell both sides; the one who didn't answer gets a gentler line.
    PERFORM public._price_offer_notify(
      o.buyer_id, 'price_offer_expired', v_title,
      CASE WHEN o.status = 'pending_seller'
        THEN 'The seller didn''t reply in time to your offer on ' || v_ptitle || '.'
        ELSE 'You didn''t reply in time to the counter on ' || v_ptitle || '.'
      END,
      o.id, o.product_id
    );
    PERFORM public._price_offer_notify(
      o.seller_id, 'price_offer_expired', v_title,
      CASE WHEN o.status = 'pending_seller'
        THEN 'You didn''t reply in time to an offer on ' || v_ptitle || '.'
        ELSE 'The buyer didn''t reply in time to your counter on ' || v_ptitle || '.'
      END,
      o.id, o.product_id
    );
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public._price_offer_expire_if_due(uuid) FROM PUBLIC, anon, authenticated;

-- Is this product open for a NEW offer right now? Raises a stable token if not.
CREATE OR REPLACE FUNCTION public._price_offer_assert_product_open(p public.products)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_visible boolean;
BEGIN
  IF NOT coalesce(p.accepts_offers, false) THEN
    RAISE EXCEPTION 'OFFERS_NOT_ALLOWED';
  END IF;
  IF NOT coalesce(p.is_active, true)
     OR p.verification_status IS DISTINCT FROM 'verified'
     OR coalesce(p.availability_count, 0) <= 0
     OR p.status::text <> 'available' THEN
    RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
  END IF;
  SELECT coalesce(listing_visible, true) INTO v_visible
    FROM public.profiles WHERE id = p.store_id;
  IF NOT coalesce(v_visible, false) THEN
    RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._price_offer_assert_product_open(public.products) FROM PUBLIC, anon, authenticated;

-- Amount must be whole rupees, >= 50% and below the list price.
CREATE OR REPLACE FUNCTION public._price_offer_assert_amount(p_amount numeric, p_price numeric)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_amount IS NULL OR p_amount <> trunc(p_amount) OR p_amount <= 0 THEN
    RAISE EXCEPTION 'OFFER_INVALID_AMOUNT';
  END IF;
  IF p_amount < public.price_offer_min_amount(p_price) THEN
    RAISE EXCEPTION 'OFFER_TOO_LOW';
  END IF;
  IF p_amount >= p_price THEN
    RAISE EXCEPTION 'OFFER_TOO_HIGH';
  END IF;
END;
$$;

-- The accept step, shared by seller and buyer.
CREATE OR REPLACE FUNCTION public._price_offer_accept(p_offer_id uuid, p_actor text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o           public.price_offers%ROWTYPE;
  v_is_closet boolean;
  v_ptitle    text;
BEGIN
  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id;

  UPDATE public.price_offers
     SET status            = 'accepted',
         accepted_amount   = o.current_amount,
         accepted_at       = now(),
         accept_expires_at = now() + interval '48 hours',
         turn_expires_at   = NULL,
         updated_at        = now()
   WHERE id = o.id;
  PERFORM public._price_offer_log(o.id, p_actor, 'accept', o.current_amount);

  SELECT left(title, 60) INTO v_ptitle FROM public.products WHERE id = o.product_id;

  IF p_actor = 'seller' THEN
    PERFORM public._price_offer_notify(
      o.buyer_id, 'price_offer_accepted', 'Offer accepted!',
      'Buy ' || coalesce(v_ptitle, 'it') || ' at ' || public._price_offer_rs(o.current_amount) || ' within 48 hours.',
      o.id, o.product_id
    );
  ELSE
    PERFORM public._price_offer_notify(
      o.seller_id, 'price_offer_accepted', 'Counter accepted',
      public._price_offer_display_name(o.buyer_id) || ' accepted ' || public._price_offer_rs(o.current_amount)
        || ' for ' || coalesce(v_ptitle, 'your item') || '. They have 48 hours to buy.',
      o.id, o.product_id
    );
  END IF;

  -- A closet item is one piece: one deal closes everyone else's offers.
  SELECT coalesce(pr.seller_type, 'closet') <> 'store' INTO v_is_closet
    FROM public.profiles pr WHERE pr.id = o.seller_id;
  IF coalesce(v_is_closet, true) THEN
    PERFORM public._close_price_offers(
      o.product_id, ARRAY['pending_seller', 'pending_buyer', 'accepted'],
      'accepted_other_buyer', o.id
    );
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._price_offer_accept(uuid, text) FROM PUBLIC, anon, authenticated;

-- =====================================================
-- 5. Write RPCs
-- =====================================================
-- Each returns the offer row. If the offer's deadline had already passed, the
-- RPC records the expiry and returns the row with status 'expired' instead of
-- acting — the app shows "This offer expired". Everything else that is wrong
-- raises one of these tokens (the app maps them to friendly text):
--   NOT_AUTHENTICATED, PRODUCT_NOT_FOUND, OFFER_NOT_FOUND, OWN_PRODUCT,
--   OFFERS_NOT_ALLOWED, PRODUCT_UNAVAILABLE, OFFER_INVALID_AMOUNT,
--   OFFER_TOO_LOW, OFFER_TOO_HIGH, OFFER_ALREADY_ACTIVE, NOT_YOUR_OFFER,
--   NOT_YOUR_TURN, COUNTER_USED, INVALID_ACTION

CREATE OR REPLACE FUNCTION public.make_price_offer(p_product_id uuid, p_amount numeric)
RETURNS public.price_offers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  p       public.products%ROWTYPE;
  v_stale uuid;
  o       public.price_offers%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  -- Lock the product so an accept on a closet item can't race a new offer.
  SELECT * INTO p FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PRODUCT_NOT_FOUND';
  END IF;
  IF p.store_id = v_uid THEN
    RAISE EXCEPTION 'OWN_PRODUCT';
  END IF;
  PERFORM public._price_offer_assert_product_open(p);
  PERFORM public._price_offer_assert_amount(p_amount, p.price);

  -- A previous negotiation whose clock ran out but wasn't swept yet would
  -- block the unique index; write its expiry down first.
  FOR v_stale IN
    SELECT id FROM public.price_offers
     WHERE product_id = p_product_id AND buyer_id = v_uid
       AND status IN ('pending_seller', 'pending_buyer', 'accepted')
     FOR UPDATE
  LOOP
    PERFORM public._price_offer_expire_if_due(v_stale);
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM public.price_offers
     WHERE product_id = p_product_id AND buyer_id = v_uid
       AND status IN ('pending_seller', 'pending_buyer', 'accepted')
  ) THEN
    RAISE EXCEPTION 'OFFER_ALREADY_ACTIVE';
  END IF;

  INSERT INTO public.price_offers (
    product_id, buyer_id, seller_id, list_price, current_amount,
    status, turn_expires_at
  ) VALUES (
    p.id, v_uid, p.store_id, p.price, p_amount,
    'pending_seller', now() + interval '24 hours'
  )
  RETURNING * INTO o;

  PERFORM public._price_offer_log(o.id, 'buyer', 'offer', p_amount);
  PERFORM public._price_offer_notify(
    o.seller_id, 'price_offer_received',
    'New offer: ' || public._price_offer_rs(p_amount),
    public._price_offer_display_name(v_uid) || ' offered ' || public._price_offer_rs(p_amount)
      || ' for ' || left(p.title, 60) || ' (listed ' || public._price_offer_rs(p.price) || '). Reply within 24 hours.',
    o.id, o.product_id
  );
  RETURN o;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'OFFER_ALREADY_ACTIVE';
END;
$$;

-- Seller: accept | reject | counter (counter only as the first reply).
CREATE OR REPLACE FUNCTION public.respond_price_offer_seller(
  p_offer_id uuid,
  p_action text,
  p_amount numeric DEFAULT NULL
)
RETURNS public.price_offers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  o     public.price_offers%ROWTYPE;
  p     public.products%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  IF p_action NOT IN ('accept', 'reject', 'counter') THEN
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;

  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'OFFER_NOT_FOUND';
  END IF;
  IF o.seller_id <> v_uid THEN
    RAISE EXCEPTION 'NOT_YOUR_OFFER';
  END IF;

  -- Lock order everywhere: product, then offer.
  SELECT * INTO p FROM public.products WHERE id = o.product_id FOR UPDATE;
  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id FOR UPDATE;

  IF public._price_offer_expire_if_due(o.id) THEN
    SELECT * INTO o FROM public.price_offers WHERE id = o.id;
    RETURN o;
  END IF;
  IF o.status <> 'pending_seller' THEN
    RAISE EXCEPTION 'NOT_YOUR_TURN';
  END IF;

  IF p_action = 'reject' THEN
    UPDATE public.price_offers
       SET status = 'rejected', turn_expires_at = NULL, updated_at = now()
     WHERE id = o.id;
    PERFORM public._price_offer_log(o.id, 'seller', 'reject', o.current_amount);
    PERFORM public._price_offer_notify(
      o.buyer_id, 'price_offer_rejected', 'Offer declined',
      'The seller declined ' || public._price_offer_rs(o.current_amount) || ' for ' || left(p.title, 60) || '.',
      o.id, o.product_id
    );

  ELSIF p_action = 'accept' THEN
    -- Accepting needs the item still sellable; offers can be off by now only
    -- if 'offers_turned_off' already closed it, so stock is the real check.
    IF coalesce(p.availability_count, 0) <= 0 OR p.status::text <> 'available'
       OR NOT coalesce(p.is_active, true) THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
    END IF;
    PERFORM public._price_offer_accept(o.id, 'seller');

  ELSE -- counter
    -- One counter per side, and the seller's only chance is the first reply.
    IF o.seller_countered OR o.buyer_countered THEN
      RAISE EXCEPTION 'COUNTER_USED';
    END IF;
    IF NOT coalesce(p.accepts_offers, false) THEN
      RAISE EXCEPTION 'OFFERS_NOT_ALLOWED';
    END IF;
    PERFORM public._price_offer_assert_amount(p_amount, p.price);
    UPDATE public.price_offers
       SET status = 'pending_buyer',
           current_amount = p_amount,
           seller_countered = true,
           turn_expires_at = now() + interval '24 hours',
           updated_at = now()
     WHERE id = o.id;
    PERFORM public._price_offer_log(o.id, 'seller', 'counter', p_amount);
    PERFORM public._price_offer_notify(
      o.buyer_id, 'price_offer_countered',
      'Seller countered: ' || public._price_offer_rs(p_amount),
      'The seller countered ' || public._price_offer_rs(p_amount) || ' for ' || left(p.title, 60) || '. Reply within 24 hours.',
      o.id, o.product_id
    );
  END IF;

  SELECT * INTO o FROM public.price_offers WHERE id = o.id;
  RETURN o;
END;
$$;

-- Buyer: accept | reject | counter (after a seller counter).
CREATE OR REPLACE FUNCTION public.respond_price_offer_buyer(
  p_offer_id uuid,
  p_action text,
  p_amount numeric DEFAULT NULL
)
RETURNS public.price_offers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  o     public.price_offers%ROWTYPE;
  p     public.products%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  IF p_action NOT IN ('accept', 'reject', 'counter') THEN
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;

  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'OFFER_NOT_FOUND';
  END IF;
  IF o.buyer_id <> v_uid THEN
    RAISE EXCEPTION 'NOT_YOUR_OFFER';
  END IF;

  SELECT * INTO p FROM public.products WHERE id = o.product_id FOR UPDATE;
  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id FOR UPDATE;

  IF public._price_offer_expire_if_due(o.id) THEN
    SELECT * INTO o FROM public.price_offers WHERE id = o.id;
    RETURN o;
  END IF;
  IF o.status <> 'pending_buyer' THEN
    RAISE EXCEPTION 'NOT_YOUR_TURN';
  END IF;

  IF p_action = 'reject' THEN
    UPDATE public.price_offers
       SET status = 'rejected', turn_expires_at = NULL, updated_at = now()
     WHERE id = o.id;
    PERFORM public._price_offer_log(o.id, 'buyer', 'reject', o.current_amount);
    PERFORM public._price_offer_notify(
      o.seller_id, 'price_offer_rejected', 'Counter declined',
      public._price_offer_display_name(v_uid) || ' declined your ' || public._price_offer_rs(o.current_amount)
        || ' counter for ' || left(p.title, 60) || '.',
      o.id, o.product_id
    );

  ELSIF p_action = 'accept' THEN
    IF coalesce(p.availability_count, 0) <= 0 OR p.status::text <> 'available'
       OR NOT coalesce(p.is_active, true) THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
    END IF;
    PERFORM public._price_offer_accept(o.id, 'buyer');

  ELSE -- counter
    IF o.buyer_countered THEN
      RAISE EXCEPTION 'COUNTER_USED';
    END IF;
    IF NOT coalesce(p.accepts_offers, false) THEN
      RAISE EXCEPTION 'OFFERS_NOT_ALLOWED';
    END IF;
    PERFORM public._price_offer_assert_amount(p_amount, p.price);
    UPDATE public.price_offers
       SET status = 'pending_seller',
           current_amount = p_amount,
           buyer_countered = true,
           turn_expires_at = now() + interval '24 hours',
           updated_at = now()
     WHERE id = o.id;
    PERFORM public._price_offer_log(o.id, 'buyer', 'counter', p_amount);
    PERFORM public._price_offer_notify(
      o.seller_id, 'price_offer_countered',
      'Buyer countered: ' || public._price_offer_rs(p_amount),
      public._price_offer_display_name(v_uid) || ' countered ' || public._price_offer_rs(p_amount)
        || ' for ' || left(p.title, 60) || '. Accept or decline within 24 hours.',
      o.id, o.product_id
    );
  END IF;

  SELECT * INTO o FROM public.price_offers WHERE id = o.id;
  RETURN o;
END;
$$;

-- Buyer takes the offer back while it is the seller's turn.
CREATE OR REPLACE FUNCTION public.withdraw_price_offer(p_offer_id uuid)
RETURNS public.price_offers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  o     public.price_offers%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  SELECT * INTO o FROM public.price_offers WHERE id = p_offer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'OFFER_NOT_FOUND';
  END IF;
  IF o.buyer_id <> v_uid THEN
    RAISE EXCEPTION 'NOT_YOUR_OFFER';
  END IF;
  IF public._price_offer_expire_if_due(o.id) THEN
    SELECT * INTO o FROM public.price_offers WHERE id = o.id;
    RETURN o;
  END IF;
  IF o.status <> 'pending_seller' THEN
    RAISE EXCEPTION 'NOT_YOUR_TURN';
  END IF;

  UPDATE public.price_offers
     SET status = 'withdrawn', turn_expires_at = NULL, updated_at = now()
   WHERE id = o.id
  RETURNING * INTO o;
  PERFORM public._price_offer_log(o.id, 'buyer', 'withdraw', o.current_amount);
  RETURN o;
END;
$$;

REVOKE ALL ON FUNCTION public.make_price_offer(uuid, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_price_offer_seller(uuid, text, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_price_offer_buyer(uuid, text, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.withdraw_price_offer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.make_price_offer(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_price_offer_seller(uuid, text, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_price_offer_buyer(uuid, text, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_price_offer(uuid) TO authenticated;

-- =====================================================
-- 6. Read RPCs
-- =====================================================
-- SECURITY DEFINER because products RLS hides sold-out rows from buyers, and
-- a thread must still show what the negotiation was about. Each one only ever
-- returns rows where the caller is the buyer or the seller.

-- One row per negotiation, newest activity first.
--   p_role: 'buyer' (offers I sent) | 'seller' (offers I received)
CREATE OR REPLACE FUNCTION public.get_my_price_offers(p_role text, p_limit integer DEFAULT 100)
RETURNS TABLE (
  id                uuid,
  product_id        uuid,
  buyer_id          uuid,
  seller_id         uuid,
  status            text,
  closed_reason     text,
  list_price        numeric,
  current_amount    numeric,
  accepted_amount   numeric,
  buyer_countered   boolean,
  seller_countered  boolean,
  turn_expires_at   timestamptz,
  accept_expires_at timestamptz,
  used_order_id     uuid,
  created_at        timestamptz,
  updated_at        timestamptz,
  product_title     text,
  product_image     text,
  product_price     numeric,
  counterpart_id    uuid,
  counterpart_name  text,
  counterpart_image text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.id, o.product_id, o.buyer_id, o.seller_id,
    public.price_offer_effective_status(o.status, o.turn_expires_at, o.accept_expires_at),
    o.closed_reason, o.list_price, o.current_amount, o.accepted_amount,
    o.buyer_countered, o.seller_countered, o.turn_expires_at, o.accept_expires_at,
    o.used_order_id, o.created_at, o.updated_at,
    p.title, p.cover_image, p.price,
    cp.id,
    coalesce(nullif(btrim(cp.name), ''), '@' || cp.store_username),
    cp.profile_image
  FROM public.price_offers o
  JOIN public.products p ON p.id = o.product_id
  JOIN public.profiles cp
    ON cp.id = CASE WHEN p_role = 'seller' THEN o.buyer_id ELSE o.seller_id END
  WHERE auth.uid() IS NOT NULL
    AND CASE WHEN p_role = 'seller' THEN o.seller_id = auth.uid()
             ELSE o.buyer_id = auth.uid() END
  ORDER BY o.updated_at DESC
  LIMIT greatest(1, least(coalesce(p_limit, 100), 500))
$$;

-- The thread: the offer, the product, both people and the event timeline.
CREATE OR REPLACE FUNCTION public.get_price_offer(p_offer_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', o.id,
    'product_id', o.product_id,
    'buyer_id', o.buyer_id,
    'seller_id', o.seller_id,
    'status', public.price_offer_effective_status(o.status, o.turn_expires_at, o.accept_expires_at),
    'closed_reason', o.closed_reason,
    'list_price', o.list_price,
    'current_amount', o.current_amount,
    'accepted_amount', o.accepted_amount,
    'buyer_countered', o.buyer_countered,
    'seller_countered', o.seller_countered,
    'turn_expires_at', o.turn_expires_at,
    'accept_expires_at', o.accept_expires_at,
    'used_order_id', o.used_order_id,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'product', jsonb_build_object(
      'id', p.id, 'title', p.title, 'cover_image', p.cover_image,
      'price', p.price, 'availability_count', p.availability_count,
      'status', p.status, 'accepts_offers', p.accepts_offers
    ),
    'buyer', jsonb_build_object(
      'id', b.id,
      'name', coalesce(nullif(btrim(b.name), ''), '@' || b.store_username),
      'profile_image', b.profile_image
    ),
    'seller', jsonb_build_object(
      'id', s.id,
      'name', coalesce(nullif(btrim(s.name), ''), '@' || s.store_username),
      'profile_image', s.profile_image,
      'seller_type', coalesce(s.seller_type, 'closet')
    ),
    'events', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', e.id, 'actor', e.actor, 'kind', e.kind,
               'amount', e.amount, 'note', e.note, 'created_at', e.created_at
             ) ORDER BY e.created_at, e.id)
        FROM public.price_offer_events e
       WHERE e.offer_id = o.id
    ), '[]'::jsonb)
  )
  FROM public.price_offers o
  JOIN public.products p ON p.id = o.product_id
  JOIN public.profiles b ON b.id = o.buyer_id
  JOIN public.profiles s ON s.id = o.seller_id
  WHERE o.id = p_offer_id
    AND auth.uid() IS NOT NULL
    AND (o.buyer_id = auth.uid() OR o.seller_id = auth.uid())
$$;

-- The caller's live negotiation on one product (product page dock), or null.
-- Also returns whether they may start a new one.
CREATE OR REPLACE FUNCTION public.get_my_price_offer_for_product(p_product_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', o.id,
    'status', public.price_offer_effective_status(o.status, o.turn_expires_at, o.accept_expires_at),
    'current_amount', o.current_amount,
    'accepted_amount', o.accepted_amount,
    'buyer_countered', o.buyer_countered,
    'seller_countered', o.seller_countered,
    'turn_expires_at', o.turn_expires_at,
    'accept_expires_at', o.accept_expires_at
  )
  FROM public.price_offers o
  WHERE auth.uid() IS NOT NULL
    AND o.product_id = p_product_id
    AND o.buyer_id = auth.uid()
    AND o.status IN ('pending_seller', 'pending_buyer', 'accepted')
    AND public.price_offer_effective_status(o.status, o.turn_expires_at, o.accept_expires_at) <> 'expired'
  ORDER BY o.created_at DESC
  LIMIT 1
$$;

-- Badge: negotiations waiting on the caller (as seller, and as buyer).
CREATE OR REPLACE FUNCTION public.count_price_offers_awaiting_me()
RETURNS TABLE (as_seller integer, as_buyer integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    count(*) FILTER (WHERE o.seller_id = auth.uid() AND o.status = 'pending_seller')::integer,
    count(*) FILTER (WHERE o.buyer_id  = auth.uid() AND o.status = 'pending_buyer')::integer
  FROM public.price_offers o
  WHERE auth.uid() IS NOT NULL
    AND (o.seller_id = auth.uid() OR o.buyer_id = auth.uid())
    AND o.status IN ('pending_seller', 'pending_buyer')
    AND o.turn_expires_at > now()
$$;

REVOKE ALL ON FUNCTION public.get_my_price_offers(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_price_offer(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_price_offer_for_product(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.count_price_offers_awaiting_me() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_price_offers(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_price_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_price_offer_for_product(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.count_price_offers_awaiting_me() TO authenticated;

-- =====================================================
-- 7. Triggers that close offers
-- =====================================================
CREATE OR REPLACE FUNCTION public.price_offers_on_product_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Fast exit: nothing to do for a product nobody negotiated on.
  IF NOT EXISTS (
    SELECT 1 FROM public.price_offers
     WHERE product_id = NEW.id
       AND status IN ('pending_seller', 'pending_buyer', 'accepted')
  ) THEN
    RETURN NEW;
  END IF;

  -- Removed from sale (admin hid it, review rejected) → everything closes.
  IF (NOT coalesce(NEW.is_active, true) AND coalesce(OLD.is_active, true))
     OR (NEW.verification_status::text = 'rejected'
         AND OLD.verification_status IS DISTINCT FROM NEW.verification_status) THEN
    PERFORM public._close_price_offers(
      NEW.id, ARRAY['pending_seller', 'pending_buyer', 'accepted'], 'product_removed');
    RETURN NEW;
  END IF;

  -- Sold out → everything closes (an accepted deal can't be bought anyway).
  IF coalesce(NEW.availability_count, 0) <= 0
     AND coalesce(OLD.availability_count, 0) > 0 THEN
    PERFORM public._close_price_offers(
      NEW.id, ARRAY['pending_seller', 'pending_buyer', 'accepted'], 'sold_out');
    RETURN NEW;
  END IF;

  -- Seller switched to Fixed price → pending ones close. Accepted deals were
  -- a promise and stay valid until their 48 hours end.
  IF coalesce(OLD.accepts_offers, false) AND NOT coalesce(NEW.accepts_offers, false) THEN
    PERFORM public._close_price_offers(
      NEW.id, ARRAY['pending_seller', 'pending_buyer'], 'offers_turned_off');
  END IF;

  -- List price dropped to (or below) what's on the table → that negotiation
  -- is pointless; tell the buyer the new price. Accepted deals stay: checkout
  -- charges the lower of the deal and the list price.
  IF NEW.price < OLD.price THEN
    PERFORM public._close_price_offers(
      NEW.id, ARRAY['pending_seller', 'pending_buyer'], 'price_dropped',
      NULL, NULL, NEW.price);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_price_offers_on_product_change ON public.products;
CREATE TRIGGER trg_price_offers_on_product_change
  AFTER UPDATE OF availability_count, status, accepts_offers, price, is_active, verification_status
  ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.price_offers_on_product_change();

-- Bought at full price while negotiating → their own negotiation closes.
-- Covers every order path that records who the buyer is.
CREATE OR REPLACE FUNCTION public.price_offers_on_order_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_buyer uuid := coalesce(NEW.buyer_user_id, NEW.thriftcoin_buyer_id);
BEGIN
  IF NEW.product_id IS NULL OR v_buyer IS NULL OR NEW.price_offer_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  PERFORM public._close_price_offers(
    NEW.product_id, ARRAY['pending_seller', 'pending_buyer', 'accepted'],
    'bought_full_price', NULL, v_buyer);
  RETURN NEW;
END;
$$;

-- orders.price_offer_id is added here (not in 068) so the trigger above can
-- reference it; 068 fills it.
-- buyer_user_id exists live (generated web types) but no repo migration
-- creates it; IF NOT EXISTS keeps this a no-op there and makes the trigger
-- below safe on any other database.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS buyer_user_id uuid;
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS price_offer_id uuid REFERENCES public.price_offers(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.orders.price_offer_id IS
  'Set when the order was bought at a negotiated (make-an-offer) price.';
CREATE INDEX IF NOT EXISTS orders_price_offer_id_idx
  ON public.orders (price_offer_id) WHERE price_offer_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_price_offers_on_order_insert ON public.orders;
CREATE TRIGGER trg_price_offers_on_order_insert
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.price_offers_on_order_insert();

-- =====================================================
-- 8. Expiry sweep
-- =====================================================
-- Writes down expiries and sends the "expired" notifications. Safe to run as
-- often as you like; SKIP LOCKED keeps it out of the way of live RPCs.
CREATE OR REPLACE FUNCTION public.expire_price_offers()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_n  integer := 0;
BEGIN
  FOR v_id IN
    SELECT id FROM public.price_offers
     WHERE (status IN ('pending_seller', 'pending_buyer') AND turn_expires_at <= now())
        OR (status = 'accepted' AND accept_expires_at <= now())
     ORDER BY coalesce(turn_expires_at, accept_expires_at)
     LIMIT 500
     FOR UPDATE SKIP LOCKED
  LOOP
    IF public._price_offer_expire_if_due(v_id) THEN
      v_n := v_n + 1;
    END IF;
  END LOOP;
  RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.expire_price_offers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_price_offers() TO service_role;

-- Every 10 minutes. No-op without pg_cron (the web cron route
-- /api/cron/expire-price-offers can call expire_price_offers() instead).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('expire-price-offers')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-price-offers');
    PERFORM cron.schedule(
      'expire-price-offers',
      '*/10 * * * *',
      $cron$ SELECT public.expire_price_offers() $cron$
    );
  END IF;
END $$;

-- =====================================================
-- 9. Realtime — the thread screen listens for changes to its offer
-- =====================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'price_offers'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.price_offers;
    END IF;
  END IF;
END $$;

-- =====================================================
-- Verify
-- =====================================================
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name = 'products' AND column_name = 'accepts_offers';
-- SELECT to_regclass('public.price_offers'), to_regclass('public.price_offer_events');
-- SELECT proname FROM pg_proc WHERE proname LIKE '%price_offer%' ORDER BY 1;
-- SELECT tgname FROM pg_trigger WHERE tgname LIKE 'trg_price_offers%';
-- SELECT jobname, schedule FROM cron.job WHERE jobname = 'expire-price-offers';
