\set ON_ERROR_STOP 1
-- helpers ------------------------------------------------------------
CREATE OR REPLACE FUNCTION t_as(u uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('test.uid', coalesce(u::text,''), false) $$;
CREATE OR REPLACE FUNCTION t_err(q text, token text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION WHEN others THEN
    IF SQLERRM <> token THEN RAISE EXCEPTION 'expected % got % for %', token, SQLERRM, q; END IF;
    RAISE NOTICE 'ok: % -> %', left(q,70), token; RETURN;
  END;
  RAISE EXCEPTION 'expected % but succeeded: %', token, q;
END $$;
CREATE OR REPLACE FUNCTION t_eq(a anyelement, b anyelement, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'FAIL %: got % expected %', label, a, b; END IF; RAISE NOTICE 'ok: %', label; END $$;
CREATE OR REPLACE FUNCTION t_cod(prod uuid, seller uuid, qty int, offer uuid, code text DEFAULT NULL) RETURNS uuid LANGUAGE sql AS $$
  SELECT id FROM create_buyer_cod_order(prod, seller, qty, 'B', 'b@x.com', '98', 'st', 'ktm', 'ktm', 'home', 170, 'OC-'||gen_random_uuid(), NULL, code, NULL, offer) $$;

-- fixtures -----------------------------------------------------------
INSERT INTO profiles(id,name,store_username,seller_type,is_verified,thriftcoin) VALUES
 ('00000000-0000-0000-0000-00000000000a','Closet Seller','closet1',NULL,false,0),
 ('00000000-0000-0000-0000-00000000000b','Store Seller','store1','store',true,0),
 ('00000000-0000-0000-0000-0000000000b1','Buyer One','buyer1',NULL,false,100000),
 ('00000000-0000-0000-0000-0000000000b2','Buyer Two','buyer2',NULL,false,0),
 ('00000000-0000-0000-0000-0000000000b3','Buyer Three','buyer3',NULL,false,0),
 ('00000000-0000-0000-0000-00000000000c','Unverified Store','store2','store',false,0);
INSERT INTO products(id,store_id,title,price,availability_count,accepts_offers) VALUES
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','Denim Jacket',100,1,true),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000b','Store Tee',1000,3,true),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000a','Fixed Hat',500,1,false),
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-00000000000c','Hidden Store Item',500,1,true),
 ('10000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-00000000000a','Odd Price',99,1,true),
 ('10000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-00000000000a','Pending Review',300,1,true);
UPDATE products SET verification_status='pending' WHERE id='10000000-0000-0000-0000-000000000006';

SET ROLE authenticated;

-- ===== A. making offers =====
SELECT t_as(NULL);
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000001', 90)$$, 'NOT_AUTHENTICATED');
SELECT t_as('00000000-0000-0000-0000-00000000000a');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000001', 90)$$, 'OWN_PRODUCT');
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000003', 400)$$, 'OFFERS_NOT_ALLOWED');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000004', 400)$$, 'PRODUCT_UNAVAILABLE');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000006', 200)$$, 'PRODUCT_UNAVAILABLE');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000001', 49)$$, 'OFFER_TOO_LOW');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000001', 100)$$, 'OFFER_TOO_HIGH');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000001', 90.5)$$, 'OFFER_INVALID_AMOUNT');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000005', 49)$$, 'OFFER_TOO_LOW'); -- ceil(49.5)=50
SELECT t_eq((SELECT (make_price_offer('10000000-0000-0000-0000-000000000005', 50)).status), 'pending_seller'::text, '50% of 99 rounds up to 50');
SELECT t_eq((SELECT (make_price_offer('10000000-0000-0000-0000-000000000001', 50)).status), 'pending_seller'::text, 'offer at exactly 50%');
SELECT t_err($$SELECT make_price_offer('10000000-0000-0000-0000-000000000001', 60)$$, 'OFFER_ALREADY_ACTIVE');
-- client can't write directly
SELECT t_err($$UPDATE price_offers SET current_amount = 1$$, 'permission denied for table price_offers');
SELECT t_err($$INSERT INTO price_offer_events(offer_id,actor,kind) VALUES (gen_random_uuid(),'buyer','offer')$$, 'permission denied for table price_offer_events');
-- internal helpers not callable
SELECT t_err($$SELECT _price_offer_notify('00000000-0000-0000-0000-00000000000a','x','spam','spam',gen_random_uuid(),gen_random_uuid())$$, 'permission denied for function _price_offer_notify');
SELECT t_err($$SELECT expire_price_offers()$$, 'permission denied for function expire_price_offers');
SELECT t_err($$SELECT settle_price_offer_payment(gen_random_uuid(), gen_random_uuid(), 1)$$, 'permission denied for function settle_price_offer_payment');

-- ===== B. full negotiation on closet jacket (offer 50 → counter 80 → counter 70 → accept) =====
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
SELECT make_price_offer('10000000-0000-0000-0000-000000000001', 60);  -- second buyer
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE ids AS SELECT id FROM price_offers WHERE buyer_id='00000000-0000-0000-0000-0000000000b1' AND product_id='10000000-0000-0000-0000-000000000001';
GRANT SELECT ON ids TO authenticated;
-- buyer can't act on seller's turn
SELECT t_err(format($$SELECT respond_price_offer_buyer(%L,'accept')$$,(SELECT id FROM ids)), 'NOT_YOUR_TURN');
-- other buyer can't see or touch it
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
SELECT t_eq((SELECT count(*) FROM price_offers WHERE id=(SELECT id FROM ids)), 0::bigint, 'RLS hides other buyer offers');
SELECT t_eq((SELECT get_price_offer((SELECT id FROM ids))), NULL::jsonb, 'thread hidden from other buyer');
SELECT t_err(format($$SELECT respond_price_offer_buyer(%L,'accept')$$,(SELECT id FROM ids)), 'NOT_YOUR_OFFER');
SELECT t_err(format($$SELECT respond_price_offer_seller(%L,'accept')$$,(SELECT id FROM ids)), 'NOT_YOUR_OFFER');
-- seller counters
SELECT t_as('00000000-0000-0000-0000-00000000000a');
SELECT t_eq((SELECT as_seller FROM count_price_offers_awaiting_me()), 3, 'seller badge counts 3 waiting');
SELECT t_err(format($$SELECT respond_price_offer_seller(%L,'counter',100)$$,(SELECT id FROM ids)), 'OFFER_TOO_HIGH');
SELECT t_eq((SELECT (respond_price_offer_seller((SELECT id FROM ids),'counter',80)).status), 'pending_buyer'::text, 'seller counter → buyer turn');
SELECT t_err(format($$SELECT respond_price_offer_seller(%L,'counter',85)$$,(SELECT id FROM ids)), 'NOT_YOUR_TURN');
-- buyer counters once
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
SELECT t_eq((SELECT (respond_price_offer_buyer((SELECT id FROM ids),'counter',70)).status), 'pending_seller'::text, 'buyer counter → seller turn');
-- seller may not counter again
SELECT t_as('00000000-0000-0000-0000-00000000000a');
SELECT t_err(format($$SELECT respond_price_offer_seller(%L,'counter',75)$$,(SELECT id FROM ids)), 'COUNTER_USED');
SELECT t_eq((SELECT (respond_price_offer_seller((SELECT id FROM ids),'accept')).accepted_amount), 70.00::numeric, 'seller accepts 70');
-- closet: other buyer's offer closed
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
SELECT t_eq((SELECT status||'/'||closed_reason FROM price_offers WHERE buyer_id='00000000-0000-0000-0000-0000000000b2' AND product_id='10000000-0000-0000-0000-000000000001'), 'closed/accepted_other_buyer', 'closet accept closes other buyer');
-- events timeline
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
SELECT t_eq((SELECT string_agg(e->>'kind', ',') FROM jsonb_array_elements(get_price_offer((SELECT id FROM ids))->'events') e), 'offer,counter,counter,accept', 'timeline');
SELECT t_eq((SELECT get_my_price_offer_for_product('10000000-0000-0000-0000-000000000001')->>'status'), 'accepted', 'PDP sees accepted deal');

-- ===== C. checkout with the deal =====
SELECT t_eq((SELECT (get_price_offer_for_checkout((SELECT id FROM ids),'10000000-0000-0000-0000-000000000001'))->>'unit_price'), '70.00', 'checkout preview price 70');
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',2,%L)$$,(SELECT id FROM ids)), 'PRODUCT_UNAVAILABLE'); -- stock 1 < 2
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',1,%L,'CODE10')$$,(SELECT id FROM ids)), 'OFFER_CODE_NOT_ALLOWED');
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b',1,%L)$$,(SELECT id FROM ids)), 'SELLER_MISMATCH');
-- someone else can't use it
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',1,%L)$$,(SELECT id FROM ids)), 'NOT_YOUR_OFFER');
SELECT t_as(NULL);
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',1,%L)$$,(SELECT id FROM ids)), 'NOT_AUTHENTICATED');
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE ord AS SELECT t_cod('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',1,(SELECT id FROM ids)) AS id;
RESET ROLE;
SELECT t_eq((SELECT items_subtotal FROM orders WHERE id=(SELECT id FROM ord)), 70::numeric, 'order items_subtotal 70');
SELECT t_eq((SELECT amount FROM orders WHERE id=(SELECT id FROM ord)), 240::numeric, 'order amount 70+170');
SELECT t_eq((SELECT sellers_earning FROM orders WHERE id=(SELECT id FROM ord)), 66::numeric, 'seller earns 70 - round(3.5) = 66 (042 rounding)');
SELECT t_eq((SELECT price_offer_id FROM orders WHERE id=(SELECT id FROM ord)), (SELECT id FROM ids), 'order linked to offer');
SELECT t_eq((SELECT status FROM price_offers WHERE id=(SELECT id FROM ids)), 'used'::text, 'offer used');
SELECT t_eq((SELECT used_order_id FROM price_offers WHERE id=(SELECT id FROM ids)), (SELECT id FROM ord), 'offer → order');
SELECT t_eq((SELECT availability_count FROM products WHERE id='10000000-0000-0000-0000-000000000001'), 0, 'stock 0');
SET ROLE authenticated;
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',1,%L)$$,(SELECT id FROM ids)), 'PRODUCT_UNAVAILABLE'); -- reuse blocked
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM notifications WHERE type='price_offer_purchased'), 1::bigint, 'seller told about purchase');

-- ===== D. store item: multiple accepted deals, stock, coin path, list price drop =====
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE s1 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000002', 800)).id;
GRANT SELECT ON s1 TO authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
CREATE TEMP TABLE s2 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000002', 700)).id;
GRANT SELECT ON s2 TO authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b3');
CREATE TEMP TABLE s3 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000002', 950)).id;
GRANT SELECT ON s3 TO authenticated;
SELECT t_as('00000000-0000-0000-0000-00000000000b');
SELECT respond_price_offer_seller((SELECT id FROM s1),'accept');
SELECT respond_price_offer_seller((SELECT id FROM s2),'accept');
SELECT t_eq((SELECT status FROM price_offers WHERE id=(SELECT id FROM s1)), 'accepted'::text, 'store: first deal stays accepted after second');
-- seller lowers price to 900 → pending 950 closes (price_dropped); accepted 800 stays
RESET ROLE;
UPDATE products SET price=900 WHERE id='10000000-0000-0000-0000-000000000002';
SELECT t_eq((SELECT status||'/'||closed_reason FROM price_offers WHERE id=(SELECT id FROM s3)), 'closed/price_dropped', 'price drop closes higher pending');
UPDATE products SET price=750 WHERE id='10000000-0000-0000-0000-000000000002';
SELECT t_eq((SELECT status FROM price_offers WHERE id=(SELECT id FROM s1)), 'accepted'::text, 'accepted deal survives price drop');
-- coin purchase by buyer1 at LEAST(800, 750) = 750
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE co AS SELECT id FROM create_buyer_coin_order('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000b',1,'B','b@x','98','s','c','d','home',170,'C-1',NULL,(SELECT id FROM s1));
RESET ROLE;
SELECT t_eq((SELECT items_subtotal FROM orders WHERE id=(SELECT id FROM co)), 750::numeric, 'coin order at lower list price');
SELECT t_eq((SELECT thriftcoin FROM profiles WHERE id='00000000-0000-0000-0000-0000000000b1'), 100000-920, 'coins deducted 750+170');
-- someone buys remaining stock at full price → buyer2's accepted deal closes on sold out
UPDATE products SET availability_count=1 WHERE id='10000000-0000-0000-0000-000000000002';
SELECT t_eq((SELECT status FROM price_offers WHERE id=(SELECT id FROM s2)), 'accepted'::text, 'still accepted with stock 1');
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b3');
SELECT t_cod('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000b',1,NULL);
RESET ROLE;
SELECT t_eq((SELECT status||'/'||closed_reason FROM price_offers WHERE id=(SELECT id FROM s2)), 'closed/sold_out', 'sold out closes accepted deal');

-- ===== E. expiry =====
INSERT INTO products(id,store_id,title,price,availability_count,accepts_offers) VALUES
 ('10000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-00000000000b','Expiring',400,5,true);
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE e1 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000007', 300)).id;
GRANT SELECT ON e1 TO authenticated;
RESET ROLE;
UPDATE price_offers SET turn_expires_at = now() - interval '1 minute' WHERE id=(SELECT id FROM e1);
SET ROLE authenticated;
SELECT t_eq((SELECT get_my_price_offer_for_product('10000000-0000-0000-0000-000000000007')), NULL::jsonb, 'expired not shown as active');
SELECT t_as('00000000-0000-0000-0000-00000000000b');
SELECT t_eq((SELECT (respond_price_offer_seller((SELECT id FROM e1),'accept')).status), 'expired'::text, 'late accept returns expired');
SELECT t_eq((SELECT status FROM price_offers WHERE id=(SELECT id FROM e1)), 'expired'::text, 'expiry persisted');
-- buyer can start again after expiry
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE e2 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000007', 320)).id;
GRANT SELECT ON e2 TO authenticated;
SELECT t_as('00000000-0000-0000-0000-00000000000b');
SELECT respond_price_offer_seller((SELECT id FROM e2),'accept');
RESET ROLE;
UPDATE price_offers SET accept_expires_at = now() - interval '1 minute' WHERE id=(SELECT id FROM e2);
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-00000000000b',1,%L)$$,(SELECT id FROM e2)), 'OFFER_EXPIRED');
RESET ROLE;
SELECT t_eq(expire_price_offers(), 1, 'sweep expires the lapsed deal');
SELECT t_eq((SELECT status FROM price_offers WHERE id=(SELECT id FROM e2)), 'expired'::text, 'sweep persisted');
SELECT t_eq(expire_price_offers(), 0, 'sweep idempotent');

-- ===== F. eSewa settle (service role) =====
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE e3 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000007', 330)).id;
GRANT SELECT ON e3 TO authenticated, service_role;
SELECT t_as('00000000-0000-0000-0000-00000000000b');
SELECT respond_price_offer_seller((SELECT id FROM e3),'accept');
RESET ROLE;
INSERT INTO orders(id,seller_id,product_id,quantity,amount) VALUES ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-000000000007',1,500);
SET ROLE service_role;
SELECT t_eq(settle_price_offer_payment((SELECT id FROM e3),'20000000-0000-0000-0000-000000000001',330), true, 'settle marks used');
SELECT t_eq(settle_price_offer_payment((SELECT id FROM e3),'20000000-0000-0000-0000-000000000001',330), true, 'settle idempotent');
SELECT t_eq(settle_price_offer_payment((SELECT id FROM e3),'20000000-0000-0000-0000-000000000002',330), false, 'second order cannot reuse');
RESET ROLE;
SELECT t_eq((SELECT price_offer_id FROM orders WHERE id='20000000-0000-0000-0000-000000000001'), (SELECT id FROM e3), 'settled order linked');

-- ===== G. offers turned off / withdraw / reject =====
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
CREATE TEMP TABLE g1 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000007', 250)).id;
GRANT SELECT ON g1 TO authenticated;
SELECT t_eq((SELECT (withdraw_price_offer((SELECT id FROM g1))).status), 'withdrawn'::text, 'withdraw');
CREATE TEMP TABLE g2 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000007', 260)).id;
GRANT SELECT ON g2 TO authenticated;
SELECT t_as('00000000-0000-0000-0000-00000000000b');
SELECT t_eq((SELECT (respond_price_offer_seller((SELECT id FROM g2),'reject')).status), 'rejected'::text, 'reject');
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
CREATE TEMP TABLE g3 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000007', 270)).id;
GRANT SELECT ON g3 TO authenticated;
RESET ROLE;
UPDATE products SET accepts_offers=false WHERE id='10000000-0000-0000-0000-000000000007';
SELECT t_eq((SELECT status||'/'||closed_reason FROM price_offers WHERE id=(SELECT id FROM g3)), 'closed/offers_turned_off', 'fixed price closes pending');
-- bought at full price closes own offer
UPDATE products SET accepts_offers=true WHERE id='10000000-0000-0000-0000-000000000007';
SET ROLE authenticated;
CREATE TEMP TABLE g4 AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000007', 280)).id;
GRANT SELECT ON g4 TO authenticated;
SELECT t_cod('10000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-00000000000b',1,NULL);
RESET ROLE;
SELECT t_eq((SELECT status||'/'||closed_reason FROM price_offers WHERE id=(SELECT id FROM g4)), 'closed/bought_full_price', 'full-price purchase closes own offer');
-- guest COD (no offer) still works
SET ROLE anon;
SELECT t_as(NULL);
SELECT t_eq((SELECT count(*) FROM (SELECT t_cod('10000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-00000000000b',1,NULL)) x), 1::bigint, 'guest COD unaffected');
RESET ROLE;
-- ===== 069: product on notifications, buyer orders by account =====
SELECT t_eq((SELECT data->>'product_title' FROM notifications WHERE type='price_offer_received' AND data->>'product_id'='10000000-0000-0000-0000-000000000001' LIMIT 1), 'Denim Jacket'::text, '069 offer notification carries the product title');
SELECT t_eq((SELECT count(*) FROM notifications WHERE type LIKE 'price\_offer\_%' AND NOT (data ? 'product_image')), 0::bigint, '069 every offer notification carries the photo');
SELECT t_eq((SELECT count(*) FROM pg_policies WHERE tablename='orders' AND policyname='buyers can view orders from their account'), 1::bigint, '069 buyer-account orders policy');
-- an offer notification written before 069 is back-filled on (re)apply
INSERT INTO notifications(user_id,type,title,body,data) VALUES
 ('00000000-0000-0000-0000-00000000000a','price_offer_received','old','old', jsonb_build_object('product_id','10000000-0000-0000-0000-000000000003','href','/offers/x'));
\ir ../../migrations/069_offer_notification_product_and_buyer_orders.sql
SELECT t_eq((SELECT data->>'product_title' FROM notifications WHERE title='old'), 'Fixed Hat'::text, '069 back-fills old offer notifications');
SELECT 'ALL TESTS PASSED' AS result, (SELECT count(*) FROM notifications) AS notifications;
SELECT type, count(*) FROM notifications GROUP BY 1 ORDER BY 1;
