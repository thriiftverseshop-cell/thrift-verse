#!/usr/bin/env bash
# Make-an-offer database tests (migrations 067 + 068 + 069) against a THROWAWAY
# local Postgres — never point this at Supabase. It drops and recreates the
# database "price_offers_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/price-offers/run.sh            # from thirft-verse/
#
# stub.sql fakes just enough of the Supabase schema (auth.uid() reads the
# test.uid setting; anon/authenticated/service_role roles); the real 042 order
# functions are applied and then replaced by 068, exactly as in production.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
PORT="${PGPORT:-55432}"
DB=price_offers_test
P() { psql -h localhost -p "$PORT" -U postgres -q "$@"; }
P -c "drop database if exists $DB" 2>/dev/null
P -c "create database $DB"
P -d $DB -f "$HERE/stub.sql" >/dev/null
sed -n '/^-- 1. Status follows stock/,/^-- 2. Backfill/p' "$ROOT/supabase/migrations/063_sold_out_status_from_stock.sql" | P -d $DB -v ON_ERROR_STOP=1 2>/dev/null
P -d $DB -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/042_free_delivery_checkout_wiring.sql" 2>&1 | grep -iv notice || true
P -d $DB -f "$HERE/lockstub.sql" 2>&1 | grep -iv notice || true
for m in 067_price_offers 068_price_offer_checkout 069_offer_notification_product_and_buyer_orders; do
  P -d $DB -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/$m.sql" 2>&1 | grep -iv notice || true
  # second run proves the migration is idempotent
  P -d $DB -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/$m.sql" 2>&1 | grep -iv notice || true
done
P -d $DB -t -v ON_ERROR_STOP=1 -f "$HERE/test.sql" 2>&1 | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
