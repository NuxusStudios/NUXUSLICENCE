import { Platform, useColorScheme, type TextStyle } from 'react-native';
import type { CredentialType } from './types';

// Glass surfaces, one primary accent and a secondary series colour.
const light = {
  bg: '#F3F4F5',
  surface: '#FFFFFF',
  control: 'rgba(255,255,255,0.55)',
  surfaceAlt: '#F0F1F3',
  text: '#0C1020',
  textMuted: '#37423D',
  textFaint: '#454E48',
  border: 'rgba(41,59,48,0.18)',
  primary: '#345D21',
  primaryText: '#FFFFFF',
  primarySoft: '#E5F4DA',
  accent: '#345D21',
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
  hairline: 'rgba(41,59,48,0.18)',
  tabBar: 'transparent',
  gradFrom: '#345D21',
  gradTo: '#345D21',
};

const dark: typeof light = {
  bg: '#09090B',
  surface: '#171719',
  control: 'rgba(20,25,23,0.52)',
  surfaceAlt: '#242427',
  text: '#F3F4F8',
  textMuted: '#E0DED6',
  textFaint: '#C9CDC7',
  border: 'rgba(255,255,255,0.12)',
  primary: '#BEF264',
  primaryText: '#192707',
  primarySoft: 'rgba(255,255,255,0.12)',
  accent: '#BEF264',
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
  gradFrom: '#BEF264',
  gradTo: '#BEF264',
};

export type Theme = typeof light;

/** Gradient stops for each kind of document, the same in both themes. */
export const DOCUMENT_PALETTE: Record<CredentialType, { from: string; to: string; ink: string }> = {
  driver_licence: { from: '#0E2442', to: '#245A97', ink: '#9CC2F2' },
  health_card: { from: '#241A40', to: '#5C3F8F', ink: '#C9B4F2' },
  vehicle_permit: { from: '#0A3236', to: '#1C7470', ink: '#93DCD2' },
  photo_card: { from: '#23272F', to: '#5A6472', ink: '#C3CCD8' },
};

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
  const system = useColorScheme();
  return (hostTheme() ?? system) === 'dark' ? dark : light;
}

export function useIsDark(): boolean {
  const system = useColorScheme();
  return (hostTheme() ?? system) === 'dark';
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
