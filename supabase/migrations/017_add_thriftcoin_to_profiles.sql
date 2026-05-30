-- =====================================================
-- 017 — Add thriftcoin balance to profiles
-- =====================================================
-- Adds a per-user ThriftCoin balance directly on the profile row. This is the
-- coin balance shown to the owner on their private Profile tab. It is NOT a
-- ledger — there is no transaction history here, just the running balance.
--
-- Default 100 so every existing and new user starts with a visible balance
-- (used for now to preview the feature in-app). NOT NULL + CHECK (>= 0) keeps
-- the value clean. Safe to run multiple times.
--
-- Visibility: the existing "Profiles are viewable by everyone" SELECT policy
-- means this column is technically readable platform-wide at the DB layer; the
-- balance is treated as owner-only in the UI (rendered only on the private
-- (tabs)/profile screen, never on the public store/[id] view). Admins read all
-- via the service-role client.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS thriftcoin INTEGER NOT NULL DEFAULT 100;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_thriftcoin_non_negative_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_thriftcoin_non_negative_check
  CHECK (thriftcoin >= 0);
