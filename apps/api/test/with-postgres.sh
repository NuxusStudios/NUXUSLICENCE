#!/usr/bin/env bash
# Runs the database tests against a throwaway Postgres with the real migrations
# applied. Needs the Postgres 16 server programs; touches no other database.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-/usr/lib/postgresql/16/bin}
DIR=$(mktemp -d)
PORT=${PG_TEST_PORT:-54329}
as_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
trap 'as_pg "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
as_pg "$BIN/initdb" -D "$DIR/data" -U postgres -A trust >/dev/null
as_pg "$BIN/pg_ctl" -D "$DIR/data" -w -o "-p $PORT -c listen_addresses=127.0.0.1 -k $DIR -c fsync=off" -l "$DIR/log" start >/dev/null
export TEST_DATABASE_URL="postgresql://postgres@127.0.0.1:$PORT/postgres"
run() { psql "$TEST_DATABASE_URL" -q -v ON_ERROR_STOP=1 "$@"; }
# The parts of Supabase the migrations rely on.
run <<'SQL'
create role anon; create role authenticated;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
SQL
for f in ../../supabase/migrations/*.sql; do run -1 -f "$f"; done
npx vitest run test/db.test.ts "$@"
