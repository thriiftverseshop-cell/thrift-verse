#!/usr/bin/env bash
# Campaign events database tests (migration 073) against a THROWAWAY local
# Postgres — never point this at Supabase. It drops and recreates the database
# "campaign_events_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/campaign-events/run.sh            # from thirft-verse/
#
# stub.sql fakes auth, profiles, coin_purchases, orders and the coin settings.
# The real entries create script, 050, 054–062, 040, the lock function from
# 042, award_thriftcoin_for_order from 019 and 070 are applied as in
# production; seed.sql adds pre-073 rows; then 073 runs twice (idempotency)
# and test.sql asserts (and runs 073 a third time over the new rows).
# platform_offers comes from 072_platform_offers.sql itself (its tables and
# _platform_offer_live, see extract-072.sh).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
M="$ROOT/supabase/migrations"
PORT="${PGPORT:-55432}"
PSQL="${PSQL:-$(command -v psql || echo /opt/homebrew/opt/libpq/bin/psql)}"
DB=campaign_events_test
# Hide the migrations' "already exists, skipping" notices.
export PGOPTIONS="-c client_min_messages=warning"
P() { "$PSQL" -h localhost -p "$PORT" -U postgres -q "$@"; }
A() { P -d $DB -v ON_ERROR_STOP=1 "$@" >/dev/null; }
P -c "drop database if exists $DB" 2>/dev/null
P -c "create database $DB"
A -f "$HERE/stub.sql"
A -f "$ROOT/supabase/create-discover-thriftverse-entries.sql"
A -f "$M/050_ads.sql"
# 054: the campaigns table (minus its dated Lucky Lakh seed), Lucky Lakh as
# it is live, then the rest of 054.
sed -n '/^-- ── 1. campaigns/,/^-- Seed Lucky Lakh/p' "$M/054_campaigns.sql" | A
A -f "$HERE/pre.sql"
sed -n '/^-- ── 2. discover_thriftverse_entries/,$p' "$M/054_campaigns.sql" | A
for m in 056_campaign_coming_soon 057_campaigns_for_stores 058_campaign_entry_rejection \
         059_campaign_rejection_fields 060_campaign_follow_without_handles \
         061_campaign_popup_image 062_campaign_popup_skip_entered 040_free_delivery_campaigns; do
  A -f "$M/$m.sql"
done
sed -n '/^CREATE OR REPLACE FUNCTION public.lock_free_delivery_for_order(/,/^REVOKE ALL ON FUNCTION public.lock_free_delivery_for_order/p' \
  "$M/042_free_delivery_checkout_wiring.sql" | A
sed -n '/^CREATE OR REPLACE FUNCTION public.award_thriftcoin_for_order/,/^\$\$;/p' \
  "$M/019_thriftcoin_purchase.sql" | A
A -f "$M/070_posters.sql"
# 072: only its tables and _platform_offer_live() (extract-072.sh).
bash "$HERE/extract-072.sh" "$M/072_platform_offers.sql" | A
A -f "$HERE/seed.sql"
A -f "$M/073_campaign_events.sql"
# second run proves the migration is idempotent
A -f "$M/073_campaign_events.sql"
P -d $DB -t -v ON_ERROR_STOP=1 -v mig="$M/073_campaign_events.sql" -f "$HERE/test.sql" 2>&1 \
  | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
