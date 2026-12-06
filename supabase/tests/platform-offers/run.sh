#!/usr/bin/env bash
# Thriftverse offers database tests (migration 072) against a THROWAWAY local
# Postgres — never point this at Supabase. It drops and recreates the
# databases "platform_offers_test" and "platform_offers_po_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/platform-offers/run.sh          # from thirft-verse/
#
# Schema: ../price-offers/stub.sql (+ this folder's stub.sql), the 063 slice,
# 042, lockstub, 067–069 (as the price-offers test), then 013 + 014
# (categories), 071 (sub-categories) and 072 TWICE (idempotency).
# Part 2 re-runs ../price-offers/test.sql on a fresh database with 071 + 072
# applied, to prove make-an-offer checkout (068) still behaves the same.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
PO="$HERE/../price-offers"
MIG="$ROOT/supabase/migrations"
PORT="${PGPORT:-55432}"
PSQL="${PSQL:-$(command -v psql || echo /opt/homebrew/opt/libpq/bin/psql)}"
export PGOPTIONS="-c client_min_messages=warning"
P() { "$PSQL" -h localhost -p "$PORT" -U postgres -q "$@"; }

build() {
  local DB=$1
  P -c "drop database if exists $DB" 2>/dev/null
  P -c "create database $DB"
  P -d $DB -f "$PO/stub.sql" >/dev/null
  P -d $DB -v ON_ERROR_STOP=1 -f "$HERE/stub.sql" >/dev/null
  sed -n '/^-- 1. Status follows stock/,/^-- 2. Backfill/p' "$MIG/063_sold_out_status_from_stock.sql" | P -d $DB -v ON_ERROR_STOP=1 >/dev/null
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/042_free_delivery_checkout_wiring.sql" >/dev/null
  P -d $DB -f "$PO/lockstub.sql" >/dev/null
  for m in 067_price_offers 068_price_offer_checkout 069_offer_notification_product_and_buyer_orders \
           013_categories_and_checklist 014_category_fields_conditions 071_subcategories; do
    P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/$m.sql" >/dev/null
  done
  # 072 twice: the second run proves it is idempotent.
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/072_platform_offers.sql" >/dev/null
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/072_platform_offers.sql" >/dev/null
}

echo "== part 1: Thriftverse offers (072) =="
build platform_offers_test
P -d platform_offers_test -t -v ON_ERROR_STOP=1 -v mig="$MIG/072_platform_offers.sql" -f "$HERE/test.sql" 2>&1 \
  | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'

echo "== part 2: make-an-offer tests (068) with 071 + 072 applied =="
build platform_offers_po_test
P -d platform_offers_po_test -t -v ON_ERROR_STOP=1 -f "$PO/test.sql" 2>&1 \
  | grep -E "ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
