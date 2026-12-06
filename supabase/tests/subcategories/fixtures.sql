-- Listings that exist before 071: exact names, odd casing/spaces, a retired
-- name, and a name with no category row at all. updated_at is set in the past
-- so the test can prove the backfill didn't bump it.
INSERT INTO products (id, store_id, title, category, updated_at) VALUES
 ('10000000-0000-0000-0000-000000000001', gen_random_uuid(), 'Denim Jacket',  'Clothing',     '2026-01-01'),
 ('10000000-0000-0000-0000-000000000002', gen_random_uuid(), 'Old sneakers',  ' shoes ',      '2026-01-01'),
 ('10000000-0000-0000-0000-000000000003', gen_random_uuid(), 'Silver ring',   'Jewelry',      '2026-01-01'),
 ('10000000-0000-0000-0000-000000000004', gen_random_uuid(), 'Mystery thing', 'Not a category','2026-01-01');
