// Jurisdiction credential templates
// ----------------------------------
// Polis Pass is white-label: the *layout* of a North-American ID-1 card is a
// shared standard (ISO/IEC 18013-1 field numbers, AAMVA conventions), but the
// *content* — issuing authority, bilingual titles, colours, licence classes and
// restriction codes — belongs to each jurisdiction. This module holds that
// content, keyed by jurisdiction code, so an authority's real design can be
// dropped in without touching the renderer.
//
// IMPORTANT: a template only describes how to *draw* a credential. It never
// makes a credential real. A production credential must be issued and
// cryptographically signed by the authority (see docs/ONTARIO-CONSIDERATIONS.md
// §4 — issue as an ISO/IEC 18013-5 mDL). Until an authority authorizes a live
// build, every rendered card keeps its SPECIMEN watermark (EXPO_PUBLIC_PROTOTYPE).

import type { CredentialType } from '../types';

/** Gradient + ink colours for one credential type's card face. */
export interface CardPalette {
  from: string;
  to: string;
  /** Colour for security-print line work drawn over the gradient. */
  ink: string;
}

export interface CredentialTypeTemplate {
  /** Card title in both official languages, e.g. ["DRIVER'S LICENCE", 'PERMIS DE CONDUIRE']. */
  title: [string, string];
  palette: CardPalette;
}

export interface JurisdictionProfile {
  /** Jurisdiction code as it appears on the holder's address (e.g. 'ON'). */
  code: string;
  /** Issuing authority, in both official languages. */
  issuer: [string, string];
  /** Region/wordmark shown at the top of the card, in both official languages. */
  region: [string, string];
  /** Whether cards are printed bilingually (drives the FR sub-labels). */
  bilingual: boolean;
  /** Per-credential-type title + palette. */
  types: Record<CredentialType, CredentialTypeTemplate>;
  /** Driver's-licence class descriptions (field 9), by class code, bilingual. */
  licenceClasses: Record<string, [string, string]>;
  /** Restriction/condition descriptions (field 12), by code, bilingual. */
  conditions: Record<string, [string, string]>;
}

// ---------------------------------------------------------------------------
// Ontario (lead jurisdiction)
//
// Grounded in docs/ONTARIO-CONSIDERATIONS.md. Issued by the Ministry of
// Transportation (MTO) via ServiceOntario; cards are bilingual (EN/FR) under
// the French Language Services Act. Class and condition text below mirror the
// Ontario driver's-licence card and must be verified with MTO before any
// authorized build.
// ---------------------------------------------------------------------------

const ONTARIO: JurisdictionProfile = {
  code: 'ON',
  issuer: ['Government of Ontario', "Gouvernement de l'Ontario"],
  region: ['Ontario', 'Ontario'],
  bilingual: true,
  types: {
    driver_licence: {
      title: ["DRIVER'S LICENCE", 'PERMIS DE CONDUIRE'],
      palette: { from: '#0E2442', to: '#245A97', ink: '#9CC2F2' },
    },
    health_card: {
      title: ['HEALTH CARD', 'CARTE SANTÉ'],
      palette: { from: '#241A40', to: '#5C3F8F', ink: '#C9B4F2' },
    },
    vehicle_permit: {
      title: ['VEHICLE PERMIT', "CERTIFICAT D'IMMATRICULATION"],
      palette: { from: '#0A3236', to: '#1C7470', ink: '#93DCD2' },
    },
    photo_card: {
      title: ['PHOTO CARD', 'CARTE-PHOTO'],
      palette: { from: '#23272F', to: '#5A6472', ink: '#C3CCD8' },
    },
  },
  licenceClasses: {
    G: [
      'Cars, vans and small trucks; combinations up to 11,000 kg (towed vehicle max. 4,600 kg)',
      'Autos, fourgonnettes et petits camions; ensembles jusqu’à 11 000 kg (véh. remorqué max. 4 600 kg)',
    ],
    G2: ['As class G, with G2 restrictions', 'Comme la catégorie G, avec restrictions de niveau G2'],
    G1: ['As class G, with G1 restrictions', 'Comme la catégorie G, avec restrictions de niveau G1'],
    M: ['Motorcycles, including limited-speed motorcycles and mopeds', 'Motocyclettes, y compris à vitesse limitée et cyclomoteurs'],
    M2: ['As class M, with M2 restrictions', 'Comme la catégorie M, avec restrictions de niveau M2'],
    M1: ['As class M, with M1 restrictions', 'Comme la catégorie M, avec restrictions de niveau M1'],
  },
  conditions: {
    X: ['Corrective lenses must be worn', 'Port de verres correcteurs obligatoire'],
  },
};

// ---------------------------------------------------------------------------
// Generic / white-label default
//
// Used when no jurisdiction profile matches the holder's region. English-only
// titles and a neutral palette; no class/condition dictionary (codes render
// verbatim). Replace by registering a real jurisdiction profile below.
// ---------------------------------------------------------------------------

const GENERIC: JurisdictionProfile = {
  code: '',
  issuer: ['Issuing Authority', 'Issuing Authority'],
  region: ['', ''],
  bilingual: false,
  types: {
    driver_licence: { title: ["DRIVER'S LICENCE", "DRIVER'S LICENCE"], palette: { from: '#0E2442', to: '#245A97', ink: '#9CC2F2' } },
    health_card: { title: ['HEALTH CARD', 'HEALTH CARD'], palette: { from: '#241A40', to: '#5C3F8F', ink: '#C9B4F2' } },
    vehicle_permit: { title: ['VEHICLE PERMIT', 'VEHICLE PERMIT'], palette: { from: '#0A3236', to: '#1C7470', ink: '#93DCD2' } },
    photo_card: { title: ['PHOTO CARD', 'PHOTO CARD'], palette: { from: '#23272F', to: '#5A6472', ink: '#C3CCD8' } },
  },
  licenceClasses: {},
  conditions: {},
};

/** Registry of jurisdiction profiles, keyed by uppercase region code. */
const PROFILES: Record<string, JurisdictionProfile> = {
  ON: ONTARIO,
};

/** Resolve a jurisdiction profile from a region code (e.g. a province). */
export function getJurisdiction(code?: string | null): JurisdictionProfile {
  if (!code) return GENERIC;
  return PROFILES[code.toUpperCase()] ?? GENERIC;
}

/** The profile + type template for a credential, resolved from its holder's region. */
export function templateFor(credential: { type: CredentialType; holder: { address: { province?: string } } }): {
  profile: JurisdictionProfile;
  template: CredentialTypeTemplate;
} {
  const profile = getJurisdiction(credential.holder.address.province);
  return { profile, template: profile.types[credential.type] };
}
