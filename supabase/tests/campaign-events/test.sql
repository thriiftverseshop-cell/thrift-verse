\set ON_ERROR_STOP 1
SET client_min_messages = notice;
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
CREATE OR REPLACE FUNCTION t_as(uid text) RETURNS void LANGUAGE sql AS $$ SELECT set_config('test.uid', coalesce(uid, ''), false) $$;
-- The free delivery the checkout would get for a Rs 1,000 home-delivery cart.
CREATE OR REPLACE FUNCTION t_resolve() RETURNS uuid LANGUAGE sql AS $$
  SELECT campaign_id FROM resolve_free_delivery_for_checkout(1000, 'home', 150) $$;
CREATE OR REPLACE FUNCTION t_lock() RETURNS uuid LANGUAGE sql AS $$
  SELECT campaign_id FROM lock_free_delivery_for_order(1000, 'home', 150) $$;
CREATE OR REPLACE FUNCTION t_active() RETURNS uuid LANGUAGE sql AS $$
  SELECT campaign_id FROM get_active_free_delivery_campaign() $$;
-- Award coins for a completed order and return them.
CREATE OR REPLACE FUNCTION t_award(p_created timestamptz, p_amount numeric, p_method text DEFAULT 'cod') RETURNS integer LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  INSERT INTO orders (status, buyer_email, payment_method, amount, created_at)
  VALUES ('completed', 'asha@example.com', p_method, p_amount, p_created) RETURNING id INTO v_id;
  RETURN award_thriftcoin_for_order(v_id);
END $$;

-- 1. backfill + columns --------------------------------------------------
SELECT t_eq((SELECT has_giveaway FROM campaigns WHERE slug = 'lucky-lakh'), true, 'backfill: Lucky Lakh is a giveaway');
SELECT t_eq((SELECT has_giveaway FROM campaigns WHERE slug = 'old-contest'), true, 'backfill: older campaign is a giveaway');
SELECT t_eq((SELECT column_default FROM information_schema.columns WHERE table_name = 'campaigns' AND column_name = 'has_giveaway'), 'false', 'new campaigns default to no giveaway');
SELECT t_eq((SELECT ended_at IS NULL FROM campaigns WHERE slug = 'old-contest'), true, 'ended_at not invented for old rows');

-- 2. constraints ---------------------------------------------------------
SELECT t_eq((SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'dt_entries_code_key'), 'UNIQUE (campaign_id, participation_code)', 'dt_entries_code_key is per campaign, same name');
SELECT t_eq((SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'dt_entries_whatsapp_phone_key'), 'UNIQUE (campaign_id, whatsapp_phone)', 'dt_entries_whatsapp_phone_key is per campaign, same name');
SELECT t_eq((SELECT count(*)::int FROM pg_constraint WHERE conrelid = 'public.discover_thriftverse_entries'::regclass AND contype = 'u' AND conname IN ('dt_entries_code_key', 'dt_entries_whatsapp_phone_key')), 2, 'exactly one of each');

-- fixtures ---------------------------------------------------------------
-- A non-giveaway event with NO activities: allowed now.
INSERT INTO campaigns (id, slug, name, summary, starts_at, ends_at, status, has_giveaway, activities, coin_boost_multiplier) VALUES
 ('c2000000-0000-0000-0000-000000000001', 'winter-sale', 'Winter Sale', 'Jackets and shoes, cheaper all week.', now() - interval '2 days', now() + interval '5 days', 'live', false, '{}', 2),
 ('c2000000-0000-0000-0000-000000000002', 'second-giveaway', 'Second giveaway', NULL, now() - interval '1 day', now() + interval '5 days', 'live', true, ARRAY['reel'], NULL),
 ('c2000000-0000-0000-0000-000000000003', 'draft-one', 'Draft one', NULL, now() - interval '10 days', now() + interval '5 days', 'draft', false, '{}', 4),
 ('c2000000-0000-0000-0000-000000000004', 'soon', 'Soon', NULL, now() + interval '3 days', now() + interval '10 days', 'coming_soon', false, '{}', NULL),
 ('c2000000-0000-0000-0000-000000000005', 'past-boost', 'Past boost', NULL, now() - interval '40 days', now() - interval '30 days', 'ended', false, '{}', 3),
 ('c2000000-0000-0000-0000-000000000006', 'cut-short', 'Cut short', NULL, now() - interval '10 days', now() + interval '10 days', 'live', false, '{}', 5),
 ('c2000000-0000-0000-0000-000000000007', 'gone', 'Gone', NULL, now() - interval '1 day', now() + interval '5 days', 'live', false, '{}', NULL),
 ('c2000000-0000-0000-0000-000000000008', 'half-boost', 'Half boost', NULL, now() - interval '3 days', now() + interval '3 days', 'live', false, '{}', 1.5);
UPDATE campaigns SET deleted_at = now() WHERE slug = 'gone';
SELECT t_eq((SELECT has_giveaway FROM campaigns WHERE slug = 'winter-sale'), false, 'non-giveaway campaign with no activities inserts');
SELECT t_fails($q$INSERT INTO campaigns (slug, name, starts_at, ends_at, has_giveaway, activities) VALUES ('bad-give', 'Bad', now(), now() + interval '1 day', true, '{}')$q$, 'campaigns_activities_shape', 'giveaway still needs an activity');
SELECT t_fails($q$INSERT INTO campaigns (slug, name, starts_at, ends_at, activities) VALUES ('bad-act', 'Bad', now(), now() + interval '1 day', ARRAY['dance'])$q$, 'campaigns_activities_shape', 'unknown activity still refused');
SELECT t_fails($q$UPDATE campaigns SET summary = repeat('x', 281) WHERE slug = 'winter-sale'$q$, 'campaigns_summary_len', 'summary over 280 refused');
SELECT t_fails($q$UPDATE campaigns SET coin_boost_multiplier = 1 WHERE slug = 'winter-sale'$q$, 'campaigns_coin_boost_range', 'boost of 1x refused');
SELECT t_fails($q$UPDATE campaigns SET coin_boost_multiplier = 5.5 WHERE slug = 'winter-sale'$q$, 'campaigns_coin_boost_range', 'boost over 5x refused');
UPDATE campaigns SET coin_boost_multiplier = 5 WHERE slug = 'cut-short';
SELECT t_eq((SELECT coin_boost_multiplier FROM campaigns WHERE slug = 'cut-short'), 5::numeric, 'boost of 5x allowed');

-- 3. entries per campaign ------------------------------------------------
-- Asha enters the second giveaway with the number that already entered Lucky Lakh on the web.
SELECT t_as('00000000-0000-0000-0000-0000000000a1');
SELECT t_eq(check_campaign_whatsapp('lucky-lakh', '9811111111'), false, 'check: number taken in Lucky Lakh');
SELECT t_eq(check_campaign_whatsapp('second-giveaway', '9811111111'), true, 'check: same number free in another campaign');
SELECT t_eq(submit_campaign_entry('second-giveaway', 'Asha Rai', '9811111111', '{}'::jsonb, 'reel', 'https://instagram.com/reel/a1') ->> 'ok', 'true', 'same phone enters a second campaign');
SELECT t_eq(submit_campaign_entry('second-giveaway', 'Asha Rai', '9811111111', '{}'::jsonb, 'reel', 'https://instagram.com/reel/a1') ->> 'error', 'already_entered', 'not twice in the same campaign');
SELECT t_eq(check_campaign_whatsapp('second-giveaway', '9811111111'), true, 'check: your own entry does not count against you');
SELECT t_eq(submit_campaign_entry('winter-sale', 'Asha Rai', '9811111111', '{}'::jsonb, 'reel', 'https://instagram.com/reel/a1') ->> 'error', 'not_found', 'no entries for a campaign without a giveaway');
SELECT t_eq(resubmit_campaign_entry('winter-sale', 'Asha Rai', '9811111111', '{}'::jsonb, 'reel', 'https://instagram.com/reel/a1') ->> 'error', 'not_found', 'no resubmit for a campaign without a giveaway');
SELECT t_as('00000000-0000-0000-0000-0000000000a2');
SELECT t_eq(check_campaign_whatsapp('second-giveaway', '9811111111'), false, 'check: someone else''s number taken in this campaign');
SELECT t_eq(check_campaign_whatsapp('winter-sale', '9811111111'), true, 'check: campaign without entries says available');
SELECT t_eq(submit_campaign_entry('second-giveaway', 'Bikash', '9811111111', '{}'::jsonb, 'reel', 'https://instagram.com/reel/b1') ->> 'error', 'whatsapp_taken', 'same phone twice in one campaign -> whatsapp_taken');
SELECT t_eq(submit_campaign_entry('second-giveaway', 'Bikash', '9822222222', '{}'::jsonb, 'reel', 'https://instagram.com/reel/b1') ->> 'ok', 'true', 'another number enters');
SELECT t_as(NULL);
-- Codes: the same code may exist in two campaigns, never twice in one.
INSERT INTO discover_thriftverse_entries (campaign_id, participation_code, full_name, whatsapp_phone, thriftverse_username, activity, reel_url)
VALUES ('c2000000-0000-0000-0000-000000000002', '111111', 'Code Twin', '+9779833333333', 'twin', 'reel', 'https://instagram.com/reel/t');
SELECT t_eq((SELECT count(*)::int FROM discover_thriftverse_entries WHERE participation_code = '111111'), 2, 'same code in two campaigns');
SELECT t_fails($q$INSERT INTO discover_thriftverse_entries (campaign_id, participation_code, full_name, whatsapp_phone, thriftverse_username, activity, reel_url)
  VALUES ('c2000000-0000-0000-0000-000000000002', '111111', 'Clash', '+9779844444444', 'clash', 'reel', 'https://instagram.com/reel/c')$q$, 'dt_entries_code_key', 'same code twice in one campaign');
SELECT t_fails($q$INSERT INTO discover_thriftverse_entries (participation_code, full_name, whatsapp_phone, thriftverse_username, activity, reel_url)
  VALUES ('222222', 'Web Again', '+9779811111111', 'webby2', 'reel', 'https://instagram.com/reel/w')$q$, 'dt_entries_whatsapp_phone_key', 'web form: same number twice in Lucky Lakh still refused');

-- 4. coin boost ----------------------------------------------------------
-- cod 1%, eSewa 2% (stub settings). Rs 1,000 cod = 10 coins unboosted.
SELECT t_eq(t_award(now() - interval '60 days', 1000), 10, 'no campaign window: 1x');
-- Ended early: ended_at is stamped and cuts the 5x window short.
UPDATE campaigns SET status = 'ended' WHERE slug = 'cut-short';
SELECT t_eq((SELECT ended_at IS NOT NULL FROM campaigns WHERE slug = 'cut-short'), true, 'ended_at stamped when ended');
UPDATE campaigns SET ended_at = now() - interval '2 days' WHERE slug = 'cut-short';
SELECT t_eq(t_award(now() - interval '3 days', 1000), 50, 'ended early: order before the end keeps 5x (bigger than 1.5x)');
SELECT t_eq(t_award(now() - interval '1 day', 1000), 20, 'ended early: order after the end loses 5x (winter 2x applies)');
SELECT t_eq(t_award(now() - interval '1 hour', 1000), 20, 'inside live 2x + 1.5x windows: max = 2x, draft 4x ignored');
SELECT t_eq(t_award(now() - interval '1 hour', 1000, 'esewa'), 40, 'eSewa 2% x 2');
SELECT t_eq(t_award(now() - interval '35 days', 1000), 30, 'ended campaign: orders placed in its window keep 3x');
SELECT t_eq(t_award(now() - interval '35 days', 999), 29, 'rounds down like before');
UPDATE campaigns SET status = 'live' WHERE slug = 'cut-short';
SELECT t_eq((SELECT ended_at FROM campaigns WHERE slug = 'cut-short'), NULL::timestamptz, 'ended_at cleared when live again');
UPDATE campaigns SET status = 'ended', coin_boost_multiplier = NULL WHERE slug = 'cut-short';
SELECT t_eq((SELECT thriftcoin FROM profiles WHERE store_username = 'asha'), 10+50+20+20+40+30+29, 'coins credited to the buyer');
SELECT t_eq((SELECT thriftcoin FROM profiles WHERE store_username = 'bikash_store'), 0, 'other accounts untouched');

-- 5. free delivery gate --------------------------------------------------
INSERT INTO free_delivery_campaigns (id, name, condition_type, starts_at, is_active) VALUES
 ('f0000000-0000-0000-0000-000000000001', 'Always on', 'date_window', now() - interval '1 day', true);
SELECT t_eq(t_resolve(), 'f0000000-0000-0000-0000-000000000001'::uuid, 'unlinked: resolve unchanged');
SELECT t_eq(t_lock(), 'f0000000-0000-0000-0000-000000000001'::uuid, 'unlinked: lock unchanged');
SELECT t_eq(t_active(), 'f0000000-0000-0000-0000-000000000001'::uuid, 'unlinked: banner unchanged');
INSERT INTO free_delivery_campaigns (id, name, condition_type, max_uses, is_active, campaign_id, min_order_amount, delivery_methods) VALUES
 ('f0000000-0000-0000-0000-000000000002', 'Winter free delivery', 'usage_cap', 100, false, 'c2000000-0000-0000-0000-000000000001', 1500, ARRAY['home']);
SELECT admin_activate_free_delivery_campaign('f0000000-0000-0000-0000-000000000002');
SELECT t_eq((SELECT campaign_id FROM resolve_free_delivery_for_checkout(1600, 'home', 150)), 'f0000000-0000-0000-0000-000000000002'::uuid, 'linked + campaign live: resolve applies');
SELECT t_eq((SELECT campaign_id FROM lock_free_delivery_for_order(1600, 'home', 150)), 'f0000000-0000-0000-0000-000000000002'::uuid, 'linked + campaign live: lock applies');
SELECT t_eq(t_resolve(), NULL::uuid, 'linked: its own min order still applies');
SELECT t_eq(t_active(), 'f0000000-0000-0000-0000-000000000002'::uuid, 'linked + campaign live: banner shows');
UPDATE campaigns SET status = 'coming_soon' WHERE slug = 'winter-sale';
SELECT t_eq((SELECT campaign_id FROM resolve_free_delivery_for_checkout(1600, 'home', 150)), NULL::uuid, 'linked + campaign not live: resolve off');
SELECT t_eq((SELECT campaign_id FROM lock_free_delivery_for_order(1600, 'home', 150)), NULL::uuid, 'linked + campaign not live: lock off');
SELECT t_eq(t_active(), NULL::uuid, 'linked + campaign not live: banner off');
UPDATE campaigns SET status = 'live', ends_at = now() - interval '1 minute', starts_at = now() - interval '3 days' WHERE slug = 'winter-sale';
SELECT t_eq((SELECT campaign_id FROM lock_free_delivery_for_order(1600, 'home', 150)), NULL::uuid, 'linked + campaign past its end: lock off');
UPDATE campaigns SET ends_at = now() + interval '5 days' WHERE slug = 'winter-sale';
SELECT t_eq((SELECT campaign_id FROM lock_free_delivery_for_order(1600, 'home', 150)), 'f0000000-0000-0000-0000-000000000002'::uuid, 'live again: lock back on');
SELECT t_fails($q$INSERT INTO free_delivery_campaigns (name, condition_type, max_uses, is_active, campaign_id) VALUES ('Dup', 'usage_cap', 5, false, 'c2000000-0000-0000-0000-000000000001')$q$, 'free_delivery_campaigns_one_per_campaign', 'one free delivery per campaign');
-- Hard-deleting the campaign unlinks (ON DELETE SET NULL).
INSERT INTO campaigns (id, slug, name, starts_at, ends_at, status) VALUES ('c2000000-0000-0000-0000-000000000009', 'temp', 'Temp', now(), now() + interval '1 day', 'draft');
INSERT INTO free_delivery_campaigns (id, name, condition_type, max_uses, is_active, campaign_id) VALUES ('f0000000-0000-0000-0000-000000000003', 'Temp FD', 'usage_cap', 5, false, 'c2000000-0000-0000-0000-000000000009');
DELETE FROM campaigns WHERE id = 'c2000000-0000-0000-0000-000000000009';
SELECT t_eq((SELECT campaign_id FROM free_delivery_campaigns WHERE id = 'f0000000-0000-0000-0000-000000000003'), NULL::uuid, 'deleting a campaign unlinks its free delivery');

-- 6. get_campaign_page ---------------------------------------------------
INSERT INTO platform_offers (id, name, mode, code, discount_type, value, max_discount, min_order, all_categories, status, campaign_id, created_at) VALUES
 ('0f000000-0000-0000-0000-000000000001', '20% off jackets', 'auto', NULL, 'percent', 20, 500, NULL, false, 'active', 'c2000000-0000-0000-0000-000000000001', now() - interval '2 hours'),
 ('0f000000-0000-0000-0000-000000000002', 'WINTER100', 'code', 'WINTER100', 'fixed', 100, NULL, 1000, true, 'active', 'c2000000-0000-0000-0000-000000000001', now() - interval '1 hour'),
 ('0f000000-0000-0000-0000-000000000003', 'Paused one', 'auto', NULL, 'percent', 10, NULL, NULL, true, 'paused', 'c2000000-0000-0000-0000-000000000001', now()),
 ('0f000000-0000-0000-0000-000000000004', 'Soon offer', 'auto', NULL, 'percent', 10, NULL, NULL, true, 'active', 'c2000000-0000-0000-0000-000000000004', now()),
 ('0f000000-0000-0000-0000-000000000005', 'Not linked', 'auto', NULL, 'percent', 10, NULL, NULL, true, 'active', NULL, now());
INSERT INTO platform_offers (id, name, mode, discount_type, value, all_categories, status, campaign_id, max_uses, use_count) VALUES
 ('0f000000-0000-0000-0000-000000000006', 'Used up', 'auto', 'percent', 10, true, 'active', 'c2000000-0000-0000-0000-000000000001', 5, 5);
INSERT INTO platform_offers (id, name, mode, discount_type, value, all_categories, status, campaign_id, ends_at, starts_at) VALUES
 ('0f000000-0000-0000-0000-000000000007', 'Over', 'auto', 'percent', 10, true, 'active', 'c2000000-0000-0000-0000-000000000001', now() - interval '1 hour', now() - interval '2 days');
INSERT INTO categories (id, name) VALUES ('ca000000-0000-0000-0000-000000000001', 'Shoes'), ('ca000000-0000-0000-0000-000000000002', 'Clothing');
INSERT INTO subcategories (id, category_id, name) VALUES ('cb000000-0000-0000-0000-000000000001', 'ca000000-0000-0000-0000-000000000002', 'Jackets');
INSERT INTO platform_offer_targets (offer_id, category_id, subcategory_id) VALUES
 ('0f000000-0000-0000-0000-000000000001', 'ca000000-0000-0000-0000-000000000001', NULL),
 ('0f000000-0000-0000-0000-000000000001', 'ca000000-0000-0000-0000-000000000002', 'cb000000-0000-0000-0000-000000000001');

SELECT t_eq(get_campaign_page('draft-one'), NULL::jsonb, 'page: draft -> null');
SELECT t_eq(get_campaign_page('gone'), NULL::jsonb, 'page: deleted -> null');
SELECT t_eq(get_campaign_page('nope'), NULL::jsonb, 'page: unknown -> null');
SELECT t_eq((SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(get_campaign_page('winter-sale')) k), ARRAY['campaign','free_delivery','offers'], 'page: top-level keys');
SELECT t_eq((SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(get_campaign_page('winter-sale') -> 'campaign') k),
  ARRAY['coin_boost_multiplier','coming_soon','ended','ends_at','has_giveaway','id','is_live','name','poster_tile_url','poster_wide_url','slug','starts_at','status','summary','tagline','updated_at'], 'page: campaign keys');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{campaign,is_live}', 'true', 'page: live campaign is_live');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{campaign,has_giveaway}', 'false', 'page: has_giveaway');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{campaign,coin_boost_multiplier}', '2', 'page: coin boost');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{campaign,summary}', 'Jackets and shoes, cheaper all week.', 'page: summary');
SELECT t_eq((SELECT string_agg(o ->> 'name', ',') FROM jsonb_array_elements(get_campaign_page('winter-sale') -> 'offers') o), '20% off jackets,WINTER100', 'page: only live linked offers (paused, used up, past and unlinked left out)');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{offers,0,code}', NULL::text, 'page: automatic offer has no code');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{offers,1,code}', 'WINTER100', 'page: code offer shows its code');
SELECT t_eq(get_campaign_page('winter-sale') #> '{offers,0,category_ids}', '["ca000000-0000-0000-0000-000000000001"]'::jsonb, 'page: whole categories');
SELECT t_eq(get_campaign_page('winter-sale') #> '{offers,0,subcategory_ids}', '["cb000000-0000-0000-0000-000000000001"]'::jsonb, 'page: sub-categories');
SELECT t_eq((get_campaign_page('winter-sale') #>> '{offers,0,max_discount}')::numeric, 500::numeric, 'page: max discount');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{offers,1,all_categories}', 'true', 'page: all categories flag');
SELECT t_eq(get_campaign_page('winter-sale') -> 'free_delivery', '{"active": true, "min_order_amount": 1500, "delivery_methods": ["home"]}'::jsonb, 'page: free delivery summary');
SELECT t_eq(get_campaign_page('soon') #>> '{campaign,coming_soon}', 'true', 'page: coming soon flag');
SELECT t_eq(get_campaign_page('soon') -> 'offers', '[]'::jsonb, 'page: no offers until live');
SELECT t_eq(get_campaign_page('soon') -> 'free_delivery', 'null'::jsonb, 'page: no free delivery linked -> null');
SELECT t_eq(get_campaign_page('past-boost') #>> '{campaign,ended}', 'true', 'page: ended campaign still has a page');
SELECT t_eq(get_campaign_page('past-boost') -> 'offers', '[]'::jsonb, 'page: ended -> no offers');
SELECT t_eq(get_campaign_page('lucky-lakh') #>> '{campaign,has_giveaway}', 'true', 'page: Lucky Lakh has a giveaway');
UPDATE campaigns SET status = 'coming_soon' WHERE slug = 'winter-sale';
SELECT t_eq(get_campaign_page('winter-sale') #>> '{free_delivery,active}', 'false', 'page: free delivery inactive while campaign not live');
SELECT t_eq(get_campaign_page('winter-sale') -> 'offers', '[]'::jsonb, 'page: offers hidden while campaign not live');
UPDATE campaigns SET status = 'live' WHERE slug = 'winter-sale';
SELECT t_eq((SELECT string_agg(slug, ',' ORDER BY slug) FROM get_live_campaign_slugs()), 'half-boost,lucky-lakh,second-giveaway,winter-sale', 'live slugs for the sitemap');

-- 7. grants + function shape ---------------------------------------------
SELECT t_eq(has_function_privilege('anon', 'public.get_campaign_page(text)', 'execute'), true, 'anon may read a campaign page');
SELECT t_eq(has_function_privilege('authenticated', 'public.get_campaign_page(text)', 'execute'), true, 'authenticated may read a campaign page');
SELECT t_eq(has_function_privilege('anon', 'public.get_live_campaign_slugs()', 'execute'), true, 'anon may list live slugs');
SELECT t_eq((SELECT provolatile::text || prosecdef::text FROM pg_proc WHERE oid = 'public.get_campaign_page(text)'::regprocedure), 'strue', 'get_campaign_page is stable + security definer');
SELECT t_eq(has_function_privilege('anon', 'public.check_campaign_whatsapp(text, text)', 'execute'), false, 'anon still may not check numbers');
SELECT t_eq(has_function_privilege('anon', 'public.lock_free_delivery_for_order(numeric, text, numeric)', 'execute'), false, 'lock stays internal');

-- 8. old banner ads ------------------------------------------------------
SELECT t_eq((SELECT status FROM ads WHERE id = 'a1000000-0000-0000-0000-000000000001'), 'paused', 'old campaign banner ad paused');
SELECT t_eq((SELECT status FROM ads WHERE id = 'a1000000-0000-0000-0000-000000000002'), 'active', 'unrelated ad untouched');

-- 9. idempotent over live data -------------------------------------------
SET client_min_messages = warning;
\i :mig
SET client_min_messages = notice;
SELECT t_eq((SELECT has_giveaway FROM campaigns WHERE slug = 'winter-sale'), false, 're-run: non-giveaway campaign not flipped');
SELECT t_eq((SELECT count(*)::int FROM discover_thriftverse_entries), 4, 're-run: entries kept');
SELECT t_eq((SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'dt_entries_code_key'), 'UNIQUE (campaign_id, participation_code)', 're-run: constraint unchanged');
SELECT t_eq((SELECT campaign_id FROM free_delivery_campaigns WHERE id = 'f0000000-0000-0000-0000-000000000002'), 'c2000000-0000-0000-0000-000000000001'::uuid, 're-run: link kept');
SELECT t_eq(get_campaign_page('winter-sale') #>> '{campaign,is_live}', 'true', 're-run: page still works');

DO $$ BEGIN RAISE NOTICE 'PASSED: campaign events (073)'; END $$;
