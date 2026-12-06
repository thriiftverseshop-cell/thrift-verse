#!/usr/bin/env bash
# Brands database tests (migration 075) against a THROWAWAY local Postgres —
# never point this at Supabase. It drops and recreates the databases
# "brands_test" and "brands_guard_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/brands/run.sh                   # from thirft-verse/
#
# stub.sql fakes the roles, auth, profiles (050's listing_visible) and a
# products table; the real 013 + 014 + 071 build categories and
# sub-categories; fixtures.sql adds listings BEFORE 075; then 075 runs twice
# (the second run proves it is idempotent). test.sql seeds its own brands.
#
# Part 2 builds "brands_seed_test" the same way and applies the generated
# 076_brand_seed.sql TWICE on top (seed-test.sql checks it): first as plain
# statements (psql -f), then in ONE transaction (psql -1, the way the
# Supabase SQL editor runs a pasted script) — it must work both ways.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
MIG="$ROOT/supabase/migrations"
PORT="${PGPORT:-55432}"
PSQL="${PSQL:-$(command -v psql || echo /opt/homebrew/opt/libpq/bin/psql)}"
DB=brands_test
SEED_DB=brands_seed_test
# Hide the migrations' "already exists, skipping" notices; test.sql turns them back on.
export PGOPTIONS="-c client_min_messages=warning"
P() { "$PSQL" -h localhost -p "$PORT" -U postgres -q "$@"; }

# The guard: 075 on a database without 071 stops with a plain message.
P -c "drop database if exists brands_guard_test" 2>/dev/null
P -c "create database brands_guard_test"
GUARD_OUT="$(P -d brands_guard_test -v ON_ERROR_STOP=1 -f "$MIG/075_brands.sql" 2>&1 || true)"
if [[ "$GUARD_OUT" == *"Run 071_subcategories.sql before 075."* ]]; then
  echo "ok: guard stops 075 when 071 is missing"
else
  echo "FAIL: guard did not stop 075 without 071"
fi
P -c "drop database brands_guard_test"

build() {
  local D=$1
  P -c "drop database if exists $D" 2>/dev/null
  P -c "create database $D"
  P -d $D -f "$HERE/stub.sql" >/dev/null
  for m in 013_categories_and_checklist 014_category_fields_conditions 071_subcategories; do
    P -d $D -v ON_ERROR_STOP=1 -f "$MIG/$m.sql" >/dev/null
  done
  P -d $D -v ON_ERROR_STOP=1 -f "$HERE/fixtures.sql" >/dev/null
  # 075 twice: the second run proves it is idempotent.
  P -d $D -v ON_ERROR_STOP=1 -f "$MIG/075_brands.sql" >/dev/null
  P -d $D -v ON_ERROR_STOP=1 -f "$MIG/075_brands.sql" >/dev/null
}

echo "== part 1: 075 brands =="
build $DB
P -d $DB -t -v ON_ERROR_STOP=1 -v mig="$MIG/075_brands.sql" -f "$HERE/test.sql" 2>&1 | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'

echo "== part 2: 076 seed on top of 075 =="
build $SEED_DB
P -d $SEED_DB -v ON_ERROR_STOP=1 -f "$MIG/076_brand_seed.sql" >/dev/null
P -d $SEED_DB -v ON_ERROR_STOP=1 -c "CREATE TABLE seed_counts AS SELECT
  (SELECT count(*) FROM subcategories) AS subs, (SELECT count(*) FROM brands) AS brands,
  (SELECT count(*) FROM brand_subcategories) AS links,
  (SELECT md5(string_agg((id, sort_order)::text, ',' ORDER BY id)) FROM subcategories) AS sub_order"
P -d $SEED_DB -1 -v ON_ERROR_STOP=1 -f "$MIG/076_brand_seed.sql" >/dev/null
P -d $SEED_DB -t -v ON_ERROR_STOP=1 -f "$HERE/seed-test.sql" 2>&1 | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
