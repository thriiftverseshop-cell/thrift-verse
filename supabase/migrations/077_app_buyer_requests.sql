-- =====================================================
-- 077 — Buyers post a "Looking for" request from the app
-- =====================================================
-- Until now only the website's /request form (the submitBuyerRequest server
-- action, service role) could create a buyer request. The app now has its own
-- native form, so signed-in buyers get two RPCs:
--
--   1. create_buyer_request(...) — the website's rules, word for word: the
--      same cleaning, the same checks in the same order, the same error
--      messages, the same caps (3 live requests per WhatsApp number, no
--      duplicate open title for that number) and the same row (consent_at
--      now, spam_flags '{}', expires_at from urgency, straight onto the board
--      as board_approved_by 'auto'). Differences from the website, on purpose:
--        - you must be signed in, and user_id is always you;
--        - the burst limit is per user (5 in an hour), not per IP address;
--        - the category must be one of the active categories;
--        - photos must be https URLs in our request-photos bucket (the
--          database doesn't know the project URL, so the host isn't checked);
--        - source defaults to 'app'.
--      Returns id, public_code, expires_at, on_board (always true here) and
--      manage_token, so the app can show the same "keep this link to extend
--      or close your post" manage link as the website's thank-you.
--   2. my_buyer_request_count() — how many requests you have ever posted, so
--      the app can show "Make your first request" to first-timers.
--
-- Both are for signed-in users only (anon gets permission denied). The table
-- stays closed to clients (067): these functions are the only way in.
--
-- Website source of truth: web/src/actions/buyer-requests.ts (submitBuyerRequest)
-- and web/src/lib/buyer-requests.ts. Change both together.
--
-- Depends on: 013 + 014 (categories), 067 (buyer_requests), 068
-- (board_approved_at / board_approved_by).
-- Safe to run twice. NOT applied — the user applies it.
-- Every statement stands alone (no temp tables or session settings), so the
-- Supabase SQL editor can run it however it splits the script.
-- =====================================================

-- Stop early, with a plain message, if an earlier migration hasn't run yet.
DO $guard$
BEGIN
  IF to_regclass('public.buyer_requests') IS NULL THEN
    RAISE EXCEPTION 'Run 067_buyer_requests.sql before 077.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'buyer_requests'
       AND column_name = 'board_approved_at'
  ) THEN
    RAISE EXCEPTION 'Run 068_buyer_request_responses.sql before 077.';
  END IF;
  IF to_regclass('public.categories') IS NULL THEN
    RAISE EXCEPTION 'Run 013_categories_and_checklist.sql before 077.';
  END IF;
END
$guard$;

-- ---------------------------------------------------
-- 1. Helpers (internal, not callable by clients)
-- ---------------------------------------------------
-- The website's clean(): control characters become spaces, every run of
-- whitespace (JavaScript's \s, Unicode spaces included) becomes one space,
-- trim, then cut to max characters. NULL becomes ''.
CREATE OR REPLACE FUNCTION public._buyer_request_clean(p_value TEXT, p_max INTEGER)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT left(
           btrim(
             regexp_replace(
               regexp_replace(coalesce(p_value, ''), '[\u0001-\u001F\u007F]', ' ', 'g'),
               '[    -     　﻿]+', ' ', 'g'),
             ' '),
           p_max);
$$;

-- The website's normalizeNepaliPhone(): keep the digits, drop a leading 977
-- and then a leading 0, and accept only 96/97/98 + 8 digits. '+977…' or NULL.
CREATE OR REPLACE FUNCTION public._buyer_request_phone(p_raw TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_local TEXT := regexp_replace(coalesce(p_raw, ''), '[^0-9]', '', 'g');
BEGIN
  IF left(v_local, 3) = '977' THEN v_local := substr(v_local, 4); END IF;
  IF left(v_local, 1) = '0' THEN v_local := substr(v_local, 2); END IF;
  IF v_local !~ '^9[678][0-9]{8}$' THEN RETURN NULL; END IF;
  RETURN '+977' || v_local;
END;
$$;

-- 'REQ-' + 6 characters with no 0/O/1/I. 32 letters divide 256 evenly, so a
-- random byte mod 32 is unbiased. Bytes 0-5 of a v4 UUID are fully random.
CREATE OR REPLACE FUNCTION public._buyer_request_new_code()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes BYTEA := uuid_send(gen_random_uuid());
  v_code TEXT := 'REQ-';
BEGIN
  FOR i IN 0..5 LOOP
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  END LOOP;
  RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION public._buyer_request_clean(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._buyer_request_phone(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._buyer_request_new_code() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------
-- 2. create_buyer_request
-- ---------------------------------------------------
DROP FUNCTION IF EXISTS public.create_buyer_request(
  TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT[], TEXT, TEXT);

CREATE FUNCTION public.create_buyer_request(
  p_title          TEXT,
  p_description    TEXT,
  p_category       TEXT,
  p_urgency        TEXT,
  p_budget_min     INTEGER,
  p_budget_max     INTEGER,
  p_open_to_offers BOOLEAN,
  p_buyer_name     TEXT,
  p_whatsapp_phone TEXT,
  p_consent        BOOLEAN,
  p_email          TEXT    DEFAULT NULL,
  p_city           TEXT    DEFAULT NULL,
  p_image_urls     TEXT[]  DEFAULT '{}',
  p_search_query   TEXT    DEFAULT NULL,
  p_source         TEXT    DEFAULT NULL
)
RETURNS TABLE (id UUID, public_code TEXT, expires_at TIMESTAMPTZ, on_board BOOLEAN, manage_token TEXT)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  -- Website constants (web/src/lib/buyer-requests.ts)
  c_max_budget      CONSTANT INTEGER := 10000000;  -- MAX_BUDGET
  c_max_open        CONSTANT INTEGER := 3;         -- MAX_OPEN_REQUESTS_PER_PHONE
  c_max_photos      CONSTANT INTEGER := 3;         -- MAX_PHOTOS
  c_live_statuses   CONSTANT TEXT[]  := ARRAY['open', 'contacted', 'sourcing', 'matched'];  -- LIVE_STATUSES
  c_burst_limit     CONSTANT INTEGER := 5;         -- per user per hour
  c_code_attempts   CONSTANT INTEGER := 5;         -- MAX_CODE_ATTEMPTS

  v_uid         UUID := auth.uid();
  v_now         TIMESTAMPTZ := now();
  v_title       TEXT;
  v_description TEXT;
  v_category    TEXT;
  v_live_days   INTEGER;
  v_open        BOOLEAN := p_open_to_offers IS TRUE;
  v_name        TEXT;
  v_phone       TEXT;
  v_email       TEXT;
  v_city        TEXT;
  v_source      TEXT;
  v_query       TEXT;
  v_images      TEXT[];
  v_live_count  INTEGER;
  v_duplicate   BOOLEAN;
  v_expires     TIMESTAMPTZ;
  v_code        TEXT;
  v_token       TEXT;
  v_id          UUID;
  v_constraint  TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to post a request.';
  END IF;

  -- One user's posts are serialised, so two quick taps can't both slip
  -- under the burst limit.
  PERFORM pg_advisory_xact_lock(hashtext('buyer_request_user:' || v_uid::text));

  -- A burst from one account is a script, not a shopper.
  IF (
    SELECT count(*) FROM public.buyer_requests r
     WHERE r.user_id = v_uid AND r.created_at > v_now - interval '1 hour'
  ) >= c_burst_limit THEN
    RAISE EXCEPTION 'You have posted a lot of requests in the last hour. Please try again later.';
  END IF;

  v_title := public._buyer_request_clean(p_title, 120);
  IF char_length(v_title) < 3 THEN
    RAISE EXCEPTION 'Tell us what you are looking for.';
  END IF;

  v_description := public._buyer_request_clean(p_description, 500);
  IF char_length(v_description) < 10 THEN
    RAISE EXCEPTION 'Add a little more detail (at least 10 characters).';
  END IF;

  v_category := public._buyer_request_clean(p_category, 60);
  IF v_category = '' THEN
    RAISE EXCEPTION 'Choose a category.';
  END IF;
  -- Must be a category the app offers; stored with its canonical spelling.
  SELECT c.name INTO v_category
    FROM public.categories c
   WHERE c.is_active AND lower(c.name) = lower(v_category)
   ORDER BY (c.name = v_category) DESC
   LIMIT 1;
  IF v_category IS NULL THEN
    RAISE EXCEPTION 'Choose a category.';
  END IF;

  -- URGENCIES[].liveDays; anything else is refused.
  v_live_days := CASE p_urgency
    WHEN 'asap'      THEN 7
    WHEN 'week'      THEN 14
    WHEN 'two_weeks' THEN 21
    WHEN 'month'     THEN 30
    WHEN 'browsing'  THEN 45
  END;
  IF v_live_days IS NULL THEN
    RAISE EXCEPTION 'Tell us how soon you need it.';
  END IF;

  -- Budgets arrive as whole numbers already (INTEGER arguments).
  IF (p_budget_min IS NOT NULL AND (p_budget_min < 0 OR p_budget_min > c_max_budget))
     OR (p_budget_max IS NOT NULL AND (p_budget_max <= 0 OR p_budget_max > c_max_budget)) THEN
    RAISE EXCEPTION 'That budget does not look right. Please check it.';
  END IF;
  IF p_budget_min IS NOT NULL AND p_budget_max IS NOT NULL AND p_budget_max < p_budget_min THEN
    RAISE EXCEPTION 'Your highest budget must be at least your lowest.';
  END IF;
  IF NOT v_open AND p_budget_max IS NULL THEN
    RAISE EXCEPTION 'Tell us your budget, or tick "open to offers".';
  END IF;

  v_name := public._buyer_request_clean(p_buyer_name, 100);
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Enter your name.';
  END IF;

  v_phone := public._buyer_request_phone(p_whatsapp_phone);
  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).';
  END IF;

  -- clean() leaves ' ' as the only whitespace, so [^ @] is the website's [^\s@].
  v_email := lower(nullif(public._buyer_request_clean(p_email, 254), ''));
  IF v_email IS NOT NULL AND v_email !~ '^[^ @]+@[^ @]+\.[^ @]{2,}$' THEN
    RAISE EXCEPTION 'That email address does not look right.';
  END IF;

  IF p_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'Please accept the terms and conditions to continue.';
  END IF;

  v_city   := nullif(public._buyer_request_clean(p_city, 80), '');
  v_source := coalesce(nullif(public._buyer_request_clean(p_source, 200), ''), 'app');
  v_query  := nullif(public._buyer_request_clean(p_search_query, 200), '');

  -- Only photos in our own bucket, in the order given, at most MAX_PHOTOS.
  SELECT coalesce(array_agg(u.url ORDER BY u.ord), '{}')
    INTO v_images
    FROM (
      SELECT x.url, x.ord
        FROM unnest(coalesce(p_image_urls, '{}'::TEXT[])) WITH ORDINALITY AS x(url, ord)
       WHERE x.url ~ '^https://[^/?#@]+/storage/v1/object/public/request-photos/'
         AND char_length(x.url) < 300
       ORDER BY x.ord
       LIMIT c_max_photos
    ) u;

  -- Requests for one number are serialised too, so the caps hold under races.
  PERFORM pg_advisory_xact_lock(hashtext('buyer_request_phone:' || v_phone));

  -- Cap live requests per number, and refuse the same ask twice.
  SELECT count(*), coalesce(bool_or(lower(r.title) = lower(v_title)), FALSE)
    INTO v_live_count, v_duplicate
    FROM public.buyer_requests r
   WHERE r.whatsapp_phone = v_phone
     AND r.status = ANY (c_live_statuses)
     AND r.expires_at > v_now;
  IF v_live_count >= c_max_open THEN
    RAISE EXCEPTION 'You already have % open requests. We are on them - you can add another once one is found or closed.', c_max_open;
  END IF;
  IF v_duplicate THEN
    RAISE EXCEPTION 'You already have an open request for this. We are looking for it.';
  END IF;

  -- expiryFor(): exactly liveDays x 24 hours after now.
  v_expires := v_now + v_live_days * interval '24 hours';

  FOR v_attempt IN 1..c_code_attempts LOOP
    v_code  := public._buyer_request_new_code();
    v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    BEGIN
      INSERT INTO public.buyer_requests (
        title, description, category, image_urls,
        budget_min, budget_max, open_to_offers,
        urgency, expires_at,
        buyer_name, whatsapp_phone, email, city,
        user_id, consent_at, spam_flags, source, search_query,
        board_approved_at, board_approved_by,
        public_code, manage_token
      ) VALUES (
        v_title, v_description, v_category, v_images,
        p_budget_min, p_budget_max, v_open,
        p_urgency, v_expires,
        v_name, v_phone, v_email, v_city,
        v_uid, v_now, '{}', v_source, v_query,
        v_now, 'auto',
        v_code, v_token
      )
      RETURNING public.buyer_requests.id INTO v_id;
    EXCEPTION
      WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
        IF v_constraint IN ('buyer_requests_public_code_key', 'buyer_requests_manage_token_key')
           AND v_attempt < c_code_attempts THEN
          CONTINUE;
        END IF;
        RAISE EXCEPTION 'Failed to save your request. Please try again.';
      WHEN check_violation THEN
        RAISE EXCEPTION 'Some of your details did not pass validation. Please review the form.';
    END;

    id          := v_id;
    public_code := v_code;
    expires_at  := v_expires;
    on_board    := TRUE;
    manage_token := v_token;
    RETURN NEXT;
    RETURN;
  END LOOP;

  RAISE EXCEPTION 'Could not save your request. Please try again.';
END;
$$;

REVOKE ALL ON FUNCTION public.create_buyer_request(
  TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT[], TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_buyer_request(
  TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT[], TEXT, TEXT)
  TO authenticated;

COMMENT ON FUNCTION public.create_buyer_request(
  TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT[], TEXT, TEXT) IS
  'App "Make a request" form. Same rules and messages as the website''s submitBuyerRequest; signed-in users only.';

-- ---------------------------------------------------
-- 3. my_buyer_request_count
-- ---------------------------------------------------
DROP FUNCTION IF EXISTS public.my_buyer_request_count();

CREATE FUNCTION public.my_buyer_request_count()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::INTEGER
    FROM public.buyer_requests r
   WHERE auth.uid() IS NOT NULL AND r.user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.my_buyer_request_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_buyer_request_count() TO authenticated;

COMMENT ON FUNCTION public.my_buyer_request_count() IS
  'How many buyer requests the caller has ever posted (any status). Picks "Make your first request" vs "Make a request" in the app.';

CREATE INDEX IF NOT EXISTS idx_buyer_requests_user_created
  ON public.buyer_requests (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';

-- =====================================================
-- Verify (SQL Editor):
--   SELECT proname, proacl FROM pg_proc
--    WHERE proname IN ('create_buyer_request', 'my_buyer_request_count');
--   -- authenticated=X, no anon
-- ROLLBACK:
--   DROP FUNCTION IF EXISTS public.create_buyer_request(
--     TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT[], TEXT, TEXT);
--   DROP FUNCTION IF EXISTS public.my_buyer_request_count();
--   DROP FUNCTION IF EXISTS public._buyer_request_new_code();
--   DROP FUNCTION IF EXISTS public._buyer_request_phone(TEXT);
--   DROP FUNCTION IF EXISTS public._buyer_request_clean(TEXT, INTEGER);
--   DROP INDEX IF EXISTS public.idx_buyer_requests_user_created;
-- =====================================================
