# Polis Pass — iOS release runbook (TestFlight first)

The app is built, signed and uploaded by GitHub's Macs (`.github/workflows/ios.yml`).
No Mac and no Expo account are needed.

## What's already done (in the repo)

- App renamed to **Polis Pass** (display name, slug `polis-pass`, scheme `polispass`).
- Bundle identifier set to **`com.polispass.app`** (iOS and Android). ⚠️ This is permanent
  once the app is first submitted — don't change it later.
- `eas.json` holds the settings for each version (the file is Expo's, but only its `env`
  blocks are used). `production` and `preview` both run with
  `EXPO_PUBLIC_PROTOTYPE=true` (the SPECIMEN watermark stays on) and
  `EXPO_PUBLIC_DEMO_MODE=true` (the app runs on its built-in demo backend, so a tester /
  reviewer can use it with no live server — sign in with `demo@polispass.com` / `Demo1234!`).
- A **`live`** profile talks to the real server (`https://api.polispass.com`) with
  email-code sign-in instead of the built-in demo. The SPECIMEN mark stays on. It
  needs the server deployed with its database, and the email templates changed
  (`supabase/README.md`). Settings are baked in and cached: for a local export
  after switching profile, add `--clear`.
- App icon and launch screen come from `assets/icon.svg` (`node scripts/icons.mjs`).
- Permission texts, privacy manifest, French permission texts and iPhone-only layout are in
  `app.json`. It builds with Xcode 26.6, which meets Apple's Xcode 26 minimum.
- Listing text (`store.config.json`), screenshots and answers for App Store Connect: `store/README.md`.

## Every push

A push that changes `apps/mobile` builds the app for a real iPhone (unsigned) and for a
simulated one, opens it, taps through it (`e2e/ios.yaml`) and saves pictures to the
[`ios-preview`](https://github.com/NuxusStudios/NUXUSLICENCE/tree/ios-preview) branch.

## One-time setup for TestFlight

1. Join the **Apple Developer Program** (US$99 a year), as an organization.
2. In [App Store Connect](https://appstoreconnect.apple.com) → Apps, add an app: iOS,
   name Polis Pass, bundle ID `com.polispass.app` (register it under Identifiers first,
   with Push Notifications and Sign in with Apple ticked).
3. In App Store Connect → Users and Access → Integrations, make a **team key** with the
   **Admin** role and download it. Apple lets you download it once.
4. In GitHub → Settings → Secrets and variables → Actions, add:

   | Secret | Value |
   |---|---|
   | `APPLE_TEAM_ID` | Membership page of the developer account |
   | `ASC_KEY_ID` | Next to the key |
   | `ASC_ISSUER_ID` | Above the list of keys |
   | `ASC_KEY_P8` | The whole text of the downloaded file |

Never put these in the repository, which is public.

## Send a version to TestFlight

```bash
git tag testflight-1 && git push origin testflight-1            # built-in demo, no server
git tag testflight-live-1 && git push origin testflight-live-1  # real server
```

The build number goes up by itself. It appears in App Store Connect → TestFlight after
Apple has processed it. Signing and uploading have **not been tried yet**: that needs the
developer account.

## Before a *public* App Store release (not needed for TestFlight)

TestFlight internal testing has no App Review gate, so the steps above are enough to get
the app onto testers' phones now. A **public** release is different and has a real blocker:

- **Authorization.** Polis Pass presents government documents (driver's licence, health card,
  vehicle permit). Apple's App Review guidelines (4.1 impersonation, 5.0 legal / government
  services) mean a public digital-ID wallet that is **not published by, or authorized by, the
  issuing authority** is routinely rejected. A public launch needs the issuing authority's
  sign-off — the same "data agreement" the business model treats as the keystone. Until then,
  keep `EXPO_PUBLIC_PROTOTYPE=true` and distribute via TestFlight only.
- Then follow `store/README.md`.

## Notes

- `version` (`1.0.0`) is the user-facing version string; the build number is
  GitHub's run number.
- `npm audit` reports transitive-dependency advisories typical of a React Native tree. Don't
  run `npm audit fix --force` — it pulls in breaking major versions. Address real ones case by case.
- Android isn't built here yet. Its notifications would also need a Firebase project.
