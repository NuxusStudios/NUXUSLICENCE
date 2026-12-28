// Ontario photo health card, SPECIMEN layout
// ------------------------------------------
// Follows the ministry's public description of the current card: green, with a
// black-and-white photo, signature, name, health number and version code, date
// of birth and validity dates, and no sex on the front. It has NOT been checked
// against a real card. The provincial logo, the colour-changing trillium and the
// other security features are left out on purpose: that artwork has to come from
// the province. The SPECIMEN mark stays while EXPO_PUBLIC_PROTOTYPE is on.

import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { cardDate } from '../../lib/format';
import { fonts } from '../../lib/theme';
import type { Credential } from '../../lib/types';
import { Canvas, CARD_RATIO, Portrait, Sheen, Watermark } from './OntarioDriversLicence';

const INK = '#12352A';
const LABEL = '#1F6B4E';
const BAND = '#2C7A5B';

/** Plain, generic wave lines (decoration, not a security pattern). */
const LINES = Array.from({ length: 15 }, (_, i) => {
  const y = 52 + i * 12;
  return `M0 ${y} C90 ${y - 16} 180 ${y + 16} 343 ${y - 8}`;
});

/** "9876-543-210-XY" is a ten-digit health number and a version code. */
export function healthNumber(documentNumber: string): { number: string; version: string } {
  const m = /^([\d -]+?)[ -]*([A-Za-z]{1,2})?$/.exec(documentNumber);
  return { number: (m?.[1] ?? documentNumber).replaceAll('-', ' - '), version: m?.[2]?.toUpperCase() ?? '' };
}

function Item({ x, y, label, value, big }: { x: number; y: number; label: string; value: string; big?: boolean }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y }}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, big && styles.valueBig]}>{value}</Text>
    </View>
  );
}

export function OntarioHealthCardFront({ credential, animated = true }: { credential: Credential; animated?: boolean }) {
  const [width, setWidth] = useState(0);
  const { holder } = credential;
  const { number, version } = healthNumber(credential.documentNumber);
  const g = `hc_${credential.id}`;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.card, { aspectRatio: CARD_RATIO }]}
      accessible
      accessibilityLabel={`Ontario health card, ${holder.givenNames} ${holder.surname}, specimen`}
    >
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 343 216" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={g} x1="0" y1="0" x2="1" y2="0.6">
            <Stop offset="0" stopColor="#DDF1E4" />
            <Stop offset="0.55" stopColor="#C2E4CF" />
            <Stop offset="1" stopColor="#E3F3E6" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="343" height="216" fill={`url(#${g})`} />
        {LINES.map((d) => (
          <Path key={d} d={d} stroke={BAND} strokeOpacity={0.12} strokeWidth={0.7} fill="none" />
        ))}
        <Rect x="0" y="0" width="343" height="38" fill={BAND} />
      </Svg>
      {animated && <Sheen width={width} />}
      <Canvas width={width}>
        <Text style={styles.title}>Health · Santé</Text>
        <Text style={styles.region}>ONTARIO, CANADA</Text>

        <View style={styles.photo}>
          <Portrait initials={`${holder.givenNames[0] ?? ''}${holder.surname[0] ?? ''}`.toUpperCase()} w={86} h={110} />
        </View>
        <Text style={styles.signature} numberOfLines={1}>
          {holder.givenNames[0]}. {holder.surname}
        </Text>

        <Item x={122} y={48} label="NAME / NOM" value={`${holder.givenNames}\n${holder.surname}`.toUpperCase()} />
        <Item x={122} y={88} label="HEALTH NUMBER / NUMÉRO DE CARTE SANTÉ" value={number} big />
        <Item x={290} y={88} label="VERSION" value={version} big />
        <Item x={122} y={130} label="DATE OF BIRTH / DATE DE NAISSANCE" value={cardDate(holder.dateOfBirth)} />
        <Item x={122} y={165} label="ISSUED / DÉLIVRÉE" value={cardDate(credential.issuedOn)} />
        <Item x={240} y={165} label="EXPIRES / EXPIRATION" value={cardDate(credential.expiresOn)} />
      </Canvas>
      <Watermark />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: '#C2E4CF', borderWidth: 1, borderColor: 'rgba(18,53,42,0.25)', boxShadow: '0px 14px 30px rgba(6, 14, 28, 0.22)' },
  title: { position: 'absolute', left: 18, top: 9, color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 16, lineHeight: 20 },
  region: { position: 'absolute', right: 18, top: 13, color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 8.5, lineHeight: 12, letterSpacing: 0.8 },
  photo: { position: 'absolute', left: 18, top: 50, width: 86, height: 110, borderRadius: 2, overflow: 'hidden' },
  signature: { position: 'absolute', left: 20, top: 172, width: 92, color: INK, fontFamily: fonts.medium, fontStyle: 'italic', fontSize: 14, transform: [{ rotate: '-4deg' }] },
  label: { color: LABEL, fontFamily: fonts.medium, fontSize: 5.8, lineHeight: 8 },
  value: { color: INK, fontFamily: fonts.bold, fontSize: 11, lineHeight: 13 },
  valueBig: { fontSize: 17, lineHeight: 21 },
});
