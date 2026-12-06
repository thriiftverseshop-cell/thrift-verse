\set ON_ERROR_STOP 1
SET client_min_messages = notice;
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
-- 17-arg COD: seller code, promo code, Thriftverse code, shipping option, email
CREATE OR REPLACE FUNCTION t_cod(prod uuid, qty int, scode text, acode text, pcode text,
                                 ship text DEFAULT 'home', email text DEFAULT 'b@x.com', poffer uuid DEFAULT NULL) RETURNS uuid LANGUAGE sql AS $$
  SELECT c.id FROM create_buyer_cod_order(prod, (SELECT store_id FROM products WHERE id = prod), qty, 'B', email, '98', 'st', 'ktm', 'ktm',
    ship, 170, 'OC-'||gen_random_uuid(), NULL, scode, acode, poffer, pcode) c $$;
-- the OLD 16-arg call an older app build makes (no p_platform_offer_code)
CREATE OR REPLACE FUNCTION t_cod16(prod uuid, email text DEFAULT 'b@x.com') RETURNS uuid LANGUAGE sql AS $$
  SELECT c.id FROM create_buyer_cod_order(prod, (SELECT store_id FROM products WHERE id = prod), 1, 'B', email, '98', 'st', 'ktm', 'ktm',
    'home', 170, 'OC-'||gen_random_uuid(), NULL, NULL, NULL, NULL) c $$;
CREATE OR REPLACE FUNCTION t_cat(n text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM categories WHERE name = n $$;
CREATE OR REPLACE FUNCTION t_sub(c text, n text) RETURNS uuid LANGUAGE sql AS $$
  SELECT s.id FROM subcategories s JOIN categories k ON k.id = s.category_id WHERE k.name = c AND s.name = n $$;
-- unit discount of an offer at a bare price (targeting ignored: all categories)
CREATE OR REPLACE FUNCTION t_unit(o uuid, price numeric) RETURNS numeric LANGUAGE sql AS $$
  SELECT _platform_offer_unit_discount(po, price, NULL, NULL, now() - interval '30 days') FROM platform_offers po WHERE po.id = o $$;
-- unit discount of an offer on a real product
CREATE OR REPLACE FUNCTION t_pd(o uuid, prod uuid) RETURNS numeric LANGUAGE sql AS $$
  SELECT _platform_offer_unit_discount(po, p.price, p.category_id, p.subcategory_id, p.price_changed_at)
    FROM platform_offers po, products p WHERE po.id = o AND p.id = prod $$;
CREATE OR REPLACE FUNCTION t_live(o uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT _platform_offer_live(po, now()) FROM platform_offers po WHERE po.id = o $$;
CREATE OR REPLACE FUNCTION t_items(prod uuid, qty int DEFAULT 1) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_array(jsonb_build_object('product_id', prod, 'quantity', qty)) $$;
CREATE OR REPLACE FUNCTION t_ord(o uuid) RETURNS orders LANGUAGE sql AS $$ SELECT * FROM orders WHERE id = o $$;
CREATE OR REPLACE FUNCTION t_offer(o uuid) RETURNS platform_offers LANGUAGE sql AS $$ SELECT * FROM platform_offers WHERE id = o $$;

-- seller codes: SELLER400 → Rs 400, SELLER100 → Rs 100 (stub of 008's validator)
CREATE OR REPLACE FUNCTION public.validate_offer_code_for_checkout(p_seller uuid, p_code text, p_sub numeric)
  RETURNS TABLE(discount_amount numeric, offer_code_id uuid, code text, discount_percent numeric)
  LANGUAGE sql AS $$
  SELECT v.amt, gen_random_uuid(), upper(p_code), NULL::numeric
    FROM (VALUES ('SELLER400', 400::numeric), ('SELLER100', 100::numeric)) v(c, amt)
   WHERE v.c = upper(p_code) $$;
-- free delivery on 'express' only: Rs 170 waived (stub of 042's lock)
CREATE OR REPLACE FUNCTION public.lock_free_delivery_for_order(p_items_subtotal numeric, p_shipping_option text, p_shipping_fee numeric)
  RETURNS TABLE(campaign_id uuid, delivery_discount_amount numeric, payable_shipping_fee numeric)
  LANGUAGE sql AS $$ SELECT gen_random_uuid(), p_shipping_fee, 0::numeric WHERE p_shipping_option = 'express' $$;
INSERT INTO admin_offer_codes(id,code,code_normalized,is_active,condition_type,discount_type,discount_amount,use_count) VALUES
 ('a0000000-0000-0000-0000-000000000250','ADMIN250','ADMIN250',true,'date_window','fixed',250,0),
 ('a0000000-0000-0000-0000-000000000600','ADMIN600','ADMIN600',true,'date_window','fixed',600,0);

-- fixtures -----------------------------------------------------------
INSERT INTO profiles(id,name,store_username,seller_type,is_verified,thriftcoin) VALUES
 ('00000000-0000-0000-0000-00000000000a','Closet Seller','closet1',NULL,false,0),
 ('00000000-0000-0000-0000-00000000000b','Store Seller','store1','store',true,0),
 ('00000000-0000-0000-0000-00000000000e','Earnings Seller','closet2',NULL,false,0),
 ('00000000-0000-0000-0000-0000000000b1','Buyer One','buyer1',NULL,false,100000),
 ('00000000-0000-0000-0000-0000000000b2','Buyer Two','buyer2',NULL,false,0),
 ('00000000-0000-0000-0000-0000000000b3','Buyer Three','buyer3',NULL,false,0);
INSERT INTO products(id,store_id,title,price,availability_count,accepts_offers,category,subcategory_id) VALUES
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','Jacket',1000,50,true,'Clothing',t_sub('Clothing','Jackets & Coats')),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','Tee',250,50,false,'Clothing',t_sub('Clothing','T-shirts & Tops')),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000a','Sneakers',2000,50,false,'Shoes',t_sub('Shoes','Sneakers')),
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-00000000000a','Cheap Jacket',3,50,false,'Clothing',t_sub('Clothing','Jackets & Coats')),
 ('10000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-00000000000a','Repriced Jacket',1000,50,false,'Clothing',t_sub('Clothing','Jackets & Coats')),
 ('10000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-00000000000a','Novel',333,50,false,'Books',t_sub('Books','Fiction')),
 ('10000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-00000000000b','Store Jacket',1000,50,false,'Clothing',t_sub('Clothing','Jackets & Coats')),
 ('10000000-0000-0000-0000-000000000008','00000000-0000-0000-0000-00000000000e','Earnings Jacket',1000,50,false,'Clothing',t_sub('Clothing','Jackets & Coats'));

-- ===== 0. products.price_changed_at trigger =====
SELECT t_eq((SELECT count(*) FROM products WHERE price_changed_at IS NULL), 0::bigint, 'insert sets price_changed_at');
SELECT t_eq((SELECT category_id FROM products WHERE id='10000000-0000-0000-0000-000000000001'), t_cat('Clothing'), '071 gives the product its category_id');
-- every listing priced 30 days ago (system back-date for the fixtures)
ALTER TABLE products DISABLE TRIGGER trg_products_price_changed_at;
UPDATE products SET price_changed_at = now() - interval '30 days';
ALTER TABLE products ENABLE TRIGGER trg_products_price_changed_at;
UPDATE products SET price_changed_at = now() - interval '90 days' WHERE id='10000000-0000-0000-0000-000000000001';
SELECT t_eq((SELECT price_changed_at < now() - interval '29 days' AND price_changed_at > now() - interval '31 days' FROM products WHERE id='10000000-0000-0000-0000-000000000001'), true, 'price_changed_at cannot be back-dated by hand');
UPDATE products SET title = 'Jacket!' WHERE id='10000000-0000-0000-0000-000000000001';
SELECT t_eq((SELECT price_changed_at < now() - interval '29 days' FROM products WHERE id='10000000-0000-0000-0000-000000000001'), true, 'other edits keep price_changed_at');
UPDATE products SET price = 1000 WHERE id='10000000-0000-0000-0000-000000000001';
SELECT t_eq((SELECT price_changed_at < now() - interval '29 days' FROM products WHERE id='10000000-0000-0000-0000-000000000001'), true, 'same price keeps price_changed_at');

-- ===== A. math (draft offers; unit discount ignores status) =====
INSERT INTO platform_offers(id,name,mode,discount_type,value,max_discount,all_categories,only_existing_prices) VALUES
 ('d0000000-0000-0000-0000-000000000015','15%','auto','percent',15,NULL,true,false),
 ('d0000000-0000-0000-0000-000000000010','10%','auto','percent',10,NULL,true,false),
 ('d0000000-0000-0000-0000-000000000090','90%','auto','percent',90,NULL,true,false),
 ('d0000000-0000-0000-0000-000000000200','Rs200','auto','fixed',200,NULL,true,false),
 ('d0000000-0000-0000-0000-000000000300','50% max 300','auto','percent',50,300,true,false);
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000015',1000), 150::numeric, 'percent 15% of 1000 = 150');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000015',250), 38::numeric, 'percent 37.5 rounds half up to 38');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000015',333), 50::numeric, 'percent 49.95 rounds to 50');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000010',104), 10::numeric, 'percent 10.4 rounds down to 10');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000010',105), 11::numeric, 'percent 10.5 rounds up to 11');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000090',3), 2::numeric, '90% of Rs 3 stops at Rs 1 left');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000200',1000), 200::numeric, 'fixed Rs 200');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000200',150), 149::numeric, 'fixed never below Rs 1');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000200',1), 0::numeric, 'Rs 1 item gets nothing');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000300',1000), 300::numeric, 'max_discount caps 500 at 300');
SELECT t_eq(t_unit('d0000000-0000-0000-0000-000000000300',400), 200::numeric, 'max_discount not reached');

-- ===== B. targeting + price-gaming guard =====
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,only_existing_prices) VALUES
 ('b0000000-0000-0000-0000-0000000000c1','Clothing 10%','auto','percent',10,false,true),
 ('b0000000-0000-0000-0000-0000000000c2','Sneakers 10%','auto','percent',10,false,true),
 ('b0000000-0000-0000-0000-0000000000c3','All 10%','auto','percent',10,true,true),
 ('b0000000-0000-0000-0000-0000000000c4','Clothing 10% no guard','auto','percent',10,false,false);
INSERT INTO platform_offer_targets(offer_id,category_id,subcategory_id) VALUES
 ('b0000000-0000-0000-0000-0000000000c1',t_cat('Clothing'),NULL),
 ('b0000000-0000-0000-0000-0000000000c2',t_cat('Shoes'),t_sub('Shoes','Sneakers')),
 ('b0000000-0000-0000-0000-0000000000c4',t_cat('Clothing'),NULL);
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c1','10000000-0000-0000-0000-000000000001'), 100::numeric, 'whole category covers its sub-category');
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c1','10000000-0000-0000-0000-000000000003'), 0::numeric, 'category offer skips other categories');
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c2','10000000-0000-0000-0000-000000000003'), 200::numeric, 'sub-category offer covers it');
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c2','10000000-0000-0000-0000-000000000001'), 0::numeric, 'sub-category offer skips other sub-categories');
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c3','10000000-0000-0000-0000-000000000006'), 33::numeric, 'all categories covers books');
-- seller raises the price AFTER the offer was created
UPDATE products SET price = 1100 WHERE id='10000000-0000-0000-0000-000000000005';
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c1','10000000-0000-0000-0000-000000000005'), 0::numeric, 'guard: price changed after start → no offer');
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c4','10000000-0000-0000-0000-000000000005'), 110::numeric, 'guard off: repriced item still qualifies');
UPDATE platform_offers SET starts_at = now() + interval '1 day' WHERE id='b0000000-0000-0000-0000-0000000000c1';
SELECT t_eq(t_pd('b0000000-0000-0000-0000-0000000000c1','10000000-0000-0000-0000-000000000005'), 110::numeric, 'guard uses starts_at when set');

-- ===== C. live check: status, window, caps, campaign =====
INSERT INTO campaigns(id,title,status,starts_at,ends_at) VALUES
 ('c0000000-0000-0000-0000-000000000001','Draft camp','draft',now()-interval '1 day',now()+interval '1 day'),
 ('c0000000-0000-0000-0000-000000000002','Live camp','live',now()-interval '1 day',now()+interval '1 day'),
 ('c0000000-0000-0000-0000-000000000003','Ended camp','ended',now()-interval '3 day',now()-interval '1 day'),
 ('c0000000-0000-0000-0000-000000000004','Live but over','live',now()-interval '3 day',now()-interval '1 day');
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,status,starts_at,ends_at,max_uses,use_count,budget,total_given,campaign_id,deleted_at) VALUES
 ('e0000000-0000-0000-0000-000000000001','draft','auto','percent',5,true,'draft',NULL,NULL,NULL,0,NULL,0,NULL,NULL),
 ('e0000000-0000-0000-0000-000000000002','paused','auto','percent',5,true,'paused',NULL,NULL,NULL,0,NULL,0,NULL,NULL),
 ('e0000000-0000-0000-0000-000000000003','scheduled','auto','percent',5,true,'active',now()+interval '1 day',NULL,NULL,0,NULL,0,NULL,NULL),
 ('e0000000-0000-0000-0000-000000000004','ended','auto','percent',5,true,'active',now()-interval '2 day',now()-interval '1 day',NULL,0,NULL,0,NULL,NULL),
 ('e0000000-0000-0000-0000-000000000005','used up','auto','percent',5,true,'active',NULL,NULL,3,3,NULL,0,NULL,NULL),
 ('e0000000-0000-0000-0000-000000000006','spent','auto','percent',5,true,'active',NULL,NULL,NULL,0,100,100,NULL,NULL),
 ('e0000000-0000-0000-0000-000000000007','deleted','auto','percent',5,true,'active',NULL,NULL,NULL,0,NULL,0,NULL,now()),
 ('e0000000-0000-0000-0000-000000000008','open','auto','percent',5,true,'active',NULL,NULL,3,2,100,99,NULL,NULL),
 ('e0000000-0000-0000-0000-000000000009','in draft campaign','auto','percent',5,true,'active',NULL,NULL,NULL,0,NULL,0,'c0000000-0000-0000-0000-000000000001',NULL),
 ('e0000000-0000-0000-0000-000000000010','in live campaign','auto','percent',5,true,'active',NULL,NULL,NULL,0,NULL,0,'c0000000-0000-0000-0000-000000000002',NULL),
 ('e0000000-0000-0000-0000-000000000011','in ended campaign','auto','percent',5,true,'active',NULL,NULL,NULL,0,NULL,0,'c0000000-0000-0000-0000-000000000003',NULL),
 ('e0000000-0000-0000-0000-000000000012','campaign past its dates','auto','percent',5,true,'active',NULL,NULL,NULL,0,NULL,0,'c0000000-0000-0000-0000-000000000004',NULL);
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000001'), false, 'draft not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000002'), false, 'paused not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000003'), false, 'scheduled not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000004'), false, 'ended not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000005'), false, 'max_uses reached not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000006'), false, 'budget spent not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000007'), false, 'deleted not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000008'), true, 'active with room left is live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000009'), false, 'campaign draft → offer not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000010'), true, 'campaign live → offer live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000011'), false, 'campaign ended → offer not live');
SELECT t_eq(t_live('e0000000-0000-0000-0000-000000000012'), false, 'campaign past its end date → offer not live');
-- clear the decks: only the offers below are active from here on
UPDATE platform_offers SET status = 'draft';
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers()), 0::bigint, 'nothing live');

-- ===== D. automatic offers on COD =====
-- A: 10% everything.  B: Rs 300 off Jackets & Coats, min order 500.
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,status,starts_at,min_order) VALUES
 ('a1000000-0000-0000-0000-00000000000a','All 10%','auto','percent',10,true,'active',now()-interval '1 day',NULL),
 ('a1000000-0000-0000-0000-00000000000b','Jackets Rs 300','auto','fixed',300,false,'active',now()-interval '1 day',500);
INSERT INTO platform_offer_targets(offer_id,category_id,subcategory_id) VALUES
 ('a1000000-0000-0000-0000-00000000000b',t_cat('Clothing'),t_sub('Clothing','Jackets & Coats'));
SET ROLE anon;
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers()), 2::bigint, 'anon sees 2 live auto offers');
SELECT t_eq((SELECT subcategory_ids FROM get_live_platform_offers() WHERE id='a1000000-0000-0000-0000-00000000000b'), ARRAY[t_sub('Clothing','Jackets & Coats')], 'live list carries the sub-category ids');
SELECT t_eq((SELECT offer_id FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000001'))), 'a1000000-0000-0000-0000-00000000000b'::uuid, 'quote picks the bigger auto (Rs 300 > 10%)');
SELECT t_eq((SELECT (lines->0->>'unit_discount')::numeric FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000001',2))), 300::numeric, 'quote line unit discount');
SELECT t_eq((SELECT total_discount FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000001',2))), 600::numeric, 'quote: Rs 300 per unit × 2');
SELECT t_eq((SELECT total_discount FROM quote_platform_offer(
  '[{"product_id":"10000000-0000-0000-0000-000000000001","quantity":1},{"product_id":"10000000-0000-0000-0000-000000000003","quantity":1}]'::jsonb)), 300::numeric,
  'one offer per order: basket total is the best single offer (300), never A+B');
SELECT t_err($$SELECT * FROM platform_offers$$, 'permission denied for table platform_offers');
SELECT t_err($$SELECT record_platform_offer_usage(gen_random_uuid(),gen_random_uuid(),NULL,'x',1)$$, 'permission denied for function record_platform_offer_usage');
SELECT t_err($$SELECT * FROM _pick_platform_offer('[]',NULL,NULL,NULL,true)$$, 'permission denied for function _pick_platform_offer');
SELECT t_as(NULL);
CREATE TEMP TABLE o1 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,NULL,NULL) AS id;
RESET ROLE;
SELECT t_eq((t_ord((SELECT id FROM o1))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000b'::uuid, 'COD: auto offer B applied');
SELECT t_eq((t_ord((SELECT id FROM o1))).items_subtotal, 1000::numeric, 'COD: items_subtotal is the full price');
SELECT t_eq((t_ord((SELECT id FROM o1))).platform_offer_discount, 300::numeric, 'COD: platform_offer_discount 300');
SELECT t_eq((t_ord((SELECT id FROM o1))).discounted_items_total, 700::numeric, 'COD: discounted_items_total 700');
SELECT t_eq((t_ord((SELECT id FROM o1))).amount, 870::numeric, 'COD: buyer pays 700 + 170');
SELECT t_eq((t_ord((SELECT id FROM o1))).sellers_earning, 950::numeric, 'COD: seller paid on full price (1000 - 50)');
SELECT t_eq((t_ord((SELECT id FROM o1))).platform_earnings, -250::numeric, 'COD: platform absorbs (50 - 300)');
SELECT t_eq((t_ord((SELECT id FROM o1))).offer_source, NULL::text, 'COD: offer_source stays empty');
SELECT t_eq((SELECT discount_amount FROM platform_offer_usages WHERE order_id=(SELECT id FROM o1)), 300::numeric, 'usage row written');
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000b')).use_count, 1, 'use_count 1');
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000b')).total_given, 300::numeric, 'total_given 300');
-- Tee isn't a jacket → A's 10% of 250 = 25
CREATE TEMP TABLE o2 AS SELECT t_cod16('10000000-0000-0000-0000-000000000002') AS id;
SELECT t_eq((t_ord((SELECT id FROM o2))).platform_offer_discount, 25::numeric, 'old 16-arg call still works and gets the auto offer');
SELECT t_eq((t_ord((SELECT id FROM o2))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000a'::uuid, 'Tee gets offer A');
-- Rs 3 jacket: below B's min order, A gives 0.3 → 0 → no offer
CREATE TEMP TABLE o3 AS SELECT t_cod('10000000-0000-0000-0000-000000000004',1,NULL,NULL,NULL) AS id;
SELECT t_eq((t_ord((SELECT id FROM o3))).platform_offer_id, NULL::uuid, 'min order not met + 0 discount → no offer');
SELECT t_eq((t_ord((SELECT id FROM o3))).sellers_earning, 3::numeric, 'no offer: original 5% math (round(0.15)=0)');
-- min order counts quantity: 3 × Rs 3 = 9 < 500 still; jacket qty 1 = 1000 ≥ 500 (o1)
-- free delivery stacks with the offer
CREATE TEMP TABLE o4 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,NULL,NULL,'express') AS id;
SELECT t_eq((t_ord((SELECT id FROM o4))).amount, 700::numeric, 'free delivery stacks: 700 + 0');
SELECT t_eq((t_ord((SELECT id FROM o4))).delivery_discount_amount, 170::numeric, 'delivery discount 170');
SELECT t_eq((t_ord((SELECT id FROM o4))).platform_earnings, -420::numeric, 'platform pays offer + delivery (50-300-170)');
SELECT t_eq((t_ord((SELECT id FROM o4))).sellers_earning, 950::numeric, 'seller untouched by free delivery');

-- ===== E. codes vs the automatic offer =====
INSERT INTO platform_offers(id,name,mode,code,discount_type,value,all_categories,status,starts_at,min_order,per_user_limit) VALUES
 ('c1000000-0000-0000-0000-000000000001','Big','code','BIGSALE','percent',50,true,'active',now()-interval '1 day',NULL,NULL),
 ('c1000000-0000-0000-0000-000000000002','Small','code','SMALL5','fixed',50,true,'active',now()-interval '1 day',NULL,NULL),
 ('c1000000-0000-0000-0000-000000000003','Tie','code','TIE300','fixed',300,true,'active',now()-interval '1 day',NULL,NULL),
 ('c1000000-0000-0000-0000-000000000004','Min','code','MIN5000','percent',10,true,'active',now()-interval '1 day',5000,NULL),
 ('c1000000-0000-0000-0000-000000000005','Shoes','code','SHOES20','percent',20,false,'active',now()-interval '1 day',NULL,NULL),
 ('c1000000-0000-0000-0000-000000000006','Paused','code','PAUSED1','percent',20,true,'paused',NULL,NULL,NULL),
 ('c1000000-0000-0000-0000-000000000007','Once','code','ONCE500','fixed',500,false,'active',now()-interval '1 day',NULL,1);
INSERT INTO platform_offer_targets(offer_id,category_id,subcategory_id) VALUES
 ('c1000000-0000-0000-0000-000000000005',t_cat('Shoes'),NULL),
 ('c1000000-0000-0000-0000-000000000007',t_cat('Shoes'),NULL);
SELECT t_err($$INSERT INTO platform_offers(name,mode,code,discount_type,value) VALUES ('dup','code','bigsale','fixed',1)$$,
  'duplicate key value violates unique constraint "platform_offers_code_key"');
SELECT t_err($$INSERT INTO platform_offers(name,mode,discount_type,value) VALUES ('bad','auto','percent',95)$$,
  'new row for relation "platform_offers" violates check constraint "platform_offers_percent_range"');
SET ROLE anon;
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers()), 2::bigint, 'code offers never in the live (display) list');
SELECT t_eq(validate_platform_offer_code('nope', t_items('10000000-0000-0000-0000-000000000001'))->>'reason', 'NOT_FOUND', 'unknown code');
SELECT t_eq((validate_platform_offer_code(' bigsale ', t_items('10000000-0000-0000-0000-000000000006'))->>'total_discount')::numeric, 167::numeric, 'code is case/space-insensitive; 50% of 333 = 166.5 → 167');
SELECT t_eq(validate_platform_offer_code('MIN5000', t_items('10000000-0000-0000-0000-000000000001'))->>'reason', 'MIN_ORDER', 'min order on a code');
SELECT t_eq(validate_platform_offer_code('SHOES20', t_items('10000000-0000-0000-0000-000000000001'))->>'reason', 'NOT_ELIGIBLE', 'code for other categories');
SELECT t_eq(validate_platform_offer_code('PAUSED1', t_items('10000000-0000-0000-0000-000000000001'))->>'reason', 'NOT_LIVE', 'paused code');
SELECT t_eq((SELECT count(*) FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000001'), 'SHOES20')), 0::bigint, 'quote with a code that does not apply → no row');
SELECT t_eq((SELECT mode FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000001'), 'SMALL5')), 'code'::text, 'quote with a code returns ONLY the code offer');
CREATE TEMP TABLE e1 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,NULL,'bigsale') AS id;
CREATE TEMP TABLE e2 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,NULL,'SMALL5') AS id;
CREATE TEMP TABLE e3 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,NULL,'TIE300') AS id;
CREATE TEMP TABLE e4 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,'SELLER400',NULL,NULL) AS id;
CREATE TEMP TABLE e5 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,'SELLER100',NULL,NULL) AS id;
CREATE TEMP TABLE e6 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,'ADMIN250',NULL) AS id;
CREATE TEMP TABLE e7 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,'ADMIN600',NULL) AS id;
RESET ROLE;
SELECT t_eq((t_ord((SELECT id FROM e1))).platform_offer_id, 'c1000000-0000-0000-0000-000000000001'::uuid, 'bigger code (500) beats auto (300)');
SELECT t_eq((t_ord((SELECT id FROM e1))).amount, 670::numeric, 'code order amount 500 + 170');
SELECT t_eq((t_ord((SELECT id FROM e1))).platform_earnings, -450::numeric, 'platform absorbs the code (50 - 500)');
SELECT t_eq((t_offer('c1000000-0000-0000-0000-000000000001')).use_count, 1, 'code use counted');
SELECT t_eq((t_ord((SELECT id FROM e2))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000b'::uuid, 'smaller code (50) loses to auto (300)');
SELECT t_eq((t_offer('c1000000-0000-0000-0000-000000000002')).use_count, 0, 'losing code not counted');
SELECT t_eq((t_ord((SELECT id FROM e3))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000b'::uuid, 'tie keeps the auto offer');
SELECT t_eq((t_ord((SELECT id FROM e4))).offer_source, 'seller'::text, 'seller code 400 beats auto 300');
SELECT t_eq((t_ord((SELECT id FROM e4))).platform_offer_id, NULL::uuid, 'never both: no platform offer with the seller code');
SELECT t_eq((t_ord((SELECT id FROM e4))).sellers_earning, 570::numeric, 'seller code: seller pays (600 - 30)');
SELECT t_eq((t_ord((SELECT id FROM e5))).platform_offer_discount, 300::numeric, 'seller code 100 loses to auto 300');
SELECT t_eq((t_ord((SELECT id FROM e5))).offer_code_text, NULL::text, 'losing seller code not stored');
SELECT t_eq((t_ord((SELECT id FROM e5))).offer_source, NULL::text, 'losing seller code: no offer_source');
SELECT t_eq((t_ord((SELECT id FROM e6))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000b'::uuid, 'promo 250 loses to auto 300');
SELECT t_eq((t_ord((SELECT id FROM e6))).admin_offer_code_id, NULL::uuid, 'losing promo code not stored');
SELECT t_eq((t_ord((SELECT id FROM e7))).offer_source, 'admin'::text, 'promo 600 beats auto 300');
SELECT t_eq((t_ord((SELECT id FROM e7))).platform_offer_id, NULL::uuid, 'promo order has no platform offer');
SELECT t_eq((t_ord((SELECT id FROM e7))).platform_earnings, -550::numeric, 'promo still platform-funded (50 - 600)');

-- ===== F. accepted make-an-offer price → no Thriftverse offer =====
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
CREATE TEMP TABLE po AS SELECT (make_price_offer('10000000-0000-0000-0000-000000000001', 800)).id;
GRANT SELECT ON po TO authenticated;
SELECT t_as('00000000-0000-0000-0000-00000000000a');
SELECT respond_price_offer_seller((SELECT id FROM po),'accept');
SELECT t_as('00000000-0000-0000-0000-0000000000b2');
SELECT t_err(format($$SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,NULL,'BIGSALE','home','b2@x.com',%L)$$,(SELECT id FROM po)), 'OFFER_CODE_NOT_ALLOWED');
CREATE TEMP TABLE f1 AS SELECT t_cod('10000000-0000-0000-0000-000000000001',1,NULL,NULL,NULL,'home','b2@x.com',(SELECT id FROM po)) AS id;
RESET ROLE;
SELECT t_eq((t_ord((SELECT id FROM f1))).items_subtotal, 800::numeric, 'bargain price charged');
SELECT t_eq((t_ord((SELECT id FROM f1))).platform_offer_id, NULL::uuid, 'bargain gets no Thriftverse offer');
SELECT t_eq((t_ord((SELECT id FROM f1))).amount, 970::numeric, 'bargain amount 800 + 170');

-- ===== G. coin order gets the automatic offer =====
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b1');
CREATE TEMP TABLE g1 AS SELECT id FROM create_buyer_coin_order('10000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-00000000000b',1,'B','b1@x.com','98','s','c','d','home',170,'C-1',NULL,NULL);
RESET ROLE;
SELECT t_eq((t_ord((SELECT id FROM g1))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000b'::uuid, 'coin order: auto offer applied');
SELECT t_eq((t_ord((SELECT id FROM g1))).amount, 870::numeric, 'coin order amount 700 + 170');
SELECT t_eq((SELECT thriftcoin FROM profiles WHERE id='00000000-0000-0000-0000-0000000000b1'), 100000 - 870, 'coins deducted on the discounted total');
SELECT t_eq((t_ord((SELECT id FROM g1))).sellers_earning, 950::numeric, 'coin order: seller on full price');
SELECT t_eq((t_ord((SELECT id FROM g1))).platform_earnings, -250::numeric, 'coin order: platform absorbs');
SELECT t_eq((SELECT buyer_user_id FROM platform_offer_usages WHERE order_id=(SELECT id FROM g1)), '00000000-0000-0000-0000-0000000000b1'::uuid, 'coin usage keyed to the buyer');

-- ===== H. caps: max_uses, per-user, budget =====
-- C: 20% Books, max 1 use. Book 333 → 67 (A would give 33).
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,status,starts_at,max_uses) VALUES
 ('a1000000-0000-0000-0000-00000000000c','Books 20% once','auto','percent',20,false,'active',now()-interval '1 day',1);
INSERT INTO platform_offer_targets(offer_id,category_id) VALUES ('a1000000-0000-0000-0000-00000000000c',t_cat('Books'));
CREATE TEMP TABLE h1 AS SELECT t_cod('10000000-0000-0000-0000-000000000006',1,NULL,NULL,NULL) AS id;
CREATE TEMP TABLE h2 AS SELECT t_cod('10000000-0000-0000-0000-000000000006',1,NULL,NULL,NULL) AS id;
SELECT t_eq((t_ord((SELECT id FROM h1))).platform_offer_discount, 67::numeric, 'max_uses: first order gets 20% (67)');
SELECT t_eq((t_ord((SELECT id FROM h2))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000a'::uuid, 'max_uses reached → next best offer');
SELECT t_eq((t_ord((SELECT id FROM h2))).platform_offer_discount, 33::numeric, 'next best is 10% (33)');
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers() WHERE id='a1000000-0000-0000-0000-00000000000c'), 0::bigint, 'used-up offer leaves the live list');
-- per-user: ONCE500 Rs 500 off shoes, once per buyer (A gives 200 on the 2000 sneakers)
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-0000000000b3');
CREATE TEMP TABLE h3 AS SELECT t_cod('10000000-0000-0000-0000-000000000003',1,NULL,NULL,'ONCE500','home','b3@x.com') AS id;
GRANT SELECT ON h3 TO authenticated, anon;
SELECT t_eq(validate_platform_offer_code('ONCE500', t_items('10000000-0000-0000-0000-000000000003'))->>'reason', 'ALREADY_USED', 'per-user limit: signed-in buyer');
CREATE TEMP TABLE h4 AS SELECT t_cod('10000000-0000-0000-0000-000000000003',1,NULL,NULL,'ONCE500','home','b3@x.com') AS id;
SELECT t_as(NULL);
SET ROLE anon;
SELECT t_eq(validate_platform_offer_code('ONCE500', t_items('10000000-0000-0000-0000-000000000003'), 'B3@X.com')->>'reason', 'ALREADY_USED', 'per-user limit: same email as a guest');
SELECT t_eq(validate_platform_offer_code('ONCE500', t_items('10000000-0000-0000-0000-000000000003'), 'guest@x.com')->>'valid', 'true', 'another guest may use it');
CREATE TEMP TABLE h5 AS SELECT t_cod('10000000-0000-0000-0000-000000000003',1,NULL,NULL,'ONCE500','home','guest@x.com') AS id;
CREATE TEMP TABLE h6 AS SELECT t_cod('10000000-0000-0000-0000-000000000003',1,NULL,NULL,'ONCE500','home','GUEST@x.com') AS id;
RESET ROLE;
SELECT t_eq((t_ord((SELECT id FROM h3))).platform_offer_discount, 500::numeric, 'first use of ONCE500');
SELECT t_eq((t_ord((SELECT id FROM h4))).platform_offer_discount, 200::numeric, 'second use by same buyer → auto 10% instead');
SELECT t_eq((t_ord((SELECT id FROM h5))).platform_offer_discount, 500::numeric, 'guest first use');
SELECT t_eq((t_ord((SELECT id FROM h6))).platform_offer_discount, 200::numeric, 'guest second use (email case-insensitive) → auto');
-- budget: D Rs 400 off Sneakers, budget 500 → one order fits, a second (400+400 > 500) doesn't
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,status,starts_at,budget) VALUES
 ('a1000000-0000-0000-0000-00000000000d','Sneakers Rs 400','auto','fixed',400,false,'active',now()-interval '1 day',500);
INSERT INTO platform_offer_targets(offer_id,category_id,subcategory_id) VALUES ('a1000000-0000-0000-0000-00000000000d',t_cat('Shoes'),t_sub('Shoes','Sneakers'));
CREATE TEMP TABLE h7 AS SELECT t_cod('10000000-0000-0000-0000-000000000003',1,NULL,NULL,NULL) AS id;
CREATE TEMP TABLE h8 AS SELECT t_cod('10000000-0000-0000-0000-000000000003',1,NULL,NULL,NULL) AS id;
SELECT t_eq((t_ord((SELECT id FROM h7))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000d'::uuid, 'budget: first order fits');
SELECT t_eq((t_ord((SELECT id FROM h8))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000a'::uuid, 'budget: no partial — next order falls back');
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000d')).total_given, 400::numeric, 'budget never exceeded');
-- quantity 2 of sneakers on D alone would be 800 > budget → falls back to A (400)
SELECT t_eq((SELECT offer_id FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000003',2))), 'a1000000-0000-0000-0000-00000000000a'::uuid, 'budget checked on the whole order');

-- ===== I. cancel / refund gives the use back =====
UPDATE orders SET status = 'cancelled' WHERE id = (SELECT id FROM h1);
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000c')).use_count, 0, 'cancel: use_count back to 0');
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000c')).total_given, 0::numeric, 'cancel: total_given back to 0');
SELECT t_eq((SELECT count(*) FROM platform_offer_usages WHERE order_id=(SELECT id FROM h1)), 0::bigint, 'cancel: usage row removed');
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers() WHERE id='a1000000-0000-0000-0000-00000000000c'), 1::bigint, 'cancel: offer live again');
UPDATE orders SET status = 'refunded' WHERE id = (SELECT id FROM h1);
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000c')).use_count, 0, 'refund after cancel: no double give-back');
UPDATE orders SET status = 'refunded' WHERE id = (SELECT id FROM h7);
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000d')).total_given, 0::numeric, 'refund restores the budget');
SELECT t_eq((t_ord((SELECT id FROM h7))).platform_offer_id, 'a1000000-0000-0000-0000-00000000000d'::uuid, 'refunded order keeps its history');

-- ===== J. record_platform_offer_usage (web settle, service role) =====
INSERT INTO orders(id,seller_id,product_id,quantity,amount,status,buyer_email) VALUES
 ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000006',1,500,'pending','web@x.com'),
 ('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000006',1,500,'cancelled','web@x.com');
SET ROLE service_role;
SELECT t_eq(record_platform_offer_usage('a1000000-0000-0000-0000-00000000000c','20000000-0000-0000-0000-000000000001',NULL,'Web@x.com',67), true, 'settle records');
SELECT t_eq(record_platform_offer_usage('a1000000-0000-0000-0000-00000000000c','20000000-0000-0000-0000-000000000001',NULL,'Web@x.com',67), true, 'settle idempotent');
SELECT t_eq(record_platform_offer_usage('a1000000-0000-0000-0000-00000000000c','20000000-0000-0000-0000-000000000002',NULL,'web@x.com',67), false, 'cancelled order not recorded');
RESET ROLE;
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000c')).use_count, 1, 'settle counted once');
SELECT t_eq((t_ord('20000000-0000-0000-0000-000000000001')).platform_offer_discount, 67::numeric, 'settle fills the order columns');
SELECT t_eq((SELECT buyer_email FROM platform_offer_usages WHERE order_id='20000000-0000-0000-0000-000000000001'), 'web@x.com'::text, 'usage email lower-cased');
INSERT INTO orders(id,seller_id,product_id,quantity,amount,status) VALUES
 ('20000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000006',1,500,'pending');
SET ROLE service_role;
SELECT t_eq(record_platform_offer_usage('a1000000-0000-0000-0000-00000000000c','20000000-0000-0000-0000-000000000003',NULL,'late@x.com',67), true, 'paid order recorded even over the cap');
RESET ROLE;
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000c')).use_count, 2, 'over-cap settle counted');

-- ===== K. campaign gating on real orders =====
-- E: 80% everything but in a DRAFT campaign → ignored; live campaign → wins.
INSERT INTO platform_offers(id,name,mode,discount_type,value,all_categories,status,starts_at,campaign_id) VALUES
 ('a1000000-0000-0000-0000-0000000000ee','Campaign 80%','auto','percent',80,true,'active',now()-interval '1 day','c0000000-0000-0000-0000-000000000001');
SELECT t_eq((SELECT offer_id FROM quote_platform_offer(t_items('10000000-0000-0000-0000-000000000002'))), 'a1000000-0000-0000-0000-00000000000a'::uuid, 'draft campaign: its offer is ignored');
UPDATE campaigns SET status = 'live' WHERE id = 'c0000000-0000-0000-0000-000000000001';
CREATE TEMP TABLE k1 AS SELECT t_cod('10000000-0000-0000-0000-000000000002',1,NULL,NULL,NULL) AS id;
SELECT t_eq((t_ord((SELECT id FROM k1))).platform_offer_id, 'a1000000-0000-0000-0000-0000000000ee'::uuid, 'live campaign: its offer applies');
SELECT t_eq((SELECT campaign_id FROM get_live_platform_offers() WHERE id='a1000000-0000-0000-0000-0000000000ee'), 'c0000000-0000-0000-0000-000000000001'::uuid, 'live list carries campaign_id');
UPDATE campaigns SET status = 'ended' WHERE id = 'c0000000-0000-0000-0000-000000000001';
SELECT t_eq((SELECT count(*) FROM get_live_platform_offers() WHERE id='a1000000-0000-0000-0000-0000000000ee'), 0::bigint, 'ended campaign: offer gone');

-- ===== L. seller earnings summary: gross on the full price =====
CREATE TEMP TABLE l1 AS SELECT t_cod('10000000-0000-0000-0000-000000000008',1,NULL,NULL,NULL) AS id;
SELECT t_eq((t_ord((SELECT id FROM l1))).platform_offer_discount, 300::numeric, 'earnings seller order has the offer');
SET ROLE authenticated;
SELECT t_as('00000000-0000-0000-0000-00000000000e');
SELECT t_eq(((get_seller_earnings_summary(now() - interval '1 day', now() + interval '1 day'))->'totals'->>'gross')::numeric, 1000::numeric, 'gross uses the full price for platform-funded orders');
SELECT t_eq(((get_seller_earnings_summary(now() - interval '1 day', now() + interval '1 day'))->'totals'->>'net')::numeric, 950::numeric, 'net = sellers_earning');
RESET ROLE;

-- ===== M. idempotent re-apply keeps data =====
SET client_min_messages = warning;
\ir :mig
SET client_min_messages = notice;
SELECT t_eq((t_offer('a1000000-0000-0000-0000-00000000000b')).use_count, (SELECT count(*)::int FROM platform_offer_usages WHERE offer_id='a1000000-0000-0000-0000-00000000000b'), 're-apply keeps counters');
SELECT t_eq((SELECT count(*) FROM pg_proc WHERE proname='create_buyer_cod_order'), 1::bigint, 'exactly one create_buyer_cod_order');
SELECT t_eq((SELECT pg_get_function_identity_arguments(oid) LIKE '%p_platform_offer_code text' FROM pg_proc WHERE proname='create_buyer_cod_order'), true, 'cod ends with p_platform_offer_code');
SELECT t_eq((SELECT count(*) FROM pg_proc WHERE proname='create_buyer_coin_order'), 1::bigint, 'exactly one create_buyer_coin_order');
SELECT t_eq((SELECT count(*) FROM products WHERE price_changed_at IS NULL), 0::bigint, 'no product without price_changed_at');
SELECT 'ALL TESTS PASSED' AS result;
