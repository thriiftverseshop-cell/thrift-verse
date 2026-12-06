#!/usr/bin/env bash
# Prints just the parts of 072_platform_offers.sql that 073 reads: the three
# tables and _platform_offer_live(). The rest of 072 (order RPCs, products
# columns) needs a far bigger schema and is covered by tests/platform-offers.
set -euo pipefail
F="$1"
sed -n '/^-- 1\. Tables/,/^-- 2\. New columns/p' "$F"
sed -n '/^CREATE OR REPLACE FUNCTION public\._platform_offer_live(/,/^\$\$;/p' "$F"
