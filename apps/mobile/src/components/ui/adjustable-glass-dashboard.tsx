// Material adapted from Adjustable Glass Dashboard by @automateflows.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, Image, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsDark, useTheme } from '../../lib/theme';
import { secureStorage } from '../../lib/storage';

export const defaults = { blur: 22, opacity: 0.4, saturation: 1.5, edge: 0.8, tint: '#84bfff' };
export type GlassSettings = typeof defaults;
export const limits = { blur: [0, 40, 1], opacity: [0.08, 0.9, 0.01], saturation: [0.5, 2, 0.05], edge: [0, 1, 0.05] } as const;
export function normalize(input: Partial<GlassSettings>) {
  const output = { ...defaults };
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const [min, max] = limits[key];
    const n = input[key];
    if (typeof n === 'number' && Number.isFinite(n)) output[key] = Math.min(max, Math.max(min, n));
  }
  if (input.tint && /^#[\da-f]{6}$/i.test(input.tint)) output.tint = input.tint;
  return output;
}
const key = 'polispass.glass.v2';
const backdrops = { light: require('../../../assets/glass-light.jpg'), dark: require('../../../assets/glass-dark.jpg') };
const Material = createContext({ settings: defaults, reduced: false, update: (_patch: Partial<GlassSettings>) => {} });
const Target = createContext<RefObject<View | null> | undefined>(undefined);
export const useGlass = () => useContext(Material);

export function GlassProvider({ children }: { children: ReactNode }) {
  const [settings, set] = useState(defaults);
  const [reduced, reduce] = useState(false);
  const edited = useRef(false);
  useEffect(() => {
    let active = true;
    secureStorage
      .get(key)
      .then((value) => {
        if (active && value && !edited.current) set(normalize(JSON.parse(value)));
      })
      .catch(() => {});
    if (Platform.OS === 'web') {
      const query = window.matchMedia('(prefers-reduced-transparency: reduce)');
      const check = () =>
        reduce(query.matches || (!CSS.supports('backdrop-filter: blur(1px)') && !CSS.supports('-webkit-backdrop-filter: blur(1px)')));
      check();
      query.addEventListener('change', check);
      return () => {
        active = false;
        query.removeEventListener('change', check);
      };
    }
    if (Platform.OS === 'ios')
      AccessibilityInfo.isReduceTransparencyEnabled().then((value) => {
        if (active) reduce(value);
      });
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', reduce);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  useEffect(() => {
    if (!edited.current) return;
    const timer = setTimeout(() => secureStorage.set(key, JSON.stringify(settings)).catch(() => {}), 180);
    return () => clearTimeout(timer);
  }, [settings]);
  function update(patch: Partial<GlassSettings>) {
    edited.current = true;
    set((current) => normalize({ ...current, ...patch }));
  }
  return <Material.Provider value={{ settings, reduced, update }}>{children}</Material.Provider>;
}

export function GlassCanvas({ children }: { children: ReactNode }) {
  const c = useTheme();
  const dark = useIsDark();
  const { reduced, settings } = useGlass();
  const target = useRef<View>(null);
  return (
    <Target.Provider value={target}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {!reduced && (
          <BlurTargetView ref={target} pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View style={[StyleSheet.absoluteFill, Platform.OS === 'android' && { filter: [{ saturate: settings.saturation }] }]}>
              <Image
                accessible={false}
                source={dark ? backdrops.dark : backdrops.light}
                resizeMode="cover"
                style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
              />
            </View>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: dark ? 'rgba(6,10,18,.46)' : 'rgba(240,246,255,.36)' }]} />
          </BlurTargetView>
        )}
        {children}
      </View>
    </Target.Provider>
  );
}

type Props = { children?: ReactNode; style?: StyleProp<ViewStyle>; variant?: 'normal' | 'accent' | 'dock' };

/** Light caught on the pane: a bright lip along the top, a soft inner glow and a shaded lower edge. */
function rim(edge: number, dark: boolean) {
  return dark
    ? `inset 0px 1px 0.5px rgba(255,255,255,${edge * 0.34}), inset 0px 0px 22px rgba(170,200,255,${edge * 0.09}), inset 0px -1px 1px rgba(0,0,0,0.42)`
    : `inset 0px 2px 1.5px rgba(255,255,255,${edge}), inset 0px 0px 20px rgba(255,255,255,${edge * 0.6}), inset 0px -1.5px 1.5px rgba(52,92,158,${edge * 0.3})`;
}

export function Glass({ children, style, variant = 'normal' }: Props) {
  const c = useTheme();
  const dark = useIsDark();
  const target = useContext(Target);
  const {
    settings: { opacity, blur, edge, tint, saturation },
    reduced,
  } = useGlass();
  const accent = variant === 'accent';
  const dock = variant === 'dock';
  const solid = reduced || (Platform.OS === 'android' && (Number(Platform.Version) < 31 || !target));
  const color = accent ? c.primary : solid || !dark ? c.surface : '#0A0F1A';
  const alpha = solid ? 1 : accent ? 0.82 + opacity * 0.18 : dock ? 0.55 + opacity * 0.45 : opacity;
  const filter = `blur(${blur}px) saturate(${saturation})`;
  const web = Platform.OS === 'web' && !solid ? ({ backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle) : {};
  const radius = StyleSheet.flatten(style)?.borderRadius;
  return (
    <View
      style={[
        style,
        web,
        {
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: solid ? c.border : `rgba(255,255,255,${edge * (dark ? 0.12 : 0.7)})`,
          boxShadow: solid
            ? 'none'
            : dark
              ? '0px 14px 34px -14px rgba(0,0,0,0.6)'
              : '0px 14px 30px -14px rgba(28,72,146,0.36), 0px 2px 6px -2px rgba(28,72,146,0.14)',
        },
      ]}
    >
      {!solid && Platform.OS !== 'web' && blur > 0 && (
        <BlurView
          pointerEvents="none"
          blurMethod="dimezisBlurViewSdk31Plus"
          blurTarget={target}
          intensity={blur * 2.5}
          tint={dark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: alpha }]} />
      {!solid && (
        <>
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: tint, opacity: (dark ? 0.05 : 0.08) * (Platform.OS === 'ios' ? saturation / defaults.saturation : 1) },
            ]}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[
              `rgba(255,255,255,${edge * (dark ? 0.1 : 0.42)})`,
              `rgba(255,255,255,${edge * (dark ? 0.02 : 0.08)})`,
              `rgba(255,255,255,${edge * (dark ? 0.05 : 0.26)})`,
            ]}
            locations={[0, 0.5, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: typeof radius === 'number' ? Math.max(0, radius - 1) : 0, boxShadow: rim(edge, dark) }]}
          />
        </>
      )}
      {children}
    </View>
  );
}
