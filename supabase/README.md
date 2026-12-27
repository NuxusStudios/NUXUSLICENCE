# Supabase

Database schema and config for the Polis Pass pilot backend.

- **Project:** `hvoqmeutczyoczleazjl` (region: Canada — data residency).
- **`migrations/`** — SQL applied to the hosted Postgres. Supabase Auth owns
  resident login; the app stores no password hashes.
- **`config.toml`** — project config (CLI local dev + settings).

## How schema reaches the project

Changes are authored here as migrations and applied to the hosted project
either through the Supabase MCP connector or the GitHub integration — never by
committing secrets. Each migration is reviewed in plain language before it is
applied to the live database.

## Model

`people` (authoritative person record), `accounts` (keyed to the Supabase Auth
user — the login identity), `credentials` (licence / health card / permit),
`vehicles`. Every table has Row Level Security so a resident can read only their
own rows; all writes go through the Fastify API using the service role.

Not yet migrated (still in the Fastify in-memory store, ported in later
migrations): fines, payments, inbox, service requests, appointments, consents,
signatures, access log, saved cards, preferences.
