#!/usr/bin/env bash
# Website offer holds (migration 074) against a THROWAWAY local Postgres —
# never point this at Supabase. It drops and recreates the databases
# "offer_holds_test", "offer_holds_po_test" and "offer_holds_regress_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/offer-holds/run.sh            # from thirft-verse/
#
# Schema: exactly the platform-offers test's build (…, 071, 072 twice), then
# 074 TWICE (idempotency).
#   part 1 — the hold tests (test.sql);
#   part 2 — the whole platform-offers suite again with 074 applied (its
#            re-apply step runs 072 + 074), proving 072's behaviour holds;
#   part 3 — the make-an-offer suite (068) with 071 + 072 + 074 applied.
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
           013_categories_and_checklist 014_category_fields_conditions 071_subcategories \
           072_platform_offers; do
    P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/$m.sql" >/dev/null
  done
  # 074 twice: the second run proves it is idempotent.
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/074_platform_offer_holds.sql" >/dev/null
  P -d $DB -v ON_ERROR_STOP=1 -f "$MIG/074_platform_offer_holds.sql" >/dev/null
}

# The platform-offers suite re-applies "its" migration near the end; with 074
# in place that has to be 072 followed by 074.
REAPPLY="$(mktemp -t offer-holds-reapply).sql"
trap 'rm -f "$REAPPLY"' EXIT
printf '\\i %s\n\\i %s\n' "$MIG/072_platform_offers.sql" "$MIG/074_platform_offer_holds.sql" > "$REAPPLY"

echo "== part 1: website offer holds (074) =="
build offer_holds_test
P -d offer_holds_test -t -v ON_ERROR_STOP=1 -v mig="$MIG/074_platform_offer_holds.sql" -f "$HERE/test.sql" 2>&1 \
  | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'

echo "== part 2: Thriftverse offers suite (072) with 074 applied =="
build offer_holds_regress_test
P -d offer_holds_regress_test -t -v ON_ERROR_STOP=1 -v mig="$REAPPLY" -f "$PLO/test.sql" 2>&1 \
  | grep -E "ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'

echo "== part 3: make-an-offer suite (068) with 071 + 072 + 074 applied =="
build offer_holds_po_test
P -d offer_holds_po_test -t -v ON_ERROR_STOP=1 -f "$PO/test.sql" 2>&1 \
  | grep -E "ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
