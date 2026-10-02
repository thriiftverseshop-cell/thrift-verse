-- =====================================================
-- Discover Thriftverse - Campaign Entries
-- =====================================================
-- Stores participation entries for the "Discover Thriftverse"
-- acquisition campaign. Participants download the app, follow
-- the socials, complete one activity (explore ThriftCoins OR post
-- a tagged reel), and submit this form. Each entry is issued a
-- display-only 6-digit participation code.
--
-- Nothing is verified at submit time by design: mismatched
-- details are disqualified by hand at judging. Judging happens
-- directly in Supabase Studio - there is no admin UI and no
-- admin server action.
--
-- This table is CAMPAIGN-SCOPED and disposable. It can be
-- archived or dropped once the campaign closes.
--
-- Columns re-checked against the live table on 2026-10-02: the
-- ThriftCoin proof is an eSewa transaction code
-- (thriftcoins_txn_code), not a loaded-on date. Constraint names
-- for it are the ones actions/discover-thriftverse.ts matches on.
--
-- Migration 054_campaigns.sql extends this table for app entries
-- (user_id, channel, coin_purchase_id, campaign_id, judging) and
-- replaces dt_entries_thriftcoins_txn_required with a channel-aware
-- version. Run this file only on a database that does not have the
-- table yet, then apply 054.
-- =====================================================

-- =====================================================
-- 1. CREATE TABLE
-- =====================================================
-- The DROP below is commented out: the table now holds real entries (web and
-- app), and re-running this file must never wipe them. Uncomment only to
-- rebuild an empty table on purpose.
-- DROP TABLE IF EXISTS public.discover_thriftverse_entries CASCADE;

CREATE TABLE IF NOT EXISTS public.discover_thriftverse_entries (
  id                    UUID        DEFAULT gen_random_uuid() PRIMARY KEY,

  -- Issued on submit, shown once on the success screen. Display-only:
  -- it unlocks nothing in the app, it identifies the entry at judging.
  participation_code    TEXT        NOT NULL
                          CHECK (participation_code ~ '^[0-9]{6}$'),

  -- Participant details. WhatsApp is the campaign's only contact channel and
  -- its uniqueness key; the server normalizes it to E.164 before insert.
  full_name             TEXT        NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  whatsapp_phone        TEXT        NOT NULL CHECK (whatsapp_phone ~ '^\+977[0-9]{10}$'),

  -- Self-declared identity on Thriftverse. Unverified, but it is what makes an
  -- entry checkable against a real account at judging time.
  thriftverse_username  TEXT        NOT NULL CHECK (char_length(thriftverse_username) BETWEEN 2 AND 50),

  -- Link to the profile the participant follows Thriftverse from on each
  -- channel. All four are required: one link cannot evidence a follow on the
  -- other three. Stored canonicalised by the server - https, lowercase host,
  -- no `www.`, no tracking params - so two people who shared the same profile
  -- different ways produce comparable rows. The host is validated against the
  -- platform before insert; these CHECKs are the backstop, not the gate.
  youtube_url           TEXT        NOT NULL CHECK (youtube_url   ~* '^https://' AND char_length(youtube_url)   BETWEEN 12 AND 300),
  instagram_url         TEXT        NOT NULL CHECK (instagram_url ~* '^https://' AND char_length(instagram_url) BETWEEN 12 AND 300),
  facebook_url          TEXT        NOT NULL CHECK (facebook_url  ~* '^https://' AND char_length(facebook_url)  BETWEEN 12 AND 300),
  tiktok_url            TEXT        NOT NULL CHECK (tiktok_url    ~* '^https://' AND char_length(tiktok_url)    BETWEEN 12 AND 300),

  -- The one chosen activity
  activity              TEXT        NOT NULL CHECK (activity IN ('thriftcoins','reel')),
  reel_url              TEXT        CHECK (reel_url IS NULL OR char_length(reel_url) <= 500),
  -- The eSewa transaction code from the top-up (uppercased, no spaces), so it
  -- can be matched against coin_purchases.reference_code at judging.
  thriftcoins_txn_code  TEXT        CHECK (thriftcoins_txn_code IS NULL OR thriftcoins_txn_code ~ '^[A-Z0-9-]{4,40}$'),

  -- Which bio link drove the entry (?src= param, else document.referrer)
  source                TEXT        CHECK (source IS NULL OR char_length(source) <= 200),

  -- Soft abuse signals recorded at submit time. Never block a submission:
  -- a password manager can fill a honeypot for a real person, and silently
  -- dropping a genuine entrant is worse than a row you can filter out.
  spam_flags            TEXT[]      NOT NULL DEFAULT '{}',

  -- Judging - set by hand in Supabase Studio
  is_disqualified       BOOLEAN     NOT NULL DEFAULT FALSE,
  is_winner             BOOLEAN     NOT NULL DEFAULT FALSE,
  admin_notes           TEXT,

  -- Timestamps
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Constraints are named explicitly: the server action matches on these
  -- names in the Postgres error message to produce friendly copy.
  CONSTRAINT dt_entries_code_key UNIQUE (participation_code),
  CONSTRAINT dt_entries_whatsapp_phone_key UNIQUE (whatsapp_phone),
  CONSTRAINT dt_entries_reel_url_required CHECK (
    activity <> 'reel' OR (reel_url IS NOT NULL AND char_length(reel_url) > 0)
  ),
  -- One eSewa code backs one entry.
  CONSTRAINT dt_entries_thriftcoins_txn_key UNIQUE (thriftcoins_txn_code),
  -- Loading coins IS the activity on the ThriftCoin track, not an optional
  -- extra, so an entry there has to carry the code that proves it.
  CONSTRAINT dt_entries_thriftcoins_txn_required CHECK (
    activity <> 'thriftcoins' OR thriftcoins_txn_code IS NOT NULL
  )
);

-- =====================================================
-- 2. INDEXES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_dt_entries_created_at
  ON public.discover_thriftverse_entries (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_dt_entries_activity
  ON public.discover_thriftverse_entries (activity);

CREATE INDEX IF NOT EXISTS idx_dt_entries_is_winner
  ON public.discover_thriftverse_entries (is_winner);

-- The judging shortlist: clean, non-disqualified entries only.
CREATE INDEX IF NOT EXISTS idx_dt_entries_eligible
  ON public.discover_thriftverse_entries (created_at DESC)
  WHERE is_disqualified = FALSE AND spam_flags = '{}';

-- =====================================================
-- 3. AUTO-UPDATE updated_at TRIGGER
-- =====================================================
-- handle_updated_at() is shared with founder_circle_applications.
-- Re-declared identically so this script runs standalone in any order.
-- Do NOT drop this function when tearing the campaign down.
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at ON public.discover_thriftverse_entries;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.discover_thriftverse_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================
-- 4. ROW LEVEL SECURITY
-- =====================================================
-- RLS on with ZERO policies: anon and authenticated are denied everything,
-- while service_role (which carries BYPASSRLS) still works. The only writer is
-- the submitDiscoverEntry server action.
--
-- Deliberately NO "Allow public insert" policy. founder_circle_applications has
-- one, and it is a hole: the anon key ships to every browser, so a public INSERT
-- policy lets anyone POST straight to PostgREST and skip the server action's
-- normalization, length caps and honeypot entirely.
ALTER TABLE public.discover_thriftverse_entries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.discover_thriftverse_entries FROM anon, authenticated;

-- =====================================================
-- 5. COMMENTS
-- =====================================================
COMMENT ON TABLE  public.discover_thriftverse_entries IS
  'Entries for the Discover Thriftverse campaign. Disposable - safe to archive once the campaign closes.';

COMMENT ON COLUMN public.discover_thriftverse_entries.participation_code IS
  'Display-only 6-digit code issued on submit. Identifies the entry at judging; unlocks nothing.';

COMMENT ON COLUMN public.discover_thriftverse_entries.whatsapp_phone IS
  'E.164 normalized (+977XXXXXXXXXX). The campaign contact channel and the one-entry-per-person key.';

COMMENT ON COLUMN public.discover_thriftverse_entries.thriftverse_username IS
  'Self-declared app username. Cross-reference against profiles.store_username at judging.';

COMMENT ON COLUMN public.discover_thriftverse_entries.youtube_url IS
  'Link to the profile the participant follows Thriftverse from on YouTube. Host-checked at submit, follow itself verified by hand at judging.';

COMMENT ON COLUMN public.discover_thriftverse_entries.activity IS
  'The single chosen activity: thriftcoins (loaded ThriftCoin via eSewa) or reel (posted a tagged video).';

COMMENT ON COLUMN public.discover_thriftverse_entries.thriftcoins_txn_code IS
  'Web entries on the thriftcoins track: the self-declared eSewa transaction code. Cross-check against coin_purchases.reference_code at judging.';

COMMENT ON COLUMN public.discover_thriftverse_entries.source IS
  'Traffic attribution: the ?src= query param if present, else the referrer host.';

COMMENT ON COLUMN public.discover_thriftverse_entries.spam_flags IS
  'Soft abuse signals captured at submit (honeypot, too_fast). Never blocks a submission - filter on it when judging.';

-- =====================================================
-- 6. HANDY DASHBOARD QUERIES
-- =====================================================
-- Eligible entries, newest first:
--   SELECT created_at, full_name, whatsapp_phone, thriftverse_username,
--          youtube_url, instagram_url, facebook_url, tiktok_url,
--          activity, reel_url, thriftcoins_txn_code, participation_code
--   FROM public.discover_thriftverse_entries
--   WHERE is_disqualified = FALSE AND spam_flags = '{}'
--   ORDER BY created_at DESC;
--
-- Reels to review:
--   SELECT full_name, whatsapp_phone, reel_url, participation_code
--   FROM public.discover_thriftverse_entries
--   WHERE activity = 'reel' AND is_disqualified = FALSE ORDER BY created_at;
--
-- Flagged as suspicious:
--   SELECT * FROM public.discover_thriftverse_entries WHERE spam_flags <> '{}';

-- =====================================================
-- 7. ROLLBACK - removes the campaign from the database
-- =====================================================
-- DROP TABLE IF EXISTS public.discover_thriftverse_entries CASCADE;
-- Do NOT drop public.handle_updated_at() - founder_circle_applications uses it.

-- Make PostgREST pick up the new columns immediately instead of serving a
-- stale schema cache (PGRST204).
NOTIFY pgrst, 'reload schema';
