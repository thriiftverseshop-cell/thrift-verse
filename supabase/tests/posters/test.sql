\set ON_ERROR_STOP 1
-- helpers ------------------------------------------------------------
CREATE OR REPLACE FUNCTION t_eq(a anyelement, b anyelement, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'FAIL %: got % expected %', label, a, b; END IF; RAISE NOTICE 'ok: %', label; END $$;
CREATE OR REPLACE FUNCTION t_fails(q text, fragment text, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION WHEN others THEN
    IF position(fragment in SQLERRM) = 0 THEN RAISE EXCEPTION 'FAIL %: expected error with % got %', label, fragment, SQLERRM; END IF;
    RAISE NOTICE 'ok: % (rejected)', label; RETURN;
  END;
  RAISE EXCEPTION 'FAIL %: expected an error but it succeeded', label;
END $$;
-- Poster titles for a spot, in order, as one string.
CREATE OR REPLACE FUNCTION t_spot(p text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(title, ',' ORDER BY n), '') FROM (
    SELECT title, row_number() OVER () AS n FROM get_posters(p)) x $$;

-- 1. backfill of old ads ------------------------------------------------
SELECT t_eq((SELECT spots FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000001'), ARRAY['app_home']::text[], 'backfill: live image ad gets app_home');
SELECT t_eq((SELECT poster_wide_url FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000001'), 'https://cdn/old-hero.jpg', 'backfill: wide poster = old home_hero crop');
SELECT t_eq((SELECT poster_tile_url FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000001'), NULL::text, 'backfill: no tile invented');
SELECT t_eq((SELECT spots FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000002'), ARRAY['app_home']::text[], 'backfill: paused image ad converted');
SELECT t_eq((SELECT status FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000002'), 'paused', 'backfill: paused ad stays paused');
SELECT t_eq((SELECT cardinality(spots) FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000003'), 0, 'backfill: explore-only ad has no 3:1 crop, skipped');
SELECT t_eq((SELECT cardinality(spots) FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000004'), 0, 'backfill: deleted ad skipped');
SELECT t_eq((SELECT cardinality(spots) FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000005'), 0, 'backfill: draft ad skipped');
SELECT t_eq((SELECT cardinality(spots) FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000006'), 0, 'backfill: text ticket ad skipped');
SELECT t_eq((SELECT kind || '/' || style FROM ads WHERE id = 'a0000000-0000-0000-0000-000000000001'), 'offer/image', 'backfill: old columns untouched');

-- 2. dropped / kept objects -------------------------------------------
SELECT t_eq(to_regclass('public.ad_placement_settings'), NULL::regclass, 'ad_placement_settings dropped');
SELECT t_eq(to_regprocedure('public.get_ad_placement_settings()'), NULL::regprocedure, 'get_ad_placement_settings dropped');
SELECT t_eq(to_regclass('public.ad_daily_stats') IS NOT NULL, true, 'ad_daily_stats kept');
SELECT t_eq(has_function_privilege('anon', 'public.get_posters(text)', 'execute'), true, 'anon may call get_posters');
SELECT t_eq(has_function_privilege('authenticated', 'public.get_posters(text)', 'execute'), true, 'authenticated may call get_posters');
SELECT t_eq((SELECT provolatile FROM pg_proc WHERE oid = 'public.get_posters(text)'::regprocedure), 's', 'get_posters is stable');
SELECT t_eq((SELECT prosecdef FROM pg_proc WHERE oid = 'public.get_posters(text)'::regprocedure), true, 'get_posters is security definer');

-- 3. fixtures ---------------------------------------------------------
-- A poster row written the way the new admin form writes it (no kind/style,
-- no text, no placements) must be valid.
INSERT INTO ads (id, title, spots, poster_wide_url, poster_tile_url, destination_type, destination_value, starts_at, ends_at, priority, status, created_at) VALUES
 ('b0000000-0000-0000-0000-000000000001', 'P1 home+web', ARRAY['app_home','web_home'], 'https://cdn/p1-wide.jpg', NULL, 'route', '/thriftcoin/buy', now() - interval '1 day', NULL, 10, 'active', now() - interval '3 hours'),
 ('b0000000-0000-0000-0000-000000000002', 'P2 all app+feed', ARRAY['app_home','store_home','web_feed'], 'https://cdn/p2-wide.jpg', 'https://cdn/p2-tile.jpg', 'external_url', 'https://brand.com', now() - interval '1 day', now() + interval '1 day', 50, 'active', now() - interval '5 hours'),
 ('b0000000-0000-0000-0000-000000000003', 'P3 newer same prio', ARRAY['app_home'], 'https://cdn/p3.jpg', NULL, 'none', NULL, now() - interval '1 hour', NULL, 10, 'active', now() - interval '1 hour'),
 ('b0000000-0000-0000-0000-000000000004', 'P4 future', ARRAY['app_home'], 'https://cdn/p4.jpg', NULL, 'none', NULL, now() + interval '1 day', NULL, 99, 'active', now()),
 ('b0000000-0000-0000-0000-000000000005', 'P5 ended', ARRAY['app_home'], 'https://cdn/p5.jpg', NULL, 'none', NULL, now() - interval '3 days', now() - interval '1 day', 99, 'active', now()),
 ('b0000000-0000-0000-0000-000000000006', 'P6 paused', ARRAY['app_home'], 'https://cdn/p6.jpg', NULL, 'none', NULL, now() - interval '1 day', NULL, 99, 'paused', now()),
 ('b0000000-0000-0000-0000-000000000007', 'P7 draft', ARRAY['app_home'], 'https://cdn/p7.jpg', NULL, 'none', NULL, now() - interval '1 day', NULL, 99, 'draft', now());
INSERT INTO ads (id, title, spots, poster_wide_url, destination_type, starts_at, priority, status, deleted_at) VALUES
 ('b0000000-0000-0000-0000-000000000008', 'P8 deleted', ARRAY['app_home'], 'https://cdn/p8.jpg', 'none', now() - interval '1 day', 99, 'active', now());
-- The admin mirrors an app_home poster onto the legacy home_hero placement so
-- older app builds (get_live_ads) show it too.
INSERT INTO ads (id, title, spots, poster_wide_url, placements, creatives, alt_text, destination_type, destination_value, starts_at, priority, status, created_at) VALUES
 ('b0000000-0000-0000-0000-000000000009', 'P9 mirrored', ARRAY['app_home'], 'https://cdn/p9.jpg', ARRAY['home_hero'],
  '{"home_hero":{"url":"https://cdn/p9.jpg","width":1080,"height":360}}', 'P9 mirrored', 'route', '/shop', now() - interval '1 day', 5, 'active', now() - interval '10 hours');

INSERT INTO campaigns (id, slug, name, starts_at, ends_at, status, poster_wide_url, poster_tile_url, created_at, deleted_at) VALUES
 ('c0000000-0000-0000-0000-000000000001', 'live-now', 'C1 live', now() - interval '1 day', now() + interval '5 days', 'live', 'https://cdn/c1-wide.jpg', 'https://cdn/c1-tile.jpg', now() - interval '2 hours', NULL),
 ('c0000000-0000-0000-0000-000000000002', 'soon', 'C2 soon', now() + interval '3 days', now() + interval '10 days', 'coming_soon', 'https://cdn/c2-wide.jpg', NULL, now() - interval '1 hour', NULL),
 ('c0000000-0000-0000-0000-000000000003', 'draft-c', 'C3 draft', now() - interval '1 day', now() + interval '5 days', 'draft', 'https://cdn/c3.jpg', 'https://cdn/c3t.jpg', now(), NULL),
 ('c0000000-0000-0000-0000-000000000004', 'ended-c', 'C4 ended', now() - interval '1 day', now() + interval '5 days', 'ended', 'https://cdn/c4.jpg', 'https://cdn/c4t.jpg', now(), NULL),
 ('c0000000-0000-0000-0000-000000000005', 'live-past', 'C5 past', now() - interval '9 days', now() - interval '1 day', 'live', 'https://cdn/c5.jpg', 'https://cdn/c5t.jpg', now(), NULL),
 ('c0000000-0000-0000-0000-000000000006', 'live-future', 'C6 not open', now() + interval '1 day', now() + interval '5 days', 'live', 'https://cdn/c6.jpg', 'https://cdn/c6t.jpg', now(), NULL),
 ('c0000000-0000-0000-0000-000000000007', 'deleted-c', 'C7 deleted', now() - interval '1 day', now() + interval '5 days', 'live', 'https://cdn/c7.jpg', 'https://cdn/c7t.jpg', now(), now()),
 ('c0000000-0000-0000-0000-000000000008', 'no-poster', 'C8 no poster', now() - interval '1 day', now() + interval '5 days', 'live', NULL, NULL, now(), NULL);

-- 4. get_posters --------------------------------------------------------
SELECT t_eq(t_spot('app_home'), 'C2 soon,C1 live,P2 all app+feed,P3 newer same prio,P1 home+web,P9 mirrored,Old image ad',
  'app_home: campaigns first, then ads by priority then newest; window/status/deleted filtered');
SELECT t_eq(t_spot('store_home'), 'C2 soon,C1 live,P2 all app+feed', 'store_home: only posters ticked for it (+ campaigns)');
SELECT t_eq(t_spot('web_home'), 'C2 soon,C1 live,P1 home+web', 'web_home: only posters ticked for it');
SELECT t_eq(t_spot('web_feed'), 'C1 live,P2 all app+feed', 'web_feed: rows without a tile are skipped (C2)');
SELECT t_eq(t_spot('explore_top'), '', 'unknown spot returns nothing');
SELECT t_eq(t_spot(NULL), '', 'null spot returns nothing');

SELECT t_eq((SELECT image_url FROM get_posters('web_feed') WHERE title = 'P2 all app+feed'), 'https://cdn/p2-tile.jpg', 'web_feed uses the tile');
SELECT t_eq((SELECT image_url FROM get_posters('app_home') WHERE title = 'P2 all app+feed'), 'https://cdn/p2-wide.jpg', 'app_home uses the wide poster');
SELECT t_eq((SELECT image_url FROM get_posters('web_feed') WHERE title = 'C1 live'), 'https://cdn/c1-tile.jpg', 'campaign tile on web_feed');
SELECT t_eq((SELECT image_url FROM get_posters('web_home') WHERE title = 'C1 live'), 'https://cdn/c1-wide.jpg', 'campaign wide on web_home');

SELECT t_eq((SELECT source || '|' || link_type || '|' || link_value || '|' || coming_soon FROM get_posters('app_home') WHERE title = 'C2 soon'),
  'campaign|campaign|soon|true', 'coming-soon campaign: source, link to slug, coming_soon');
SELECT t_eq((SELECT source || '|' || link_type || '|' || link_value || '|' || coming_soon FROM get_posters('app_home') WHERE title = 'C1 live'),
  'campaign|campaign|live-now|false', 'live campaign row');
SELECT t_eq((SELECT source || '|' || link_type || '|' || link_value || '|' || coming_soon FROM get_posters('app_home') WHERE title = 'P2 all app+feed'),
  'ad|external_url|https://brand.com|false', 'ad row with external link');
SELECT t_eq((SELECT link_type || '|' || coalesce(link_value, '<null>') FROM get_posters('app_home') WHERE title = 'P3 newer same prio'),
  'none|<null>', 'ad row with no link');
SELECT t_eq((SELECT id FROM get_posters('app_home') WHERE title = 'Old image ad'), 'a0000000-0000-0000-0000-000000000001'::uuid, 'backfilled ad shows with its own id');

-- status flips are picked up immediately
UPDATE campaigns SET status = 'ended' WHERE slug = 'live-now';
SELECT t_eq(t_spot('store_home'), 'C2 soon,P2 all app+feed', 'ending a campaign removes its poster');
UPDATE campaigns SET status = 'live' WHERE slug = 'live-now';
UPDATE ads SET status = 'paused' WHERE id = 'b0000000-0000-0000-0000-000000000002';
SELECT t_eq(t_spot('store_home'), 'C2 soon,C1 live', 'pausing a poster removes it');
UPDATE ads SET status = 'active' WHERE id = 'b0000000-0000-0000-0000-000000000002';

-- a campaign-banner ad row (old 054 style) never shows as a poster
INSERT INTO ads (id, title, kind, style, label, headline, cta_label, placements, spots, poster_wide_url, destination_type, destination_value, status)
VALUES ('b0000000-0000-0000-0000-00000000000c', 'Old campaign banner', 'announcement', 'ticket', 'L', 'H', 'Go', ARRAY['home_hero'], ARRAY['app_home'], 'https://cdn/x.jpg', 'campaign', 'live-now', 'active');
SELECT t_eq((SELECT count(*) FROM get_posters('app_home') WHERE title = 'Old campaign banner'), 0::bigint, 'campaign-destination ad rows are not posters');
DELETE FROM ads WHERE id = 'b0000000-0000-0000-0000-00000000000c';

-- at most 10
INSERT INTO ads (title, spots, poster_wide_url, destination_type, starts_at, status)
SELECT 'bulk ' || g, ARRAY['web_home'], 'https://cdn/bulk.jpg', 'none', now() - interval '1 day', 'active' FROM generate_series(1, 12) g;
SELECT t_eq((SELECT count(*) FROM get_posters('web_home')), 10::bigint, 'capped at 10 posters');
DELETE FROM ads WHERE title LIKE 'bulk %';

-- 5. constraints --------------------------------------------------------
SELECT t_fails($q$INSERT INTO ads (title, spots, poster_wide_url, destination_type, status) VALUES ('x', ARRAY['web_feed'], 'https://cdn/w.jpg', 'none', 'draft')$q$,
  'ads_poster_has_images', 'web_feed needs a tile poster');
SELECT t_fails($q$INSERT INTO ads (title, spots, destination_type, status) VALUES ('x', ARRAY['app_home'], 'none', 'draft')$q$,
  'ads_poster_has_images', 'any spot needs a wide poster');
SELECT t_fails($q$INSERT INTO ads (title, spots, poster_wide_url, destination_type, status) VALUES ('x', ARRAY['explore'], 'https://cdn/w.jpg', 'none', 'draft')$q$,
  'ads_spots_shape', 'unknown spot rejected');
SELECT t_fails($q$INSERT INTO ads (title, spots, poster_wide_url, destination_type, destination_value, status) VALUES ('x', ARRAY['app_home'], 'https://cdn/w.jpg', 'external_url', 'http://insecure', 'draft')$q$,
  'ads_destination_shape', 'external link must be https (050 check still on)');
SELECT t_fails($q$INSERT INTO ads (title, style, label, headline, cta_label, placements, destination_type, status) VALUES ('x', 'ticket', 'L', 'H', 'Go', ARRAY['sidebar'], 'none', 'draft')$q$,
  'ads_placements_shape', 'legacy placements still limited to the two old slots');
SELECT t_fails($q$INSERT INTO ads (title, kind, style, placements, destination_type, status) VALUES ('x', 'offer', 'ticket', ARRAY['home_hero'], 'none', 'draft')$q$,
  'ads_ticket_has_copy', 'old ticket rule still enforced for text ads');

-- 6. old app builds: get_live_ads still works --------------------------
SELECT t_eq((SELECT string_agg(id::text, ',' ORDER BY id) FROM get_live_ads('home_hero', true)),
  'a0000000-0000-0000-0000-000000000001,a0000000-0000-0000-0000-000000000006,b0000000-0000-0000-0000-000000000009',
  'get_live_ads(home_hero): old ads + the mirrored new poster');
SELECT t_eq((SELECT creative ->> 'url' FROM get_live_ads('home_hero', false) WHERE id = 'b0000000-0000-0000-0000-000000000009'), 'https://cdn/p9.jpg', 'old builds get the mirrored wide poster as their crop');
SELECT t_eq((SELECT count(*) FROM get_live_ads('explore_top', true)), 2::bigint, 'get_live_ads(explore_top) unchanged');

-- 7. record_ad_events ---------------------------------------------------
SELECT record_ad_events('[
  {"ad_id":"b0000000-0000-0000-0000-000000000001","placement":"app_home","type":"impression"},
  {"ad_id":"b0000000-0000-0000-0000-000000000001","placement":"app_home","type":"click"},
  {"ad_id":"b0000000-0000-0000-0000-000000000001","placement":"web_feed","type":"impression"},
  {"ad_id":"b0000000-0000-0000-0000-000000000002","placement":"store_home","type":"impression"},
  {"ad_id":"a0000000-0000-0000-0000-000000000001","placement":"home_hero","type":"impression"},
  {"ad_id":"a0000000-0000-0000-0000-000000000001","placement":"bogus","type":"impression"}
]'::jsonb);
SELECT t_eq((SELECT impressions || '/' || clicks FROM ad_daily_stats WHERE ad_id = 'b0000000-0000-0000-0000-000000000001' AND placement = 'app_home'), '1/1', 'spot events recorded');
SELECT t_eq((SELECT count(*) FROM ad_daily_stats WHERE ad_id = 'b0000000-0000-0000-0000-000000000001' AND placement = 'web_feed'), 0::bigint, 'event for a spot the poster is not in is skipped');
SELECT t_eq((SELECT impressions FROM ad_daily_stats WHERE ad_id = 'b0000000-0000-0000-0000-000000000002' AND placement = 'store_home'), 1, 'store_home event recorded');
SELECT t_eq((SELECT impressions FROM ad_daily_stats WHERE ad_id = 'a0000000-0000-0000-0000-000000000001' AND placement = 'home_hero'), 1, 'legacy placement events still recorded (old builds)');
SELECT t_eq((SELECT count(*) FROM ad_daily_stats WHERE placement = 'bogus'), 0::bigint, 'bogus placement skipped');

-- 8. as anon (the website / guests) -------------------------------------
SET ROLE anon;
SELECT t_eq((SELECT count(*) FROM get_posters('app_home')) > 0, true, 'anon reads posters through the definer function');
RESET ROLE;

SELECT 'PASSED';
