\set ON_ERROR_STOP 1
SET client_min_messages = notice;
-- helpers ------------------------------------------------------------
CREATE OR REPLACE FUNCTION t_err(q text, token text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION WHEN others THEN
    IF position(token IN SQLERRM) = 0 THEN RAISE EXCEPTION 'FAIL expected % got % for %', token, SQLERRM, q; END IF;
    RAISE NOTICE 'ok: % -> %', left(q,70), token; RETURN;
  END;
  RAISE EXCEPTION 'FAIL expected % but succeeded: %', token, q;
END $$;
CREATE OR REPLACE FUNCTION t_eq(a anyelement, b anyelement, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'FAIL %: got % expected %', label, a, b; END IF; RAISE NOTICE 'ok: %', label; END $$;
CREATE OR REPLACE FUNCTION t_items(prod uuid, qty int DEFAULT 1) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_array(jsonb_build_object('product_id', prod, 'quantity', qty)) $$;
CREATE OR REPLACE FUNCTION t_offer(o uuid) RETURNS platform_offers LANGUAGE sql AS $$ SELECT * FROM platform_offers WHERE id = o $$;
CREATE OR REPLACE FUNCTION t_ord(o uuid) RETURNS orders LANGUAGE sql AS $$ SELECT * FROM orders WHERE id = o $$;
-- claim as the website does (service role), one row back
CREATE OR REPLACE FUNCTION t_claim(k text, prod uuid, code text, email text, ttl int DEFAULT 600)
  RETURNS TABLE (offer_id uuid, total_discount numeric, reason text) LANGUAGE sql AS $$
  SELECT * FROM claim_platform_offer(k, t_items(prod), code, NULL, email, ttl) $$;
CREATE OR REPLACE FUNCTION t_holds(o uuid) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM platform_offer_usages WHERE offer_id = o AND order_id IS NULL AND hold_expires_at > now() $$;
-- an order row as the website's createOrder writes it
CREATE OR REPLACE FUNCTION t_web_order(prod uuid, email text, st text DEFAULT 'pending') RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO orders(seller_id,product_id,quantity,amount,status,buyer_email)
  SELECT store_id, id, 1, price, st, email FROM products WHERE id = prod
  RETURNING id $$;
-- the app's COD order (17 args), as in the platform-offers suite
CREATE OR REPLACE FUNCTION t_cod(prod uuid, email text) RETURNS uuid LANGUAGE sql AS $$
  SELECT c.id FROM create_buyer_cod_order(prod, (SELECT store_id FROM products WHERE id = prod), 1, 'B', email, '98', 'st', 'ktm', 'ktm',
    'home', 170, 'OC-'||gen_random_uuid(), NULL, NULL, NULL, NULL, NULL) c $$;
CREATE OR REPLACE FUNCTION public.lock_free_delivery_for_order(p_items_subtotal numeric, p_shipping_option text, p_shipping_fee numeric)
  RETURNS TABLE(campaign_id uuid, delivery_discount_amount numeric, payable_shipping_fee numeric)
  LANGUAGE sql AS $$ SELECT NULL::uuid, 0::numeric, p_shipping_fee WHERE false $$;

-- fixtures -----------------------------------------------------------
INSERT INTO profiles(id,name,store_username,seller_type,is_verified,thriftcoin) VALUES
 ('00000000-0000-0000-0000-00000000000a','Closet Seller','closet1',NULL,false,0);
INSERT INTO products(id,store_id,title,price,availability_count,accepts_offers,category) VALUES
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','Jacket',1000,50,false,'Clothing'),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','Coat',1000,50,false,'Clothing'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000a','Parka',1000,50,false,'Clothing'),
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-00000000000a','Scarf',1000,50,false,'Clothing');
-- every offer is guard-free so only the caps decide
-- U: auto 10%, ONE use, only on the Jacket (via max_uses the whole store)
-- B: auto Rs 100 off, budget Rs 150, Coat only via a stricter test below
INSERT INTO platform_offers(id,name,mode,code,discount_type,value,all_categories,only_existing_prices,status,max_uses,budget,per_user_limit) VALUES
 ('e0000000-0000-0000-0000-000000000001','One use','auto',NULL,'percent',10,true,false,'active',1,NULL,NULL);

-- ===== A. one use left: the first hold takes it =====
SET ROLE service_role;
SELECT t_eq((SELECT reason FROM t_claim('web-a', '10000000-0000-0000-0000-000000000001', NULL, 'a@x.com')), NULL::text, 'first website checkout holds the last use');
SELECT t_eq((SELECT total_discount FROM t_claim('web-a', '10000000-0000-0000-0000-000000000001', NULL, 'a@x.com')), 100::numeric, 'same hold key → same hold (Rs 100)');
SELECT t_eq((SELECT reason FROM t_claim('web-b', '10000000-0000-0000-0000-000000000001', NULL, 'b@x.com')), 'NONE'::text, 'second buyer at the same moment gets nothing');
RESET ROLE;
SELECT t_eq(t_holds('e0000000-0000-0000-0000-000000000001'), 1::bigint, 'one hold, not two');
SELECT t_eq((SELECT count(*) FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000001'))), 0::bigint, 'quote sees the hold: no offer to show');
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers() WHERE id='e0000000-0000-0000-0000-000000000001'), 0::bigint, 'live list hides a fully held offer');
SELECT t_eq((t_offer('e0000000-0000-0000-0000-000000000001')).use_count, 0, 'a hold is not a use yet');

-- the app can't take it either while it is held
CREATE TEMP TABLE app1 AS SELECT t_cod('10000000-0000-0000-0000-000000000002','app@x.com') AS id;
SELECT t_eq((t_ord((SELECT id FROM app1))).platform_offer_id, NULL::uuid, 'app order respects the website hold');

-- ===== B. the hold becomes the order =====
CREATE TEMP TABLE o1 AS SELECT t_web_order('10000000-0000-0000-0000-000000000001','a@x.com') AS id;
GRANT SELECT ON o1 TO service_role;
SET ROLE service_role;
SELECT t_eq(record_platform_offer_hold_usage('web-a','e0000000-0000-0000-0000-000000000001',(SELECT id FROM o1),NULL,'A@x.com',100), true, 'hold turns into the usage');
SELECT t_eq(record_platform_offer_hold_usage('web-a','e0000000-0000-0000-0000-000000000001',(SELECT id FROM o1),NULL,'A@x.com',100), true, 'idempotent per order');
RESET ROLE;
SELECT t_eq((t_offer('e0000000-0000-0000-0000-000000000001')).use_count, 1, 'counted once');
SELECT t_eq((t_offer('e0000000-0000-0000-0000-000000000001')).total_given, 100::numeric, 'Rs counted once');
SELECT t_eq((SELECT count(*) FROM platform_offer_usages WHERE offer_id='e0000000-0000-0000-0000-000000000001'), 1::bigint, 'the hold row is reused, no second row');
SELECT t_eq((SELECT hold_expires_at FROM platform_offer_usages WHERE order_id=(SELECT id FROM o1)), NULL::timestamptz, 'an attached hold no longer expires');
SELECT t_eq((t_ord((SELECT id FROM o1))).platform_offer_discount, 100::numeric, 'order columns filled');
SET ROLE service_role;
SELECT t_eq((SELECT reason FROM t_claim('web-c', '10000000-0000-0000-0000-000000000001', NULL, 'c@x.com')), 'NONE'::text, 'used up after the order');
RESET ROLE;

-- ===== C. cancel gives it back; then a new buyer can hold it =====
UPDATE orders SET status = 'cancelled' WHERE id = (SELECT id FROM o1);
SELECT t_eq((t_offer('e0000000-0000-0000-0000-000000000001')).use_count, 0, 'cancel gives the use back');
SET ROLE service_role;
SELECT t_eq((SELECT reason FROM t_claim('web-c', '10000000-0000-0000-0000-000000000001', NULL, 'c@x.com')), NULL::text, 'free again after the cancel');
-- ===== D. release (order creation failed) =====
SELECT t_eq(release_platform_offer_hold('web-c'), true, 'release a hold');
SELECT t_eq(release_platform_offer_hold('web-c'), false, 'release twice is harmless');
SELECT t_eq((SELECT reason FROM t_claim('web-d', '10000000-0000-0000-0000-000000000001', NULL, 'd@x.com')), NULL::text, 'released use can be held again');
RESET ROLE;

-- ===== E. expiry: an abandoned hold stops counting by itself =====
UPDATE platform_offer_usages SET hold_expires_at = now() - interval '1 minute' WHERE hold_key = 'web-d';
SELECT t_eq(t_holds('e0000000-0000-0000-0000-000000000001'), 0::bigint, 'expired hold no longer counts');
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers() WHERE id='e0000000-0000-0000-0000-000000000001'), 1::bigint, 'offer shows again after the hold expired');
SET ROLE service_role;
SELECT t_eq((SELECT reason FROM t_claim('web-e', '10000000-0000-0000-0000-000000000001', NULL, 'e@x.com')), NULL::text, 'next buyer holds it');
SELECT t_eq((SELECT reason FROM t_claim('web-d', '10000000-0000-0000-0000-000000000001', NULL, 'd@x.com')), 'NONE'::text, 'expired key re-claims from scratch (and finds it taken)');
-- a late eSewa payment on the expired hold still records (buyer already paid)
RESET ROLE;
CREATE TEMP TABLE o2 AS SELECT t_web_order('10000000-0000-0000-0000-000000000001','late@x.com') AS id;
GRANT SELECT ON o2 TO service_role;
SET ROLE service_role;
SELECT t_eq(record_platform_offer_hold_usage('web-gone','e0000000-0000-0000-0000-000000000001',(SELECT id FROM o2),NULL,'late@x.com',100), true, 'no hold left: falls back to 072 recording');
RESET ROLE;
SELECT t_eq((t_offer('e0000000-0000-0000-0000-000000000001')).use_count, 1, 'late paid order counted');

-- ===== F. a cancelled order frees its hold instead of using it =====
UPDATE platform_offers SET max_uses = 10 WHERE id = 'e0000000-0000-0000-0000-000000000001';
SET ROLE service_role;
SELECT t_eq((SELECT reason FROM t_claim('web-f', '10000000-0000-0000-0000-000000000003', NULL, 'f@x.com')), NULL::text, 'hold for an order about to be cancelled');
RESET ROLE;
CREATE TEMP TABLE o3 AS SELECT t_web_order('10000000-0000-0000-0000-000000000003','f@x.com','cancelled') AS id;
GRANT SELECT ON o3 TO service_role;
SET ROLE service_role;
SELECT t_eq(record_platform_offer_hold_usage('web-f','e0000000-0000-0000-0000-000000000001',(SELECT id FROM o3),NULL,'f@x.com',100), false, 'cancelled order does not use the offer');
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM platform_offer_usages WHERE hold_key='web-f'), 0::bigint, 'and its hold is gone');

-- ===== G. budget counts held rupees =====
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,only_existing_prices,status,budget) VALUES
 ('e0000000-0000-0000-0000-000000000002','Budget 150','auto','fixed',100,true,false,'active',150);
UPDATE platform_offers SET status = 'paused' WHERE id = 'e0000000-0000-0000-0000-000000000001';
SET ROLE service_role;
SELECT t_eq((SELECT offer_id FROM t_claim('web-g1', '10000000-0000-0000-0000-000000000004', NULL, 'g1@x.com', 999999)), 'e0000000-0000-0000-0000-000000000002'::uuid, 'budget: first Rs 100 held');
SELECT t_eq((SELECT reason FROM t_claim('web-g2', '10000000-0000-0000-0000-000000000004', NULL, 'g2@x.com')), 'NONE'::text, 'budget: Rs 100 more would pass Rs 150');
RESET ROLE;

-- ===== H. per-buyer limit: a code offer, once per buyer =====
INSERT INTO platform_offers(id,name,mode,code,discount_type,value,all_categories,only_existing_prices,status,per_user_limit) VALUES
 ('e0000000-0000-0000-0000-000000000003','Once each','code','ONCEEACH','fixed',50,true,false,'active',1);
SET ROLE service_role;
SELECT t_eq((SELECT reason FROM t_claim('web-h1', '10000000-0000-0000-0000-000000000004', 'onceeach', 'h@x.com')), NULL::text, 'code offer held');
SELECT t_eq((SELECT reason FROM t_claim('web-h2', '10000000-0000-0000-0000-000000000004', 'ONCEEACH', 'H@x.com')), NULL::text, 'same buyer starting over replaces the old hold');
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM platform_offer_usages WHERE offer_id='e0000000-0000-0000-0000-000000000003' AND order_id IS NULL), 1::bigint, 'only the newest hold remains');
SELECT t_eq(validate_platform_offer_code('ONCEEACH', t_items('10000000-0000-0000-0000-000000000004'), 'h@x.com')->>'reason', 'ALREADY_USED'::text, 'their live hold counts for "once per buyer" elsewhere');
SELECT t_eq((validate_platform_offer_code('ONCEEACH', t_items('10000000-0000-0000-0000-000000000004'), 'other@x.com')->>'valid')::boolean, true, 'another buyer can still use it');
CREATE TEMP TABLE o4 AS SELECT t_web_order('10000000-0000-0000-0000-000000000004','h@x.com') AS id;
GRANT SELECT ON o4 TO service_role;
SET ROLE service_role;
SELECT t_eq(record_platform_offer_hold_usage('web-h2','e0000000-0000-0000-0000-000000000003',(SELECT id FROM o4),NULL,'h@x.com',50), true, 'code hold becomes the order');
SELECT t_eq((SELECT reason FROM t_claim('web-h3', '10000000-0000-0000-0000-000000000004', 'ONCEEACH', 'h@x.com')), 'ALREADY_USED'::text, 'after the order: already used');
SELECT t_eq((SELECT reason FROM t_claim('web-h4', '10000000-0000-0000-0000-000000000004', 'NOPE1234', 'h@x.com')), 'NOT_FOUND'::text, 'unknown code');
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM platform_offer_usages WHERE order_id=(SELECT id FROM o4)), 1::bigint, 'the order kept its usage when the buyer started over');

-- ===== I. guards + access =====
SET ROLE service_role;
SELECT t_err($$SELECT * FROM claim_platform_offer('  ', '[]'::jsonb, NULL, NULL, 'x@x.com', 60)$$, 'hold key required');
RESET ROLE;
SET ROLE authenticated;
SELECT t_err($$SELECT * FROM claim_platform_offer('k', '[]'::jsonb, NULL, NULL, 'x', 60)$$, 'permission denied');
SELECT t_err($$SELECT release_platform_offer_hold('k')$$, 'permission denied');
SELECT t_err($$SELECT record_platform_offer_hold_usage('k', gen_random_uuid(), gen_random_uuid(), NULL, 'x', 1)$$, 'permission denied');
RESET ROLE;
SET ROLE anon;
SELECT t_err($$SELECT * FROM claim_platform_offer('k', '[]'::jsonb, NULL, NULL, 'x', 60)$$, 'permission denied');
RESET ROLE;
SELECT t_err($$INSERT INTO platform_offer_usages(offer_id, discount_amount) VALUES ('e0000000-0000-0000-0000-000000000002', 1)$$, 'platform_offer_usages_hold_shape');
SELECT t_eq((SELECT hold_expires_at BETWEEN now() + interval '1 hour 59 minutes' AND now() + interval '2 hours 1 minute' FROM platform_offer_usages WHERE hold_key='web-g1'), true, 'a 999999-second hold is clamped to 2 hours');

-- ===== J. re-apply keeps holds and leaves one function of each =====
SET client_min_messages = warning;
\ir :mig
SET client_min_messages = notice;
SELECT t_eq(t_holds('e0000000-0000-0000-0000-000000000002'), 1::bigint, 're-apply keeps live holds');
SELECT t_eq((SELECT count(*) FROM pg_proc WHERE proname='record_platform_offer_usage'), 1::bigint, 'exactly one record_platform_offer_usage');
SELECT t_eq((SELECT count(*) FROM pg_proc WHERE proname='claim_platform_offer'), 1::bigint, 'exactly one claim_platform_offer');
SELECT 'ALL TESTS PASSED' AS result;
