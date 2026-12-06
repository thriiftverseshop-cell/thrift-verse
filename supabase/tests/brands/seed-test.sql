\set ON_ERROR_STOP 1
SET client_min_messages = notice;
-- Part 2: the generated 076 seed on top of 075 (run.sh applied 076 once,
-- saved the counts in seed_counts, then applied it again).
CREATE OR REPLACE FUNCTION t_eq(a anyelement, b anyelement, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'FAIL %: got % expected %', label, a, b; END IF; RAISE NOTICE 'ok: %', label; END $$;
SELECT t_eq((SELECT count(*) FROM subcategories), 128::bigint, '076: 128 sub-categories');
SELECT t_eq((SELECT count(*) > 1000 FROM brands), TRUE, '076: more than 1000 brands');
SELECT t_eq((SELECT count(*) > 2000 FROM brand_subcategories), TRUE, '076: more than 2000 pick-list links');
SELECT t_eq((SELECT count(*) FROM subcategories), (SELECT subs FROM seed_counts), '076 re-run adds no sub-categories');
SELECT t_eq((SELECT count(*) FROM brands), (SELECT brands FROM seed_counts), '076 re-run adds no brands');
SELECT t_eq((SELECT count(*) FROM brand_subcategories), (SELECT links FROM seed_counts), '076 re-run adds no links');
SELECT t_eq((SELECT md5(string_agg((id, sort_order)::text, ',' ORDER BY id)) FROM subcategories), (SELECT sub_order FROM seed_counts), '076 re-run keeps the sub-category order');
SELECT t_eq((SELECT count(*) FROM brands WHERE status <> 'approved' OR NOT is_active), 0::bigint, '076: every brand approved + shown');
SELECT t_eq((SELECT count(*) FROM subcategories WHERE status <> 'approved'), 0::bigint, '076: every sub-category approved');
SELECT t_eq((SELECT count(*) FROM (SELECT slug FROM brands GROUP BY slug HAVING count(*) > 1) d), 0::bigint, '076: brand slugs unique');
SELECT t_eq((SELECT count(*) FROM brands WHERE slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'), 0::bigint, '076: brand slugs well-formed');
SELECT t_eq((SELECT count(*) FROM brand_subcategories bs JOIN subcategories s ON s.id = bs.subcategory_id WHERE s.status <> 'approved'), 0::bigint, '076: links only to approved sub-categories');
SELECT t_eq((SELECT count(*) > 0 FROM products WHERE brand_id IS NOT NULL), TRUE, '076: the backfill ran');
SELECT t_eq((SELECT brand_name FROM products WHERE id = '10000000-0000-0000-0000-000000000001'), 'Nike', '076 backfill: details.brand "  nike "');
SELECT t_eq((SELECT count(*) FROM products WHERE brand_id IS NOT NULL AND authenticity IS NOT NULL), 0::bigint, '076 backfill: authenticity left unknown');
SELECT t_eq((SELECT count(*) FROM products WHERE updated_at <> '2026-01-01'), 0::bigint, '076 leaves listings'' updated_at alone');
SELECT set_config('test.uid', '', false);
SET ROLE anon;
SELECT t_eq((SELECT count(*) > 0 FROM get_brand_options((SELECT s.id FROM subcategories s JOIN categories c ON c.id = s.category_id WHERE c.name = 'Shoes' AND s.name = 'Sneakers'))), TRUE, '076: anon gets the Sneakers pick-list');
SELECT t_eq((SELECT count(*) FROM search_brands('', 100)), 100::bigint, '076: search over all brands');
RESET ROLE;
SELECT 'PASSED';
