#!/usr/bin/env bash
# Runs migrations + seed + tests on a throwaway plain-Postgres database (no Supabase CLI / Docker needed).
# Uses a minimal pgTAP *shim* (supabase/local/_pgtap_shim.sql). Real verification = `npm run test:db` with pgTAP.
# Usage: PGHOST=/tmp/pgtest PGPORT=54399 PGUSER=postgres scripts/test-db-local.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${GM_TEST_DB:-gm_test}
psql -q -d postgres -v ON_ERROR_STOP=1 -c "drop database if exists $DB" -c "create database $DB"
P="psql -q -t -A -d $DB -v ON_ERROR_STOP=1"
$P -f supabase/local/_local_stub.sql
for f in supabase/migrations/*.sql supabase/seed.sql; do $P -f "$f" >/dev/null; done
$P -f supabase/local/_pgtap_shim.sql >/dev/null
fail=0
for t in supabase/tests/*.test.sql; do
  out=$($P -f "$t" 2>&1) || fail=1
  echo "$out" | grep -E "^(not ok|ok) |ERROR" | grep -v "^ok" || true
  echo "$t: $(echo "$out" | grep -c '^ok ') passed"
done
exit $fail
