# Polis Pass: a Sanad-style digital government wallet (Ontario prototype)

A mobile app (iOS and Android) plus a backend API that puts your **driver's licence, vehicle permits and health card on your phone**, **links red-light and speed camera tickets to the vehicle owner's account automatically**, and lets people **pay, dispute, renew and sign** without visiting an office. It is modelled on Jordan's [Sanad](docs/SANAD-RESEARCH.md) platform.

> ⚠️ **Prototype.** Every document is watermarked "SPECIMEN · PROTOTYPE", all data is fictional, and payments and identity verification are simulated. It is not affiliated with or endorsed by the Government of Ontario or MTO. To go live, the province has to commission it and publish it. See [docs/ONTARIO-CONSIDERATIONS.md](docs/ONTARIO-CONSIDERATIONS.md).

## What's inside

```
apps/
  mobile/   Expo (React Native) app: iOS, Android, plus a web build for previews
  api/      Fastify + TypeScript API: accounts, wallet, camera-ticket ingestion, payments
packages/
  shared/   Platform core shared by the API and the app's demo backend: service directory,
            request lifecycle, appointments, consents, plates, password/PIN rules, dashboard actions
e2e/        Playwright scripts: user flows against the real API, and against the single-file demo page
docs/       Sanad research, architecture, Ontario legal/policy notes, store release guide
```

### Features

| | |
|---|---|
| **Digital wallet** | Driver's licence, health card, vehicle permits. A QR code (refreshed every 60s) lets you share **only what's needed**: full details, licence status for police, "19+ only" for a bar, or name and photo. |
| **Camera tickets → owner** | The camera processing centre posts *issued notices* (never raw scans) to the API over a signed, per-partner webhook; the plate is matched to the registered owner, the ticket appears in their app with evidence, and they get a push notification. Owner-liability rules apply: no demerit points. Production-ready — going live needs only the data-sharing agreement plus two config values. See [docs/CAMERA-INTEGRATION.md](docs/CAMERA-INTEGRATION.md). |
| **Pay & dispute** | Apple Pay, Google Pay, Interac, card. Request an early-resolution meeting or a trial from the ticket. |
| **Vehicles** | Plate renewal (blocked while tickets are overdue), insurance status, tickets per vehicle. |
| **Services** | Renew licence, change address (updates every document at once), driver record, road test, ownership transfer, accessible parking permit, health card renewal. |
| **Home dashboard** | Sanad-style widgets: what needs your attention, favourite cards, quick access, tickets with Pay all, favourite services, next appointment. |
| **Live licence status** | The driver's-licence status (Valid / Not valid / Expired, plus conditions like ignition interlock) refreshes automatically from the MTO driver record on every app open — no re-entering your licence. A change to a bad status alerts you. See [docs/LICENCE-STATUS.md](docs/LICENCE-STATUS.md). |
| **Parking tickets (APS)** | Municipal parking tickets *just show up* on the registered owner's account by plate; a paper ticket can be added by its penalty-notice number. The Administrative Penalty System timeline is modelled (early-payment amount + deadline, set fine, overdue, screening-review window), Pay charges the right amount for the stage, and disputes use the APS screening review / hearing. See [docs/PARKING-TICKETS.md](docs/PARKING-TICKETS.md). |
| **Court case status (POA)** | Camera and officer-issued tickets show their live provincial-offences-court status automatically — before the court, meeting/trial scheduled, convicted with a fine owing, paid, or in default — refreshed on every app open. A conviction or default alerts you and syncs the fine; a ticket can be added by its location code + offence number. See [docs/POA-CASE-STATUS.md](docs/POA-CASE-STATUS.md). |
| **Services directory** | By category or organization, with a service card (channels, fees, steps, conditions, documents) and a step-by-step application. |
| **My requests** | Every request with its status (in review, awaiting payment, action required, completed…), timeline, pay later, cancel, resubmit. |
| **Appointments** | Book ServiceOntario or DriveTest visits, acknowledge requirements, check in for a queue ticket. |
| **Data requests** | Companies ask to read specific data; approve with your PIN, reject or revoke. |
| **Personalized plates** | Check a combination, get suggestions, order and pay. |
| **Inbox** | Official notifications with deep links, unread filter, mark all read. |
| **Digital signature** | Draw or reuse a saved signature, confirm with the digital ID PIN; signed copies kept 7 days. |
| **Account** | Digital ID PIN, password rules, forgot password with SMS code, favourites, notification settings, saved cards, payment history. |
| **Help** | FAQ, suggestions and complaints, rating, suggest a new service, locations. Guests can browse services, locations and help. |
| **Verifier mode** | Police and retailers scan and verify a QR code. Tampered, expired or revoked codes fail. |
| **Trust & privacy** | "Who verified my ID" log, revoke all QR codes for a lost phone, Face ID / fingerprint lock, Keychain/Keystore token storage. |
| **Bilingual** | English and French throughout. |

## Try it without a server (demo mode)

Set `EXPO_PUBLIC_DEMO_MODE=true` and the app runs against a built-in, in-memory copy of the backend (`apps/mobile/src/lib/demo/`). It follows the same rules as the real API: camera tickets go to the registered owner, overdue tickets block renewal, and QR codes expire and are tamper-evident. Demo mode also adds a **Simulate a red light camera ticket** button on the Tickets tab. Reloading resets the data.

```bash
cd apps/mobile
EXPO_PUBLIC_DEMO_MODE=true npx expo start   # phone via Expo Go, no API needed
npm run build:demo-page                     # one self-contained HTML file: dist-demo/polis-pass-demo.html
```

The single-file page works offline and can be hosted anywhere as a clickable demo.

## Run it locally

Prerequisites: Node 20+ and the Expo Go app on your phone (or an iOS simulator / Android emulator).

```bash
# 1. API
cd apps/api
npm install
npm run dev          # http://localhost:4000, seeded with demo data

# 2. Mobile app (new terminal)
cd apps/mobile
npm install
# On a physical phone, point the app at your computer's LAN IP:
EXPO_PUBLIC_API_URL=http://192.168.x.x:4000 npx expo start
# press i (iOS simulator), a (Android emulator), w (web), or scan the QR with Expo Go
```

**Demo login:** `demo@polispass.com` / `Demo1234!`
**Try registering:** licence `L4321-09876-50302`, DOB `1985-03-02` (any email and password).

### Simulate a red-light camera ticket

```bash
curl -X POST http://localhost:4000/v1/integrations/camera-events \
  -H 'content-type: application/json' -H 'x-api-key: dev-camera-integration-key' \
  -d '{"eventId":"DEMO-1","type":"red_light","plate":"CVPS 123","jurisdiction":"ON",
       "capturedAt":"2026-10-01T14:00:00Z","location":"Example Ave & Sample St",
       "municipality":"Toronto","images":["evidence://1.jpg"],"secondsIntoRed":1.2,"setFine":325}'
```

The ticket appears in the demo user's **Tickets** tab and **Inbox** right away.

## Checks

```bash
cd apps/api && npm test            # API tests, and `npm run test:db` for the database (auth, camera matching, payments, requests, appointments, consents, plates…)
node scripts/sync-shared.mjs       # after editing packages/shared (a test fails if the copies drift)
cd apps/api && npm run typecheck
cd apps/mobile && npm run typecheck && npm run lint
# Full UI flows (API on :4000, web build served on :8081):
cd apps/mobile && EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo export --platform web
#   serve apps/mobile/dist on :8081 with SPA fallback, then:
cd e2e && npm install && npm test
```

## Next steps to production

1. **Province sponsorship and legal basis:** digital licence recognition, electronic service of notices. See [ONTARIO-CONSIDERATIONS.md](docs/ONTARIO-CONSIDERATIONS.md).
2. **Integrations:** driver and vehicle licensing system of record, camera processing centre, POA courts, payment acquirer, identity-verification vendor.
3. **Credential format:** move to ISO/IEC 18013-5 mDL for offline/NFC and Apple/Google Wallet.
4. **Persistence & security:** Postgres, HSM-backed signing keys, OIDC, rate limiting, PIA/TRA, pen test, accessibility audit.
5. **Publish** through the province's Apple and Google organisation accounts. See [APP-STORE-RELEASE.md](docs/APP-STORE-RELEASE.md).
