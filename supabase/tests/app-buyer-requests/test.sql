\set ON_ERROR_STOP 1
SET client_min_messages = notice;
-- helpers ------------------------------------------------------------
CREATE OR REPLACE FUNCTION t_eq(a anyelement, b anyelement, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'FAIL %: got % expected %', label, a, b; END IF; RAISE NOTICE 'ok: %', label; END $$;
-- q must fail with exactly this message
CREATE OR REPLACE FUNCTION t_err(q text, msg text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION WHEN others THEN
    IF SQLERRM <> msg THEN RAISE EXCEPTION 'FAIL expected "%" got "%" for %', msg, SQLERRM, q; END IF;
    RAISE NOTICE 'ok: % -> %', left(q, 70), msg; RETURN;
  END;
  RAISE EXCEPTION 'FAIL expected "%" but succeeded: %', msg, q;
END $$;
-- q must be refused for lack of privilege (42501)
CREATE OR REPLACE FUNCTION t_denied(q text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION
    WHEN insufficient_privilege THEN RAISE NOTICE 'ok: % denied for %', left(q, 60), current_user; RETURN;
    WHEN others THEN RAISE EXCEPTION 'FAIL expected permission denied, got "%" for %', SQLERRM, q;
  END;
  RAISE EXCEPTION 'FAIL % was allowed for %', q, current_user;
END $$;
CREATE OR REPLACE FUNCTION t_as(u uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('test.uid', coalesce(u::text, ''), false) $$;
CREATE OR REPLACE FUNCTION u(i int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid $$;
-- The app's call, with good defaults; o overrides any field (JSON null = SQL NULL).
CREATE OR REPLACE FUNCTION cbr(o jsonb DEFAULT '{}')
RETURNS TABLE (id uuid, public_code text, expires_at timestamptz, on_board boolean, manage_token text) LANGUAGE plpgsql AS $$
DECLARE d jsonb := '{"title":"Black denim jacket","description":"Size M, dark wash, good condition","category":"Clothing",
  "urgency":"week","budget_min":1000,"budget_max":3000,"open":false,"name":"Sita Sharma","phone":"9812345678","consent":true}'::jsonb || o;
BEGIN
  RETURN QUERY SELECT * FROM public.create_buyer_request(
    d->>'title', d->>'description', d->>'category', d->>'urgency',
    (d->>'budget_min')::int, (d->>'budget_max')::int, (d->>'open')::boolean,
    d->>'name', d->>'phone', (d->>'consent')::boolean,
    d->>'email', d->>'city', ARRAY(SELECT jsonb_array_elements_text(d->'images')), d->>'query', d->>'source');
END $$;
-- Lookups that ignore the table's closed grants, so they work under any role.
CREATE OR REPLACE FUNCTION rq(code text) RETURNS buyer_requests LANGUAGE sql SECURITY DEFINER AS $$ SELECT * FROM buyer_requests WHERE public_code = code $$;
CREATE OR REPLACE FUNCTION rq_id(rid uuid) RETURNS buyer_requests LANGUAGE sql SECURITY DEFINER AS $$ SELECT * FROM buyer_requests WHERE id = rid $$;
CREATE OR REPLACE FUNCTION n_phone(p text) RETURNS bigint LANGUAGE sql SECURITY DEFINER AS $$ SELECT count(*) FROM buyer_requests WHERE whatsapp_phone = p $$;
CREATE OR REPLACE FUNCTION n_all() RETURNS bigint LANGUAGE sql SECURITY DEFINER AS $$ SELECT count(*) FROM buyer_requests $$;
-- Push a user's requests back two hours (out of the burst window).
CREATE OR REPLACE FUNCTION age_user(uid uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE buyer_requests SET created_at = created_at - interval '2 hours' WHERE user_id = uid $$;
CREATE OR REPLACE FUNCTION set_status(rid uuid, s text) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE buyer_requests SET status = s WHERE id = rid $$;
CREATE OR REPLACE FUNCTION expire_now(rid uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE buyer_requests SET expires_at = now() - interval '1 minute' WHERE id = rid $$;

-- fixtures -----------------------------------------------------------
SET client_min_messages = warning;
INSERT INTO auth.users (id) SELECT u(i) FROM generate_series(1, 12) i ON CONFLICT DO NOTHING;
TRUNCATE buyer_requests CASCADE;
DROP TABLE IF EXISTS c_main, c_exp, c_x, c_cap;
SET client_min_messages = notice;

-- ===== A. shape, privileges, sign-in =====
SELECT t_eq((SELECT pg_get_function_result('public.create_buyer_request'::regproc)),
  'TABLE(id uuid, public_code text, expires_at timestamp with time zone, on_board boolean, manage_token text)', 'returns id, public_code, expires_at, on_board, manage_token');
SELECT t_eq((SELECT pg_get_function_arguments('public.create_buyer_request'::regproc)),
  'p_title text, p_description text, p_category text, p_urgency text, p_budget_min integer, p_budget_max integer, p_open_to_offers boolean, p_buyer_name text, p_whatsapp_phone text, p_consent boolean, p_email text DEFAULT NULL::text, p_city text DEFAULT NULL::text, p_image_urls text[] DEFAULT ''{}''::text[], p_search_query text DEFAULT NULL::text, p_source text DEFAULT NULL::text',
  'argument names, types and defaults match the contract');
SELECT t_eq((SELECT pg_get_function_result('public.my_buyer_request_count'::regproc)), 'integer', 'my_buyer_request_count returns integer');
SELECT t_eq((SELECT count(*) FROM pg_proc WHERE proname IN ('create_buyer_request', 'my_buyer_request_count')), 2::bigint, 'one overload of each');
SELECT t_eq((SELECT bool_and(prosecdef AND proconfig @> ARRAY['search_path=public']) FROM pg_proc
              WHERE proname IN ('create_buyer_request', 'my_buyer_request_count')), true, 'both SECURITY DEFINER with search_path = public');
SELECT t_eq(has_function_privilege('anon', 'public.create_buyer_request(text,text,text,text,integer,integer,boolean,text,text,boolean,text,text,text[],text,text)', 'EXECUTE'), false, 'anon cannot execute create_buyer_request');
SELECT t_eq(has_function_privilege('anon', 'public.my_buyer_request_count()', 'EXECUTE'), false, 'anon cannot execute my_buyer_request_count');
SELECT t_eq(has_function_privilege('authenticated', 'public.create_buyer_request(text,text,text,text,integer,integer,boolean,text,text,boolean,text,text,text[],text,text)', 'EXECUTE'), true, 'authenticated can execute create_buyer_request');
SELECT t_eq(has_function_privilege('authenticated', 'public.my_buyer_request_count()', 'EXECUTE'), true, 'authenticated can execute my_buyer_request_count');

SET ROLE anon;
SELECT t_as(NULL);
SELECT t_denied($q$SELECT * FROM cbr()$q$);
SELECT t_denied($q$SELECT my_buyer_request_count()$q$);
SET ROLE authenticated;
SELECT t_denied($q$SELECT _buyer_request_clean('x', 1)$q$);
SELECT t_denied($q$SELECT _buyer_request_phone('9812345678')$q$);
SELECT t_denied($q$SELECT _buyer_request_new_code()$q$);
SELECT t_denied($q$SELECT * FROM buyer_requests$q$);
SELECT t_err($q$SELECT * FROM cbr()$q$, 'Please sign in to post a request.');
SELECT t_eq(my_buyer_request_count(), 0, 'signed-out count is 0');
SELECT t_eq(n_all(), 0::bigint, 'nothing saved so far');

-- ===== B. validation: the website's messages, in the website's order =====
SELECT t_as(u(1));
-- title
SELECT t_err($q$SELECT * FROM cbr('{"title":null}')$q$, 'Tell us what you are looking for.');
SELECT t_err($q$SELECT * FROM cbr('{"title":"  ab  "}')$q$, 'Tell us what you are looking for.');
SELECT t_err($q$SELECT * FROM cbr('{"title":"\t\n a   "}')$q$, 'Tell us what you are looking for.');
-- description
SELECT t_err($q$SELECT * FROM cbr('{"description":null}')$q$, 'Add a little more detail (at least 10 characters).');
SELECT t_err($q$SELECT * FROM cbr('{"description":"too short"}')$q$, 'Add a little more detail (at least 10 characters).');
SELECT t_err($q$SELECT * FROM cbr('{"description":"too  \n\t short"}')$q$, 'Add a little more detail (at least 10 characters).');
-- category
SELECT t_err($q$SELECT * FROM cbr('{"category":null}')$q$, 'Choose a category.');
SELECT t_err($q$SELECT * FROM cbr('{"category":"   "}')$q$, 'Choose a category.');
SELECT t_err($q$SELECT * FROM cbr('{"category":"Spaceships"}')$q$, 'Choose a category.');
SELECT t_err($q$SELECT * FROM cbr('{"category":"Accessories"}')$q$, 'Choose a category.');  -- retired by 014
-- urgency
SELECT t_err($q$SELECT * FROM cbr('{"urgency":null}')$q$, 'Tell us how soon you need it.');
SELECT t_err($q$SELECT * FROM cbr('{"urgency":"soon"}')$q$, 'Tell us how soon you need it.');
SELECT t_err($q$SELECT * FROM cbr('{"urgency":"ASAP"}')$q$, 'Tell us how soon you need it.');
SELECT t_err($q$SELECT * FROM cbr('{"urgency":" week"}')$q$, 'Tell us how soon you need it.');
-- budget
SELECT t_err($q$SELECT * FROM cbr('{"budget_min":-1}')$q$, 'That budget does not look right. Please check it.');
SELECT t_err($q$SELECT * FROM cbr('{"budget_min":10000001,"budget_max":null,"open":true}')$q$, 'That budget does not look right. Please check it.');
SELECT t_err($q$SELECT * FROM cbr('{"budget_max":0}')$q$, 'That budget does not look right. Please check it.');
SELECT t_err($q$SELECT * FROM cbr('{"budget_max":10000001}')$q$, 'That budget does not look right. Please check it.');
SELECT t_err($q$SELECT * FROM cbr('{"budget_min":3000,"budget_max":1000}')$q$, 'Your highest budget must be at least your lowest.');
SELECT t_err($q$SELECT * FROM cbr('{"budget_min":3000,"budget_max":1000,"open":true}')$q$, 'Your highest budget must be at least your lowest.');
SELECT t_err($q$SELECT * FROM cbr('{"budget_min":500,"budget_max":null}')$q$, 'Tell us your budget, or tick "open to offers".');
SELECT t_err($q$SELECT * FROM cbr('{"budget_min":null,"budget_max":null,"open":null}')$q$, 'Tell us your budget, or tick "open to offers".');
-- name
SELECT t_err($q$SELECT * FROM cbr('{"name":null}')$q$, 'Enter your name.');
SELECT t_err($q$SELECT * FROM cbr('{"name":"  S \n "}')$q$, 'Enter your name.');
-- WhatsApp number
SELECT t_err($q$SELECT * FROM cbr('{"phone":null}')$q$, 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).');
SELECT t_err($q$SELECT * FROM cbr('{"phone":"12345"}')$q$, 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).');
SELECT t_err($q$SELECT * FROM cbr('{"phone":"9512345678"}')$q$, 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).');
SELECT t_err($q$SELECT * FROM cbr('{"phone":"98123456789"}')$q$, 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).');
SELECT t_err($q$SELECT * FROM cbr('{"phone":"९८१२३४५६७८"}')$q$, 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).');
-- email (optional, but checked when given)
SELECT t_err($q$SELECT * FROM cbr('{"email":"not-an-email"}')$q$, 'That email address does not look right.');
SELECT t_err($q$SELECT * FROM cbr('{"email":"a@b.c"}')$q$, 'That email address does not look right.');
SELECT t_err($q$SELECT * FROM cbr('{"email":"sita sharma@mail.com"}')$q$, 'That email address does not look right.');
SELECT t_err($q$SELECT * FROM cbr('{"email":"a@@b.com"}')$q$, 'That email address does not look right.');
-- consent
SELECT t_err($q$SELECT * FROM cbr('{"consent":false}')$q$, 'Please accept the terms and conditions to continue.');
SELECT t_err($q$SELECT * FROM cbr('{"consent":null}')$q$, 'Please accept the terms and conditions to continue.');
-- first failing rule wins, as on the website
SELECT t_err($q$SELECT * FROM cbr('{"title":"x","budget_max":0,"consent":false}')$q$, 'Tell us what you are looking for.');
SELECT t_err($q$SELECT * FROM cbr('{"phone":"1","consent":false}')$q$, 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).');
SELECT t_eq(n_all(), 0::bigint, 'no failed attempt saved anything');
SELECT t_eq(my_buyer_request_count(), 0, 'failed attempts are not counted');

-- ===== C. a good request: cleaned, normalised, the website's columns =====
SELECT t_as(u(2));
CREATE TEMP TABLE c_main AS SELECT * FROM cbr($j${
  "title":"  Black denim\tjacket  ",
  "description":"Size M,\n\n dark   wash.\u0007 Good condition",
  "category":"clothing", "urgency":"asap", "budget_min":1000, "budget_max":3000,
  "name":"  Sita   Sharma ", "phone":"+977 981-111-1111", "email":"  Sita@Example.COM ", "city":" Kathmandu ",
  "query":"  denim   jacket ", "source":null,
  "images":["https://abc.supabase.co/storage/v1/object/public/request-photos/u/1.jpg",
            "http://abc.supabase.co/storage/v1/object/public/request-photos/u/plain-http.jpg",
            "https://evil.com/x/storage/v1/object/public/request-photos/u/2.jpg",
            "https://abc.supabase.co/storage/v1/object/public/product-images/u/3.jpg",
            "https://abc.supabase.co/storage/v1/object/public/request-photos/u/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg",
            "https://abc.supabase.co/storage/v1/object/public/request-photos/u/4.jpg",
            "https://abc.supabase.co/storage/v1/object/public/request-photos/u/5.jpg",
            "https://abc.supabase.co/storage/v1/object/public/request-photos/u/6.jpg"]
}$j$);
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM c_main), 1::bigint, 'one row returned');
SELECT t_eq((SELECT on_board FROM c_main), true, 'on_board is true');
SELECT t_eq((SELECT manage_token = (rq(public_code)).manage_token FROM c_main), true, 'returns the row''s manage_token');
SELECT t_eq((SELECT public_code ~ '^REQ-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' FROM c_main), true, 'public_code is REQ- + 6 safe characters');
SELECT t_eq((SELECT (rq(public_code)).id FROM c_main), (SELECT id FROM c_main), 'returned id is the saved row');
SELECT t_eq((SELECT (rq(public_code)).expires_at FROM c_main), (SELECT expires_at FROM c_main), 'returned expires_at is the saved one');
CREATE TEMP TABLE c_x AS SELECT (rq(public_code)).* FROM c_main;
SELECT t_eq((SELECT title FROM c_x), 'Black denim jacket', 'title: whitespace collapsed + trimmed');
SELECT t_eq((SELECT description FROM c_x), 'Size M, dark wash. Good condition', 'description: control chars + newlines cleaned');
SELECT t_eq((SELECT category FROM c_x), 'Clothing', 'category stored with its canonical name');
SELECT t_eq((SELECT urgency FROM c_x), 'asap', 'urgency stored');
SELECT t_eq((SELECT expires_at - created_at FROM c_x), interval '168 hours', 'asap: live 7 days');
SELECT t_eq((SELECT (budget_min, budget_max, open_to_offers)::text FROM c_x), '(1000,3000,f)', 'budget stored');
SELECT t_eq((SELECT buyer_name FROM c_x), 'Sita Sharma', 'name cleaned');
SELECT t_eq((SELECT whatsapp_phone FROM c_x), '+9779811111111', 'WhatsApp normalised to +977');
SELECT t_eq((SELECT email FROM c_x), 'sita@example.com', 'email trimmed + lower-cased');
SELECT t_eq((SELECT city FROM c_x), 'Kathmandu', 'city trimmed');
SELECT t_eq((SELECT search_query FROM c_x), 'denim jacket', 'search_query cleaned');
SELECT t_eq((SELECT source FROM c_x), 'app', 'source defaults to app');
SELECT t_eq((SELECT image_urls FROM c_x), ARRAY[
  'https://abc.supabase.co/storage/v1/object/public/request-photos/u/1.jpg',
  'https://abc.supabase.co/storage/v1/object/public/request-photos/u/4.jpg',
  'https://abc.supabase.co/storage/v1/object/public/request-photos/u/5.jpg'],
  'photos: only https request-photos URLs under 300 chars, in order, at most 3');
SELECT t_eq((SELECT user_id FROM c_x), u(2), 'user_id is the caller');
SELECT t_eq((SELECT consent_at FROM c_x), (SELECT created_at FROM c_x), 'consent_at is now');
SELECT t_eq((SELECT spam_flags FROM c_x), '{}'::text[], 'spam_flags empty');
SELECT t_eq((SELECT (board_approved_at = created_at, board_approved_by)::text FROM c_x), '(t,auto)', 'straight onto the board (auto)');
SELECT t_eq((SELECT status FROM c_x), 'open', 'status open');
SELECT t_eq((SELECT attributes FROM c_x), '{}'::jsonb, 'attributes left at default');
SELECT t_eq((SELECT manage_token ~ '^[0-9a-f]{64}$' FROM c_x), true, 'manage_token is 64 url-safe characters');
SELECT t_eq((SELECT (renew_count, reminder_sent_at, anonymised_at, closed_at, sellers_notified_at)::text FROM c_x), '(0,,,,)', 'lifecycle columns untouched');
SET ROLE authenticated;
SELECT t_eq(my_buyer_request_count(), 1, 'my count: 1 after posting');
SELECT t_as(u(3));
SELECT t_eq(my_buyer_request_count(), 0, 'another user still has 0');

-- ===== D. expiry per urgency, open to offers, burst limit =====
CREATE TEMP TABLE c_exp AS
  SELECT 'week' AS urg, (SELECT id FROM cbr('{"urgency":"week","phone":"9830000001"}')) AS rid
  UNION ALL SELECT 'two_weeks', (SELECT id FROM cbr('{"urgency":"two_weeks","phone":"9830000002"}'))
  UNION ALL SELECT 'month', (SELECT id FROM cbr('{"urgency":"month","phone":"9830000003"}'))
  UNION ALL SELECT 'browsing', (SELECT id FROM cbr('{"urgency":"browsing","phone":"9830000004","budget_min":null,"budget_max":null,"open":true}'));
SELECT t_eq((SELECT (rq_id(rid)).expires_at - (rq_id(rid)).created_at FROM c_exp WHERE urg = 'week'), interval '336 hours', 'week: live 14 days');
SELECT t_eq((SELECT (rq_id(rid)).expires_at - (rq_id(rid)).created_at FROM c_exp WHERE urg = 'two_weeks'), interval '504 hours', 'two_weeks: live 21 days');
SELECT t_eq((SELECT (rq_id(rid)).expires_at - (rq_id(rid)).created_at FROM c_exp WHERE urg = 'month'), interval '720 hours', 'month: live 30 days');
SELECT t_eq((SELECT (rq_id(rid)).expires_at - (rq_id(rid)).created_at FROM c_exp WHERE urg = 'browsing'), interval '1080 hours', 'browsing: live 45 days');
SELECT t_eq((SELECT ((rq_id(rid)).budget_min, (rq_id(rid)).budget_max, (rq_id(rid)).open_to_offers)::text FROM c_exp WHERE urg = 'browsing'),
  '(,,t)', 'open to offers with no budget is fine');
-- 5th in the hour: open to offers with only a minimum, at the edges of MAX_BUDGET
SELECT t_eq((SELECT (rq_id(id)).budget_min FROM cbr('{"phone":"9830000005","budget_min":0,"budget_max":10000000}')), 0, 'budget 0 to MAX_BUDGET accepted (5th this hour)');
SELECT t_eq(my_buyer_request_count(), 5, 'my count: 5');
SELECT t_err($q$SELECT * FROM cbr('{"phone":"9830000006"}')$q$, 'You have posted a lot of requests in the last hour. Please try again later.');
SELECT t_err($q$SELECT * FROM cbr('{"title":"x"}')$q$, 'You have posted a lot of requests in the last hour. Please try again later.');
SELECT t_as(u(8));
SELECT t_eq((SELECT on_board FROM cbr('{"phone":"9830000007","budget_min":500,"budget_max":null,"open":true}')), true, 'burst limit is per user: someone else can post');
SELECT t_as(u(3));
SELECT age_user(u(3));
SELECT t_eq((SELECT on_board FROM cbr('{"phone":"9830000006"}')), true, 'posts older than an hour leave the burst window');
SELECT t_eq(my_buyer_request_count(), 6, 'my count includes older posts');

-- ===== E. caps per WhatsApp number =====
-- Every spelling of one number is the same buyer; the cap is per number, not per user.
SELECT t_as(u(4));
CREATE TEMP TABLE c_cap AS
  SELECT 1 AS n, (SELECT id FROM cbr('{"title":"Item one","phone":"9840000040"}')) AS rid
  UNION ALL SELECT 2, (SELECT id FROM cbr('{"title":"Item two","phone":"+977 984-000-0040"}'))
  UNION ALL SELECT 3, (SELECT id FROM cbr('{"title":"Item three","phone":"09840000040"}'));
SELECT t_eq(n_phone('+9779840000040'), 3::bigint, 'three spellings saved as one number');
SELECT t_err($q$SELECT * FROM cbr('{"title":"Item four","phone":"977-9840000040"}')$q$,
  'You already have 3 open requests. We are on them - you can add another once one is found or closed.');
SELECT t_as(u(6));
SELECT t_err($q$SELECT * FROM cbr('{"title":"Item four","phone":"9840000040"}')$q$,
  'You already have 3 open requests. We are on them - you can add another once one is found or closed.');
-- closed and expired requests don't count
SELECT set_status((SELECT rid FROM c_cap WHERE n = 1), 'closed');
SELECT t_eq((SELECT on_board FROM cbr('{"title":"Item four","phone":"9840000040"}')), true, 'a closed request frees a slot');
SELECT expire_now((SELECT rid FROM c_cap WHERE n = 2));
SELECT t_eq((SELECT on_board FROM cbr('{"title":"Item five","phone":"9840000040"}')), true, 'an expired request frees a slot');
-- matched still counts as live (LIVE_STATUSES); fulfilled doesn't
SELECT set_status((SELECT rid FROM c_cap WHERE n = 3), 'matched');
SELECT t_err($q$SELECT * FROM cbr('{"title":"Item six","phone":"9840000040"}')$q$,
  'You already have 3 open requests. We are on them - you can add another once one is found or closed.');
SELECT set_status((SELECT rid FROM c_cap WHERE n = 3), 'fulfilled');
SELECT t_eq((SELECT on_board FROM cbr('{"title":"Item six","phone":"9840000040"}')), true, 'a fulfilled request frees a slot');
-- the same ask twice (case and spacing ignored) on one number
SELECT t_as(u(5));
SELECT t_eq((SELECT on_board FROM cbr('{"title":"Red silk saree","phone":"9850000050"}')), true, 'first saree request');
SELECT t_err($q$SELECT * FROM cbr('{"title":"  RED   silk SAREE ","phone":"+9779850000050"}')$q$,
  'You already have an open request for this. We are looking for it.');
SELECT t_eq((SELECT on_board FROM cbr('{"title":"Red silk saree","phone":"9850000051"}')), true, 'same title on another number is fine');
RESET ROLE;
UPDATE buyer_requests SET status = 'closed' WHERE whatsapp_phone = '+9779850000050';
SET ROLE authenticated;
SELECT t_eq((SELECT on_board FROM cbr('{"title":"Red silk saree","phone":"9850000050"}')), true, 'same title again once the old one is closed');
-- the number cap is checked before the duplicate, as on the website
SELECT t_as(u(9));
SELECT t_err($q$SELECT * FROM cbr('{"title":"Item six","phone":"9840000040"}')$q$,
  'You already have 3 open requests. We are on them - you can add another once one is found or closed.');

-- ===== F. photos: NULL list and NULL entries =====
SELECT t_as(u(10));
SELECT t_eq((SELECT (rq_id(id)).image_urls FROM create_buyer_request('Blue kurta', 'Cotton, size L please', 'Clothing', 'month',
  NULL, 2000, false, 'Ram', '9860000060', true)), '{}'::text[], 'no photos argument: empty list');
SELECT t_eq((SELECT (rq_id(id)).image_urls FROM create_buyer_request('Green kurta', 'Cotton, size L please', 'Clothing', 'month',
  NULL, 2000, false, 'Ram', '9860000061', true, NULL, NULL, NULL)), '{}'::text[], 'NULL photos: empty list');
SELECT t_eq((SELECT (rq_id(id)).image_urls FROM create_buyer_request('Red kurta', 'Cotton, size L please', 'Clothing', 'month',
  NULL, 2000, false, 'Ram', '9860000062', true, NULL, NULL,
  ARRAY[NULL, 'https://x.supabase.co/storage/v1/object/public/request-photos/a.png'])),
  ARRAY['https://x.supabase.co/storage/v1/object/public/request-photos/a.png'], 'NULL entries dropped');
SELECT t_eq((SELECT ((rq_id(id)).email, (rq_id(id)).city, (rq_id(id)).search_query, (rq_id(id)).source)::text
  FROM cbr('{"phone":"9860000063","email":"   ","city":"  ","query":" ","source":"app_explore_empty"}')),
  '(,,,app_explore_empty)', 'blank optional fields stored as NULL; source kept');

-- ===== G. codes and tokens =====
RESET ROLE;
SELECT t_eq((SELECT count(DISTINCT c) FILTER (WHERE c ~ '^REQ-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$')
               FROM (SELECT _buyer_request_new_code() AS c FROM generate_series(1, 500)) s), 500::bigint, '500 fresh codes: right format, all different');
SELECT t_eq((SELECT count(DISTINCT substr(c, 5, 1)) FROM (SELECT _buyer_request_new_code() AS c FROM generate_series(1, 2000)) s), 32::bigint,
  'all 32 letters of the alphabet turn up');
SELECT t_eq((SELECT count(*) = count(DISTINCT public_code) AND count(*) = count(DISTINCT manage_token) FROM buyer_requests), true, 'saved codes and tokens are unique');
SELECT t_eq((SELECT bool_and(manage_token ~ '^[0-9a-f]{64}$' AND public_code ~ '^REQ-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$') FROM buyer_requests), true, 'every saved code + token well formed');

-- A code that is already taken is retried with a new one (up to 5 tries).
CREATE SEQUENCE IF NOT EXISTS t_code_calls;
CREATE OR REPLACE FUNCTION public._buyer_request_new_code() RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  IF nextval('t_code_calls') <= 2 THEN RETURN (SELECT public_code FROM c_main); END IF;
  RETURN 'REQ-ZZZZZZ';
END $$;
GRANT USAGE ON SEQUENCE t_code_calls TO authenticated;
GRANT SELECT ON c_main TO authenticated;
SET ROLE authenticated;
SELECT t_as(u(11));
SELECT t_eq((SELECT public_code FROM cbr('{"phone":"9870000070"}')), 'REQ-ZZZZZZ', 'code collision: retried and saved with a new code');
SELECT t_eq(currval('t_code_calls'), 3::bigint, 'two collisions, third code used');
RESET ROLE;
CREATE OR REPLACE FUNCTION public._buyer_request_new_code() RETURNS text LANGUAGE plpgsql AS $$
BEGIN PERFORM nextval('t_code_calls'); RETURN (SELECT public_code FROM c_main); END $$;
SELECT setval('t_code_calls', 1, false);
SET ROLE authenticated;
SELECT t_err($q$SELECT * FROM cbr('{"phone":"9870000071"}')$q$, 'Failed to save your request. Please try again.');
SELECT t_eq((SELECT currval('t_code_calls')), 5::bigint, 'gives up after 5 tries');
SELECT t_eq(n_phone('+9779870000071'), 0::bigint, 'nothing saved after 5 collisions');

-- A row the table's own checks refuse gets the website's validation message.
RESET ROLE;
ALTER TABLE buyer_requests ADD CONSTRAINT t_no_nowhere CHECK (city IS DISTINCT FROM 'Nowhere');
SET ROLE authenticated;
SELECT t_err($q$SELECT * FROM cbr('{"phone":"9870000072","city":"Nowhere"}')$q$, 'Some of your details did not pass validation. Please review the form.');
RESET ROLE;
ALTER TABLE buyer_requests DROP CONSTRAINT t_no_nowhere;

-- ===== H. the website's clean() and normalizeNepaliPhone(), case by case =====
SELECT t_eq(_buyer_request_clean(E'\x01a\x7Fb', 10), 'a b', 'clean: control characters become spaces');
SELECT t_eq(_buyer_request_clean(E' a  　﻿ b ', 10), 'a b', 'clean: Unicode spaces collapse like JavaScript \s');
SELECT t_eq(_buyer_request_clean('ab cd', 3), 'ab ', 'clean: trims first, then cuts (like trim().slice())');
SELECT t_eq(char_length(_buyer_request_clean(repeat('x', 130), 120)), 120, 'clean: cut to max');
SELECT t_eq(_buyer_request_clean(NULL, 5), '', 'clean: NULL is empty');
SELECT t_eq(_buyer_request_phone('9812345678'), '+9779812345678', 'phone: 98…');
SELECT t_eq(_buyer_request_phone('9612345678'), '+9779612345678', 'phone: 96…');
SELECT t_eq(_buyer_request_phone('9712345678'), '+9779712345678', 'phone: 97…');
SELECT t_eq(_buyer_request_phone('+977 98-1234-5678'), '+9779812345678', 'phone: +977 with dashes');
SELECT t_eq(_buyer_request_phone('9779812345678'), '+9779812345678', 'phone: 977 prefix');
SELECT t_eq(_buyer_request_phone('0 98 1234 5678'), '+9779812345678', 'phone: leading 0');
SELECT t_eq(_buyer_request_phone('009779812345678'), NULL::text, 'phone: 00977 is refused, as on the website');
SELECT t_eq(_buyer_request_phone('9512345678'), NULL::text, 'phone: 95… refused');

-- ===== I. re-running 077 keeps data and grants =====
CREATE TEMP TABLE snap AS SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) AS h, count(*) AS n FROM buyer_requests t;
SET client_min_messages = warning;
\i :mig
SET client_min_messages = notice;
SELECT t_eq((SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) FROM buyer_requests t), (SELECT h FROM snap), 're-run: requests untouched');
SELECT t_eq((SELECT _buyer_request_new_code() ~ '^REQ-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$'), true, 're-run: real code generator back');
SELECT t_eq(has_function_privilege('anon', 'public.create_buyer_request(text,text,text,text,integer,integer,boolean,text,text,boolean,text,text,text[],text,text)', 'EXECUTE'), false, 're-run: anon still denied');
SELECT t_eq(has_function_privilege('authenticated', 'public.my_buyer_request_count()', 'EXECUTE'), true, 're-run: authenticated still allowed');
SELECT t_eq(has_function_privilege('authenticated', 'public._buyer_request_new_code()', 'EXECUTE'), false, 're-run: helpers still private');
SET ROLE authenticated;
SELECT t_as(u(2));
SELECT t_eq(my_buyer_request_count(), 1, 're-run: my count unchanged');
SELECT t_as(u(12));
SELECT t_eq((SELECT on_board FROM cbr('{"phone":"9880000080"}')), true, 're-run: posting still works');
RESET ROLE;
DROP SEQUENCE t_code_calls;

SELECT 'PASSED';
