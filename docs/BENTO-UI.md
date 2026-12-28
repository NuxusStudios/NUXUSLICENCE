# Polis Pass bento UI

The Expo app adapts [Web3Bento by Roman Vasnev](https://21st.dev/@romanvasnev/components/web3-bento) to React Native and TypeScript. The Expo web build uses the same source as iOS and Android. The separate marketing pages in apps/web are static HTML.

- `apps/mobile/src/components/ui/web3-bento.tsx` contains the responsive layout, credential stack, gauge and activity charts. The ui folder groups reusable controls separately from Expo Router screens. Existing imports of `components/ui` still resolve to the shared ui.tsx file.
- `apps/mobile/src/lib/theme.ts` defines colours, spacing, corner radii and typography. Shared panels and controls live in `components/ui.tsx` and `components/kit.tsx`.
- `apps/mobile/src/app/(tabs)/index.tsx` supplies account data, requests, appointments, consents and documents. Chart counts are cumulative within the selected date range. The stacked preview shows up to three cards. View all opens the full wallet.
- The app uses its existing Expo Router, localization, and authentication providers. Icons come from Lucide React Native and Expo, with SVG charts and generated gradients. There are no photo slots or remote image dependencies.

## Run the demo

From apps/mobile run `npm ci` and `EXPO_PUBLIC_DEMO_MODE=true npx expo start --web --port 8082`. Choose Sign in twice to use the prefilled fictional account. From e2e run `npm ci` then `node check-bento.mjs` with Playwright Chromium installed or CHROMIUM_PATH pointing at Chrome. Screenshots go to the system temporary directory.

## Optional standalone HTML component preview

The supplied HTML component uses browser elements and Tailwind utilities. To run that original version separately, use a new directory outside the Expo project. Run `npx shadcn@latest init`, choose a new Next.js project with TypeScript and Tailwind CSS, and use the default @ import alias. Keep the generated global stylesheet imported in the root layout. Check components.json for the ui alias and CSS path. Place the supplied browser version in components/ui/web3-bento.tsx under the alias root and the supplied demo in app/page.tsx. Run `npm run dev`. The components/ui folder matches the demo import and keeps shared components outside the route tree.

## Theme

Residents choose System, Light or Dark under Account → Theme or on the Appearance screen (`components/ThemePicker.tsx`). System is the default and follows the device live. The choice is stored in AsyncStorage and applied in `lib/theme.ts`, so components only need `useTheme()` or `useIsDark()`.

## Adjustable glass

The shared material in `apps/mobile/src/components/ui/adjustable-glass-dashboard.tsx` adapts [Adjustable Glass Dashboard by Automate Flows](https://21st.dev/@automateflows/components/adjustable-glass-dashboard). The primary colour is blue. Abstract glass-ribbon backgrounds generated with Higgsfield sit behind the screen, one per theme (`assets/glass-light.jpg`, `assets/glass-dark.jpg`). Each pane layers blur, a thin fill, tint, a diagonal sheen and a lit rim drawn with inset shadows. Selected pills inside glass controls use the `raised` token. The tab bar is a floating glass pill. Document faces and QR codes keep their original backgrounds.

Open the sliders icon on Home or select Account → Preferences → Appearance. Drag or tap the tracks, use the step buttons, or choose a preset. The web preview stores settings in session storage. Native builds use the existing SecureStore adapter. The initial Frosted preset uses 22px blur on web, 40% opacity, 150% saturation, 80% edge lighting and sky tint.

The web build uses backdrop filters. Native builds use expo-blur. Android 12+ uses a shared blur target per screen. Earlier Android devices use solid panels. On iOS the saturation control adjusts tint strength. Reduced transparency on iOS and supported browsers switches to solid panels.

For a separate browser-only demo using the original HTML code, follow the Next.js setup above, install `npm install gsap @gsap/react lucide-react`, and use `components/ui/adjustable-glass-dashboard.tsx` for the original browser component. Add the client directive at the top of the component. These packages are unnecessary for the Expo implementation.
