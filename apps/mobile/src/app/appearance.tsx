import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Check, Layers, Minus, Plus } from 'lucide-react-native';
import { Button, Glass, Screen, Txt } from '../components/ui';
import { defaults, limits, useGlass } from '../components/ui/adjustable-glass-dashboard';
import { ThemePicker } from '../components/ThemePicker';
import { useTheme } from '../lib/theme';
import { useI18n } from '../lib/i18n';

type Setting = keyof typeof limits;
function Range({ name, label }: { name: Setting; label: string }) {
  const { settings, update } = useGlass();
  const c = useTheme();
  const [width, setWidth] = useState(1);
  const [min, max, step] = limits[name];
  const value = settings[name];
  const change = (v: number) => update({ [name]: Number((Math.round(v / step) * step).toFixed(2)) });
  const percent = ((value - min) / (max - min)) * 100;
  const formatted = name === 'blur' ? `${value} px` : `${Math.round(value * 100)}%`;
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt v="callout">{label}</Txt>
        <Txt v="mono" muted>
          {formatted}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label + ' −'}
          disabled={value <= min}
          onPress={() => change(value - step)}
          style={{ padding: 13 }}
        >
          <Minus size={18} color={c.text} />
        </Pressable>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityValue={{ min, max, now: value, text: formatted }}
          accessibilityLabel={label}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => change(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => change(min + ((max - min) * e.nativeEvent.locationX) / width)}
          onResponderMove={(e) => change(min + ((max - min) * e.nativeEvent.locationX) / width)}
          onResponderTerminationRequest={() => false}
          style={{ height: 44, justifyContent: 'center', flex: 1 }}
        >
          <View pointerEvents="none" style={{ height: 5, borderRadius: 5, backgroundColor: c.border }}>
            <View style={{ height: 5, borderRadius: 5, width: `${percent}%`, backgroundColor: c.primary }} />
            <View
              style={{
                position: 'absolute',
                top: -6,
                left: `${percent}%`,
                marginLeft: -8,
                width: 17,
                height: 17,
                borderRadius: 9,
                backgroundColor: c.primary,
                borderWidth: 2,
                borderColor: c.surface,
              }}
            />
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label + ' +'}
          disabled={value >= max}
          onPress={() => change(value + step)}
          style={{ padding: 13 }}
        >
          <Plus size={18} color={c.text} />
        </Pressable>
      </View>
    </View>
  );
}

export default function Appearance() {
  const { settings, update, reduced } = useGlass();
  const { tr } = useI18n();
  const c = useTheme();
  const presets = [
    [tr('Clear', 'Clair'), { blur: 10, opacity: 0.22, saturation: 1.6, edge: 1 }],
    [tr('Frosted', 'Dépoli'), defaults],
    [tr('Solid', 'Opaque'), { blur: 32, opacity: 0.86, saturation: 1, edge: 0.35 }],
  ] as const;
  const tints = [
    [defaults.tint, tr('Sky', 'Ciel')],
    ['#ffffff', tr('White', 'Blanc')],
    ['#81e3b2', tr('Mint', 'Menthe')],
    ['#eadbc7', tr('Sand', 'Sable')],
    ['#b697ff', tr('Lilac', 'Lilas')],
  ] as const;
  return (
    <Screen>
      <Glass style={{ borderRadius: 26, padding: 20, gap: 12 }}>
        <Txt v="callout">{tr('Theme', 'Thème')}</Txt>
        <ThemePicker />
      </Glass>
      <Glass style={{ borderRadius: 26, padding: 24, alignItems: 'center', gap: 10 }}>
        <Layers size={34} color={c.text} />
        <Txt v="strong">
          {reduced ? tr('Transparency is unavailable', 'Transparence indisponible') : tr('Live glass preview', 'Aperçu en direct')}
        </Txt>
      </Glass>
      <Glass style={{ borderRadius: 26, padding: 20, gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {presets.map(([label, patch]) => {
            const active = (Object.keys(limits) as Setting[]).every((k) => settings[k] === patch[k]);
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => update(patch)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 20,
                  minHeight: 44,
                  backgroundColor: active ? c.raised : c.control,
                  boxShadow: active ? c.raisedShadow : 'none',
                }}
              >
                <Txt v="caption" color={c.text}>
                  {label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
        <Range name="blur" label={tr('Blur', 'Flou')} />
        <Range name="opacity" label={tr('Opacity', 'Opacité')} />
        <Range name="saturation" label="Saturation" />
        <Range name="edge" label={tr('Edge light', 'Éclat du contour')} />
        <Txt v="callout">{tr('Glass tint', 'Teinte du verre')}</Txt>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          {tints.map(([tint, label]) => (
            <Pressable
              key={tint}
              accessibilityLabel={label}
              accessibilityRole="button"
              accessibilityState={{ selected: settings.tint === tint }}
              onPress={() => update({ tint })}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}
            >
              {settings.tint === tint && <Check color="#121B2D" size={20} />}
            </Pressable>
          ))}
        </View>
        <Button title={tr('Reset glass', 'Réinitialiser le verre')} variant="secondary" onPress={() => update(defaults)} />
      </Glass>
    </Screen>
  );
}
