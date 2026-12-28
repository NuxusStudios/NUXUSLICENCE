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
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View, type TextStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { IS_PROTOTYPE } from '../../lib/config';
import { cardDate } from '../../lib/format';
import { getJurisdiction } from '../../lib/credentials/templates';
import { fonts } from '../../lib/theme';
import type { Credential } from '../../lib/types';

/** ID-1 card proportions (85.6 × 54 mm). */
export const CARD_RATIO = 85.6 / 54;
const VB_W = 343;
const VB_H = Math.round(VB_W / CARD_RATIO); // 216

// Ontario palette, sampled from the physical card.
const NAVY = '#16305C';
const NAVY_SOFT = '#3A567F';
const INK = '#13294C';
const BLUE_TOP = '#D3E0F4';
const GREEN_BOT = '#CFE9DA';
const MESH = '#2C4A74';
// Header band (the blue strip carrying the Ontario wordmark).
const BAND_L = '#8FB0DC';
const BAND_R = '#A9C6E8';
const BAND_H = 41;
const TITLE = '#2A5CA3';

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
        <LinearGradient id={`${g}_bg`} x1="0" y1="0" x2="1" y2="0.35">
          <Stop offset="0" stopColor={BLUE_TOP} />
          <Stop offset="0.35" stopColor={BLUE_TOP} />
          <Stop offset="0.68" stopColor={GREEN_BOT} />
          <Stop offset="1" stopColor={BLUE_TOP} />
        </LinearGradient>
        <LinearGradient id={`${g}_band`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={BAND_L} />
          <Stop offset="0.5" stopColor="#9CBBE2" />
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
function Trillium({ cx, cy, s, color, opacity = 1, tilt = 0 }: { cx: number; cy: number; s: number; color: string; opacity?: number; tilt?: number }) {
  return (
    <G opacity={opacity}>
      {[0, 120, 240].map((a) => (
        <Path
          key={a}
          d={`M${cx} ${cy} C${cx - s * 0.75} ${cy - s * 0.35} ${cx - s * 0.5} ${cy - s * 0.85} ${cx} ${cy - s * 1.08} C${cx + s * 0.5} ${cy - s * 0.85} ${cx + s * 0.75} ${cy - s * 0.35} ${cx} ${cy} Z`}
          fill={color}
          transform={`rotate(${a + tilt} ${cx} ${cy})`}
        />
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

export function Portrait({ initials, w, h, faint }: { initials: string; w: number; h: number; faint?: boolean }) {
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

/** A numbered micro-label with its value beside it, as printed on the card. */
function Field({ x, y, vx, vy = y, n, label = '', value, style }: { x: number; y: number; vx: number; vy?: number; n: string; label?: string; value: string; style?: TextStyle }) {
  return (
    <>
      <Text style={[styles.label, { left: x, top: y }]}>
        {n} {label}
      </Text>
      <Text style={[styles.value, { left: vx, top: vy }, style]}>{value}</Text>
    </>
  );
}

/** Scales the fixed 343×216 layout to the width it is shown at. */
export function Canvas({ width, children }: { width: number; children: ReactNode }) {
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

export function Sheen({ width }: { width: number }) {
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

export function Watermark() {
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
          <WordmarkTrillium size={24} color="#FFFFFF" />
          <Text style={styles.wordmarkText}>Ontario</Text>
        </View>
        <Text style={[styles.title, { left: 144, top: 11 }]}>{"Driver's Licence\nPermis de conduire"}</Text>
        <Text style={[styles.on, { top: 10, fontSize: 15, lineHeight: 16 }]}>ON</Text>
        <Text style={[styles.on, { top: 25, fontSize: 8, lineHeight: 10 }]}>CANADA</Text>

        {/* Trilliums behind the data */}
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${VB_W} ${VB_H}`} pointerEvents="none">
          <Trillium cx={242} cy={118} s={66} color="#FFFFFF" opacity={0.7} tilt={14} />
          <Trillium cx={314} cy={69} s={24} color="#8E3F9E" opacity={0.85} tilt={35} />
          {[157, 168, 178, 188].map((y) => (
            <Circle key={y} cx={211} cy={y} r={2.2} fill={INK} />
          ))}
        </Svg>

        {/* Left column: portrait, signature, date of birth */}
        <View style={styles.photo}>
          <Portrait initials={initials} w={90} h={118} />
        </View>
        <Text style={styles.signature} numberOfLines={1}>
          {holder.givenNames[0]}. {holder.surname}
        </Text>
        <Field x={10} y={201} vx={52} vy={198} n="3" label="DOB/DDN" value={cardDate(holder.dateOfBirth)} />

        {/* Field table */}
        <Field x={121} y={46} vx={135} vy={54} n="1,2" label="NAME/ NOM" value={`${holder.surname},\n${holder.givenNames}`.toUpperCase()} />
        <Field x={125} y={79} vx={135} vy={77} n="8" value={addr} />
        <Field x={121} y={100} vx={170} n="4d" label={'NUMBER/\n     NUMÉRO'} value={credential.documentNumber.replaceAll('-', ' - ')} style={styles.valueBig} />
        <Field x={121} y={118} vx={170} vy={115} n="4a" label="ISS/ DÉL." value={cardDate(credential.issuedOn)} />
        <Field x={240} y={118} vx={284} vy={115} n="4b" label="EXP/ EXP." value={cardDate(credential.expiresOn)} />
        <Field x={123} y={131} vx={170} vy={128} n="5" label="DD/ RÉF." value={credential.discriminator ?? ''} />
        <Field x={240} y={131} vx={284} vy={128} n="16" label="HGT/ HAUT." value={`${holder.heightCm} cm`} />
        <Field x={121} y={145} vx={170} vy={142} n="15" label="SEX/ SEXE" value={holder.sex} />
        <Field x={123} y={158} vx={170} vy={156} n="9" label={'CLASS/\n   CATÉG.'} value={credential.licenceClass ?? ''} />
        <Field x={121} y={180} vx={170} vy={178} n="12" label={'REST./\n     COND.'} value={rest} />

        {/* Repeated details + secondary portrait */}
        <View style={styles.ghost}>
          <Portrait initials={initials} w={26} h={33} faint />
        </View>
        <Text style={[styles.repeat, { top: 156 }]}>{`${credential.documentNumber}\n${cardDate(holder.dateOfBirth)}`}</Text>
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

/** Class wording as printed on the card; other classes use the jurisdiction template. */
const CLASS_G: [string, string] = [
  'Automobile/combin. (max. 11,000 kg), towed vehicle (max. 4600 kg)',
  'Automobiles/ensembles de véhicules (11000 kg max.), véhicule remorqué ne dépassant pas 4600 kg',
];

/** A decorative PDF417-like block. Encodes nothing — purely visual for the specimen. */
function Pdf417({ x, y, w, h, seed }: { x: number; y: number; w: number; h: number; seed: number }) {
  const rows = 18;
  const cols = 150;
  const cw = w / cols;
  const rh = h / rows;
  const rects: ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if (hash(seed + r * 101 + col * 7) > 0.5) {
        rects.push(<Rect key={`${r}-${col}`} x={x + col * cw} y={y + r * rh} width={cw} height={rh} fill="#1A1A1A" />);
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
  const profile = getJurisdiction('ON');
  const classes = (credential.licenceClass ?? '').split(/[,\s]+/).filter(Boolean);
  const classText = classes.flatMap((c) => (c === 'G' ? CLASS_G : (profile.licenceClasses[c] ?? [c]))).join('\n');
  const restText = (credential.conditions ?? [])
    .flatMap((c) => {
      const code = c.split(' ')[0]!;
      return profile.conditions[code] ?? [c];
    })
    .join('\n');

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
          <Trillium cx={98} cy={104} s={76} color="#FFFFFF" opacity={0.7} tilt={-25} />
          <Line x1={14} y1={75} x2={200} y2={75} stroke={INK} strokeOpacity={0.6} strokeWidth={0.6} />
          <Rect x={264} y={73} width={79} height={19} fill="#FFFFFF" fillOpacity={0.6} />
          {/* White barcode panel. Both barcodes are decorative and encode nothing. */}
          <Path d={`M0 135 H229 V157 H${VB_W} V${VB_H} H0 Z`} fill="#FBFCFD" />
          <Barcode1D x={17} y={141} w={183} h={16} seed={seed + 3} />
          <Pdf417 x={17} y={162} w={312} h={42} seed={seed} />
        </Svg>

        <Text style={[styles.service, { left: 213, top: 37 }]}>ServiceOntario.ca</Text>
        <Text style={[styles.label, { left: 13, top: 78 }]}>9 CLASS/ CATÉGORIE</Text>
        <Text style={[styles.backText, { left: 18, top: 86, width: 136 }]}>{classText}</Text>
        <Text style={[styles.label, { left: 150, top: 78 }]}>12 RESTRICTIONS/ CONDITIONS</Text>
        <Text style={[styles.backText, { left: 160, top: 86, width: 92 }]}>{restText}</Text>
        <Text style={[styles.backCtrl, { left: 273, top: 76 }]}>{credential.controlNumber ?? credential.discriminator ?? ''}</Text>
        <Text style={[styles.backCtrl, { left: 261, top: 141, fontSize: 8, letterSpacing: 0 }]}>*0000000*</Text>
      </Canvas>
      <Watermark />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: BLUE_TOP, borderWidth: 1, borderColor: 'rgba(22,48,92,0.25)', boxShadow: '0px 14px 30px rgba(6, 14, 28, 0.22)' },
  wordmark: { position: 'absolute', left: 26, top: 8, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  wordmarkText: { color: '#FFFFFF', fontFamily: fonts.medium, fontSize: 17, lineHeight: 20, letterSpacing: -0.4 },
  title: { position: 'absolute', color: TITLE, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 12.5 },
  on: { position: 'absolute', left: 262, width: 60, textAlign: 'center', color: TITLE, fontFamily: fonts.bold },
  photo: { position: 'absolute', left: 20, top: 50, width: 90, height: 118, borderRadius: 2, overflow: 'hidden' },
  signature: { position: 'absolute', left: 26, top: 174, width: 90, color: INK, fontFamily: fonts.medium, fontStyle: 'italic', fontSize: 14, transform: [{ rotate: '-5deg' }] },
  label: { position: 'absolute', color: TITLE, fontFamily: fonts.medium, fontSize: 5.8, lineHeight: 6.6 },
  value: { position: 'absolute', color: INK, fontFamily: fonts.bold, fontSize: 9, lineHeight: 11 },
  valueBig: { fontSize: 12.5, lineHeight: 14 },
  ghost: { position: 'absolute', left: 304, top: 152, width: 26, height: 33, borderRadius: 13, overflow: 'hidden', opacity: 0.7 },
  repeat: { position: 'absolute', left: 224, width: 78, textAlign: 'center', color: NAVY_SOFT, fontFamily: fonts.medium, fontSize: 7, lineHeight: 8.5 },
  backText: { position: 'absolute', color: INK, fontFamily: fonts.semibold, fontSize: 5, lineHeight: 6 },
  service: { position: 'absolute', color: '#46546A', fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  backCtrl: { position: 'absolute', color: INK, fontFamily: fonts.mono, fontSize: 9.5, lineHeight: 13, letterSpacing: 0.6 },
  watermarkWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  watermark: { color: 'rgba(197, 48, 36, 0.4)', fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: 4, transform: [{ rotate: '-16deg' }] },
});
