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
CREATE OR REPLACE FUNCTION u(i int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-0000-0000-0000000000a' || i)::uuid $$;
CREATE OR REPLACE FUNCTION prod(i int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid $$;
-- Lookups that ignore RLS, so they work under any role.
CREATE OR REPLACE FUNCTION cat(n text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$ SELECT id FROM categories WHERE name = n $$;
CREATE OR REPLACE FUNCTION sub(c text, n text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT s.id FROM subcategories s JOIN categories k ON k.id = s.category_id
  WHERE k.name = c AND s.name = n ORDER BY (s.status = 'rejected'), s.created_at DESC LIMIT 1 $$;
CREATE OR REPLACE FUNCTION br(n text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM brands WHERE name = n ORDER BY (status = 'rejected'), created_at DESC LIMIT 1 $$;
CREATE OR REPLACE FUNCTION brow(n text) RETURNS brands LANGUAGE sql SECURITY DEFINER AS $$ SELECT * FROM brands WHERE id = br(n) $$;
CREATE OR REPLACE FUNCTION pr(i int) RETURNS products LANGUAGE sql SECURITY DEFINER AS $$ SELECT * FROM products WHERE id = prod(i) $$;
-- a listing (as postgres): brand / sub-category by name
CREATE OR REPLACE FUNCTION mkp(i int, store uuid, c text, b text, s text DEFAULT NULL, a text DEFAULT NULL) RETURNS void LANGUAGE sql AS $$
  INSERT INTO products (id, store_id, title, category, brand_id, subcategory_id, authenticity)
  VALUES (prod(i), store, 'Item ' || i, c, br(b), sub(c, s), a) $$;
CREATE OR REPLACE FUNCTION frozen(i int) RETURNS void LANGUAGE plpgsql AS $$
BEGIN ALTER TABLE products DISABLE TRIGGER set_updated_at; UPDATE products SET updated_at = '2026-04-04' WHERE id = prod(i);
ALTER TABLE products ENABLE TRIGGER set_updated_at; END $$;
CREATE OR REPLACE FUNCTION fkeys(c text) RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_path_query_array(fields, '$[*].key')::text FROM categories WHERE name = c $$;
CREATE OR REPLACE FUNCTION nkeys(k text) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM categories c, jsonb_array_elements(c.fields) e WHERE e->>'key' = k $$;
CREATE OR REPLACE FUNCTION visible_brand_names() RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT string_agg(name, ',' ORDER BY name) FROM brands WHERE status = 'approved' AND is_active $$;

-- ===== A. structure + idempotency (075 ran twice in run.sh) =====
SELECT t_eq((SELECT count(*) FROM pg_trigger WHERE tgname = 'zzz_sync_product_brand'), 1::bigint, 'one product brand trigger after two runs');
SELECT t_eq((SELECT count(*) FROM pg_trigger WHERE tgname IN ('brands_before_write', 'brands_after_write', 'set_brands_updated_at',
             'subcategories_after_write', 'subcategories_status_rules')), 5::bigint, 'brand / sub-category triggers exist once');
SELECT t_eq((SELECT string_agg(policyname, ',') FROM pg_policies WHERE tablename = 'subcategories'),
            'Anyone can view approved subcategories', 'subcategories: 071''s open policy replaced');
SELECT t_eq((SELECT count(*) FROM pg_indexes WHERE indexname IN ('subcategories_category_name_key', 'subcategories_category_slug_key')
             AND indexdef LIKE '%WHERE (status <> ''rejected''%'), 2::bigint, 'sub-category unique keys ignore rejected rows');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE status <> 'approved'), 0::bigint, 'existing sub-categories are approved');
SELECT t_eq((pr(9)).subcategory_name, 'Shirts', 'existing listing gets subcategory_name');
SELECT t_eq((pr(9)).updated_at, '2026-01-01'::timestamptz, 'subcategory_name fill leaves updated_at alone');
SELECT t_eq((SELECT count(*) FROM products WHERE brand_id IS NOT NULL OR authenticity IS NOT NULL), 0::bigint, '075 itself backfills no brands');
SELECT t_eq((SELECT count(*) FROM brands), 0::bigint, '075 seeds no brands');

-- ===== B. categories: brand_required + fields clean-up =====
SELECT t_eq((SELECT string_agg(name, ',' ORDER BY name) FROM categories WHERE brand_required),
            'Accessories & Jewelry,Automotive,Bags,Beauty & Health,Clothing,Electronics,Shoes,Sports,Toys', 'brand required for the 9 categories');
SELECT t_eq((SELECT string_agg(name, ',' ORDER BY name) FROM categories WHERE is_active AND NOT brand_required),
            'Books,Furniture,Home & Garden,Other', 'brand optional for the other 4');
SELECT t_eq((SELECT count(*) FROM categories c, jsonb_array_elements(c.fields) e
             WHERE e->>'key' IN ('brand', 'brand_model', 'toy_name_brand', 'product_name_brand', 'brand_type')
                OR e->>'id' IN ('brand', 'brand_model', 'toy_name_brand', 'product_name_brand', 'brand_type')), 0::bigint, 'no free-text brand questions left');
SELECT t_eq((SELECT count(*) FROM fields_before c, jsonb_array_elements(c.fields) e WHERE e->>'key' = 'brand'), 5::bigint, '014 had 5 "brand" questions');
SELECT t_eq((SELECT sum(jsonb_array_length(fields)) FROM categories), (SELECT sum(jsonb_array_length(fields)) - 5 FROM fields_before), 'only the 5 "brand" questions were removed');
SELECT t_eq(nkeys('model'), 3::bigint, 'brand_model -> model (Shoes, Bags, Electronics)');
SELECT t_eq(nkeys('toy_name'), 1::bigint, 'toy_name_brand -> toy_name');
SELECT t_eq(nkeys('product_name'), 5::bigint, 'product_name_brand -> product_name (2 renamed + 3 that 014 already had)');
SELECT t_eq((SELECT count(*) FROM (SELECT c.name, e->>'key' FROM categories c, jsonb_array_elements(c.fields) e GROUP BY 1, 2 HAVING count(*) > 1) d), 0::bigint, 'no category has a field key twice');
SELECT t_eq(nkeys('product_type'), 1::bigint, 'brand_type -> product_type');
SELECT t_eq((SELECT fields->0 FROM categories WHERE name = 'Shoes'),
            '{"id":"model","key":"model","label":"Model name (if any)","type":"text","required":false}'::jsonb, 'Shoes: model field, optional, same position');
SELECT t_eq((SELECT e FROM categories c, jsonb_array_elements(c.fields) e WHERE c.name = 'Toys' AND e->>'key' = 'toy_name'),
            '{"id":"toy_name","key":"toy_name","label":"Toy name","type":"text","required":true}'::jsonb, 'Toys: toy_name keeps type + required');
SELECT t_eq((SELECT e->>'label' FROM categories c, jsonb_array_elements(c.fields) e WHERE c.name = 'Beauty & Health' AND e->>'key' = 'product_type'),
            'Product type', 'Beauty: product_type label');
SELECT t_eq(fkeys('Clothing'), '["material", "original_price", "color", "size", "defects"]', 'Clothing: brand removed, order kept');
SELECT t_eq(fkeys('Shoes'), (SELECT replace(jsonb_path_query_array(fields, '$[*].key')::text, '"brand_model"', '"model"') FROM fields_before WHERE name = 'Shoes'), 'Shoes: order kept');
SELECT t_eq((SELECT fields FROM categories WHERE name = 'Books'), (SELECT fields FROM fields_before WHERE name = 'Books'), 'Books (no brand question) untouched');

-- ===== C. brands table =====
INSERT INTO brands (name) VALUES ('Nike'), ('Adidas'), ('Puma'), ('Samsung'), ('Lego'), ('Calvin Klein'),
  ('Calvin Klein Jeans'), ('H&M'), ('Levi''s'), ('Kenzo');
INSERT INTO brands (name, is_active) VALUES ('Nivea', FALSE);
INSERT INTO brands (name, status, is_active, suggested_by) VALUES ('Zara', 'pending', TRUE, u(2));
SELECT t_eq((brow('Zara')).is_active, FALSE, 'pending brand is forced hidden');
SELECT t_eq((brow('Nike')).slug, 'nike', 'slug made from the name');
SELECT t_eq((brow('H&M')).slug, 'h-m', 'slug: ampersand');
SELECT t_eq((brow('Levi''s')).slug, 'levi-s', 'slug: apostrophe');
SELECT t_eq((brow('Calvin Klein Jeans')).slug, 'calvin-klein-jeans', 'slug: spaces');
INSERT INTO brands (name) VALUES ('H M');
SELECT t_eq((brow('H M')).slug, 'h-m-2', 'slug clash gets -2');
DELETE FROM brands WHERE name = 'H M';
INSERT INTO brands (name) VALUES ('  Tommy    Hilfiger ');
SELECT t_eq((brow('Tommy Hilfiger')).slug, 'tommy-hilfiger', 'name trimmed + spaces collapsed');
UPDATE brands SET name = 'Tommy H' WHERE name = 'Tommy Hilfiger';
SELECT t_eq((brow('Tommy H')).slug, 'tommy-h', 'rename moves an automatic slug');
UPDATE brands SET slug = 'th-custom' WHERE name = 'Tommy H';
UPDATE brands SET name = 'Tommy Hilfiger' WHERE name = 'Tommy H';
SELECT t_eq((brow('Tommy Hilfiger')).slug, 'th-custom', 'rename keeps a hand-set slug');
DELETE FROM brands WHERE name = 'Tommy Hilfiger';
DO $$ BEGIN
  INSERT INTO brands (name) VALUES ('NIKE');
  RAISE EXCEPTION 'FAIL: duplicate brand name (any case) was allowed';
EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'ok: duplicate brand name refused';
END $$;
DO $$ BEGIN
  INSERT INTO brands (name) VALUES (repeat('x', 41));
  RAISE EXCEPTION 'FAIL: 41-character brand name was allowed';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'ok: brand name over 40 characters refused';
END $$;
DO $$ BEGIN
  INSERT INTO brands (name, slug) VALUES ('Bad Slug', 'Bad Slug');
  RAISE EXCEPTION 'FAIL: bad slug was allowed';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'ok: brand slug format enforced';
END $$;
INSERT INTO brands (name, status) VALUES ('nike', 'rejected');
SELECT t_eq((SELECT count(*) FROM brands WHERE lower(name) = 'nike'), 2::bigint, 'a rejected row may share a live name (and slug)');
DELETE FROM brands WHERE name = 'nike' AND status = 'rejected';
UPDATE brands SET status = 'pending' WHERE name = 'Kenzo';
SELECT t_eq((brow('Kenzo')).is_active, FALSE, 'approved -> pending hides it');
UPDATE brands SET status = 'approved', is_active = TRUE WHERE name = 'Kenzo';
SELECT t_eq((brow('Kenzo')).is_active, TRUE, 'approved again can be shown');
-- pick-lists
INSERT INTO brand_subcategories (brand_id, subcategory_id, sort_order) VALUES
  (br('Nike'), sub('Shoes', 'Sneakers'), 0), (br('Adidas'), sub('Shoes', 'Sneakers'), 1), (br('Puma'), sub('Shoes', 'Sneakers'), 1),
  (br('Nivea'), sub('Shoes', 'Sneakers'), 2), (br('Zara'), sub('Shoes', 'Sneakers'), 3), (br('Nike'), sub('Shoes', 'Sports Shoes'), 0),
  (br('Nike'), sub('Clothing', 'T-shirts & Tops'), 0);

-- ===== D. backfill (_backfill_product_brands) =====
SET ROLE anon;
SELECT t_denied('SELECT _backfill_product_brands()');
RESET ROLE;
SET ROLE authenticated;
SELECT t_denied('SELECT _backfill_product_brands()');
RESET ROLE;
SET ROLE service_role;
SELECT t_eq(_backfill_product_brands(), 7, 'backfill: 7 listings matched');
RESET ROLE;
SELECT t_eq((pr(1)).brand_name, 'Nike', 'backfill: details.brand exact, any case, trimmed');
SELECT t_eq((pr(2)).brand_name, 'Nike', 'backfill: brand_model starts with "Nike "');
SELECT t_eq((pr(3)).brand_name, 'Calvin Klein Jeans', 'backfill: longest brand name wins');
SELECT t_eq((pr(4)).brand_id, NULL::uuid, 'backfill: "Nikes running" is not Nike');
SELECT t_eq((pr(5)).brand_name, 'Lego', 'backfill: toy_name_brand equal to a brand (any case)');
SELECT t_eq((pr(6)).brand_name, 'Samsung', 'backfill: extra spaces tidied');
SELECT t_eq((pr(7)).brand_id, NULL::uuid, 'backfill: unknown brand stays empty');
SELECT t_eq((pr(8)).brand_id, NULL::uuid, 'backfill: pending brand not used');
SELECT t_eq((pr(10)).brand_id, NULL::uuid, 'backfill: hidden brand not used');
SELECT t_eq((pr(11)).brand_name, 'Puma', 'backfill: product_name_brand');
SELECT t_eq((pr(12)).brand_name, 'Calvin Klein', 'backfill: details.brand beats brand_model');
SELECT t_eq((SELECT count(*) FROM products WHERE authenticity IS NOT NULL), 0::bigint, 'backfill: authenticity stays unknown');
SELECT t_eq((SELECT count(*) FROM products WHERE updated_at <> '2026-01-01'), 0::bigint, 'backfill leaves updated_at alone');
SELECT t_eq(current_setting('thriftverse.brand_sync', TRUE) IS DISTINCT FROM 'on', TRUE, 'backfill switches the system flag back off');
SELECT t_eq(_backfill_product_brands(), 0, 'backfill again: nothing to do');

-- ===== E. product rules (trigger) =====
SELECT mkp(20, u(1), 'Shoes', 'Nike', 'Sneakers');
SELECT t_eq((pr(20)).authenticity, 'not_sure', 'brand, no answer -> not_sure');
SELECT t_eq((pr(20)).brand_name, 'Nike', 'brand_name filled');
SELECT t_eq((pr(20)).subcategory_name, 'Sneakers', 'subcategory_name filled');
INSERT INTO products (id, store_id, title, category, brand_id, brand_name, authenticity)
  VALUES (prod(21), u(1), 'Item 21', 'Shoes', br('Adidas'), 'Fake name', 'original');
SELECT t_eq(((pr(21)).brand_name, (pr(21)).authenticity)::text, '(Adidas,original)', 'client brand_name ignored; original kept');
SELECT mkp(22, u(1), 'Shoes', 'Nike', NULL, 'unbranded');
SELECT t_eq(((pr(22)).brand_name, (pr(22)).authenticity)::text, '(Nike,not_sure)', 'brand + unbranded -> brand kept, not_sure');
SELECT mkp(23, u(1), 'Shoes', NULL, NULL, 'unbranded');
SELECT t_eq(((pr(23)).brand_id, (pr(23)).authenticity)::text, '(,unbranded)', 'unbranded without brand');
SELECT mkp(24, u(1), 'Shoes', NULL, NULL, 'original');
SELECT t_eq((pr(24)).authenticity, NULL::text, 'original without a brand -> NULL');
INSERT INTO products (id, store_id, title, category, brand_id) VALUES (prod(25), u(1), 'Item 25', 'Shoes', gen_random_uuid());
SELECT t_eq(((pr(25)).brand_id, (pr(25)).brand_name)::text, '(,)', 'unknown brand id -> no brand, no error');
SELECT mkp(26, u(1), 'Shoes', 'Zara', NULL, 'original');
SELECT t_eq((pr(26)).brand_name, 'Zara', 'another seller''s pending brand shows by name');
DO $$ BEGIN
  INSERT INTO products (store_id, title, category, authenticity) VALUES (u(1), 'Copy', 'Shoes', 'first_copy');
  RAISE EXCEPTION 'FAIL: authenticity outside the three values was allowed';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'ok: only original / unbranded / not_sure allowed';
END $$;
UPDATE products SET authenticity = 'unbranded' WHERE id = prod(21);
SELECT t_eq(((pr(21)).brand_id, (pr(21)).brand_name, (pr(21)).authenticity)::text, '(,,unbranded)', 'edit to unbranded (brand untouched) drops the brand');
UPDATE products SET title = 'Renamed' WHERE id = prod(20);
SELECT t_eq(((pr(20)).brand_name, (pr(20)).authenticity)::text, '(Nike,not_sure)', 'unrelated edit keeps brand + answer');
UPDATE products SET title = 'Edited tee' WHERE id = prod(12);
SELECT t_eq(((pr(12)).brand_name, (pr(12)).authenticity)::text, '("Calvin Klein",)', 'unrelated edit keeps a backfilled unknown answer');
SELECT t_eq((pr(12)).updated_at > '2026-01-01', TRUE, 'seller edits still bump updated_at');
UPDATE products SET brand_id = br('Adidas') WHERE id = prod(12);
SELECT t_eq(((pr(12)).brand_name, (pr(12)).authenticity)::text, '(Adidas,not_sure)', 'new brand on an edit -> not_sure');
UPDATE products SET brand_name = 'Hacked' WHERE id = prod(20);
SELECT t_eq((pr(20)).brand_name, 'Nike', 'brand_name can''t be written by hand');
UPDATE products SET brand_id = br('Puma') WHERE id = prod(23);
SELECT t_eq(((pr(23)).brand_name, (pr(23)).authenticity)::text, '(Puma,not_sure)', 'brand picked on an unbranded listing -> not_sure');
UPDATE products SET brand_id = NULL WHERE id = prod(22);
SELECT t_eq(((pr(22)).brand_name, (pr(22)).authenticity)::text, '(,)', 'brand removed -> answer cleared');
UPDATE products SET subcategory_id = sub('Clothing', 'Shirts') WHERE id = prod(20);
SELECT t_eq(((pr(20)).subcategory_id, (pr(20)).subcategory_name)::text, '(,)', 'foreign sub-category -> both cleared');

-- ===== F. renames flow to listings =====
ALTER TABLE products DISABLE TRIGGER set_updated_at;
UPDATE products SET updated_at = '2026-03-03' WHERE brand_id = br('Nike') OR id = prod(9);
ALTER TABLE products ENABLE TRIGGER set_updated_at;
UPDATE brands SET name = 'Nike Inc' WHERE name = 'Nike';
SELECT t_eq((SELECT count(*) FROM products WHERE brand_name = 'Nike'), 0::bigint, 'brand rename: no listing left on the old name');
SELECT t_eq((SELECT count(*) FROM products WHERE brand_name = 'Nike Inc' AND brand_id = br('Nike Inc')), 3::bigint, 'brand rename: listings renamed');
SELECT t_eq((SELECT count(*) FROM products WHERE brand_id = br('Nike Inc') AND updated_at <> '2026-03-03'), 0::bigint, 'brand rename leaves updated_at alone');
SELECT t_eq(current_setting('thriftverse.brand_sync', TRUE) IS DISTINCT FROM 'on', TRUE, 'rename switches the system flag back off');
SELECT t_eq((brow('Nike Inc')).slug, 'nike-inc', 'brand rename moves the slug');
UPDATE brands SET name = 'Nike' WHERE name = 'Nike Inc';
UPDATE subcategories SET name = 'Shirts & Blouses' WHERE id = sub('Clothing', 'Shirts');
SELECT t_eq((pr(9)).subcategory_name, 'Shirts & Blouses', 'sub-category rename flows to listings');
SELECT t_eq((pr(9)).updated_at, '2026-03-03'::timestamptz, 'sub-category rename leaves updated_at alone');
UPDATE subcategories SET name = 'Shirts' WHERE name = 'Shirts & Blouses';
UPDATE brands SET is_active = FALSE WHERE name = 'Kenzo';
UPDATE brands SET is_active = TRUE WHERE name = 'Kenzo';
SELECT t_eq((pr(20)).brand_name, 'Nike', 'other brand edits don''t touch listings');

-- ===== G. who can read / write =====
INSERT INTO subcategories (category_id, name, slug, status, is_active, suggested_by)
  VALUES (cat('Shoes'), 'Mules', 'mules', 'pending', TRUE, u(2));
SELECT t_eq((SELECT is_active FROM subcategories WHERE id = sub('Shoes', 'Mules')), FALSE, 'pending sub-category is forced hidden');
UPDATE subcategories SET status = 'rejected' WHERE id = sub('Shoes', 'Boots');
SELECT t_eq((SELECT is_active FROM subcategories WHERE id = sub('Shoes', 'Boots')), FALSE, 'rejected sub-category is forced hidden');
UPDATE subcategories SET status = 'approved', is_active = TRUE WHERE id = sub('Shoes', 'Boots');
UPDATE subcategories SET is_active = FALSE WHERE id = sub('Clothing', 'Kids'' Clothing');
INSERT INTO subcategories (category_id, name, slug, status) VALUES (cat('Shoes'), 'Junk', 'junk', 'rejected');
SELECT t_as(NULL);
SET ROLE anon;
SELECT t_eq((SELECT string_agg(name, ',' ORDER BY name) FROM brands), visible_brand_names(), 'anon reads approved + shown brands');
SELECT t_eq((SELECT count(*) FROM brands WHERE name IN ('Zara', 'Nivea')), 0::bigint, 'anon: no pending or hidden brands');
SELECT t_eq((SELECT count(*) FROM brand_subcategories WHERE subcategory_id = sub('Shoes', 'Sneakers')), 3::bigint, 'anon: pick-list links of shown brands only');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE name = 'Kids'' Clothing'), 1::bigint, 'anon still reads hidden approved sub-categories');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE name IN ('Mules', 'Junk')), 0::bigint, 'anon: no pending / rejected sub-categories');
SELECT t_denied('INSERT INTO brands (name) VALUES (''Hack'')');
SELECT t_denied('UPDATE brands SET name = ''Hack''');
RESET ROLE;
SELECT t_as(u(2));
SET ROLE authenticated;
SELECT t_eq((SELECT count(*) FROM brands WHERE name = 'Zara'), 1::bigint, 'seller sees their own pending brand');
SELECT t_eq((SELECT count(*) FROM brand_subcategories WHERE brand_id = br('Zara')), 1::bigint, 'seller sees their own pending brand''s links');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE name = 'Mules'), 1::bigint, 'seller sees their own pending sub-category');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE name = 'Junk'), 0::bigint, 'nobody reads rejected sub-categories');
SELECT t_denied('INSERT INTO brand_subcategories (brand_id, subcategory_id) VALUES (' || quote_literal(br('Zara')) || ', ' || quote_literal(sub('Shoes', 'Boots')) || ')');
SELECT t_denied('DELETE FROM brands');
SELECT t_denied('INSERT INTO subcategories (category_id, name, slug) VALUES (' || quote_literal(cat('Shoes')) || ', ''Hack'', ''hack'')');
RESET ROLE;
SELECT t_as(u(1));
SET ROLE authenticated;
SELECT t_eq((SELECT count(*) FROM brands WHERE name = 'Zara'), 0::bigint, 'other sellers don''t see a pending brand');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE name = 'Mules'), 0::bigint, 'other sellers don''t see a pending sub-category');
RESET ROLE;
UPDATE subcategories SET is_active = TRUE WHERE id = sub('Clothing', 'Kids'' Clothing');

-- ===== H. suggest_brand =====
SELECT t_as(NULL);
SET ROLE anon;
SELECT t_denied('SELECT * FROM suggest_brand(''Anon Brand'', NULL)');
RESET ROLE;
SET ROLE authenticated;
SELECT t_err('SELECT * FROM suggest_brand(''No Login'', NULL)', 'Please sign in to suggest a brand.');
SELECT t_as(u(1));
SELECT t_err('SELECT * FROM suggest_brand(''a'', NULL)', 'Brand names need 2 to 40 characters.');
SELECT t_err('SELECT * FROM suggest_brand(''   '', NULL)', 'Brand names need 2 to 40 characters.');
SELECT t_err('SELECT * FROM suggest_brand(NULL, NULL)', 'Brand names need 2 to 40 characters.');
SELECT t_err('SELECT * FROM suggest_brand(' || quote_literal(repeat('b', 41)) || ', NULL)', 'Brand names need 2 to 40 characters.');
SELECT t_err('SELECT * FROM suggest_brand(''Nike!'', NULL)', 'Brand names can use letters, numbers, spaces and & '' . - + only.');
SELECT t_err('SELECT * FROM suggest_brand(''&&'', NULL)', 'Brand names can use letters, numbers, spaces and & '' . - + only.');
SELECT t_err('SELECT * FROM suggest_brand(''Café Noir'', NULL)', 'Brand names can use letters, numbers, spaces and & '' . - + only.');
SELECT t_eq((SELECT (name, status)::text FROM suggest_brand('  New   Brand ', sub('Shoes', 'Sneakers'))), '("New Brand",pending)', 'new brand -> pending, name tidied');
RESET ROLE;
SELECT t_eq(((brow('New Brand')).is_active, (brow('New Brand')).suggested_by, (brow('New Brand')).slug)::text,
            (SELECT (FALSE, u(1), 'new-brand')::text), 'suggestion: hidden, by the seller, with a slug');
SELECT t_eq((brow('New Brand')).suggested_subcategory_id, sub('Shoes', 'Sneakers'), 'suggestion remembers its sub-category');
SELECT t_eq((SELECT count(*) FROM brand_subcategories WHERE brand_id = br('New Brand')), 0::bigint, 'suggestion is never linked automatically');
SELECT t_as(u(1));
SET ROLE authenticated;
SELECT t_eq((SELECT (id, name, status)::text FROM suggest_brand(' nike ', sub('Shoes', 'Boots'))),
            (SELECT (br('Nike'), 'Nike', 'approved')::text), 'existing approved brand returned (any case)');
SELECT t_eq((SELECT (id, status)::text FROM suggest_brand('ZARA', NULL)), (SELECT (br('Zara'), 'pending')::text), 'another seller''s pending brand returned');
SELECT t_eq((SELECT id FROM suggest_brand('new brand', NULL)), br('New Brand'), 'same suggestion twice -> same row');
SELECT t_eq((SELECT name FROM suggest_brand('Dr. Martens', NULL)), 'Dr. Martens', 'dots allowed');
SELECT t_eq((SELECT name FROM suggest_brand('A&F+ 2-go''s', NULL)), 'A&F+ 2-go''s', '& + - '' and digits allowed');
SELECT t_eq((SELECT status FROM suggest_brand('Ghost Sub Brand', gen_random_uuid())), 'pending', 'unknown sub-category id is fine');
RESET ROLE;
SELECT t_eq((brow('Ghost Sub Brand')).suggested_subcategory_id, NULL::uuid, '... and not stored');
SELECT t_eq((SELECT count(*) FROM brand_subcategories WHERE brand_id = br('Nike')), 3::bigint, 'returning a brand adds no links');
-- 20 a day
SELECT t_as(u(3));
SET ROLE authenticated;
DO $$ BEGIN FOR i IN 1..20 LOOP PERFORM suggest_brand('Rate Brand ' || chr(64 + i), NULL); END LOOP; END $$;
SELECT t_err('SELECT * FROM suggest_brand(''Rate Brand U'', NULL)', 'You have suggested a lot of brands today. Please try again tomorrow.');
SELECT t_eq((SELECT name FROM suggest_brand('Puma', NULL)), 'Puma', 'at the limit an existing brand is still returned');
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM brands WHERE suggested_by = u(3)), 20::bigint, '20 suggestions a day per seller');
UPDATE brands SET created_at = now() - interval '25 hours' WHERE suggested_by = u(3);
SET ROLE authenticated;
SELECT t_eq((SELECT status FROM suggest_brand('Rate Brand U', NULL)), 'pending', 'limit resets after 24 hours');
RESET ROLE;

-- ===== I. suggest_subcategory =====
SELECT t_as(NULL);
SET ROLE anon;
SELECT t_denied('SELECT * FROM suggest_subcategory(' || quote_literal(cat('Clothing')) || ', ''Anon Sub'')');
RESET ROLE;
SET ROLE authenticated;
SELECT t_err('SELECT * FROM suggest_subcategory(' || quote_literal(cat('Clothing')) || ', ''No Login'')', 'Please sign in to suggest a sub-category.');
SELECT t_as(u(2));
SELECT t_err('SELECT * FROM suggest_subcategory(' || quote_literal(gen_random_uuid()) || ', ''Polo'')', 'Please pick a category first.');
SELECT t_err('SELECT * FROM suggest_subcategory(' || quote_literal(cat('Jewelry')) || ', ''Polo'')', 'Please pick a category first.');
SELECT t_err('SELECT * FROM suggest_subcategory(' || quote_literal(cat('Clothing')) || ', ''P'')', 'Sub-category names need 2 to 30 characters.');
SELECT t_err('SELECT * FROM suggest_subcategory(' || quote_literal(cat('Clothing')) || ', ' || quote_literal(repeat('p', 31)) || ')', 'Sub-category names need 2 to 30 characters.');
SELECT t_err('SELECT * FROM suggest_subcategory(' || quote_literal(cat('Clothing')) || ', ''Polo/Shirts'')', 'Sub-category names can use letters, numbers, spaces and & '' . - + only.');
SELECT t_eq((SELECT (name, status)::text FROM suggest_subcategory(cat('Clothing'), ' Polo   Shirts ')), '("Polo Shirts",pending)', 'new sub-category -> pending');
RESET ROLE;
SELECT t_eq((SELECT (is_active, slug, sort_order, suggested_by)::text FROM subcategories WHERE id = sub('Clothing', 'Polo Shirts')),
            (SELECT (FALSE, 'polo-shirts', 10, u(2))::text), 'suggested sub-category: hidden, slug, last, by the seller');
SELECT t_as(u(1));
SET ROLE authenticated;
SELECT t_eq((SELECT (id, status)::text FROM suggest_subcategory(cat('Clothing'), 'SHIRTS')), (SELECT (sub('Clothing', 'Shirts'), 'approved')::text), 'existing sub-category returned');
SELECT t_eq((SELECT id FROM suggest_subcategory(cat('Clothing'), 'polo shirts')), sub('Clothing', 'Polo Shirts'), 'another seller''s pending suggestion returned');
SELECT t_eq((SELECT status FROM suggest_subcategory(cat('Sports'), 'Polo Shirts')), 'pending', 'same name allowed in another category');
SELECT t_eq((SELECT name FROM suggest_subcategory(cat('Clothing'), 'Tank Tops')), 'Tank Tops', 'second suggestion');
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM subcategories WHERE name = 'Polo Shirts'), 2::bigint, 'one Polo Shirts per category');
SELECT t_as(u(4));
SET ROLE authenticated;
DO $$ BEGIN FOR i IN 1..10 LOOP PERFORM suggest_subcategory(cat('Other'), 'Rate Sub ' || chr(64 + i)); END LOOP; END $$;
SELECT t_err('SELECT * FROM suggest_subcategory(' || quote_literal(cat('Other')) || ', ''Rate Sub K'')', 'You have suggested a lot of sub-categories today. Please try again tomorrow.');
RESET ROLE;
-- A listing in a pending sub-category of its own category keeps it.
SELECT t_as(u(2));
SET ROLE authenticated;
INSERT INTO products (id, store_id, title, category, subcategory_id) VALUES (prod(30), u(2), 'Polo', 'Clothing', sub('Clothing', 'Polo Shirts'));
INSERT INTO products (id, store_id, title, category, subcategory_id) VALUES (prod(31), u(2), 'Polo 2', 'Clothing', sub('Sports', 'Polo Shirts'));
RESET ROLE;
SELECT t_eq(((pr(30)).subcategory_id, (pr(30)).subcategory_name)::text, (SELECT (sub('Clothing', 'Polo Shirts'), 'Polo Shirts')::text), 'listing keeps a pending sub-category + its name');
SELECT t_eq((pr(31)).subcategory_id, NULL::uuid, 'pending sub-category of another category cleared');

-- ===== J. get_brand_options =====
SELECT t_as(NULL);
SET ROLE anon;
SELECT t_eq((SELECT string_agg(name || ':' || sort_order, ',') FROM get_brand_options(sub('Shoes', 'Sneakers'))), 'Nike:0,Adidas:1,Puma:1', 'options: shown brands, by order then name');
SELECT t_eq((SELECT count(*) FROM get_brand_options(NULL)), 0::bigint, 'options: NULL sub-category -> none');
SELECT t_eq((SELECT count(*) FROM get_brand_options(sub('Shoes', 'Boots'))), 0::bigint, 'options: sub-category without brands -> none');
SELECT t_eq((SELECT string_agg(slug, ',') FROM get_brand_options(sub('Shoes', 'Sports Shoes'))), 'nike', 'options: slug returned');
RESET ROLE;

-- ===== K. search_brands =====
SET ROLE anon;
SELECT t_eq((SELECT string_agg(name, ',') FROM search_brands('ke')), 'Kenzo,Nike', 'search: starts-with first, then contains');
SELECT t_eq((SELECT string_agg(name, ',') FROM search_brands('levis')), 'Levi''s', 'search ignores punctuation');
SELECT t_eq((SELECT string_agg(name, ',') FROM search_brands('LEVI')), 'Levi''s', 'search is case-insensitive');
SELECT t_eq((SELECT string_agg(name, ',') FROM search_brands('h&m')), 'H&M', 'search with &');
SELECT t_eq((SELECT string_agg(name, ',') FROM search_brands('', 3)), 'Adidas,Calvin Klein,Calvin Klein Jeans', 'blank search lists A-Z');
SELECT t_eq((SELECT count(*) FROM search_brands(NULL, 0)), 1::bigint, 'limit held to at least 1');
SELECT t_eq((SELECT count(*) FROM search_brands('%')), 0::bigint, 'no wildcards');
SELECT t_eq((SELECT count(*) FROM search_brands('zara')) + (SELECT count(*) FROM search_brands('nivea')), 0::bigint, 'search skips pending + hidden brands');
SELECT t_eq((SELECT count(*) FROM search_brands('Rate Brand', 1000)), 0::bigint, 'search skips suggestions');
RESET ROLE;

-- ===== L. get_brand_counts (Explore filter) =====
SELECT mkp(40, u(1), 'Sports', 'Nike', 'Football');
SELECT mkp(41, u(4), 'Sports', 'Nike', 'Cricket');         -- verified store
SELECT mkp(42, u(2), 'Sports', 'Nike');
SELECT mkp(43, u(3), 'Sports', 'Nike');                    -- unverified store: hidden
SELECT mkp(44, u(1), 'Sports', 'Nike');
SELECT mkp(45, u(1), 'Sports', 'Nike');
SELECT mkp(46, u(1), 'Sports', 'Nike');
SELECT mkp(47, u(1), 'Sports', 'Nike');
UPDATE products SET availability_count = 0 WHERE id = prod(44);
UPDATE products SET verification_status = 'pending' WHERE id = prod(45);
UPDATE products SET is_active = FALSE WHERE id = prod(46);
UPDATE products SET status = 'out_of_stock' WHERE id = prod(47);
SELECT mkp(48, u(1), 'Sports', 'Adidas', 'Football');
SELECT mkp(49, u(1), 'Sports', 'Nivea');                   -- hidden brand
SELECT mkp(50, u(1), 'Sports', 'Zara');                    -- pending brand
SELECT mkp(51, u(2), 'Shoes', 'Adidas');
SET ROLE anon;
SELECT t_eq((SELECT string_agg(name || ':' || product_count, ',') FROM get_brand_counts('Sports')), 'Nike:3,Adidas:1,Puma:1',
            'counts: live visible listings only, most first then name');
SELECT t_eq((SELECT string_agg(name || ':' || product_count, ',') FROM get_brand_counts('Sports', sub('Sports', 'Football'))), 'Adidas:1,Nike:1', 'counts in one sub-category');
SELECT t_eq((SELECT string_agg(slug, ',') FROM get_brand_counts('Sports', sub('Sports', 'Cricket'))), 'nike', 'counts carry the slug');
SELECT t_eq((SELECT count(*) FROM get_brand_counts('Nope')), 0::bigint, 'unknown category -> none');
SELECT t_eq((SELECT string_agg(brand_id || ':' || product_count, ',' ORDER BY brand_id) FROM get_brand_counts('')),
            (SELECT string_agg(brand_id || ':' || product_count, ',' ORDER BY brand_id) FROM get_brand_counts(NULL)), 'blank category = every category');
SELECT t_eq((SELECT product_count FROM get_brand_counts(NULL) WHERE name = 'Adidas') > 1, TRUE, 'NULL category counts across categories');
RESET ROLE;
UPDATE profiles SET is_verified = TRUE WHERE id = u(3);
SELECT t_eq((SELECT product_count FROM get_brand_counts('Sports') WHERE name = 'Nike'), 4::bigint, 'store verified -> its listings count');
UPDATE profiles SET is_verified = FALSE WHERE id = u(3);

-- ===== M. admin: approve / merge / reject =====
SELECT t_as(u(1));
SET ROLE anon;
SELECT t_denied('SELECT approve_brand(' || quote_literal(br('New Brand')) || ')');
SELECT t_denied('SELECT merge_brand(' || quote_literal(br('Zara')) || ', ' || quote_literal(br('Nike')) || ')');
SELECT t_denied('SELECT reject_brand(' || quote_literal(br('Zara')) || ')');
SELECT t_denied('SELECT approve_subcategory(' || quote_literal(sub('Shoes', 'Mules')) || ')');
SELECT t_denied('SELECT merge_subcategory(' || quote_literal(sub('Shoes', 'Mules')) || ', ' || quote_literal(sub('Shoes', 'Boots')) || ')');
SELECT t_denied('SELECT reject_subcategory(' || quote_literal(sub('Shoes', 'Mules')) || ')');
RESET ROLE;
SET ROLE authenticated;
SELECT t_denied('SELECT approve_brand(' || quote_literal(br('New Brand')) || ', NULL, NULL)');
SELECT t_denied('SELECT merge_brand(' || quote_literal(br('Zara')) || ', ' || quote_literal(br('Nike')) || ')');
SELECT t_denied('SELECT reject_brand(' || quote_literal(br('Zara')) || ')');
SELECT t_denied('SELECT approve_subcategory(' || quote_literal(sub('Shoes', 'Mules')) || ', NULL)');
SELECT t_denied('SELECT merge_subcategory(' || quote_literal(sub('Shoes', 'Mules')) || ', ' || quote_literal(sub('Shoes', 'Boots')) || ')');
SELECT t_denied('SELECT reject_subcategory(' || quote_literal(sub('Shoes', 'Mules')) || ')');
RESET ROLE;
SELECT t_eq((SELECT status FROM brands WHERE id = br('Zara')), 'pending', 'refused calls changed nothing');

-- approve_brand: rename + add to pick-lists
SELECT mkp(60, u(1), 'Shoes', 'New Brand', NULL, 'original');
SELECT t_eq((pr(60)).brand_name, 'New Brand', 'listing shows its own pending brand');
SET ROLE service_role;
SELECT t_eq((SELECT (name, slug, status, is_active)::text FROM approve_brand(br('New Brand'), '  New   Brand Co ', ARRAY[sub('Shoes', 'Sneakers'), sub('Shoes', 'Boots')])),
            '("New Brand Co",new-brand-co,approved,t)', 'approve: renamed, slug follows, approved + shown');
RESET ROLE;
SELECT t_eq((pr(60)).brand_name, 'New Brand Co', 'approve rename flows to listings');
SELECT t_eq((SELECT sort_order FROM brand_subcategories WHERE brand_id = br('New Brand Co') AND subcategory_id = sub('Shoes', 'Sneakers')), 4, 'approve adds it at the end of a pick-list');
SELECT t_eq((SELECT sort_order FROM brand_subcategories WHERE brand_id = br('New Brand Co') AND subcategory_id = sub('Shoes', 'Boots')), 0, 'approve: first in an empty pick-list');
SET ROLE anon;
SELECT t_eq((SELECT count(*) FROM get_brand_options(sub('Shoes', 'Sneakers')) WHERE name = 'New Brand Co'), 1::bigint, 'approved brand joins the public pick-list');
RESET ROLE;
SET ROLE service_role;
SELECT t_eq((SELECT name FROM approve_brand(br('Dr. Martens'))), 'Dr. Martens', 'approve without name / links');
SELECT t_err('SELECT approve_brand(' || quote_literal(br('Ghost Sub Brand')) || ', ''nike'')', 'A brand called "nike" already exists. Merge into it instead.');
SELECT t_err('SELECT approve_brand(' || quote_literal(gen_random_uuid()) || ')', 'Brand not found.');
RESET ROLE;

-- merge_brand: typo into the real brand
SELECT t_as(u(2));
SET ROLE authenticated;
SELECT suggest_brand('Nkie', NULL);
SELECT suggest_brand('Nikey', NULL);
RESET ROLE;
SELECT mkp(61, u(2), 'Shoes', 'Nkie', NULL, 'original');
SELECT frozen(61);
INSERT INTO brand_subcategories (brand_id, subcategory_id, sort_order) VALUES
  (br('Nkie'), sub('Shoes', 'Sneakers'), 9), (br('Nkie'), sub('Shoes', 'Heels'), 2);
SET ROLE service_role;
SELECT t_eq(merge_brand(br('Nikey'), br('Nkie')), 0, 'merge into a pending brand is allowed');
SELECT t_eq(merge_brand(br('Nkie'), br('Nike')), 1, 'merge returns how many listings moved');
RESET ROLE;
SELECT t_eq(((pr(61)).brand_id, (pr(61)).brand_name, (pr(61)).authenticity)::text, (SELECT (br('Nike'), 'Nike', 'original')::text), 'merge moves the listing, keeps its answer');
SELECT t_eq((pr(61)).updated_at, '2026-04-04'::timestamptz, 'merge leaves updated_at alone');
SELECT t_eq((SELECT (status, is_active, merged_into_id)::text FROM brands WHERE name = 'Nkie'), (SELECT ('rejected', FALSE, br('Nike'))::text), 'merged brand: rejected, hidden, points at the target');
SELECT t_eq((SELECT merged_into_id FROM brands WHERE name = 'Nikey'), br('Nike'), 'earlier merges follow on to the final brand');
SELECT t_eq((SELECT sort_order FROM brand_subcategories WHERE brand_id = br('Nike') AND subcategory_id = sub('Shoes', 'Sneakers')), 0, 'merge keeps the target''s own link');
SELECT t_eq((SELECT count(*) FROM brand_subcategories WHERE brand_id = br('Nike') AND subcategory_id = sub('Shoes', 'Heels')), 1::bigint, 'merge moves the new links');
SELECT t_eq((SELECT count(*) FROM brand_subcategories bs JOIN brands b ON b.id = bs.brand_id WHERE b.name = 'Nkie'), 0::bigint, 'merged brand keeps no links');
SET ROLE service_role;
SELECT t_err('SELECT merge_brand(' || quote_literal(br('Nike')) || ', ' || quote_literal(br('Nike')) || ')', 'Pick a different brand to merge into.');
SELECT t_err('SELECT merge_brand(' || quote_literal(br('Adidas')) || ', ' || quote_literal(br('Nkie')) || ')', 'You can''t merge into a rejected brand.');
SELECT t_err('SELECT merge_brand(' || quote_literal(gen_random_uuid()) || ', ' || quote_literal(br('Nike')) || ')', 'Brand not found.');
RESET ROLE;
SELECT t_as(u(1));
SET ROLE authenticated;
SELECT t_eq((SELECT (id, name)::text FROM suggest_brand('nkie', NULL)), (SELECT (br('Nike'), 'Nike')::text), 'typing a merged typo gives the real brand');
SELECT t_eq((SELECT name FROM suggest_brand('NIKEY', NULL)), 'Nike', '... even after a chain of merges');
RESET ROLE;
INSERT INTO products (id, store_id, title, category, brand_id) VALUES (prod(62), u(1), 'Stale id', 'Shoes', (SELECT id FROM brands WHERE name = 'Nkie'));
SELECT t_eq((pr(62)).brand_name, 'Nike', 'a stale merged brand id lands on the real brand');

-- reject_brand
SELECT t_as(u(2));
SET ROLE authenticated;
SELECT suggest_brand('Fakebrand', NULL);
RESET ROLE;
SELECT mkp(63, u(2), 'Shoes', 'Fakebrand', NULL, 'original');
INSERT INTO brand_subcategories (brand_id, subcategory_id) VALUES (br('Fakebrand'), sub('Shoes', 'Heels'));
SET ROLE service_role;
SELECT t_eq(reject_brand(br('Fakebrand')), 1, 'reject returns how many listings lost it');
SELECT t_err('SELECT reject_brand(' || quote_literal(gen_random_uuid()) || ')', 'Brand not found.');
RESET ROLE;
SELECT t_eq(((pr(63)).brand_id, (pr(63)).brand_name, (pr(63)).authenticity)::text, '(,,)', 'rejected brand: listing shows no brand, answer cleared');
SELECT t_eq((SELECT (status, is_active)::text FROM brands WHERE name = 'Fakebrand'), '(rejected,f)', 'rejected brand is rejected + hidden');
SELECT t_eq((SELECT count(*) FROM brand_subcategories bs JOIN brands b ON b.id = bs.brand_id WHERE b.name = 'Fakebrand'), 0::bigint, 'rejected brand leaves every pick-list');
INSERT INTO products (id, store_id, title, category, brand_id, authenticity) VALUES (prod(64), u(1), 'Rejected id', 'Shoes', (SELECT id FROM brands WHERE name = 'Fakebrand'), 'original');
SELECT t_eq(((pr(64)).brand_id, (pr(64)).authenticity)::text, '(,)', 'a rejected brand id is dropped quietly');
SELECT t_as(u(2));
SET ROLE authenticated;
SELECT t_eq((SELECT status FROM suggest_brand('fakebrand', NULL)), 'pending', 'a rejected name can be suggested again');
RESET ROLE;
SELECT t_eq((SELECT count(*) FROM brands WHERE lower(name) = 'fakebrand'), 2::bigint, '... as a new row');
-- deleting a brand clears it from listings
DELETE FROM brands WHERE name = 'Calvin Klein Jeans';
SELECT t_eq(((pr(3)).brand_id, (pr(3)).brand_name)::text, '(,)', 'brand deleted -> listing shows no brand');

-- sub-categories
SELECT t_eq((SELECT count(*) FROM products WHERE id = prod(30) AND subcategory_name = 'Polo Shirts'), 1::bigint, 'listing in a pending sub-category');
SET ROLE service_role;
SELECT t_eq((SELECT (name, slug, status, is_active)::text FROM approve_subcategory(sub('Clothing', 'Polo Shirts'), ' Polo  T-shirts ')),
            '("Polo T-shirts",polo-t-shirts,approved,t)', 'approve sub-category: renamed, slug follows, shown');
SELECT t_err('SELECT approve_subcategory(' || quote_literal(sub('Clothing', 'Tank Tops')) || ', ''shirts'')',
             'A sub-category called "shirts" already exists in this category. Merge into it instead.');
SELECT t_err('SELECT approve_subcategory(' || quote_literal(gen_random_uuid()) || ')', 'Sub-category not found.');
RESET ROLE;
SELECT t_eq((pr(30)).subcategory_name, 'Polo T-shirts', 'approve rename flows to listings');
SELECT mkp(65, u(1), 'Clothing', NULL, 'Tank Tops');
SELECT frozen(65);
INSERT INTO brand_subcategories (brand_id, subcategory_id, sort_order) VALUES (br('Adidas'), sub('Clothing', 'Tank Tops'), 5), (br('Nike'), sub('Clothing', 'Tank Tops'), 5);
SET ROLE service_role;
SELECT t_err('SELECT merge_subcategory(' || quote_literal(sub('Sports', 'Polo Shirts')) || ', ' || quote_literal(sub('Clothing', 'Shirts')) || ')',
             'Both sub-categories must be in the same category.');
SELECT t_err('SELECT merge_subcategory(' || quote_literal(sub('Clothing', 'Shirts')) || ', ' || quote_literal(sub('Clothing', 'Shirts')) || ')',
             'Pick a different sub-category to merge into.');
SELECT t_err('SELECT merge_subcategory(' || quote_literal(sub('Clothing', 'Shirts')) || ', ' || quote_literal(sub('Shoes', 'Junk')) || ')',
             'Both sub-categories must be in the same category.');
SELECT t_eq(merge_subcategory(sub('Clothing', 'Tank Tops'), sub('Clothing', 'T-shirts & Tops')), 1, 'merge sub-category returns listings moved');
RESET ROLE;
SELECT t_eq(((pr(65)).subcategory_id, (pr(65)).subcategory_name)::text, (SELECT (sub('Clothing', 'T-shirts & Tops'), 'T-shirts & Tops')::text), 'merge moves the listing');
SELECT t_eq((pr(65)).updated_at, '2026-04-04'::timestamptz, 'sub-category merge leaves updated_at alone');
SELECT t_eq((SELECT (status, is_active, merged_into_id)::text FROM subcategories WHERE name = 'Tank Tops'),
            (SELECT ('rejected', FALSE, sub('Clothing', 'T-shirts & Tops'))::text), 'merged sub-category: rejected, hidden, points at target');
SELECT t_eq((SELECT string_agg(b.name || ':' || bs.sort_order, ',' ORDER BY b.name) FROM brand_subcategories bs JOIN brands b ON b.id = bs.brand_id
             WHERE bs.subcategory_id = sub('Clothing', 'T-shirts & Tops')), 'Adidas:5,Nike:0', 'merge moves brand links, keeps existing ones');
SELECT t_as(u(1));
SET ROLE authenticated;
SELECT t_eq((SELECT id FROM suggest_subcategory(cat('Clothing'), 'tank tops')), sub('Clothing', 'T-shirts & Tops'), 'typing a merged sub-category gives the target');
RESET ROLE;
SELECT mkp(66, u(1), 'Sports', NULL, 'Polo Shirts');
SET ROLE service_role;
SELECT t_eq(reject_subcategory(sub('Sports', 'Polo Shirts')), 1, 'reject sub-category returns listings affected');
RESET ROLE;
SELECT t_eq(((pr(66)).subcategory_id, (pr(66)).subcategory_name)::text, '(,)', 'rejected sub-category: listing loses it');
SELECT t_as(u(1));
SET ROLE authenticated;
SELECT t_eq((SELECT (name, status)::text FROM suggest_subcategory(cat('Sports'), 'Polo Shirts')), '("Polo Shirts",pending)', 'a rejected sub-category name can be suggested again');
RESET ROLE;
INSERT INTO products (id, store_id, title, category, subcategory_id) VALUES (prod(67), u(1), 'Stale sub', 'Clothing', (SELECT id FROM subcategories WHERE name = 'Tank Tops'));
SELECT t_eq((pr(67)).subcategory_name, 'T-shirts & Tops', 'a stale merged sub-category id lands on the target');
SELECT mkp(68, u(1), 'Shoes', NULL, 'Sneakers');
SELECT t_eq((pr(68)).subcategory_name, 'Sneakers', 'listing in Sneakers');
DELETE FROM subcategories WHERE id = sub('Shoes', 'Sneakers');
SELECT t_eq(((pr(68)).subcategory_id, (pr(68)).subcategory_name)::text, '(,)', 'sub-category deleted -> name cleared too');

-- ===== N. old app builds (no brand columns at all) =====
SELECT t_as(u(1));
SET ROLE authenticated;
INSERT INTO products (id, store_id, title, category, price, details)
  VALUES (prod(70), u(1), 'Old build listing', 'Clothing', 500, '{"brand":"Nike","size":"M"}');
UPDATE products SET title = 'Old build edit', price = 450, details = '{"brand":"Nike","size":"L"}' WHERE id = prod(20);
-- a new build in the same session, through RLS
INSERT INTO products (id, store_id, title, category, subcategory_id, brand_id, authenticity)
  VALUES (prod(71), u(1), 'New build listing', 'Shoes', sub('Shoes', 'Boots'), br('Puma'), 'original');
RESET ROLE;
SELECT t_eq(((pr(70)).brand_id, (pr(70)).brand_name, (pr(70)).authenticity, (pr(70)).category_id)::text,
            (SELECT (NULL::uuid, NULL::text, NULL::text, cat('Clothing'))::text), 'old build insert works, no brand');
SELECT t_eq(((pr(20)).title, (pr(20)).brand_name, (pr(20)).authenticity)::text, '("Old build edit",Nike,not_sure)', 'old build edit keeps brand + answer');
SELECT t_eq(((pr(71)).brand_name, (pr(71)).authenticity, (pr(71)).subcategory_name)::text, '(Puma,original,Boots)', 'new build insert as the seller');

-- ===== O. re-running 075 changes nothing =====
UPDATE categories SET brand_required = FALSE WHERE name = 'Toys';
CREATE TEMP TABLE snap AS SELECT
  (SELECT md5(string_agg((id, name, slug, status, is_active, merged_into_id, suggested_by)::text, ',' ORDER BY id)) FROM brands) AS b,
  (SELECT md5(string_agg((brand_id, subcategory_id, sort_order)::text, ',' ORDER BY brand_id, subcategory_id)) FROM brand_subcategories) AS l,
  (SELECT md5(string_agg((id, name, slug, status, is_active, merged_into_id)::text, ',' ORDER BY id)) FROM subcategories) AS s,
  (SELECT md5(string_agg((id, brand_id, brand_name, authenticity, subcategory_id, subcategory_name, updated_at)::text, ',' ORDER BY id)) FROM products) AS p,
  (SELECT md5(string_agg((name, fields, brand_required)::text, ',' ORDER BY name)) FROM categories) AS c;
SET client_min_messages = warning;
\i :mig
SET client_min_messages = notice;
SELECT t_eq((SELECT md5(string_agg((id, name, slug, status, is_active, merged_into_id, suggested_by)::text, ',' ORDER BY id)) FROM brands), (SELECT b FROM snap), 're-run: brands untouched');
SELECT t_eq((SELECT md5(string_agg((brand_id, subcategory_id, sort_order)::text, ',' ORDER BY brand_id, subcategory_id)) FROM brand_subcategories), (SELECT l FROM snap), 're-run: pick-lists untouched');
SELECT t_eq((SELECT md5(string_agg((id, name, slug, status, is_active, merged_into_id)::text, ',' ORDER BY id)) FROM subcategories), (SELECT s FROM snap), 're-run: sub-categories untouched');
SELECT t_eq((SELECT md5(string_agg((id, brand_id, brand_name, authenticity, subcategory_id, subcategory_name, updated_at)::text, ',' ORDER BY id)) FROM products), (SELECT p FROM snap), 're-run: listings untouched');
SELECT t_eq((SELECT md5(string_agg((name, fields, brand_required)::text, ',' ORDER BY name)) FROM categories), (SELECT c FROM snap), 're-run: fields + an admin''s brand_required change kept');
SELECT t_eq((SELECT count(*) FROM pg_trigger WHERE tgname = 'zzz_sync_product_brand'), 1::bigint, 're-run: still one trigger');

SELECT 'PASSED';
