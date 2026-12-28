# Production backend plan

Status: **pilot-ready, one server**. With `DATABASE_URL` set, everything is
loaded from Supabase Postgres on boot and every change is saved before the
request that made it is answered (`apps/api/src/db.ts`). Rate limits, account
lockouts, security headers and a readiness probe are in place. Real production
(several servers, real data volumes, SLAs) still means the open steps below.

> **Run exactly one API process.** The working copy is in memory; two processes
> would overwrite each other's changes. Step 1 lifts this limit.

## Running the pilot server

Settings are listed in `apps/api/.env.example`. On a host that sets
`NODE_ENV=production`, `DATABASE_URL` and `PILOT_MODE=true` are needed to start; without the other secrets the server makes up random ones at each boot,
which is safe but means signatures can't be checked after a restart and partner
pushes are refused.

- `/health` answers as long as the process runs. `/ready` returns 503 when the
  database is unreachable or changes are waiting to be saved.
- With a database, residents sign in with an email code; password sign-in is off.
- Until `IDENTITY_PROVIDER=vendor`, only the made-up resident can be linked, and
  each tester gets a private copy. Real records in `people` are never matched.
- After deploying, check `TRUST_PROXY_HOPS`: with the wrong number, rate limits
  either hit everyone together or can be dodged.
- Tests against a throwaway Postgres 16: `npm run test:db`.

## 1. Relational store

The tables exist (`supabase/migrations`). What is left is to read from them per
request instead of from memory, so that several servers can run. Lookups needed:

| Collection | Key indexes |
|---|---|
| people | `licence_number` (normalized), `id` |
| accounts | `email` (unique), `person_id` (unique) |
| credentials | `person_id`, `type` |
| vehicles | `plate+jurisdiction` (normalized), `owner_person_id` |
| fines | `person_id`, `status`, `issued_at` |
| payments / requests / appointments / consents / inbox / cards / access_log | `account_id`, timestamp |
| otps / password_resets | `id`, `expires_at` (TTL sweep) |
| processed_* (idempotency) | unique upstream id |

Recommended: **Postgres 16** with a thin query layer (Kysely or Drizzle — typed,
no heavy ORM). Keep JSON columns for the document-shaped records (credentials,
fines) to avoid a wide migration up front; normalize later if query needs grow.

## 2. Secrets & keys

- `SESSION_SECRET`, `INTEGRATION_API_KEY`, provider keys → a managed secret store
  (AWS Secrets Manager / GCP Secret Manager / Vault), never env files in the image.
- Credential signing key (ES256) → **HSM / cloud KMS**. `crypto.ts` already isolates
  it behind `getSigningKey()`; point that at KMS signing instead of an in-process key.
- Rotate `kid` on key rotation; the JWKS endpoint already publishes multiple keys.

## 3. Horizontal scaling

- Stateless app instances behind a load balancer. Nothing in a handler keeps
  per-instance state once the store is Postgres.
- Move the in-process schedulers (`sweepLicenceStatuses`, `sweepPOACaseStatuses`,
  camera-event prune) to a dedicated worker / cron so sweeps don't run N times.
- Rate limits and lockouts are kept in memory; move them to a shared store (Redis),
  and put a WAF in front.

## 4. Observability & ops

- Structured logs (already pino via Fastify) shipped to a log store; never log
  secrets, tokens, PINs, or raw PII.
- Metrics (request latency, provider error rates, sweep outcomes) + alerting.
- Backups: automated Postgres PITR; test restores.

## 5. Data lifecycle

- Enforce retention: unmatched camera events already purge on a timer; add the
  same for OTPs, password resets, and access-log entries past their window.
- Honour deletion/revocation: `walletRevokedAt` + `revokedPresentationIds` already
  gate presentations. `DELETE /v1/me` erases an account, its sign-in and its records
  at once and keeps payment receipts without the account.

## 6. CI/CD

- `npm test`, `npm run test:db` + typecheck + lint gate every PR.
- Migrations run as a pipeline step; app refuses to boot on a schema mismatch.
- EAS build/submit for the app (see `eas.json`, `APP-STORE-RELEASE.md`).

None of this changes the app or the public API; it is infrastructure behind the
same contract.
