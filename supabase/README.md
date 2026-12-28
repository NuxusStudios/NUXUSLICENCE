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

`fines`, `payments`, `inbox_messages`, `service_requests`, `signatures`,
`access_log`, `appointments`, `consents`, `saved_cards`, `preferences` and
`feedback` hold the full record as JSON next to its owner and date.
`reserved_plates`, `processed_events` and `unmatched_events` are for the API
only. The browser roles can write nothing, and can't read the PIN hash.

## Email codes

The app signs residents in with a 6-digit code, but Supabase sends a link until
the templates are changed. In the dashboard:

1. Connect your own email sender (Authentication → Emails → SMTP). The built-in
   one only writes to your own team, and free projects can't edit templates
   without this.
2. In both **Magic link or OTP** and **Confirm sign up**, put the code in the
   text: `Your Polis Pass code is {{ .Token }}`.
