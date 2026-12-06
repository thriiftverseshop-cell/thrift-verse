#!/usr/bin/env bash
# Posters database tests (migration 070) against a THROWAWAY local Postgres —
# never point this at Supabase. It drops and recreates the database
# "posters_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/posters/run.sh            # from thirft-verse/
#
# The real ads migration (050) is applied, plus the campaigns table and the
# get_live_ads history from 054 / 056 / 057 (just the sections ads need), then
# seed.sql adds old-style ads, then 070 runs twice (idempotency) and test.sql
# asserts.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
M="$ROOT/supabase/migrations"
PORT="${PGPORT:-55432}"
PSQL="${PSQL:-psql}"
command -v "$PSQL" >/dev/null || PSQL=/opt/homebrew/opt/libpq/bin/psql
DB=posters_test
P() { "$PSQL" -h localhost -p "$PORT" -U postgres -q "$@"; }
quiet() { grep -iv notice || true; }
P -c "drop database if exists $DB" 2>/dev/null
P -c "create database $DB"
P -d $DB -v ON_ERROR_STOP=1 -f "$HERE/stub.sql" >/dev/null
P -d $DB -v ON_ERROR_STOP=1 -f "$M/050_ads.sql" 2>&1 | quiet
# 054: the campaigns table (section 1, minus its dated Lucky Lakh seed) and the ads 'campaign' destination (section 4)
sed -n '/^-- ── 1. campaigns/,/^-- Seed Lucky Lakh/p' "$M/054_campaigns.sql" | P -d $DB -v ON_ERROR_STOP=1 2>&1 | quiet
sed -n "/^-- ── 4. Ads: 'campaign' destination/,\$p" "$M/054_campaigns.sql" | P -d $DB -v ON_ERROR_STOP=1 2>&1 | quiet
P -d $DB -v ON_ERROR_STOP=1 -f "$M/056_campaign_coming_soon.sql" 2>&1 | quiet
sed -n '/^-- ── 2. Live ads/,$p' "$M/057_campaigns_for_stores.sql" | P -d $DB -v ON_ERROR_STOP=1 2>&1 | quiet
P -d $DB -v ON_ERROR_STOP=1 -f "$HERE/seed.sql" 2>&1 | quiet
P -d $DB -v ON_ERROR_STOP=1 -f "$M/070_posters.sql" 2>&1 | quiet
# second run proves the migration is idempotent
P -d $DB -v ON_ERROR_STOP=1 -f "$M/070_posters.sql" 2>&1 | quiet
P -d $DB -t -v ON_ERROR_STOP=1 -f "$HERE/test.sql" 2>&1 | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
