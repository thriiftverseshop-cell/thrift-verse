\set ON_ERROR_STOP 1
-- Runs after 071, BEFORE 075: sellers, and listings that already exist when
-- 075 lands (old free-text brand answers for the backfill, one with a
-- sub-category for the subcategory_name fill). updated_at is in the past so
-- the tests can prove system edits leave it alone.
INSERT INTO auth.users (id) VALUES
 ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2'),
 ('00000000-0000-0000-0000-0000000000a3'), ('00000000-0000-0000-0000-0000000000a4');
INSERT INTO profiles (id, name, seller_type, is_verified) VALUES
 ('00000000-0000-0000-0000-0000000000a1', 'Closet one', NULL, false),      -- visible closet
 ('00000000-0000-0000-0000-0000000000a2', 'Closet two', 'closet', false),  -- visible closet
 ('00000000-0000-0000-0000-0000000000a3', 'New store', 'store', false),    -- unverified store: hidden (050)
 ('00000000-0000-0000-0000-0000000000a4', 'Big store', 'store', true);     -- verified store: visible
-- The categories' fields as 014 left them, to compare against after 075.
CREATE TABLE fields_before AS SELECT name, fields FROM categories;
INSERT INTO products (id, store_id, title, category, details, updated_at) VALUES
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Tee',        'Clothing',    '{"brand":"  nike "}',                      '2026-01-01'),
 ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'Runners',    'Shoes',       '{"brand_model":"Nike Air Max 90"}',        '2026-01-01'),
 ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a1', 'Tote',       'Bags',        '{"brand_model":"calvin klein jeans tote"}','2026-01-01'),
 ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000a1', 'Trainers',   'Shoes',       '{"brand_model":"Nikes running"}',          '2026-01-01'),
 ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-0000000000a1', 'Blocks',     'Toys',        '{"toy_name_brand":"LEGO"}',                '2026-01-01'),
 ('10000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-0000000000a1', 'Phone',      'Electronics', '{"brand_model":"Samsung   Galaxy S10"}',   '2026-01-01'),
 ('10000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-0000000000a1', 'Shirt',      'Clothing',    '{"brand":"Unknown Co"}',                   '2026-01-01'),
 ('10000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-0000000000a1', 'Dress',      'Clothing',    '{"brand":"Zara"}',                         '2026-01-01'),
 ('10000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-0000000000a1', 'Cream',      'Beauty & Health', '{"brand_type":"Nivea cream"}',          '2026-01-01'),
 ('10000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000a1', 'Ball',       'Sports',      '{"product_name_brand":"Puma football"}',   '2026-01-01'),
 ('10000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-0000000000a1', 'Jacket',     'Clothing',    '{"brand":"calvin klein","brand_model":"Nike x"}', '2026-01-01');
-- An old listing with a sub-category (071) but no subcategory_name yet.
INSERT INTO products (id, store_id, title, category, subcategory_id, updated_at)
SELECT '10000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-0000000000a1', 'Oxford', 'Clothing', s.id, '2026-01-01'
FROM subcategories s JOIN categories c ON c.id = s.category_id WHERE c.name = 'Clothing' AND s.name = 'Shirts';
