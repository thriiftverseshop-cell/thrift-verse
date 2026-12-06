\set ON_ERROR_STOP 1
SET client_min_messages = notice;
-- helpers ------------------------------------------------------------
CREATE OR REPLACE FUNCTION t_eq(a anyelement, b anyelement, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'FAIL %: got % expected %', label, a, b; END IF; RAISE NOTICE 'ok: %', label; END $$;
CREATE OR REPLACE FUNCTION cat(n text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM categories WHERE name = n $$;
CREATE OR REPLACE FUNCTION sub(c text, n text) RETURNS uuid LANGUAGE sql AS $$
  SELECT s.id FROM subcategories s JOIN categories k ON k.id = s.category_id WHERE k.name = c AND s.name = n $$;
CREATE OR REPLACE FUNCTION prod(i int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid $$;

-- ===== A. backfill (products listed before 071) =====
SELECT t_eq((SELECT category_id FROM products WHERE id = prod(1)), cat('Clothing'), 'backfill: exact name');
SELECT t_eq((SELECT category_id FROM products WHERE id = prod(2)), cat('Shoes'), 'backfill: case/space-insensitive');
SELECT t_eq((SELECT category FROM products WHERE id = prod(2)), 'Shoes', 'backfill tidies the text to the exact name');
SELECT t_eq((SELECT category_id FROM products WHERE id = prod(3)), cat('Jewelry'), 'backfill: retired name keeps its own (inactive) row');
SELECT t_eq((SELECT category FROM products WHERE id = prod(3)), 'Jewelry', 'backfill does not change a retired name');
SELECT t_eq((SELECT category_id FROM products WHERE id = prod(4)), NULL::uuid, 'backfill: unknown name stays NULL');
SELECT t_eq((SELECT category FROM products WHERE id = prod(4)), 'Not a category', 'unknown name text untouched');
SELECT t_eq((SELECT count(*) FROM products WHERE updated_at <> '2026-01-01'::timestamptz), 0::bigint, 'backfill leaves updated_at alone');

-- ===== B. seed =====
SELECT t_eq((SELECT count(*) FROM subcategories), 111::bigint, 'seed: 111 sub-categories in total');
SELECT t_eq((SELECT count(DISTINCT category_id) FROM subcategories), 13::bigint, 'seed: all 13 live categories');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE category_id = cat('Clothing')), 10::bigint, 'seed: Clothing has 10');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE category_id = cat('Shoes')), 8::bigint, 'seed: Shoes has 8');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE category_id = cat('Other')), 6::bigint, 'seed: Other has 6');
SELECT t_eq((SELECT count(*) FROM subcategories s JOIN categories c ON c.id = s.category_id WHERE NOT c.is_active), 0::bigint, 'seed: nothing under retired categories');
SELECT t_eq((SELECT min(n) FROM (SELECT count(*) n FROM subcategories GROUP BY category_id) x), 6::bigint, 'seed: at least 6 per category');
SELECT t_eq((SELECT max(n) FROM (SELECT count(*) n FROM subcategories GROUP BY category_id) x), 10::bigint, 'seed: at most 10 per category');
SELECT t_eq((SELECT slug FROM subcategories WHERE id = sub('Clothing', 'Kids'' Clothing')), 'kids-clothing', 'seed slug: apostrophe');
SELECT t_eq((SELECT slug FROM subcategories WHERE id = sub('Clothing', 'T-shirts & Tops')), 't-shirts-tops', 'seed slug: ampersand');
SELECT t_eq((SELECT sort_order FROM subcategories WHERE id = sub('Clothing', 'Other clothing')), 9, 'seed: catch-all sorts last');

-- ===== C. idempotency (071 ran twice in run.sh) =====
SELECT t_eq((SELECT count(*) FROM pg_trigger WHERE tgname = 'zz_sync_product_category'), 1::bigint, 'one sync trigger after two runs');
SELECT t_eq((SELECT count(*) FROM pg_trigger WHERE tgname = 'trg_propagate_category_rename'), 1::bigint, 'one rename trigger after two runs');
-- An admin edit (rename + delete) survives a re-run: the seed skips a category that has any.
UPDATE subcategories SET name = 'Coats only', slug = 'coats-only' WHERE id = sub('Clothing', 'Jackets & Coats');
DELETE FROM subcategories WHERE id = sub('Clothing', 'Shirts');
SET client_min_messages = warning;
\i :mig
SET client_min_messages = notice;
SELECT t_eq((SELECT count(*) FROM subcategories WHERE category_id = cat('Clothing')), 9::bigint, 're-run does not re-add a deleted seed');
SELECT t_eq(sub('Clothing', 'Jackets & Coats'), NULL::uuid, 're-run does not undo a rename');
-- A brand-new category gets nothing seeded (no list for it), and a duplicate name is refused.
DO $$ BEGIN
  INSERT INTO subcategories (category_id, name, slug) VALUES (cat('Clothing'), 'coats ONLY', 'coats-2');
  RAISE EXCEPTION 'FAIL: duplicate name (any case) was allowed';
EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'ok: duplicate name in one category refused';
END $$;
DO $$ BEGIN
  INSERT INTO subcategories (category_id, name, slug) VALUES (cat('Clothing'), 'Bad slug', 'Bad Slug');
  RAISE EXCEPTION 'FAIL: bad slug was allowed';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'ok: slug format enforced';
END $$;
INSERT INTO subcategories (category_id, name, slug) VALUES (cat('Sports'), 'Shirts', 'shirts');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE name = 'Shirts'), 1::bigint, 'same name allowed under another category');

-- ===== D. insert sync =====
-- Old app: text only.
INSERT INTO products (id, store_id, title, category) VALUES (prod(10), gen_random_uuid(), 'Old app tee', 'Clothing');
SELECT t_eq((SELECT category_id FROM products WHERE id = prod(10)), cat('Clothing'), 'insert text only -> id filled');
-- New app: id + sub (+ text).
INSERT INTO products (id, store_id, title, category, category_id, subcategory_id)
  VALUES (prod(11), gen_random_uuid(), 'New app boots', 'Shoes', cat('Shoes'), sub('Shoes', 'Boots'));
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(11)), sub('Shoes', 'Boots'), 'insert keeps a matching sub-category');
-- id only: text filled from the id (NOT NULL text column satisfied).
INSERT INTO products (id, store_id, title, category_id) VALUES (prod(12), gen_random_uuid(), 'Id only bag', cat('Bags'));
SELECT t_eq((SELECT category FROM products WHERE id = prod(12)), 'Bags', 'insert id only -> text filled');
-- id wins over a disagreeing text on insert.
INSERT INTO products (id, store_id, title, category, category_id) VALUES (prod(13), gen_random_uuid(), 'Mixed', 'Books', cat('Toys'));
SELECT t_eq((SELECT category FROM products WHERE id = prod(13)), 'Toys', 'insert: id wins over text');
-- Sub-category from another category is cleared, not an error.
INSERT INTO products (id, store_id, title, category, subcategory_id)
  VALUES (prod(14), gen_random_uuid(), 'Wrong sub', 'Clothing', sub('Shoes', 'Boots'));
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(14)), NULL::uuid, 'insert: foreign sub-category nulled');
INSERT INTO products (id, store_id, title, category, subcategory_id)
  VALUES (prod(15), gen_random_uuid(), 'Ghost sub', 'Clothing', gen_random_uuid());
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(15)), NULL::uuid, 'insert: unknown sub-category id nulled (no FK error)');
INSERT INTO products (id, store_id, title, category, subcategory_id)
  VALUES (prod(16), gen_random_uuid(), 'Sub, unknown cat', 'Not a category', sub('Shoes', 'Boots'));
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(16)), NULL::uuid, 'insert: sub with no category nulled');

-- ===== E. update sync =====
-- Old app edit: text changes -> id follows, sub from the old category cleared.
UPDATE products SET category = 'Bags' WHERE id = prod(11);
SELECT t_eq((SELECT category_id FROM products WHERE id = prod(11)), cat('Bags'), 'update text -> id follows');
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(11)), NULL::uuid, 'update text -> old sub cleared');
-- New app edit: id changes -> text follows.
UPDATE products SET category_id = cat('Shoes'), subcategory_id = sub('Shoes', 'Sneakers') WHERE id = prod(11);
SELECT t_eq((SELECT category FROM products WHERE id = prod(11)), 'Shoes', 'update id -> text follows');
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(11)), sub('Shoes', 'Sneakers'), 'update id + matching sub kept');
-- Setting only a sub (admin fix) keeps everything else.
UPDATE products SET subcategory_id = sub('Shoes', 'Heels') WHERE id = prod(11);
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(11)), sub('Shoes', 'Heels'), 'update sub only');
UPDATE products SET subcategory_id = sub('Clothing', 'Dresses & Skirts') WHERE id = prod(11);
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(11)), NULL::uuid, 'update: foreign sub nulled');
-- An unrelated edit (stock) touches neither, and still bumps updated_at normally.
UPDATE products SET subcategory_id = sub('Shoes', 'Heels') WHERE id = prod(11);
ALTER TABLE products DISABLE TRIGGER set_updated_at;
UPDATE products SET updated_at = '2026-02-02' WHERE id = prod(11);
ALTER TABLE products ENABLE TRIGGER set_updated_at;
UPDATE products SET availability_count = 5 WHERE id = prod(11);
SELECT t_eq((SELECT (category, category_id, subcategory_id)::text FROM products WHERE id = prod(11)),
            (SELECT ('Shoes', cat('Shoes'), sub('Shoes', 'Heels'))::text), 'unrelated edit keeps category + sub');
SELECT t_eq((SELECT updated_at > '2026-02-02' FROM products WHERE id = prod(11)), TRUE, 'seller edits still bump updated_at');

-- ===== F. category rename propagates =====
ALTER TABLE products DISABLE TRIGGER set_updated_at;
UPDATE products SET updated_at = '2026-03-03' WHERE category_id = cat('Shoes');
ALTER TABLE products ENABLE TRIGGER set_updated_at;
UPDATE categories SET name = 'Footwear' WHERE name = 'Shoes';
SELECT t_eq((SELECT count(*) FROM products WHERE category = 'Shoes'), 0::bigint, 'rename: no product left on the old name');
SELECT t_eq((SELECT count(*) FROM products WHERE category = 'Footwear'), 2::bigint, 'rename: both shoe products renamed');
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(11)), sub('Footwear', 'Heels'), 'rename keeps the sub-category');
SELECT t_eq((SELECT count(*) FROM products WHERE category = 'Footwear' AND updated_at <> '2026-03-03'), 0::bigint, 'rename leaves updated_at alone');
SELECT t_eq(current_setting('thriftverse.category_sync', TRUE), 'off', 'rename switches the system flag back off');
UPDATE categories SET name = 'Shoes' WHERE name = 'Footwear';
SELECT t_eq((SELECT count(*) FROM products WHERE category = 'Shoes'), 2::bigint, 'rename back');
-- Unrelated category edits don't touch products.
UPDATE categories SET description = 'x' WHERE name = 'Shoes';
SELECT t_eq((SELECT count(*) FROM products WHERE category = 'Shoes' AND updated_at <> '2026-03-03'), 0::bigint, 'description edit touches no product');

-- ===== G. deletes =====
-- Deleting a sub-category clears it on products (admin blocks this in the UI).
DELETE FROM subcategories WHERE id = sub('Shoes', 'Heels');
SELECT t_eq((SELECT subcategory_id FROM products WHERE id = prod(11)), NULL::uuid, 'sub delete -> product sub NULL');
-- Deleting a category keeps its products and their name.
INSERT INTO categories (name) VALUES ('Temp');
INSERT INTO subcategories (category_id, name, slug) VALUES (cat('Temp'), 'Temp sub', 'temp-sub');
INSERT INTO products (id, store_id, title, category, subcategory_id) VALUES (prod(20), gen_random_uuid(), 'Temp item', 'Temp', sub('Temp', 'Temp sub'));
DELETE FROM categories WHERE name = 'Temp';
SELECT t_eq((SELECT (category, category_id, subcategory_id)::text FROM products WHERE id = prod(20)), '(Temp,,)', 'category delete -> product keeps its name, links cleared');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE slug = 'temp-sub'), 0::bigint, 'category delete cascades its sub-categories');

-- ===== H. who can read / write =====
SET ROLE anon;
SELECT t_eq((SELECT count(*) > 100 FROM subcategories), TRUE, 'anon can select sub-categories');
UPDATE subcategories SET is_active = FALSE WHERE TRUE;
RESET ROLE;
SELECT t_eq((SELECT bool_and(is_active) FROM subcategories), TRUE, 'anon cannot update sub-categories');
SET ROLE authenticated;
SELECT t_eq((SELECT count(*) > 100 FROM subcategories), TRUE, 'authenticated can select sub-categories');
DO $$ BEGIN
  INSERT INTO subcategories (category_id, name, slug) VALUES (gen_random_uuid(), 'Hack', 'hack');
  RAISE EXCEPTION 'FAIL: authenticated inserted a sub-category';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok: authenticated cannot insert sub-categories';
END $$;
-- A seller's insert through RLS-limited categories still syncs (SECURITY DEFINER trigger).
INSERT INTO products (id, store_id, title, category, subcategory_id) VALUES (prod(30), gen_random_uuid(), 'Seller insert', 'Clothing', sub('Clothing', 'Dresses & Skirts'));
RESET ROLE;
SELECT t_eq((SELECT (category_id = cat('Clothing') AND subcategory_id = sub('Clothing', 'Dresses & Skirts')) FROM products WHERE id = prod(30)), TRUE, 'seller insert syncs id + keeps sub');

SELECT 'PASSED';
