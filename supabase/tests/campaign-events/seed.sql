\set ON_ERROR_STOP 1
-- State before 073: users, an older ended giveaway, Lucky Lakh's old text
-- banner ad (campaigns.ad_id) and a web entry.
INSERT INTO auth.users (id, email) VALUES
 ('00000000-0000-0000-0000-0000000000a1', 'asha@example.com'),
 ('00000000-0000-0000-0000-0000000000a2', 'bikash@example.com');
INSERT INTO profiles (id, seller_type, store_username) VALUES
 ('00000000-0000-0000-0000-0000000000a1', 'closet', 'asha'),
 ('00000000-0000-0000-0000-0000000000a2', 'store', 'bikash_store');

INSERT INTO campaigns (id, slug, name, starts_at, ends_at, status)
VALUES ('c1000000-0000-0000-0000-000000000002', 'old-contest', 'Old contest',
        now() - interval '90 days', now() - interval '60 days', 'ended');

INSERT INTO ads (id, title, kind, style, label, headline, cta_label, placements, destination_type, destination_value, status)
VALUES
 ('a1000000-0000-0000-0000-000000000001', 'Lucky Lakh banner', 'announcement', 'ticket', 'NEW', 'Lucky Lakh', 'Enter', ARRAY['home_hero'], 'campaign', 'lucky-lakh', 'active'),
 ('a1000000-0000-0000-0000-000000000002', 'Unrelated ad', 'announcement', 'ticket', 'NEW', 'Shop', 'Go', ARRAY['home_hero'], 'route', '/shop', 'active');
UPDATE campaigns SET ad_id = 'a1000000-0000-0000-0000-000000000001' WHERE slug = 'lucky-lakh';

-- A web entry (no account) on Lucky Lakh, via the column default.
INSERT INTO discover_thriftverse_entries (participation_code, full_name, whatsapp_phone, thriftverse_username, activity, reel_url)
VALUES ('111111', 'Web Person', '+9779811111111', 'webby', 'reel', 'https://instagram.com/reel/abc');
