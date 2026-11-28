#!/usr/bin/env bash
# Verifies the database layer against a real Supabase Postgres (Docker):
#   1. applies every migration in supabase/migrations in order;
#   2. for each migration with a down script in supabase/rollbacks, proves the round trip:
#      schema before == schema after (migration + down script), then re-applies the migration;
#   3. loads supabase/seed.sql;
#   4. runs the pgTAP suite and fails on any "not ok" or a plan/ok count mismatch.
#
# Usage: bash scripts/ci/verify-database.sh
# Needs: Docker. Optional: AFROLINK_PG_IMAGE to override the Supabase Postgres image.
# KEEP_DB=1 leaves the database running on 127.0.0.1:${AFROLINK_VERIFY_DB_PORT:-54330}
# (user postgres, password verify-only) for integration tests (AFROLINK_TEST_DATABASE_URL).
set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash on Windows: keep /repo/... container paths untouched

IMAGE="${AFROLINK_PG_IMAGE:-public.ecr.aws/supabase/postgres:17.6.1.158}"
PORT="${AFROLINK_VERIFY_DB_PORT:-54330}"
if [ "${KEEP_DB:-0}" = "1" ]; then NAME="afrolink-verify-db"; else NAME="afrolink-verify-db-$$"; fi
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ROOT_FOR_DOCKER="$(cygpath -m "$ROOT" 2>/dev/null || echo "$ROOT")"
WORK="$(mktemp -d)"

cleanup() {
  if [ "${KEEP_DB:-0}" != "1" ]; then docker rm -f "$NAME" >/dev/null 2>&1 || true; fi
  rm -rf "$WORK"
}
trap cleanup EXIT

log() { printf '\n==> %s\n' "$*"; }

log "Starting $IMAGE"
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=verify-only -p "127.0.0.1:$PORT:5432" \
  -v "$ROOT_FOR_DOCKER:/repo:ro" "$IMAGE" >/dev/null

# The image runs its own init scripts (auth/storage schemas) before it is usable.
for _ in $(seq 1 90); do
  if docker exec "$NAME" psql -U supabase_admin -d postgres -tAc \
      "select to_regprocedure('auth.uid()') is not null" 2>/dev/null | grep -q t; then
    break
  fi
  sleep 2
done
sleep 3

as_admin() { docker exec "$NAME" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
as_postgres() { docker exec "$NAME" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

snapshot() {
  # Order-insensitive snapshot: public schema DDL, storage policies, ACLs, auth.users triggers.
  {
    docker exec "$NAME" pg_dump -U supabase_admin -d postgres --schema-only --no-owner --no-privileges -n public
    docker exec "$NAME" psql -U postgres -d postgres -tA -c "select 'POLICY storage.objects '||policyname||' '||cmd||' '||coalesce(qual,'')||' | '||coalesce(with_check,'') from pg_policies where schemaname='storage'"
    docker exec "$NAME" psql -U postgres -d postgres -tA -c "select 'ACL '||c.relkind::text||' '||c.relname||' '||coalesce(c.relacl::text,'') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','v') union all select 'ACL f '||p.oid::regprocedure::text||' '||coalesce(p.proacl::text,'') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'"
    docker exec "$NAME" psql -U postgres -d postgres -tA -c "select 'TRIGGER auth.users '||tgname from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='auth' and c.relname='users' and not tgisinternal"
  } | grep -vE '^--|^SET |^SELECT pg_catalog|^$|^.(un)?restrict ' | sort > "$1"
}

log "Applying test-only shims (storage tables, GoTrue auth.uid)"
as_admin -f /repo/scripts/ci/sql/storage_stub.sql -f /repo/scripts/ci/sql/gotrue_auth.sql

for path in "$ROOT"/supabase/migrations/*.sql; do
  file="$(basename "$path")"
  version="${file%%_*}"
  down="$(ls "$ROOT"/supabase/rollbacks/"${version}"_*.sql 2>/dev/null | head -n 1 || true)"

  if [ -n "$down" ]; then
    log "$file (with down script $(basename "$down")): checking round trip"
    snapshot "$WORK/before.txt"
    as_postgres -f "/repo/supabase/migrations/$file"
    as_postgres -c "BEGIN;" -f "/repo/supabase/rollbacks/$(basename "$down")" -c "COMMIT;"
    snapshot "$WORK/after-down.txt"
    if ! diff -u "$WORK/before.txt" "$WORK/after-down.txt" > "$WORK/roundtrip.diff"; then
      echo "FAIL: $(basename "$down") does not restore the schema that existed before $file"
      head -n 60 "$WORK/roundtrip.diff"
      exit 1
    fi
    echo "OK: schema restored exactly"
  else
    log "$file"
  fi
  as_postgres -f "/repo/supabase/migrations/$file"
done

log "Loading seed.sql"
as_postgres -f /repo/supabase/seed.sql

log "Running pgTAP suite"
as_postgres -c "CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;"
set +e
docker exec "$NAME" psql -U postgres -d postgres -X -tA -v ON_ERROR_STOP=1 \
  -c "SET search_path = public, extensions;" \
  -f /repo/supabase/tests/rls_authorization.test.sql > "$WORK/pgtap.log" 2>&1
status=$?
set -e

plan="$(grep -oE 'SELECT plan\(([0-9]+)\)' "$ROOT/supabase/tests/rls_authorization.test.sql" | grep -oE '[0-9]+')"
oks="$(grep -cE '^ok ' "$WORK/pgtap.log" || true)"
not_oks="$(grep -cE '^not ok' "$WORK/pgtap.log" || true)"
echo "pgTAP: plan=$plan ok=$oks not_ok=$not_oks psql_exit=$status"
if [ "$status" -ne 0 ] || [ "$not_oks" -ne 0 ] || [ "$oks" -ne "$plan" ]; then
  grep -E '^not ok|^#|ERROR' "$WORK/pgtap.log" | head -n 60
  exit 1
fi

log "Database verification passed"
if [ "${KEEP_DB:-0}" = "1" ]; then
  echo "Database kept running: postgres://postgres:verify-only@localhost:$PORT/postgres (container $NAME)"
fi
