-- =====================================================
-- Buyer requests, Phase 2: sellers respond ("I have this")
-- =====================================================
-- Sellers see live, admin-approved buyer requests in the app and answer with up
-- to three of their own listings. Every response goes through the admin
-- verification queue before the buyer hears anything: Thriftverse stays between
-- the two sides, so a seller never sees a buyer's name, number or email.
--
-- Access model (same as 067): RLS on with ZERO policies and no grants on the
-- tables. The app reads and writes ONLY through the SECURITY DEFINER functions
-- below, which return public columns and enforce the rules. The admin app
-- uses the service role.
--
-- Requires 067_buyer_requests.sql.
-- =====================================================

-- ---------------------------------------------------
-- 1. Board approval on the request
-- ---------------------------------------------------
-- A request only reaches sellers once an admin has approved it for the board
-- (catches junk, illegal items, requests that leak contact details).
ALTER TABLE public.buyer_requests
  ADD COLUMN IF NOT EXISTS board_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS board_approved_by TEXT;

CREATE INDEX IF NOT EXISTS idx_buyer_requests_board
  ON public.buyer_requests (expires_at)
  WHERE board_approved_at IS NOT NULL;

-- ---------------------------------------------------
-- 2. Responses
-- ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.buyer_request_responses (
  id               UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id       UUID        NOT NULL REFERENCES public.buyer_requests(id) ON DELETE CASCADE,
  seller_id        UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- The seller's own listings offered for this request (1 to 3)
  product_ids      UUID[]      NOT NULL
                     CHECK (cardinality(product_ids) BETWEEN 1 AND 3),
  message          TEXT        CHECK (message IS NULL OR char_length(message) <= 200),
  -- Optional price if different from the listing (e.g. a bundle)
  offered_price    INTEGER     CHECK (offered_price IS NULL OR offered_price > 0),

  -- Where the offer came from: the seller's app, or a product link pasted on
  -- the public web board. Web offers aren't signed in, so admin checks them closer.
  source           TEXT        NOT NULL DEFAULT 'app'
                     CHECK (source IN ('app','web')),

  -- pending       waiting for an admin
  -- approved      admin checked it is a real fit
  -- sent_to_buyer admin has messaged the buyer
  -- buyer_clicked buyer opened the product
  -- buyer_declined buyer said not this one
  -- rejected      admin turned it down (see rejected_reason)
  -- withdrawn     the seller took it back
  -- fulfilled     the buyer ordered it
  status           TEXT        NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','approved','sent_to_buyer','buyer_clicked','buyer_declined','rejected','withdrawn','fulfilled')),
  rejected_reason  TEXT        CHECK (rejected_reason IS NULL OR char_length(rejected_reason) <= 200),

  admin_notes      TEXT,
  reviewed_at      TIMESTAMPTZ,
  reviewed_by      TEXT,

  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- One response per seller per request (a seller offers up to 3 items in it).
  CONSTRAINT buyer_request_responses_unique UNIQUE (request_id, seller_id)
);

CREATE INDEX IF NOT EXISTS idx_buyer_request_responses_seller
  ON public.buyer_request_responses (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_buyer_request_responses_queue
  ON public.buyer_request_responses (status, created_at);

DROP TRIGGER IF EXISTS set_updated_at ON public.buyer_request_responses;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.buyer_request_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.buyer_request_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.buyer_request_responses FROM anon, authenticated;

COMMENT ON TABLE public.buyer_request_responses IS
  'A seller''s offer of their own listings for a buyer request. Reviewed by an admin before the buyer is contacted.';

-- ---------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------
-- Text shown to sellers must never leak contact details a buyer typed into it.
CREATE OR REPLACE FUNCTION public.buyer_request_public_text(t TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(
           regexp_replace(
             regexp_replace(coalesce(t, ''), '[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+', '[hidden]', 'g'),
             '(\+?[0-9][[:space:]-]?){8,}', '[hidden]', 'g'),
           'https?://[^[:space:]]+', '[link]', 'g');
$$;

-- Who may use the board: signed in, with a profile whose listings buyers can
-- see (every closet; stores once an admin verifies them).
CREATE OR REPLACE FUNCTION public.buyer_request_is_seller(uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT uid IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p
     WHERE p.id = uid AND p.listing_visible IS NOT FALSE
  );
$$;

REVOKE ALL ON FUNCTION public.buyer_request_public_text(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.buyer_request_is_seller(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.buyer_request_public_text(TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.buyer_request_is_seller(UUID) TO authenticated, service_role;

-- ---------------------------------------------------
-- 4. Board: list and detail (public columns only)
-- ---------------------------------------------------
DROP FUNCTION IF EXISTS public.list_buyer_requests_for_sellers(TEXT, INT, INT);
CREATE OR REPLACE FUNCTION public.list_buyer_requests_for_sellers(
  p_category TEXT DEFAULT NULL,
  p_limit    INT  DEFAULT 20,
  p_offset   INT  DEFAULT 0
)
RETURNS TABLE (
  id             UUID,
  public_code    TEXT,
  title          TEXT,
  description    TEXT,
  category       TEXT,
  attributes     JSONB,
  image_urls     TEXT[],
  budget_min     INTEGER,
  budget_max     INTEGER,
  open_to_offers BOOLEAN,
  urgency        TEXT,
  expires_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ,
  city           TEXT,
  my_response_id UUID,
  my_response_status TEXT,
  total_count    BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
BEGIN
  IF NOT public.buyer_request_is_seller(uid) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.public_code,
    public.buyer_request_public_text(r.title),
    public.buyer_request_public_text(r.description),
    r.category,
    r.attributes,
    r.image_urls,
    r.budget_min,
    r.budget_max,
    r.open_to_offers,
    r.urgency,
    r.expires_at,
    r.created_at,
    r.city,
    mine.id,
    mine.status,
    count(*) OVER ()
  FROM public.buyer_requests r
  LEFT JOIN public.buyer_request_responses mine
         ON mine.request_id = r.id AND mine.seller_id = uid
  WHERE r.board_approved_at IS NOT NULL
    AND r.status IN ('open', 'contacted', 'sourcing')
    AND r.expires_at > now()
    AND r.anonymised_at IS NULL
    AND r.user_id IS DISTINCT FROM uid
    AND (p_category IS NULL OR r.category = p_category)
  ORDER BY
    CASE r.urgency WHEN 'asap' THEN 0 WHEN 'week' THEN 1 WHEN 'two_weeks' THEN 2 WHEN 'month' THEN 3 ELSE 4 END,
    r.created_at DESC
  LIMIT greatest(1, least(p_limit, 50))
  OFFSET greatest(0, p_offset);
END;
$$;

DROP FUNCTION IF EXISTS public.get_buyer_request_for_seller(UUID);
CREATE OR REPLACE FUNCTION public.get_buyer_request_for_seller(p_id UUID)
RETURNS TABLE (
  id             UUID,
  public_code    TEXT,
  title          TEXT,
  description    TEXT,
  category       TEXT,
  attributes     JSONB,
  image_urls     TEXT[],
  budget_min     INTEGER,
  budget_max     INTEGER,
  open_to_offers BOOLEAN,
  urgency        TEXT,
  expires_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ,
  city           TEXT,
  is_live        BOOLEAN,
  my_response_id UUID,
  my_response_status TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
BEGIN
  IF NOT public.buyer_request_is_seller(uid) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.public_code,
    public.buyer_request_public_text(r.title),
    public.buyer_request_public_text(r.description),
    r.category,
    r.attributes,
    r.image_urls,
    r.budget_min,
    r.budget_max,
    r.open_to_offers,
    r.urgency,
    r.expires_at,
    r.created_at,
    r.city,
    (r.status IN ('open', 'contacted', 'sourcing') AND r.expires_at > now()),
    mine.id,
    mine.status
  FROM public.buyer_requests r
  LEFT JOIN public.buyer_request_responses mine
         ON mine.request_id = r.id AND mine.seller_id = uid
  WHERE r.id = p_id
    AND r.board_approved_at IS NOT NULL
    AND r.anonymised_at IS NULL
    AND r.user_id IS DISTINCT FROM uid
    -- Approved requests stay readable to a seller who already answered, even
    -- after they lapse, so "My responses" can still open them.
    AND (
      (r.status IN ('open', 'contacted', 'sourcing') AND r.expires_at > now())
      OR mine.id IS NOT NULL
    );
END;
$$;

-- ---------------------------------------------------
-- 5. Respond / my responses / withdraw
-- ---------------------------------------------------
-- Errors use fixed messages the app maps to friendly copy.
DROP FUNCTION IF EXISTS public.respond_to_buyer_request(UUID, UUID[], TEXT, INTEGER);
CREATE OR REPLACE FUNCTION public.respond_to_buyer_request(
  p_request_id    UUID,
  p_product_ids   UUID[],
  p_message       TEXT DEFAULT NULL,
  p_offered_price INTEGER DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid       UUID := auth.uid();
  ids       UUID[];
  new_id    UUID;
  msg       TEXT;
  req       public.buyer_requests%ROWTYPE;
BEGIN
  IF NOT public.buyer_request_is_seller(uid) THEN
    RAISE EXCEPTION 'not_a_seller';
  END IF;

  SELECT * INTO req FROM public.buyer_requests WHERE id = p_request_id;
  IF NOT FOUND
     OR req.board_approved_at IS NULL
     OR req.anonymised_at IS NOT NULL
     OR req.status NOT IN ('open', 'contacted', 'sourcing')
     OR req.expires_at <= now() THEN
    RAISE EXCEPTION 'request_closed';
  END IF;

  IF req.user_id IS NOT DISTINCT FROM uid THEN
    RAISE EXCEPTION 'own_request';
  END IF;

  -- De-duplicate, then require 1 to 3 products.
  SELECT coalesce(array_agg(DISTINCT x), '{}') INTO ids FROM unnest(p_product_ids) AS x;
  IF cardinality(ids) < 1 OR cardinality(ids) > 3 THEN
    RAISE EXCEPTION 'pick_one_to_three';
  END IF;

  -- Every product must be the caller's own, live and buyer-visible (not
  -- waiting for or failing verification), and still in stock.
  IF (
    SELECT count(*) FROM public.products
     WHERE id = ANY (ids)
       AND store_id = uid
       AND is_active
       AND status = 'available'
       AND availability_count > 0
       AND verification_status IS DISTINCT FROM 'pending'
       AND verification_status IS DISTINCT FROM 'rejected'
  ) <> cardinality(ids) THEN
    RAISE EXCEPTION 'products_unavailable';
  END IF;

  -- A daily cap stops one seller answering every request on the board.
  IF (
    SELECT count(*) FROM public.buyer_request_responses
     WHERE seller_id = uid AND created_at > now() - interval '24 hours'
  ) >= 10 THEN
    RAISE EXCEPTION 'daily_limit';
  END IF;

  -- No phone numbers, emails or links: contact goes through Thriftverse.
  msg := nullif(btrim(public.buyer_request_public_text(left(coalesce(p_message, ''), 200))), '');

  BEGIN
    INSERT INTO public.buyer_request_responses (request_id, seller_id, product_ids, message, offered_price)
    VALUES (p_request_id, uid, ids, msg, p_offered_price)
    RETURNING id INTO new_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_responded';
  END;

  RETURN new_id;
END;
$$;

DROP FUNCTION IF EXISTS public.list_my_buyer_request_responses();
CREATE OR REPLACE FUNCTION public.list_my_buyer_request_responses()
RETURNS TABLE (
  id              UUID,
  request_id      UUID,
  request_title   TEXT,
  request_category TEXT,
  request_is_live BOOLEAN,
  status          TEXT,
  rejected_reason TEXT,
  message         TEXT,
  offered_price   INTEGER,
  products        JSONB,
  created_at      TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    resp.id,
    resp.request_id,
    public.buyer_request_public_text(r.title),
    r.category,
    (r.status IN ('open', 'contacted', 'sourcing') AND r.expires_at > now()),
    resp.status,
    resp.rejected_reason,
    resp.message,
    resp.offered_price,
    coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', p.id, 'title', p.title, 'cover_image', p.cover_image, 'price', p.price))
        FROM public.products p WHERE p.id = ANY (resp.product_ids)
    ), '[]'::jsonb),
    resp.created_at
  FROM public.buyer_request_responses resp
  JOIN public.buyer_requests r ON r.id = resp.request_id
  WHERE resp.seller_id = auth.uid()
  ORDER BY resp.created_at DESC
  LIMIT 100;
$$;

DROP FUNCTION IF EXISTS public.withdraw_buyer_request_response(UUID);
CREATE OR REPLACE FUNCTION public.withdraw_buyer_request_response(p_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed INT;
BEGIN
  -- Only before the buyer has been told.
  UPDATE public.buyer_request_responses
     SET status = 'withdrawn'
   WHERE id = p_id
     AND seller_id = auth.uid()
     AND status IN ('pending', 'approved');
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed > 0;
END;
$$;

-- ---------------------------------------------------
-- 6. Grants: signed-in sellers only
-- ---------------------------------------------------
REVOKE ALL ON FUNCTION public.list_buyer_requests_for_sellers(TEXT, INT, INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_buyer_request_for_seller(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.respond_to_buyer_request(UUID, UUID[], TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_my_buyer_request_responses() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.withdraw_buyer_request_response(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_buyer_requests_for_sellers(TEXT, INT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_buyer_request_for_seller(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_buyer_request(UUID, UUID[], TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_buyer_request_responses() TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_buyer_request_response(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- =====================================================
-- Verify (SQL Editor, as an authenticated seller):
--   SELECT * FROM public.list_buyer_requests_for_sellers();
--   -- empty until an admin approves a request for the board
-- ROLLBACK:
--   DROP TABLE IF EXISTS public.buyer_request_responses CASCADE;
--   DROP FUNCTION IF EXISTS public.list_buyer_requests_for_sellers(TEXT, INT, INT);
--   DROP FUNCTION IF EXISTS public.get_buyer_request_for_seller(UUID);
--   DROP FUNCTION IF EXISTS public.respond_to_buyer_request(UUID, UUID[], TEXT, INTEGER);
--   DROP FUNCTION IF EXISTS public.list_my_buyer_request_responses();
--   DROP FUNCTION IF EXISTS public.withdraw_buyer_request_response(UUID);
--   DROP FUNCTION IF EXISTS public.buyer_request_is_seller(UUID);
--   DROP FUNCTION IF EXISTS public.buyer_request_public_text(TEXT);
--   ALTER TABLE public.buyer_requests DROP COLUMN board_approved_at, DROP COLUMN board_approved_by;
-- =====================================================
