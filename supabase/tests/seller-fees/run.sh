#!/usr/bin/env bash
# Seller fees database tests (migration 085) against a THROWAWAY local
# Postgres — never point this at Supabase. It drops and recreates the
# databases "seller_fees_test" and "seller_fees_po_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/seller-fees/run.sh          # from thirft-verse/
#
# Schema: the platform-offers test's (042, 067–069, 013/014, 071, 072), then
# 085 TWICE (idempotency).
# Part 1: this folder's test.sql.
# Part 2: re-runs ../platform-offers/test.sql with 085 applied at the starting
# 5 / 5 / 5 rates, to prove checkout money is unchanged until an admin edits.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
PO="$HERE/../price-offers"
PLO="$HERE/../platform-offers"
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
  P -d $DB -v ON_ERROR_STOP=1 -f "$PLO/stub.sql" >/dev/null
  sed -n '/^-- 1. Status follows stock/,/^-- 2. Backfill/p' "$MIG/063_sold_out_status_from_stock.sql" | P -d $DB -v ON_ERROR_STOP=1 >/dev/null
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/042_free_delivery_checkout_wiring.sql" >/dev/null
  P -d $DB -f "$PO/lockstub.sql" >/dev/null
  for m in 067_price_offers 068_price_offer_checkout 069_offer_notification_product_and_buyer_orders \
           013_categories_and_checklist 014_category_fields_conditions 071_subcategories 072_platform_offers; do
    P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/$m.sql" >/dev/null
  done
  # 085 twice: the second run proves it is idempotent.
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/085_seller_fees.sql" >/dev/null
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/085_seller_fees.sql" >/dev/null
}

echo "== part 1: seller fees (085) =="
build seller_fees_test
P -d seller_fees_test -t -v ON_ERROR_STOP=1 -f "$HERE/test.sql" 2>&1 \
  | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'

echo "== part 2: Thriftverse offers tests (072) with 085 at 5 / 5 / 5 =="
build seller_fees_po_test
P -d seller_fees_po_test -t -v ON_ERROR_STOP=1 -v mig="$MIG/072_platform_offers.sql" -f "$PLO/test.sql" 2>&1 \
  | grep -E "ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
