\set ON_ERROR_STOP 1
-- Lucky Lakh as it exists live (054's own seed carries a past close date, so
-- it is inserted here instead), before 054 section 2 points entries at it.
INSERT INTO campaigns (id, slug, name, starts_at, ends_at, status, activities, required_platforms)
VALUES ('c1000000-0000-0000-0000-000000000001', 'lucky-lakh', 'Lucky Lakh',
        now() - interval '30 days', now() + interval '30 days', 'live',
        ARRAY['thriftcoins', 'reel'], '{}'::jsonb);
