#!/usr/bin/env bash
# Sub-category database tests (migration 071) against a THROWAWAY local
# Postgres — never point this at Supabase. It drops and recreates the database
# "subcategories_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/subcategories/run.sh            # from thirft-verse/
#
# stub.sql fakes the roles and a products table; the real 013 + 014 build the
# categories, then 071 runs twice (the second run proves it is idempotent).
# fixtures.sql adds products BEFORE 071 so its backfill has something to do.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
PORT="${PGPORT:-55432}"
PSQL="${PSQL:-$(command -v psql || echo /opt/homebrew/opt/libpq/bin/psql)}"
DB=subcategories_test
# Hide the migrations' "already exists, skipping" notices; test.sql turns them back on.
export PGOPTIONS="-c client_min_messages=warning"
P() { "$PSQL" -h localhost -p "$PORT" -U postgres -q "$@"; }
P -c "drop database if exists $DB" 2>/dev/null
P -c "create database $DB"
P -d $DB -f "$HERE/stub.sql" >/dev/null
for m in 013_categories_and_checklist 014_category_fields_conditions; do
  P -d $DB -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/$m.sql" >/dev/null
done
P -d $DB -v ON_ERROR_STOP=1 -f "$HERE/fixtures.sql" >/dev/null
P -d $DB -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/071_subcategories.sql" >/dev/null
P -d $DB -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/071_subcategories.sql" >/dev/null
P -d $DB -t -v ON_ERROR_STOP=1 -v mig="$ROOT/supabase/migrations/071_subcategories.sql" -f "$HERE/test.sql" 2>&1 | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
