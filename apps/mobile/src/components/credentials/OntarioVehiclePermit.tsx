// Wallet card for an Ontario vehicle permit. The real permit is a two-part paper
// form, shown in full by VehiclePermitDocument; this is its short version in the
// same paper style. SPECIMEN only, with no provincial logo or security artwork.

import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cardDate } from '../../lib/format';
import { fonts } from '../../lib/theme';
import type { Credential } from '../../lib/types';
import { Canvas, CARD_RATIO, Sheen, Watermark } from './OntarioDriversLicence';

const ACCENT = '#0F4F55';
const INK = '#14282B';

function Cell({ label, value, flex = 1, big }: { label: string; value: string; flex?: number; big?: boolean }) {
  return (
    <View style={[styles.cell, { flex }]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, big && styles.valueBig]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function OntarioPermitCard({ credential, animated = true }: { credential: Credential; animated?: boolean }) {
  const [width, setWidth] = useState(0);
  const { holder, vehicle: v } = credential;
  if (!v) return null;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.card, { aspectRatio: CARD_RATIO }]}
      accessible
      accessibilityLabel={`Ontario vehicle permit, plate ${v.plate}, ${v.year} ${v.make} ${v.model}, specimen`}
    >
      {animated && <Sheen width={width} />}
      <Canvas width={width}>
        <View style={styles.header}>
          <Text style={styles.title}>{"Vehicle Permit\nCertificat d'immatriculation"}</Text>
          <Text style={styles.region}>ONTARIO, CANADA</Text>
        </View>
        <View style={styles.body}>
          <View style={styles.row}>
            <Cell label="PLATE NO / NO DE PLAQUE" value={v.plate} flex={1.4} big />
            <Cell label="VALIDATION EXP / EXPIRATION" value={cardDate(credential.expiresOn)} big />
          </View>
          <View style={styles.row}>
            <Cell label="REGISTRANT / TITULAIRE" value={`${holder.surname}, ${holder.givenNames}`.toUpperCase()} />
          </View>
          <View style={styles.row}>
            <Cell label="VIN / NIV" value={v.vin} flex={1.4} />
            <Cell label="YEAR / ANNÉE" value={String(v.year)} />
          </View>
          <View style={[styles.row, { borderBottomWidth: 0 }]}>
            <Cell label="MAKE, MODEL / MARQUE, MODÈLE" value={`${v.make} ${v.model}`.toUpperCase()} flex={1.4} />
            <Cell label="COLOUR / COULEUR" value={v.colour.toUpperCase()} />
          </View>
        </View>
      </Canvas>
      <Watermark />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: '#F4F8F4', borderWidth: 1, borderColor: 'rgba(15,79,85,0.3)', boxShadow: '0px 14px 30px rgba(6, 14, 28, 0.22)' },
  header: { height: 40, paddingHorizontal: 16, backgroundColor: ACCENT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 13.5 },
  region: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 8.5, lineHeight: 12, letterSpacing: 0.8 },
  body: { flex: 1, paddingHorizontal: 16, paddingVertical: 6 },
  row: { flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center', borderBottomWidth: 0.7, borderColor: 'rgba(15,79,85,0.35)' },
  cell: { gap: 1 },
  label: { color: ACCENT, fontFamily: fonts.medium, fontSize: 5.8, lineHeight: 8 },
  value: { color: INK, fontFamily: fonts.bold, fontSize: 11, lineHeight: 14 },
  valueBig: { fontSize: 17, lineHeight: 21 },
});
