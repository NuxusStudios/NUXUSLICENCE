// Polis Pass adaptation of Web3Bento by @romanvasnev (21st.dev).
import { useEffect, useId, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { LinearGradient as Film } from 'expo-linear-gradient';
import { IdCard, ArrowRight } from 'lucide-react-native';
import { router } from 'expo-router';
import { fonts, useTheme } from '../../lib/theme';
import { useI18n } from '../../lib/i18n';
import type { Credential } from '../../lib/types';
import { BentoTile, LicenceStatusPill } from '../kit';
import { Txt, Segmented, Button } from '../ui';

export function Web3Bento({
  hero,
  cards,
  gauge,
  chart,
  allocation,
  visit,
  highlight,
  shortcuts,
  activity,
}: Record<'hero' | 'cards' | 'gauge' | 'chart' | 'allocation' | 'visit' | 'highlight' | 'shortcuts' | 'activity', ReactNode>) {
  const { width } = useWindowDimensions();
  const wide = width >= 1024;
  const paired = width >= 640;
  const row = (a: ReactNode, b: ReactNode, horizontal = paired) => (
    <View style={{ flexDirection: horizontal ? 'row' : 'column', gap: 12 }}>
      {[a, b].filter(Boolean).map((child, i) => (
        <View key={i} style={horizontal ? { flex: 1, minWidth: 0 } : undefined}>
          {child}
        </View>
      ))}
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      {row(hero, row(cards, gauge), wide)}
      {row(chart, row(row(allocation, visit, false), highlight), wide)}
      {row(shortcuts, activity, wide)}
    </View>
  );
}

function StackLayer({ index, inset, children }: { index: number; inset: number; children: ReactNode }) {
  const [position] = useState(() => new Animated.Value(index));
  useEffect(() => {
    let cancelled = false;
    const movement = Animated.spring(position, { toValue: index, speed: 17, bounciness: 5, useNativeDriver: Platform.OS !== 'web' });
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (cancelled) return;
      if (reduced) position.setValue(index);
      else movement.start();
    });
    return () => {
      cancelled = true;
      movement.stop();
    };
  }, [index, position]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: inset,
        right: inset,
        zIndex: index + 1,
        transform: [{ translateY: Animated.multiply(position, 46) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

export function CardsTile({ cards }: { cards: Credential[] }) {
  const { t, tr } = useI18n();
  const c = useTheme();
  const [selected, select] = useState('');
  const front = cards.find((x) => x.id === selected) ?? cards[0];
  const stack = cards
    .slice(0, 3)
    .filter((x) => x !== front)
    .reverse();
  if (front) stack.push(front);
  return (
    <BentoTile style={{ flexGrow: 1 }} title={t('tabWallet')} action={tr('View all', 'Tout voir')} onAction={() => router.push('/wallet')}>
      {front && (
        <>
          <View style={{ height: 90 + 46 * (stack.length - 1), marginTop: 'auto' }}>
            {stack.map((card, i) => {
              const active = card === front;
              const inset = (stack.length - i - 1) * 7;
              const colors: [string, string] =
                card.type === 'driver_licence'
                  ? ['#D4FB83', '#67D8AD']
                  : card.type === 'health_card'
                    ? ['#E1C4FF', '#A599EF']
                    : ['#FFD299', '#F48F78'];
              return (
                <StackLayer index={i} inset={inset} key={card.id}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={active && card.type === 'driver_licence' ? t('showLicence') : t(card.type)}
                    onPress={() => (active ? router.push(`/credential/${card.id}`) : select(card.id))}
                  >
                    <Film
                      colors={colors}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ borderRadius: 13, padding: 13, height: 90, gap: 14 }}
                    >
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <IdCard size={19} color="#182220" />
                        <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.semibold, fontSize: 13, color: '#182220' }}>
                          {t(card.type)}
                        </Text>
                        <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: '#182220' }}>•• {card.documentNumber.slice(-4)}</Text>
                      </View>
                      <Text style={{ fontFamily: fonts.mono, fontSize: 11, color: '#253831' }}>SPECIMEN · PROTOTYPE</Text>
                    </Film>
                  </Pressable>
                </StackLayer>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/credential/${front.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
          >
            <View style={{ flex: 1 }}>
              <Txt v="mono">•••• •••• {front.documentNumber.slice(-4)}</Txt>
              <Txt v="caption" muted>
                {tr('Expires', 'Expire le')} · {front.expiresOn}
              </Txt>
            </View>
            <ArrowRight size={18} color={c.text} />
          </Pressable>
        </>
      )}
      <Pressable accessibilityRole="link" onPress={() => router.push('/favourites?kind=cards')} style={{ paddingVertical: 6 }}>
        <Txt v="caption" color={c.accent}>
          {tr('Choose favourites', 'Choisir les favoris')}
        </Txt>
      </Pressable>
    </BentoTile>
  );
}

export function Gauge({ wallet }: { wallet: Credential[] }) {
  const { tr, t } = useI18n();
  const c = useTheme();
  const licence = wallet.find((x) => x.type === 'driver_licence');
  const valid = wallet.filter((x) => x.status === 'valid' && (!x.licenceStatus || x.licenceStatus.display === 'valid')).length;
  const ratio = valid / (wallet.length || 1);
  return (
    <BentoTile title={tr('Document status', 'État des documents')} style={{ flexGrow: 1 }}>
      <View style={{ alignItems: 'center', justifyContent: 'center', gap: 8, flexGrow: 1, paddingVertical: 10 }}>
        <Svg width={150} height={86} viewBox="0 0 150 86">
          <Path d="M13 78 A62 62 0 0 1 137 78" stroke={c.surfaceAlt} strokeWidth={10} strokeLinecap="round" fill="none" />
          {!!valid && (
            <Path
              d="M13 78 A62 62 0 0 1 137 78"
              stroke={c.accent}
              strokeWidth={10}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={[195 * ratio, 196]}
            />
          )}
          <Line
            x1={75}
            y1={78}
            x2={75 - 48 * Math.cos(Math.PI * ratio)}
            y2={78 - 48 * Math.sin(Math.PI * ratio)}
            stroke={c.text}
            strokeWidth={3}
          />
          <Circle cx={75} cy={78} r={5} fill={c.text} />
        </Svg>
        <Txt v="title" style={{ fontFamily: fonts.monoBold }}>
          {valid} / {wallet.length}
        </Txt>
        <Txt v="caption" muted>
          {tr('Valid documents', 'Documents valides')}
        </Txt>
        {licence && (
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
            <Txt v="caption" muted>
              {tr('Licence', 'Permis')}
            </Txt>
            <LicenceStatusPill status={licence.licenceStatus} />
          </View>
        )}
      </View>
      <Button
        size="md"
        variant="secondary"
        title={licence ? t('showLicence') : t('tabWallet')}
        onPress={() => router.push(licence ? `/credential/${licence.id}` : '/wallet')}
      />
    </BentoTile>
  );
}

type Events = { createdAt: string }[];
// Local calendar days avoid shifting a booking at a daylight saving boundary.
function buckets(events: Events, days: number) {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  const today = day(new Date());
  const values = Array<number>(days).fill(0);
  for (const event of events) {
    const i = days - 1 + day(new Date(event.createdAt)) - today;
    if (i >= 0 && i < days) values[i]++;
  }
  return values;
}

export function DailyStrip({ events }: { events: Events }) {
  const c = useTheme();
  const { tr, lang } = useI18n();
  const values = buckets(events, 30);
  const [day, setDay] = useState<number>();
  const date = new Date();
  date.setDate(date.getDate() - 29 + (day ?? 0));
  return (
    <View style={{ gap: 8, marginTop: 'auto', paddingTop: 16 }}>
      <View style={{ height: 92, flexDirection: 'row', gap: 3 }}>
        {values.map((n, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`${29 - i} ${tr('days ago', 'jours avant aujourd’hui')}, ${n} ${tr('requests and bookings', 'demandes et réservations')}`}
            onFocus={() => setDay(i)}
            onBlur={() => setDay(undefined)}
            onPress={() => setDay(day === i ? undefined : i)}
            onHoverIn={() => setDay(i)}
            onHoverOut={() => setDay(undefined)}
            style={{ flex: 1, justifyContent: 'flex-end' }}
          >
            <View
              style={{
                borderRadius: 4,
                height: 14 + (78 * n) / Math.max(...values, 1),
                backgroundColor: n ? c.primary : c.textMuted,
                opacity: day === i ? 1 : n ? 0.9 : 0.23,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Txt v="caption" muted>
          {date.toLocaleDateString(lang + '-CA', { month: 'short', day: 'numeric' })}
        </Txt>
        <Txt v="caption">{day === undefined ? tr('Requests & bookings', 'Demandes et réservations') : values[day]}</Txt>
        <Txt v="caption" muted>
          {tr('Today', 'Aujourd’hui')}
        </Txt>
      </View>
    </View>
  );
}

export function ChartTile({ requests, appointments }: { requests: Events; appointments: Events }) {
  const c = useTheme();
  const { tr, lang } = useI18n();
  const [days, setDays] = useState(30);
  const uid = 'area' + useId().replace(/[^a-z0-9]/gi, '');
  function cumulative(events: Events) {
    let sum = 0;
    return buckets(events, days).map((n) => (sum += n));
  }
  const a = cumulative(requests),
    b = cumulative(appointments);
  const max = Math.max(...a, ...b, 1);
  const y = (n: number) => 198 - (174 * n) / max;
  function curve(values: number[]) {
    const step = 640 / (days - 1);
    return values
      .map((n, i) => (i ? `C${(i - 0.5) * step} ${y(values[i - 1])} ${(i - 0.5) * step} ${y(n)} ${i * step} ${y(n)}` : `M0 ${y(n)}`))
      .join(' ');
  }
  const line = curve(a);
  return (
    <BentoTile style={{ flexGrow: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Txt v="caption" muted>
          {tr('Service activity', 'Activité des services')}
        </Txt>
        <View style={{ width: 162 }}>
          <Segmented
            value={days}
            onChange={setDays}
            options={[7, 30, 365].map((value, i) => ({ value, label: (lang === 'fr' ? ['1S', '1M', '1A'] : ['1W', '1M', '1Y'])[i] }))}
          />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 24, flexWrap: 'wrap' }}>
        {[tr('Requests', 'Demandes'), tr('Bookings', 'Réservations')].map((label, i) => (
          <View key={label}>
            <Txt v="caption" muted>
              {i ? '┄' : '━'} {label}
            </Txt>
            <Txt v="title" color={i ? c.textMuted : c.accent} style={{ fontFamily: fonts.monoBold }}>
              {(i ? b : a)[days - 1]}
            </Txt>
          </View>
        ))}
      </View>
      <View style={{ minHeight: 210, flexGrow: 1 }}>
        <Svg width="100%" height="100%" viewBox="0 0 640 220" preserveAspectRatio="none" style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.primary} stopOpacity={0.3} />
              <Stop offset="1" stopColor={c.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {[55, 110, 165].map((v) => (
            <Line key={v} x1={0} x2={640} y1={v} y2={v} stroke={c.border} strokeDasharray="2 5" />
          ))}
          <Path d={line + ' L640 220 L0 220 Z'} fill={`url(#${uid})`} />
          <Path d={line} stroke={c.primary} strokeWidth={3} fill="none" />
          <Path d={curve(b)} stroke={c.textMuted} strokeWidth={2} strokeDasharray="5 6" fill="none" />
        </Svg>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[1, 0.75, 0.5, 0.25, 0].map((f) => {
          const date = new Date();
          date.setDate(date.getDate() - Math.round(f * (days - 1)));
          return (
            <Txt key={f} v="caption" muted>
              {date.toLocaleDateString(lang + '-CA', { month: 'short', day: days === 365 ? undefined : 'numeric' })}
            </Txt>
          );
        })}
      </View>
    </BentoTile>
  );
}
export default Web3Bento;
