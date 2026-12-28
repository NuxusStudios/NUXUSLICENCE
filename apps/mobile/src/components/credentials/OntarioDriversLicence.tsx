// Ontario driver's licence — 1-to-1 SPECIMEN layout
// --------------------------------------------------
// A faithful rendering of the Ontario (ServiceOntario / MTO) driver's-licence
// card for the digital wallet. Modelled on the physical card: pale blue→green
// diamond guilloché, dark-navy bilingual fields with ISO/IEC 18013-1 numbers,
// the trillium wordmark, the white trillium security flower, a secondary
// (ghost) portrait, and the barcode back.
//
// This draws a SPECIMEN only. It renders whatever holder data the credential
// carries (demo data in the prototype), never a real person by default, and
// always keeps the SPECIMEN watermark while EXPO_PUBLIC_PROTOTYPE is on. The
// "barcodes" are decorative and encode nothing — a digital credential is
// verified by its live signed QR code, not by a copied PDF417. A production
// card must be issued and signed by MTO (ISO/IEC 18013-5 mDL).

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { IS_PROTOTYPE } from '../../lib/config';
import { cardDate } from '../../lib/format';
import { fonts, radius } from '../../lib/theme';
import type { Credential } from '../../lib/types';

/** ID-1 card proportions (85.6 × 54 mm). */
export const CARD_RATIO = 85.6 / 54;
const VB_W = 343;
const VB_H = Math.round(VB_W / CARD_RATIO); // 216

// Ontario palette, sampled from the physical card.
const NAVY = '#16305C';
const NAVY_SOFT = '#3A567F';
const LABEL = '#415C84';
const INK = '#13294C';
const BLUE_TOP = '#DCE8F3';
const GREEN_BOT = '#E0EEE1';
const MESH = '#2C4A74';
// Header band (the blue strip carrying the Ontario wordmark).
const BAND_L = '#4C73A6';
const BAND_R = '#B9CEE6';
const BAND_H = 27;

// ---------------------------------------------------------------------------
// Security print: pale blue→green field with a fine diamond guilloché mesh.
// ---------------------------------------------------------------------------

function meshLines(): string[] {
  const out: string[] = [];
  const step = 8.5;
  for (let c = -VB_H; c < VB_W + VB_H; c += step) {
    out.push(`M${c.toFixed(1)} 0 L${(c + VB_H).toFixed(1)} ${VB_H}`);
    out.push(`M${c.toFixed(1)} 0 L${(c - VB_H).toFixed(1)} ${VB_H}`);
  }
  return out;
}
const MESH_LINES = meshLines();

function Background({ id, band = true }: { id: string; band?: boolean }) {
  const g = `on_${id}`;
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={`${g}_bg`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#EAF1F8" />
          <Stop offset="0.5" stopColor={BLUE_TOP} />
          <Stop offset="1" stopColor={GREEN_BOT} />
        </LinearGradient>
        <LinearGradient id={`${g}_band`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={BAND_L} />
          <Stop offset="0.5" stopColor="#7C9BC6" />
          <Stop offset="1" stopColor={BAND_R} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={VB_W} height={VB_H} fill={`url(#${g}_bg)`} />
      <G opacity={0.5}>
        {MESH_LINES.map((d, i) => (
          <Path key={i} d={d} stroke={MESH} strokeOpacity={0.08} strokeWidth={0.4} fill="none" />
        ))}
      </G>
      {/* Blue header band (front only) */}
      {band && <Rect x="0" y="0" width={VB_W} height={BAND_H} fill={`url(#${g}_band)`} />}
      {band && <Line x1="0" y1={BAND_H} x2={VB_W} y2={BAND_H} stroke={NAVY} strokeOpacity={0.3} strokeWidth={0.6} />}
    </Svg>
  );
}

/** A trillium flower (Ontario's emblem): three petals at 120°. */
function Trillium({ cx, cy, s, color, opacity = 1 }: { cx: number; cy: number; s: number; color: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      {[0, 120, 240].map((a) => (
        <Ellipse key={a} cx={cx} cy={cy - s * 0.5} rx={s * 0.4} ry={s * 0.58} fill={color} transform={`rotate(${a} ${cx} ${cy})`} />
      ))}
    </G>
  );
}

/** The small trillium used in the "Ontario" wordmark. */
function WordmarkTrillium({ size = 15, color = NAVY }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" {...(Platform.OS === 'web' ? { 'aria-hidden': true } : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const })}>
      <Trillium cx={10} cy={11} s={9} color={color} />
    </Svg>
  );
}

// ---------------------------------------------------------------------------
// Portrait (specimen placeholder): greyscale head-and-shoulders + initials.
// ---------------------------------------------------------------------------

function Portrait({ initials, w, h, faint }: { initials: string; w: number; h: number; faint?: boolean }) {
  return (
    <Svg width={w} height={h} viewBox="0 0 100 130" {...(Platform.OS === 'web' ? { 'aria-hidden': true } : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const })}>
      <Defs>
        <LinearGradient id={`p_${initials}_${faint ? 'f' : 'n'}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={faint ? '#C9D2DE' : '#A7B0BC'} />
          <Stop offset="1" stopColor={faint ? '#DCE2EA' : '#7E8894'} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="130" fill={`url(#p_${initials}_${faint ? 'f' : 'n'})`} />
      <G opacity={faint ? 0.25 : 0.55} fill="#4B5563">
        <Ellipse cx="50" cy="48" rx="25" ry="29" />
        <Path d="M12 130 C14 92 32 80 50 80 C68 80 86 92 88 130 Z" />
      </G>
    </Svg>
  );
}

// ---------------------------------------------------------------------------
// Field primitive, absolutely positioned on the 343×216 canvas.
// ---------------------------------------------------------------------------

function F({
  x,
  y,
  w,
  n,
  label,
  value,
  big,
  small,
  strong,
}: {
  x: number;
  y: number;
  w?: number;
  n: string;
  label?: string;
  value: string;
  big?: boolean;
  small?: boolean;
  strong?: boolean;
}) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w }}>
      <Text style={styles.label} numberOfLines={1}>
        <Text style={styles.labelNo}>{n} </Text>
        {label}
      </Text>
      <Text
        style={[styles.value, big && styles.valueBig, small && styles.valueSmall, strong && styles.valueStrong]}
        numberOfLines={value.includes('\n') ? 2 : 1}
      >
        {value}
      </Text>
    </View>
  );
}

/** An inline field: tiny numbered label on the left, value on the same baseline. */
function FI({ x, y, vx, n, label, value, big }: { x: number; y: number; vx: number; n: string; label: string; value: string; big?: boolean }) {
  return (
    <>
      <Text style={[styles.label, { position: 'absolute', left: x, top: y + (big ? 3 : 1.5), width: vx - x - 1 }]} numberOfLines={2}>
        <Text style={styles.labelNo}>{n} </Text>
        {label}
      </Text>
      <Text style={[big ? styles.valueBig : styles.valueInline, { position: 'absolute', left: vx, top: y }]} numberOfLines={1}>
        {value}
      </Text>
    </>
  );
}

/** Scales the fixed 343×216 layout to the width it is shown at. */
function Canvas({ width, children }: { width: number; children: ReactNode }) {
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: VB_W,
        height: VB_H,
        opacity: width ? 1 : 0,
        transform: [{ scale: width ? width / VB_W : 1 }],
        transformOrigin: 'top left',
      }}
    >
      {children}
    </View>
  );
}

function Sheen({ width }: { width: number }) {
  const [x] = useState(() => new Animated.Value(0));
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (reduce || !width) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1600),
        Animated.timing(x, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(x, { toValue: 0, duration: 0, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, width, x]);
  if (reduce || !width) return null;
  const band = width * 0.4;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { width: band, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-band * 1.4, width + band * 0.4] }) }, { skewX: '-18deg' }] },
      ]}
    >
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
        <Defs>
          <LinearGradient id="on_sheen" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.28" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="10" height="10" fill="url(#on_sheen)" />
      </Svg>
    </Animated.View>
  );
}

function Watermark() {
  if (!IS_PROTOTYPE) return null;
  return (
    <View pointerEvents="none" style={styles.watermarkWrap}>
      <Text style={styles.watermark}>SPECIMEN · PROTOTYPE</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Front
// ---------------------------------------------------------------------------

export function OntarioLicenceFront({ credential, animated = true }: { credential: Credential; animated?: boolean }) {
  const [width, setWidth] = useState(0);
  const { holder } = credential;
  const initials = useMemo(() => `${holder.givenNames[0] ?? ''}${holder.surname[0] ?? ''}`.toUpperCase(), [holder]);
  const addr = `${holder.address.line1.toUpperCase()}${holder.address.line2 ? ' ' + holder.address.line2.toUpperCase() : ''}\n${holder.address.city.toUpperCase()}, ${holder.address.province} ${holder.address.postalCode}`;
  const rest = (credential.conditions ?? []).map((c) => c.split(' ')[0]).join(' ');

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.card, { aspectRatio: CARD_RATIO }]}
      accessible
      accessibilityLabel={`Ontario driver's licence, ${holder.givenNames} ${holder.surname}, specimen`}
    >
      <Background id={credential.id} />
      {animated && <Sheen width={width} />}
      <Canvas width={width}>
        {/* Header band text */}
        <View style={styles.wordmark}>
          <WordmarkTrillium size={16} color="#FFFFFF" />
          <Text style={styles.wordmarkText}>Ontario</Text>
        </View>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Driver&apos;s Licence</Text>
          <Text style={styles.titleFr}>Permis de conduire</Text>
        </View>
        <View style={styles.onWrap}>
          <Text style={styles.onBig}>ON</Text>
          <Text style={styles.onCanada}>CANADA</Text>
        </View>

        {/* Trillium security flowers bleeding behind the data (centre-right) */}
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${VB_W} ${VB_H}`} pointerEvents="none">
          <Trillium cx={206} cy={70} s={34} color="#FFFFFF" opacity={0.55} />
          <Trillium cx={206} cy={70} s={19} color="#F0F5FA" opacity={0.4} />
          <Trillium cx={238} cy={52} s={14} color="#9E4E93" opacity={0.9} />
          {/* dotted rule separating the data from the repeated-number column */}
          <Line x1={248} y1={105} x2={248} y2={147} stroke={NAVY} strokeOpacity={0.5} strokeWidth={1.1} strokeDasharray="1.4 4.5" strokeLinecap="round" />
        </Svg>

        {/* Portrait + signature + DOB (left column) */}
        <View style={styles.photo}>
          <Portrait initials={initials} w={74} h={92} />
        </View>
        <Text style={styles.signature} numberOfLines={1}>
          {holder.givenNames[0]}. {holder.surname}
        </Text>
        <F x={8} y={158} n="3" label="DOB/DDN" value={cardDate(holder.dateOfBirth)} strong />

        {/* Field table (right of photo) */}
        <F x={90} y={30} w={118} n="1,2" label="NAME/ NOM" value={`${holder.surname.toUpperCase()},\n${holder.givenNames.toUpperCase()}`} />
        <F x={90} y={56} w={140} n="8" label="" value={addr} small />
        <FI x={90} y={84} vx={126} n="4d" label="NUMBER/ NUMÉRO" value={credential.documentNumber} big />
        <FI x={90} y={102} vx={132} n="4a" label="ISS/ DÉL." value={cardDate(credential.issuedOn)} />
        <FI x={206} y={102} vx={242} n="4b" label="EXP/ EXP." value={cardDate(credential.expiresOn)} />
        <FI x={90} y={116} vx={132} n="5" label="DD/ RÉF" value={credential.discriminator ?? '—'} />
        <FI x={206} y={116} vx={248} n="16" label="HGT/ HAUT." value={`${holder.heightCm} cm`} />
        <FI x={90} y={128} vx={132} n="15" label="SEX/ SEXE" value={holder.sex} />
        <FI x={90} y={139} vx={132} n="9" label="CLASS/ CATÉG." value={credential.licenceClass ?? '—'} />
        <FI x={90} y={150} vx={132} n="12" label="REST./ COND." value={rest || ''} />

        {/* Secondary (ghost) portrait + repeated number, right of the dotted rule */}
        <View style={styles.ghost}>
          <Portrait initials={initials} w={28} h={36} faint />
        </View>
        <Text style={[styles.repeat, { top: 124 }]}>{credential.documentNumber}</Text>
        <Text style={[styles.repeat, { top: 133 }]}>{cardDate(holder.dateOfBirth)}</Text>
      </Canvas>
      <Watermark />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Back
// ---------------------------------------------------------------------------

/** Pure, deterministic hash → [0,1). No mutable render state. */
function hash(n: number): number {
  let t = (n * 2654435761) >>> 0;
  t = ((t ^ (t >>> 15)) * 2246822519) >>> 0;
  t = ((t ^ (t >>> 13)) * 3266489917) >>> 0;
  return ((t ^ (t >>> 16)) >>> 0) / 4294967295;
}

/** A decorative PDF417-like block. Encodes nothing — purely visual for the specimen. */
function Pdf417({ x, y, w, h, seed }: { x: number; y: number; w: number; h: number; seed: number }) {
  const rows = 26;
  const cols = 18;
  const cw = w / cols;
  const rh = h / rows;
  const rects: ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if (hash(seed + r * 101 + col * 7) > 0.5) {
        rects.push(<Rect key={`${r}-${col}`} x={x + col * cw} y={y + r * rh} width={cw * 0.9} height={rh * 0.9} fill="#1A1A1A" />);
      }
    }
  }
  return <>{rects}</>;
}

function Barcode1D({ x, y, w, h, seed }: { x: number; y: number; w: number; h: number; seed: number }) {
  const bars: ReactNode[] = [];
  const positions: { cx: number; bw: number }[] = [];
  for (let i = 0, cx = x; cx < x + w; i++) {
    const bw = 0.6 + hash(seed + i) * 1.8;
    if (i % 2 === 0) positions.push({ cx, bw });
    cx += bw;
  }
  for (let i = 0; i < positions.length; i++) {
    bars.push(<Rect key={i} x={positions[i]!.cx} y={y} width={positions[i]!.bw} height={h} fill="#1A1A1A" />);
  }
  return <>{bars}</>;
}

export function OntarioLicenceBack({ credential }: { credential: Credential }) {
  const [width, setWidth] = useState(0);
  const seed = useMemo(() => Array.from(credential.id).reduce((a, ch) => a + ch.charCodeAt(0), 7), [credential.id]);
  const control = credential.controlNumber ?? credential.discriminator ?? '';

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.card, { aspectRatio: CARD_RATIO }]}
      accessible
      accessibilityLabel="Back of Ontario driver's licence, specimen"
    >
      <Background id={`${credential.id}_b`} band={false} />
      <Canvas width={width}>
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${VB_W} ${VB_H}`} pointerEvents="none">
          {/* Trillium security flower, centre-right */}
          <Trillium cx={210} cy={92} s={48} color="#FFFFFF" opacity={0.48} />
          {/* 2D + 1D barcodes (decorative) */}
          <Pdf417 x={14} y={28} w={86} h={150} seed={seed} />
          <Barcode1D x={14} y={186} w={86} h={16} seed={seed + 3} />
        </Svg>

        <Text style={[styles.backCtrl, { left: 14, top: 204 }]}>*{(seed * 7).toString().slice(0, 7)}*</Text>

        {/* Class 9 description */}
        <View style={{ position: 'absolute', left: 116, top: 30, width: 150 }}>
          <Text style={styles.label}>
            <Text style={styles.labelNo}>9 </Text>CLASS/ CATÉGORIE
          </Text>
          <Text style={styles.backClass}>
            Automobile/combin. (max. 11,000 kg), (towed vehicle (max. 4600 kg)
          </Text>
          <Text style={styles.backClassFr}>
            Automobiles/assembles de véhicules (11000 kg max.), véhicule remorqué ne dépassant pas 4600 kg
          </Text>
        </View>

        {/* Vertical labels on the right edge */}
        <Text style={[styles.vertical, { top: 94, left: 248 }]}>12 RESTRICTIONS/ CONDITIONS</Text>
        <Text style={[styles.vertical, { top: 120, left: 322, color: NAVY }]}>ServiceOntario.ca</Text>

        {/* Control number bottom-right */}
        <Text style={[styles.backCtrl, { right: 12, top: 196, left: undefined }]}>{control || credential.documentNumber}</Text>
      </Canvas>
      <Watermark />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: BLUE_TOP, borderWidth: 1, borderColor: 'rgba(22,48,92,0.25)', boxShadow: '0px 14px 30px rgba(6, 14, 28, 0.22)' },
  wordmark: { position: 'absolute', left: 8, top: 5, flexDirection: 'row', alignItems: 'center', gap: 3 },
  wordmarkText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 15, letterSpacing: -0.3, fontStyle: 'italic' },
  titleWrap: { position: 'absolute', left: 104, top: 4, width: 150, alignItems: 'center' },
  title: { color: NAVY, fontFamily: fonts.bold, fontSize: 11.5, letterSpacing: -0.1 },
  titleFr: { color: NAVY, fontFamily: fonts.bold, fontStyle: 'italic', fontSize: 9, marginTop: 0.5 },
  onWrap: { position: 'absolute', right: 10, top: 3, alignItems: 'flex-end' },
  onBig: { color: NAVY, fontFamily: fonts.bold, fontSize: 14, letterSpacing: 0.5 },
  onCanada: { color: NAVY, fontFamily: fonts.semibold, fontSize: 6, letterSpacing: 0.6, marginTop: -1 },
  photo: { position: 'absolute', left: 9, top: 31, width: 74, height: 92, borderRadius: 2, overflow: 'hidden', borderWidth: 0.5, borderColor: 'rgba(22,48,92,0.3)' },
  signature: { position: 'absolute', left: 11, top: 130, width: 72, color: '#1b2b45', fontFamily: fonts.medium, fontStyle: 'italic', fontSize: 11, transform: [{ rotate: '-3deg' }] },
  label: { color: LABEL, fontFamily: fonts.semibold, fontSize: 6, letterSpacing: 0.2, lineHeight: 6.8 },
  labelNo: { color: NAVY, fontFamily: fonts.bold, fontSize: 6 },
  value: { color: INK, fontFamily: fonts.semibold, fontSize: 10.5, lineHeight: 10 },
  valueBig: { color: INK, fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.2 },
  valueInline: { color: INK, fontFamily: fonts.semibold, fontSize: 10 },
  valueSmall: { color: INK, fontSize: 8, lineHeight: 9, fontFamily: fonts.medium },
  valueStrong: { fontFamily: fonts.bold, fontSize: 12 },
  ghost: { position: 'absolute', right: 8, top: 116, width: 28, height: 36, borderRadius: 2, overflow: 'hidden', opacity: 0.85 },
  repeat: { position: 'absolute', left: 252, color: NAVY_SOFT, fontFamily: fonts.mono, fontSize: 6.8 },
  backClass: { color: INK, fontFamily: fonts.semibold, fontSize: 8, lineHeight: 10.5, marginTop: 3 },
  backClassFr: { color: NAVY_SOFT, fontFamily: fonts.medium, fontSize: 7, lineHeight: 9.5, marginTop: 2 },
  vertical: { position: 'absolute', color: NAVY_SOFT, fontFamily: fonts.semibold, fontSize: 7, transform: [{ rotate: '90deg' }], transformOrigin: 'left top', width: 120 },
  backCtrl: { position: 'absolute', color: NAVY, fontFamily: fonts.mono, fontSize: 9, letterSpacing: 1 },
  watermarkWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  watermark: { color: 'rgba(197, 48, 36, 0.4)', fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: 4, transform: [{ rotate: '-16deg' }] },
});
