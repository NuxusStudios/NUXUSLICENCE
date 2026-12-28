import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme, type TextStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Glass surfaces, one primary accent and a secondary series colour.
const light = {
  bg: '#F1F5FB',
  surface: '#FFFFFF',
  control: 'rgba(255,255,255,0.55)',
  surfaceAlt: '#F0F1F3',
  /** Selected pill inside a glass control. */
  raised: '#FFFFFF',
  raisedShadow: '0px 3px 9px -2px rgba(28,72,146,0.32)',
  text: '#0C1020',
  textMuted: '#364051',
  textFaint: '#454E5E',
  border: 'rgba(30,52,92,0.18)',
  primary: '#1D4FA8',
  primaryText: '#FFFFFF',
  primarySoft: '#E1EBFC',
  accent: '#1D4FA8',
  /** Secondary accent (violet), for gradients and alt highlights. */
  lilac: '#8055BD',
  danger: '#A4281A',
  dangerBg: 'rgba(194,50,31,0.10)',
  warning: '#774400',
  warningBg: 'rgba(156,90,0,0.12)',
  success: '#12795A',
  successBg: 'rgba(18,121,90,0.12)',
  gold: '#8A6100',
  goldBg: 'rgba(240,180,0,0.14)',
  watermark: 'rgba(255, 120, 108, 0.75)',
  shadow: '0px 8px 24px rgba(20,30,60,0.10)',
  shadowStrong: '0px 20px 48px rgba(20,30,60,0.18)',
  hairline: 'rgba(30,52,92,0.18)',
  tabBar: 'transparent',
  gradFrom: '#1D4FA8',
  gradTo: '#1D4FA8',
};

const dark: typeof light = {
  bg: '#080C14',
  surface: '#121826',
  control: 'rgba(18,24,36,0.52)',
  surfaceAlt: '#1C2434',
  raised: 'rgba(5,8,14,0.78)',
  raisedShadow: '0px 3px 9px -2px rgba(0,0,0,0.6)',
  text: '#F3F4F8',
  textMuted: '#D9DEE8',
  textFaint: '#C3CAD6',
  border: 'rgba(255,255,255,0.12)',
  primary: '#8FBCFF',
  primaryText: '#07193A',
  primarySoft: 'rgba(255,255,255,0.12)',
  accent: '#8FBCFF',
  lilac: '#BC9DF6',
  danger: '#FF8F80',
  dangerBg: 'rgba(255,143,128,0.14)',
  warning: '#F5B655',
  warningBg: 'rgba(245,182,85,0.14)',
  success: '#5AD1A2',
  successBg: 'rgba(90,209,162,0.14)',
  gold: '#F2C94C',
  goldBg: 'rgba(242,201,76,0.14)',
  watermark: 'rgba(255, 150, 140, 0.8)',
  shadow: '0px 10px 30px rgba(0,0,0,0.45)',
  shadowStrong: '0px 24px 60px rgba(0,0,0,0.6)',
  hairline: 'rgba(255,255,255,0.12)',
  tabBar: 'transparent',
  gradFrom: '#8FBCFF',
  gradTo: '#8FBCFF',
};

export type Theme = typeof light;

export type ThemePreference = 'system' | 'light' | 'dark';

// The resident's theme choice. It isn't sensitive, so it lives in AsyncStorage
// and outlasts sign-out. `loaded` lets the root layout hold the first frame
// until the saved choice is known, so the app never flashes the wrong theme.
const PREFERENCE_KEY = 'polispass.theme.v1';
let preference: ThemePreference = 'system';
let loaded = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function apply(next: ThemePreference) {
  preference = next;
  loaded = true;
  // Keep keyboards, alerts, pickers and scrollbars in step with the app.
  if (Platform.OS !== 'web') Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
  else if (globalThis.document) globalThis.document.documentElement.style.colorScheme = next === 'system' ? '' : next;
  listeners.forEach((listener) => listener());
}

if (typeof window !== 'undefined') {
  AsyncStorage.getItem(PREFERENCE_KEY)
    .catch(() => null)
    .then((saved) => {
      if (!loaded) apply(saved === 'light' || saved === 'dark' ? saved : 'system');
    });
}

export function setThemePreference(next: ThemePreference) {
  apply(next);
  AsyncStorage.setItem(PREFERENCE_KEY, next).catch(() => undefined);
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(
    subscribe,
    () => preference,
    () => 'system' as const,
  );
}

export function useThemeLoaded(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => loaded,
    () => false,
  );
}

/** On the web, a host page can force a theme with <html data-theme="dark|light">. */
function hostTheme(): 'light' | 'dark' | undefined {
  if (Platform.OS !== 'web') return undefined;
  try {
    const t = globalThis.document?.documentElement.getAttribute('data-theme');
    return t === 'dark' || t === 'light' ? t : undefined;
  } catch {
    return undefined;
  }
}

export function useTheme(): Theme {
  return useIsDark() ? dark : light;
}

export function useIsDark(): boolean {
  const chosen = useThemePreference();
  const system = useColorScheme();
  return (chosen === 'system' ? (hostTheme() ?? system) : chosen) === 'dark';
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 14, lg: 26, xl: 26 };

/** Loaded in the root layout via expo-font. */
export const fonts = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
  extrabold: 'Geist_800ExtraBold',
  mono: 'GeistMono_500Medium',
  monoBold: 'GeistMono_600SemiBold',
};

// Type scale. Custom faces carry their own weight, so no fontWeight here
// (Android ignores fontWeight on custom families anyway).
export const type = {
  display: { fontFamily: fonts.semibold, fontSize: 34, lineHeight: 40, letterSpacing: -0.9 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6 },
  headline: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  /** Bold black section heading (Sanad "Favorite Cards", "Quick Access"). */
  section: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24, letterSpacing: -0.4 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  callout: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  strong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase' },
  amount: { fontFamily: fonts.monoBold, fontSize: 40, lineHeight: 46, letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  mono: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 20, letterSpacing: 0.6 },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
