\set ON_ERROR_STOP 1
SET client_min_messages = notice;
-- Seller fees by seller type (migration 085). Runs on the platform-offers
-- schema (042 + 067–072) with 085 applied; see run.sh.
-- helpers ------------------------------------------------------------
CREATE OR REPLACE FUNCTION t_as(u uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('test.uid', coalesce(u::text,''), false) $$;
CREATE OR REPLACE FUNCTION t_err(q text, token text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION WHEN others THEN
    IF SQLERRM <> token THEN RAISE EXCEPTION 'FAIL expected % got % for %', token, SQLERRM, q; END IF;
    RAISE NOTICE 'ok: % -> %', left(q,70), token; RETURN;
  END;
  RAISE EXCEPTION 'FAIL expected % but succeeded: %', token, q;
END $$;
CREATE OR REPLACE FUNCTION t_eq(a anyelement, b anyelement, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'FAIL %: got % expected %', label, a, b; END IF; RAISE NOTICE 'ok: %', label; END $$;
CREATE OR REPLACE FUNCTION t_cod(prod uuid, scode text DEFAULT NULL, acode text DEFAULT NULL, ship text DEFAULT 'home') RETURNS uuid LANGUAGE sql AS $$
  SELECT c.id FROM create_buyer_cod_order(prod, (SELECT store_id FROM products WHERE id = prod), 1, 'B', 'b@x.com', '98', 'st', 'ktm', 'ktm',
    ship, 170, 'OC-'||gen_random_uuid(), NULL, scode, acode, NULL, NULL) c $$;
CREATE OR REPLACE FUNCTION t_ord(o uuid) RETURNS orders LANGUAGE sql AS $$ SELECT * FROM orders WHERE id = o $$;
CREATE OR REPLACE FUNCTION t_fees(store numeric, infl numeric, closet numeric) RETURNS void LANGUAGE sql AS $$
  UPDATE platform_fee_settings SET store_fee_percent = store, influencer_fee_percent = infl, closet_fee_percent = closet WHERE id = 1 $$;

-- stubs: seller code SELLER400 → Rs 400 off; free delivery on 'express' only
CREATE OR REPLACE FUNCTION public.validate_offer_code_for_checkout(p_seller uuid, p_code text, p_sub numeric)
  RETURNS TABLE(discount_amount numeric, offer_code_id uuid, code text, discount_percent numeric)
  LANGUAGE sql AS $$ SELECT 400::numeric, gen_random_uuid(), 'SELLER400', NULL::numeric WHERE upper(p_code) = 'SELLER400' $$;
CREATE OR REPLACE FUNCTION public.lock_free_delivery_for_order(p_items_subtotal numeric, p_shipping_option text, p_shipping_fee numeric)
  RETURNS TABLE(campaign_id uuid, delivery_discount_amount numeric, payable_shipping_fee numeric)
  LANGUAGE sql AS $$ SELECT gen_random_uuid(), p_shipping_fee, 0::numeric WHERE p_shipping_option = 'express' $$;
INSERT INTO admin_offer_codes(id,code,code_normalized,is_active,condition_type,discount_type,discount_amount,use_count) VALUES
 ('a0000000-0000-0000-0000-000000000250','ADMIN250','ADMIN250',true,'date_window','fixed',250,0);

-- fixtures: profiles.is_influencer comes from 080 (not in this schema)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_influencer boolean NOT NULL DEFAULT false;
INSERT INTO profiles(id,name,store_username,seller_type,is_verified,is_influencer,thriftcoin) VALUES
 ('00000000-0000-0000-0000-00000000000a','Closet','closet1','closet',false,false,0),
 ('00000000-0000-0000-0000-00000000000b','Store','store1','store',true,false,0),
 ('00000000-0000-0000-0000-00000000000c','Influencer','infl1','closet',false,true,0),
 ('00000000-0000-0000-0000-00000000000d','Store influencer','infl2','store',true,true,0),
 ('00000000-0000-0000-0000-00000000000f','No type yet','legacy',NULL,false,false,0),
 ('00000000-0000-0000-0000-0000000000b1','Buyer','buyer1',NULL,false,false,100000);
INSERT INTO products(id,store_id,title,price,availability_count,category) VALUES
 ('10000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a','Closet jacket',1000,50,'Clothing'),
 ('10000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000b','Store jacket',1000,50,'Clothing'),
 ('10000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-00000000000c','Influencer jacket',1000,50,'Clothing'),
 ('10000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000d','Store influencer jacket',1000,50,'Clothing'),
 ('10000000-0000-0000-0000-00000000000f','00000000-0000-0000-0000-00000000000f','Legacy jacket',1000,50,'Clothing'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000a','Rs 3 sock',3,50,'Clothing');

-- ===== A. the settings row =====
SELECT t_eq((SELECT store_fee_percent FROM platform_fee_settings), 5::numeric, 'starts at 5% for stores');
SELECT t_eq((SELECT influencer_fee_percent FROM platform_fee_settings), 5::numeric, 'starts at 5% for influencers');
SELECT t_eq((SELECT closet_fee_percent FROM platform_fee_settings), 5::numeric, 'starts at 5% for closets');
SET ROLE anon;
SELECT t_eq((SELECT count(*) FROM platform_fee_settings), 1::bigint, 'anon can read the rates');
SELECT t_err($$UPDATE platform_fee_settings SET closet_fee_percent = 0$$, 'permission denied for table platform_fee_settings');
RESET ROLE;
SET ROLE authenticated;
SELECT t_err($$UPDATE platform_fee_settings SET closet_fee_percent = 0$$, 'permission denied for table platform_fee_settings');
RESET ROLE;
SELECT t_err($$UPDATE platform_fee_settings SET closet_fee_percent = 101$$, 'new row for relation "platform_fee_settings" violates check constraint "platform_fee_settings_closet_fee_percent_check"');
SELECT t_err($$INSERT INTO platform_fee_settings(id) VALUES (2)$$, 'new row for relation "platform_fee_settings" violates check constraint "platform_fee_settings_id_check"');

-- ===== B. at 5 / 5 / 5 nothing changes =====
CREATE TEMP TABLE b1 AS SELECT t_cod('10000000-0000-0000-0000-00000000000a') AS id;
SELECT t_eq((t_ord((SELECT id FROM b1))).sellers_earning, 950::numeric, '5%: closet still gets 950');
SELECT t_eq((t_ord((SELECT id FROM b1))).platform_earnings, 50::numeric, '5%: platform 50');
SELECT t_eq((t_ord((SELECT id FROM b1))).platform_fee_percent, 5::numeric, '5%: rate stamped on the order');
-- Rs 3: checkouts round 5% to whole rupees (0.15 → 0) — kept as is
CREATE TEMP TABLE b2 AS SELECT t_cod('10000000-0000-0000-0000-000000000003') AS id;
SELECT t_eq((t_ord((SELECT id FROM b2))).sellers_earning, 3::numeric, '5%: whole-rupee rounding kept (round(0.15)=0)');
SELECT t_eq((t_ord((SELECT id FROM b2))).platform_earnings, 0::numeric, '5%: platform 0 on Rs 3');

-- ===== C. store 5 / influencer 7 / closet 10 =====
SELECT t_fees(5, 7, 10);
CREATE TEMP TABLE c1 AS SELECT t_cod('10000000-0000-0000-0000-00000000000a') AS id;
SELECT t_eq((t_ord((SELECT id FROM c1))).platform_fee_percent, 10::numeric, 'closet: 10% stamped');
SELECT t_eq((t_ord((SELECT id FROM c1))).sellers_earning, 900::numeric, 'closet: seller 900');
SELECT t_eq((t_ord((SELECT id FROM c1))).platform_earnings, 100::numeric, 'closet: platform 100');
SELECT t_eq((t_ord((SELECT id FROM c1))).amount, 1170::numeric, 'closet: buyer still pays 1000 + 170');
CREATE TEMP TABLE c2 AS SELECT t_cod('10000000-0000-0000-0000-00000000000b') AS id;
SELECT t_eq((t_ord((SELECT id FROM c2))).platform_fee_percent, 5::numeric, 'store: 5% stamped');
SELECT t_eq((t_ord((SELECT id FROM c2))).sellers_earning, 950::numeric, 'store: seller 950');
SELECT t_eq((t_ord((SELECT id FROM c2))).platform_earnings, 50::numeric, 'store: platform 50');
CREATE TEMP TABLE c3 AS SELECT t_cod('10000000-0000-0000-0000-00000000000c') AS id;
SELECT t_eq((t_ord((SELECT id FROM c3))).platform_fee_percent, 7::numeric, 'influencer: 7% stamped');
SELECT t_eq((t_ord((SELECT id FROM c3))).sellers_earning, 930::numeric, 'influencer: seller 930');
SELECT t_eq((t_ord((SELECT id FROM c3))).platform_earnings, 70::numeric, 'influencer: platform 70');
CREATE TEMP TABLE c4 AS SELECT t_cod('10000000-0000-0000-0000-00000000000d') AS id;
SELECT t_eq((t_ord((SELECT id FROM c4))).platform_fee_percent, 5::numeric, 'store that is an influencer pays the store rate');
CREATE TEMP TABLE c5 AS SELECT t_cod('10000000-0000-0000-0000-00000000000f') AS id;
SELECT t_eq((t_ord((SELECT id FROM c5))).platform_fee_percent, 10::numeric, 'no seller_type yet = closet rate');
SELECT t_eq(public.seller_fee_percent(gen_random_uuid()), 10::numeric, 'unknown seller = closet rate');

-- ===== D. discounts and free delivery keep their side =====
-- seller's own code: fee on the discounted 600 → 60
CREATE TEMP TABLE d1 AS SELECT t_cod('10000000-0000-0000-0000-00000000000a', 'SELLER400') AS id;
SELECT t_eq((t_ord((SELECT id FROM d1))).sellers_earning, 540::numeric, 'seller code: seller 600 - 60');
SELECT t_eq((t_ord((SELECT id FROM d1))).platform_earnings, 60::numeric, 'seller code: platform 60');
SELECT t_eq((t_ord((SELECT id FROM d1))).amount, 770::numeric, 'seller code: buyer pays 600 + 170');
-- promo code (Thriftverse pays): seller on the full 1000, platform 100 - 250
CREATE TEMP TABLE d2 AS SELECT t_cod('10000000-0000-0000-0000-00000000000a', NULL, 'ADMIN250') AS id;
SELECT t_eq((t_ord((SELECT id FROM d2))).offer_source, 'admin'::text, 'promo code applied');
SELECT t_eq((t_ord((SELECT id FROM d2))).sellers_earning, 900::numeric, 'promo: seller paid on full price at 10%');
SELECT t_eq((t_ord((SELECT id FROM d2))).platform_earnings, -150::numeric, 'promo: platform 100 - 250');
-- free delivery: the 170 stays out of the platform's cut
CREATE TEMP TABLE d3 AS SELECT t_cod('10000000-0000-0000-0000-00000000000a', NULL, NULL, 'express') AS id;
SELECT t_eq((t_ord((SELECT id FROM d3))).sellers_earning, 900::numeric, 'free delivery: seller 900');
SELECT t_eq((t_ord((SELECT id FROM d3))).platform_earnings, -70::numeric, 'free delivery: platform 100 - 170');
SELECT t_eq((t_ord((SELECT id FROM d3))).amount, 1000::numeric, 'free delivery: buyer pays 1000');

-- ===== E. a direct insert (the app's manual order, the website's eSewa) =====
-- written at 5%, no items_subtotal: corrected from amount - shipping
INSERT INTO orders(id, seller_id, amount, shipping_fee, sellers_earning, platform_earnings, status, payment_method)
  VALUES ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 1170, 170, 950, 50, 'pending', 'cod');
CREATE TEMP TABLE e1 AS SELECT 'e0000000-0000-0000-0000-000000000001'::uuid AS id;
SELECT t_eq((t_ord((SELECT id FROM e1))).sellers_earning, 930::numeric, 'manual order: influencer seller 930');
SELECT t_eq((t_ord((SELECT id FROM e1))).platform_earnings, 70::numeric, 'manual order: platform 70');
SELECT t_eq((t_ord((SELECT id FROM e1))).platform_fee_percent, 7::numeric, 'manual order: 7% stamped');
-- website order with a Thriftverse offer (platform-funded), written at 5%
INSERT INTO orders(id, seller_id, amount, shipping_fee, items_subtotal, discounted_items_total, platform_offer_discount,
                   sellers_earning, platform_earnings, status, payment_method)
  VALUES ('e0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 970, 170, 1000, 800, 200, 950, -150, 'pending', 'eSewa');
CREATE TEMP TABLE e2 AS SELECT 'e0000000-0000-0000-0000-000000000002'::uuid AS id;
SELECT t_eq((t_ord((SELECT id FROM e2))).sellers_earning, 900::numeric, 'web Thriftverse offer: seller on full price at 10%');
SELECT t_eq((t_ord((SELECT id FROM e2))).platform_earnings, -100::numeric, 'web Thriftverse offer: platform 100 - 200');
-- no earnings sent: only the rate is stamped
INSERT INTO orders(id, seller_id, amount, status)
  VALUES ('e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 500, 'pending');
CREATE TEMP TABLE e3 AS SELECT 'e0000000-0000-0000-0000-000000000003'::uuid AS id;
SELECT t_eq((t_ord((SELECT id FROM e3))).sellers_earning, NULL::numeric, 'no earnings sent: left empty');
SELECT t_eq((t_ord((SELECT id FROM e3))).platform_fee_percent, 10::numeric, 'no earnings sent: rate still stamped');

-- ===== F. coin order with an automatic Thriftverse offer =====
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,only_existing_prices,status,starts_at) VALUES
 ('a1000000-0000-0000-0000-00000000000a','All 10%','auto','percent',10,true,false,'active',now()-interval '1 day');
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE f1 AS SELECT id FROM create_buyer_coin_order('10000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a',1,'B','b1@x.com','98','s','c','d','home',170,'C-1',NULL,NULL);
SELECT t_as(NULL);
SELECT t_eq((t_ord((SELECT id FROM f1))).platform_offer_discount, 100::numeric, 'coin: auto offer 100');
SELECT t_eq((t_ord((SELECT id FROM f1))).sellers_earning, 900::numeric, 'coin: seller on full price at 10%');
SELECT t_eq((t_ord((SELECT id FROM f1))).platform_earnings, 0::numeric, 'coin: platform 100 - 100');
SELECT t_eq((t_ord((SELECT id FROM f1))).platform_fee_percent, 10::numeric, 'coin: 10% stamped');
UPDATE platform_offers SET status = 'paused';

-- ===== G. a later change never touches old orders =====
SELECT t_fees(20, 20, 20);
SELECT t_eq((t_ord((SELECT id FROM c1))).sellers_earning, 900::numeric, 'old closet order still 900');
SELECT t_eq((t_ord((SELECT id FROM c1))).platform_fee_percent, 10::numeric, 'old closet order still says 10%');
SELECT t_eq((t_ord((SELECT id FROM c2))).sellers_earning, 950::numeric, 'old store order still 950');
SELECT t_eq((t_ord((SELECT id FROM c3))).sellers_earning, 930::numeric, 'old influencer order still 930');
UPDATE orders SET status = 'completed' WHERE id = (SELECT id FROM c1);
SELECT t_eq((t_ord((SELECT id FROM c1))).sellers_earning, 900::numeric, 'updating an old order keeps its split');
SELECT t_eq((SELECT price FROM products WHERE id = '10000000-0000-0000-0000-00000000000a'), 1000::numeric, 'product price untouched');
CREATE TEMP TABLE g1 AS SELECT t_cod('10000000-0000-0000-0000-00000000000a') AS id;
SELECT t_eq((t_ord((SELECT id FROM g1))).sellers_earning, 800::numeric, 'new order uses the new 20%');

-- ===== H. 0% =====
SELECT t_fees(0, 0, 0);
CREATE TEMP TABLE h1 AS SELECT t_cod('10000000-0000-0000-0000-00000000000a') AS id;
SELECT t_eq((t_ord((SELECT id FROM h1))).sellers_earning, 1000::numeric, '0%: seller keeps everything');
SELECT t_eq((t_ord((SELECT id FROM h1))).platform_earnings, 0::numeric, '0%: platform 0');

SELECT 'ALL TESTS PASSED' AS result;
