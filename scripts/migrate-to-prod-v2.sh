#!/bin/bash
# ============================================================
# Supabase Dev → Prod Migration Runner (v2, file-based)
# ============================================================
# Applies the actual migration files from
#   supabase/migrations/                 (app)
#   ../thrift-verse-admin/supabase_migrations/   (admin)
# to PROD, in numeric filename order, tracking what has run
# in a public._migration_history table.
#
# Why file-based (not dev-introspection):
#   * The old approach dumped dev's live schema and rebuilt prod
#     from it, which dragged in orphan functions from abandoned
#     designs (e.g. process_order_refund_atomic referencing the
#     long-gone thriftcoin_ledger table) and forced us to set
#     check_function_bodies = off to avoid compile errors.
#   * The migration files themselves are the source of truth and
#     are already written idempotently (IF NOT EXISTS, CREATE OR
#     REPLACE, DROP CONSTRAINT IF EXISTS, etc.), so re-running a
#     file is safe.
#
# Only files matching NNN_*.sql (numbered) are considered.
# Unnumbered files in the admin folder are legacy and skipped.
# ============================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PROD_PROJECT_REF="saaifilhhntxnxvudgym"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_MIGRATIONS_DIR="${SCRIPT_DIR}/../supabase/migrations"
ADMIN_MIGRATIONS_DIR="${SCRIPT_DIR}/../../thrift-verse-admin/supabase_migrations"
LOG_DIR="${SCRIPT_DIR}/../supabase/.temp"
mkdir -p "$LOG_DIR"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
RUN_LOG="${LOG_DIR}/migration_run_${TIMESTAMP}.log"

PROD_DB_URL='postgresql://postgres.saaifilhhntxnxvudgym:mCbkfA3TFiEposCw@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres'

echo -e "${BLUE}============================================================${NC}"
echo -e "${BLUE}  Supabase Prod Migration Runner (v2)${NC}"
echo -e "${BLUE}============================================================${NC}"
echo ""

# ------------------------------------------------------------
# 1. Connectivity
# ------------------------------------------------------------
echo -e "${BLUE}Testing PROD connection...${NC}"
if ! psql "$PROD_DB_URL" -c "SELECT 1;" > /dev/null 2>&1; then
    echo -e "${RED}ERROR: Could not connect to PROD database${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Connection OK${NC}"
echo ""

# ------------------------------------------------------------
# 2. Ensure migration history table exists
# ------------------------------------------------------------
psql "$PROD_DB_URL" -v ON_ERROR_STOP=on -q <<'SQL'
CREATE TABLE IF NOT EXISTS public._migration_history (
    filename     text PRIMARY KEY,
    applied_at   timestamptz NOT NULL DEFAULT now(),
    checksum     text
);
SQL

# ------------------------------------------------------------
# 3. Collect candidate files (numbered only), merge sorted
# ------------------------------------------------------------
declare -a CANDIDATES=()

shopt -s nullglob
for f in "$APP_MIGRATIONS_DIR"/[0-9][0-9][0-9]_*.sql; do
    CANDIDATES+=("$f")
done
for f in "$ADMIN_MIGRATIONS_DIR"/[0-9][0-9][0-9]_*.sql; do
    CANDIDATES+=("$f")
done
shopt -u nullglob

if [ ${#CANDIDATES[@]} -eq 0 ]; then
    echo -e "${RED}ERROR: No numbered migration files found${NC}"
    exit 1
fi

# Sort by basename (the leading 3-digit prefix gives the right order)
IFS=$'\n' SORTED=($(for p in "${CANDIDATES[@]}"; do
    printf '%s\t%s\n' "$(basename "$p")" "$p"
done | sort -k1,1 | cut -f2-))
unset IFS

# ------------------------------------------------------------
# 4. Decide pending vs already-applied
# ------------------------------------------------------------
declare -a PENDING=()
declare -a APPLIED=()

for path in "${SORTED[@]}"; do
    name=$(basename "$path")
    is_applied=$(psql "$PROD_DB_URL" -t -A -c \
        "SELECT 1 FROM public._migration_history WHERE filename = '$name';" 2>/dev/null || true)
    if [ "$is_applied" = "1" ]; then
        APPLIED+=("$name")
    else
        PENDING+=("$path")
    fi
done

echo -e "${BLUE}Migration status${NC}"
echo -e "  Already applied: ${#APPLIED[@]}"
if [ ${#APPLIED[@]} -gt 0 ]; then
    for n in "${APPLIED[@]}"; do
        echo -e "    ${GREEN}✓${NC} $n"
    done
fi
echo -e "  Pending:         ${#PENDING[@]}"
if [ ${#PENDING[@]} -gt 0 ]; then
    for p in "${PENDING[@]}"; do
        echo -e "    ${YELLOW}•${NC} $(basename "$p")"
    done
fi
echo ""

if [ ${#PENDING[@]} -eq 0 ]; then
    echo -e "${GREEN}Nothing to apply. Prod is up to date.${NC}"
    exit 0
fi

# ------------------------------------------------------------
# 5. Confirm
# ------------------------------------------------------------
echo -e "${YELLOW}============================================================${NC}"
echo -e "${YELLOW}  READY TO APPLY TO PRODUCTION${NC}"
echo -e "${YELLOW}============================================================${NC}"
echo ""
echo -e "${RED}⚠️  This will modify the PRODUCTION database${NC}"
echo -e "  Target:  ${YELLOW}${PROD_PROJECT_REF}${NC}"
echo -e "  Files:   ${YELLOW}${#PENDING[@]} pending${NC}"
echo -e "  Log:     ${BLUE}${RUN_LOG}${NC}"
echo ""
read -p "Apply ${#PENDING[@]} migration(s) to PRODUCTION? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo -e "${YELLOW}Migration cancelled.${NC}"
    exit 0
fi

# ------------------------------------------------------------
# 6. Apply each pending file in its own transaction
# ------------------------------------------------------------
echo "" | tee -a "$RUN_LOG"
echo "=== Migration run started at $(date) ===" >> "$RUN_LOG"

for path in "${PENDING[@]}"; do
    name=$(basename "$path")
    checksum=$(shasum -a 256 "$path" | awk '{print $1}')

    echo -e "${BLUE}→ Applying ${name}${NC}"
    echo "--- $name ---" >> "$RUN_LOG"

    # Wrap the migration file in BEGIN; ... COMMIT;
    # and append the history insert so it's all-or-nothing per file.
    if psql "$PROD_DB_URL" -v ON_ERROR_STOP=on -q >> "$RUN_LOG" 2>&1 <<SQL
BEGIN;
\i $path
INSERT INTO public._migration_history (filename, checksum)
VALUES ('$name', '$checksum')
ON CONFLICT (filename) DO UPDATE SET applied_at = now(), checksum = EXCLUDED.checksum;
COMMIT;
SQL
    then
        echo -e "  ${GREEN}✓${NC} ${name}"
    else
        echo ""
        echo -e "${RED}============================================================${NC}"
        echo -e "${RED}✗ Migration FAILED on ${name}${NC}"
        echo -e "${RED}============================================================${NC}"
        echo -e "  See log: ${BLUE}${RUN_LOG}${NC}"
        echo ""
        echo -e "${YELLOW}Last 30 lines of log:${NC}"
        tail -30 "$RUN_LOG"
        exit 1
    fi
done

echo ""
echo -e "${GREEN}============================================================${NC}"
echo -e "${GREEN}✓ Applied ${#PENDING[@]} migration(s) successfully${NC}"
echo -e "${GREEN}============================================================${NC}"
echo -e "  Log: ${BLUE}${RUN_LOG}${NC}"
