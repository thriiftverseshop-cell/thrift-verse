\set ON_ERROR_STOP 1
-- Ads as they exist before 070 (written by the old admin form).
INSERT INTO ads (id, title, kind, style, creatives, alt_text, placements, destination_type, destination_value, status, deleted_at)
VALUES
 -- live image ad with a home_hero crop -> becomes an app_home poster
 ('a0000000-0000-0000-0000-000000000001', 'Old image ad', 'offer', 'image',
  '{"home_hero":{"url":"https://cdn/old-hero.jpg","width":1080,"height":360},"explore_top":{"url":"https://cdn/old-explore.jpg","width":1080,"height":540}}',
  'old', ARRAY['home_hero','explore_top'], 'route', '/thriftcoin/buy', 'active', NULL),
 -- paused image ad -> also converted (stays paused)
 ('a0000000-0000-0000-0000-000000000002', 'Paused image ad', 'announcement', 'image',
  '{"home_hero":{"url":"https://cdn/paused.jpg","width":1080,"height":360}}',
  'paused', ARRAY['home_hero'], 'none', NULL, 'paused', NULL),
 -- explore-only image ad -> no 3:1 crop, not converted
 ('a0000000-0000-0000-0000-000000000003', 'Explore only', 'offer', 'image',
  '{"explore_top":{"url":"https://cdn/explore.jpg","width":1080,"height":540}}',
  'x', ARRAY['explore_top'], 'none', NULL, 'active', NULL),
 -- deleted image ad -> not converted
 ('a0000000-0000-0000-0000-000000000004', 'Deleted', 'offer', 'image',
  '{"home_hero":{"url":"https://cdn/deleted.jpg","width":1080,"height":360}}',
  'x', ARRAY['home_hero'], 'none', NULL, 'paused', now()),
 -- draft image ad -> not converted
 ('a0000000-0000-0000-0000-000000000005', 'Draft image', 'offer', 'image',
  '{"home_hero":{"url":"https://cdn/draft.jpg","width":1080,"height":360}}',
  'x', ARRAY['home_hero'], 'none', NULL, 'draft', NULL);

INSERT INTO ads (id, title, kind, style, label, headline, cta_label, placements, destination_type, destination_value, status)
VALUES
 -- text ticket ad -> cannot be a poster
 ('a0000000-0000-0000-0000-000000000006', 'Old ticket', 'offer', 'ticket', 'SALE', '50% ', 'Shop', ARRAY['home_hero'], 'route', '/shop', 'active');
