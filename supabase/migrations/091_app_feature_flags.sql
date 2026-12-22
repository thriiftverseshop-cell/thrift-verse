-- =====================================================
-- 091 — App feature switches in the admin panel (Settings → Features)
-- =====================================================
-- Reels, Make an offer and the Influencer program were switched on and off
-- with EXPO_PUBLIC_FF_* lines in .env / EAS, so changing one meant a new build.
-- Now an admin flips them in the dashboard and the app picks the change up
-- the next time it is opened or comes back to the foreground.
--
-- app_feature_flags: one row per switch, keyed by the app's flag key
-- (lib/feature-flags.ts). Anyone may read it — the app reads it signed out
-- too; only the service role (admin panel) writes.
--
-- Starting values match the PRODUCTION app on 2026-12-22, so applying this
-- changes nothing for live users: Reels on (EAS production set
-- EXPO_PUBLIC_FF_REELS=true), Make an offer and Influencer off (no env value,
-- no PostHog flag). On dev, turn the other two on in the admin panel.
-- Re-running never overwrites a switch an admin has already set.
--
-- Before turning one on, make sure this database has its tables:
--   reels       044 (+ 045 comments)
--   make-offer  067 + 068 (+ 069)
--   influencer  080 (+ 088)
--
-- Depends on: public.handle_updated_at() (create-profiles-table.sql).
-- Safe to run twice. NOT applied — the user applies it.
-- Every statement stands alone (the SQL editor may use separate connections).
-- =====================================================

CREATE TABLE IF NOT EXISTS public.app_feature_flags (
  key         text PRIMARY KEY CHECK (key ~ '^[a-z0-9-]+$'),
  enabled     boolean NOT NULL DEFAULT false,
  label       text NOT NULL,
  description text NOT NULL DEFAULT '',
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid
);

INSERT INTO public.app_feature_flags (key, enabled, label, description) VALUES
  ('reels', true, 'Reels',
   'The Reels tab, posting reels and reels on profiles. Off shows "coming soon" instead. Needs migrations 044 + 045.'),
  ('make-offer', false, 'Make an offer',
   'Buyers can offer a lower price and sellers can counter: the product page button, the seller''s offers switch and the offers inbox. An accepted offer is still honoured at checkout when this is off. Needs migrations 067 + 068 + 069.'),
  ('influencer', false, 'Influencer program',
   'Verified accounts can apply to be an influencer; approved influencers get the Buyer / Seller view switch and the "Influencer" label. Off hides all of it. Needs migrations 080 + 088.')
ON CONFLICT (key) DO NOTHING;

DROP TRIGGER IF EXISTS set_updated_at ON public.app_feature_flags;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.app_feature_flags
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.app_feature_flags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone reads app feature flags" ON public.app_feature_flags;
CREATE POLICY "Anyone reads app feature flags"
  ON public.app_feature_flags FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON public.app_feature_flags TO anon, authenticated;
GRANT ALL ON public.app_feature_flags TO service_role;

COMMENT ON TABLE public.app_feature_flags IS
  'App feature switches set in the admin panel (Settings → Features). key = the app''s flag key in lib/feature-flags.ts. 091.';

NOTIFY pgrst, 'reload schema';
