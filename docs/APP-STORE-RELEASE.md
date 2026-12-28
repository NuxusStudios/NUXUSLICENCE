# Shipping to the App Store and Google Play

The iPhone app is built on GitHub's Macs, so you don't need one, or an Expo account. Steps: [`apps/mobile/RELEASE.md`](../apps/mobile/RELEASE.md). Android isn't set up yet.

## Before you can publish

1. **Publisher account.** Apple and Google expect apps that handle government ID, government services or other sensitive regulated data to be published by **the government entity itself** (or an explicitly authorised vendor). See [ONTARIO-CONSIDERATIONS.md §10](./ONTARIO-CONSIDERATIONS.md). Check the current wording of App Store Review Guideline 5.1.1 and Google Play's government-apps policy when you submit.
2. **Accounts:** an Apple Developer Program **organisation** membership and a Google Play Console **organisation** account.
3. **Identifiers:** it is `com.polispass.app`; keep it, or change it to the publisher's own id before the first upload (it can't change after)
4. **Branding:** swap `assets/icon.png` and the adaptive icons, plus the colour tokens in `src/lib/theme.ts`, for the publisher's design system.
5. **Production API URL:** set `EXPO_PUBLIC_API_URL` in `eas.json` → `build.production.env`.
6. **Prototype watermark:** leave `EXPO_PUBLIC_PROTOTYPE=true` until the issuing authority signs off. It stamps "SPECIMEN · PROTOTYPE" on every document.

## Store listing checklist

For Apple, use [`apps/mobile/store/README.md`](../apps/mobile/store/README.md); it has the answers ready. The points below also apply to Google Play.

- **Privacy:** App Store privacy nutrition label and Google Play Data safety form. The data collected includes name, DOB, address, government ID numbers, photos (selfie for IDV), payment info (handled by the processor), and device push tokens.
- **Permissions copy:** camera (document scan + QR verification) and Face ID are already in `app.json`.
- **Encryption export:** `ITSAppUsesNonExemptEncryption: false` is set because only standard HTTPS/OS crypto is used. Re-check if you add custom crypto.
- **Review demo account:** reviewers need a working login. Use a staging API seeded with demo data (`demo@polispass.com / Demo1234!`).
- **Accessibility:** declare supported features (VoiceOver/TalkBack, Dynamic Type, dark mode).
- **Bilingual listing:** English and French store text and screenshots.
