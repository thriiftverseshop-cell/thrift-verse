#!/usr/bin/env bash
# App buyer-request database tests (migration 077) against a THROWAWAY local
# Postgres — never point this at Supabase. It drops and recreates the
# databases "app_buyer_requests_test", "app_buyer_requests_split_test" and
# "app_buyer_requests_guard_test".
#
#   initdb -D /tmp/pgtest -U postgres --auth=trust
#   pg_ctl -D /tmp/pgtest -o "-p 55432 -k '' -c listen_addresses=localhost" start
#   bash supabase/tests/app-buyer-requests/run.sh          # from thirft-verse/
#
# stub.sql fakes the roles, auth, storage, profiles and products; the real
# 013 + 014 build the categories and 067 + 068 + 069 the buyer_requests table.
#
# Part 1: 077 as plain statements (psql -f) and again in ONE transaction
#         (psql -1, the way the SQL editor may run a pasted script) — the
#         second run proves it is idempotent — then test.sql.
# Part 2: 077 split into its top-level statements, each run on its OWN
#         connection (the SQL editor may do that too), twice; then the same
#         test.sql against that database.
# Part 3: the guards — 077 on a database without 067, and without 068.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
MIG="$ROOT/supabase/migrations"
# M077 can point at a modified copy, to check that the suite catches a mistake.
M077="${M077:-$MIG/077_app_buyer_requests.sql}"
PORT="${PGPORT:-55432}"
PSQL="${PSQL:-$(command -v psql || echo /opt/homebrew/opt/libpq/bin/psql)}"
# Hide the migrations' "already exists, skipping" notices; test.sql turns them back on.
export PGOPTIONS="-c client_min_messages=warning"
P() { "$PSQL" -h localhost -p "$PORT" -U postgres -q "$@"; }

fresh() {
  P -c "drop database if exists $1" 2>/dev/null
  P -c "create database $1"
}

base() {
  local D=$1
  fresh $D
  P -d $D -v ON_ERROR_STOP=1 -f "$HERE/stub.sql" >/dev/null
  for m in 013_categories_and_checklist 014_category_fields_conditions \
           067_buyer_requests 068_buyer_request_responses 069_buyer_request_seller_alerts; do
    P -d $D -v ON_ERROR_STOP=1 -f "$MIG/$m.sql" >/dev/null
  done
}

# One psql process (= one connection) per top-level statement of 077.
split_apply() {
  local D=$1 count=0 stmt
  while IFS= read -r -d '' stmt; do
    printf '%s\n' "$stmt" | P -d $D -v ON_ERROR_STOP=1 >/dev/null
    count=$((count + 1))
  done < <(python3 -I "$HERE/split-statements.py" "$M077")
  echo "$count"
}

run_tests() {
  P -d $1 -t -v ON_ERROR_STOP=1 -v mig="$M077" -f "$HERE/test.sql" 2>&1 \
    | grep -E "NOTICE|ERROR|FAIL|PASSED" | sed 's/^.*NOTICE:  //'
}

echo "== part 1: 077 via psql -f, then again in one transaction =="
DB=app_buyer_requests_test
base $DB
P -d $DB -v ON_ERROR_STOP=1 -f "$M077" >/dev/null
P -d $DB -1 -v ON_ERROR_STOP=1 -f "$M077" >/dev/null
run_tests $DB

echo "== part 2: 077 one statement per connection, twice =="
SPLIT_DB=app_buyer_requests_split_test
base $SPLIT_DB
N1="$(split_apply $SPLIT_DB)"
N2="$(split_apply $SPLIT_DB)"
if [[ "$N1" -gt 10 && "$N1" == "$N2" ]]; then
  echo "ok: applied $N1 statements on $N1 separate connections, twice"
else
  echo "FAIL: split apply ran $N1 then $N2 statements"
fi
run_tests $SPLIT_DB

echo "== part 3: guards =="
GUARD_DB=app_buyer_requests_guard_test
fresh $GUARD_DB
P -d $GUARD_DB -v ON_ERROR_STOP=1 -f "$HERE/stub.sql" >/dev/null
OUT="$(P -d $GUARD_DB -v ON_ERROR_STOP=1 -f "$M077" 2>&1 || true)"
if [[ "$OUT" == *"Run 067_buyer_requests.sql before 077."* ]] \
   && [[ "$(P -d $GUARD_DB -tAc "select count(*) from pg_proc where proname = 'create_buyer_request'")" == 0 ]]; then
  echo "ok: guard stops 077 when 067 is missing (nothing created)"
else
  echo "FAIL: guard did not stop 077 without 067: $OUT"
fi
for m in 013_categories_and_checklist 014_category_fields_conditions 067_buyer_requests; do
  P -d $GUARD_DB -v ON_ERROR_STOP=1 -f "$MIG/$m.sql" >/dev/null
done
OUT="$(P -d $GUARD_DB -v ON_ERROR_STOP=1 -f "$M077" 2>&1 || true)"
if [[ "$OUT" == *"Run 068_buyer_request_responses.sql before 077."* ]]; then
  echo "ok: guard stops 077 when 068 is missing"
else
  echo "FAIL: guard did not stop 077 without 068: $OUT"
fi
P -c "drop database $GUARD_DB"
