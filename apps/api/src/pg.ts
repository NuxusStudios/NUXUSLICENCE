import pg from 'pg';
import type { Store } from './store.js';
import type { Account, Credential, RegistryPerson, Vehicle } from './types.js';

// Loads the core entities from Postgres (Supabase) into the in-memory store on
// boot, replacing the demo seed when DATABASE_URL is set. This is the read side
// of the Postgres port: the API serves real data from the database. Writing
// mutations back to Postgres is the next slice; for now the store is a
// read-through cache hydrated at startup.

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const toPerson = (r: Row): RegistryPerson => ({
  id: r.id,
  licenceNumber: r.licence_number,
  givenNames: r.given_names,
  surname: r.surname,
  dateOfBirth: r.date_of_birth,
  sex: r.sex,
  heightCm: r.height_cm ?? 0,
  address: r.address,
  photoUrl: r.photo_url ?? undefined,
});

const toVehicle = (r: Row): Vehicle => ({
  id: r.id,
  ownerPersonId: r.owner_person_id,
  plate: r.plate,
  jurisdiction: r.jurisdiction,
  vin: r.vin,
  make: r.make,
  model: r.model,
  year: r.year,
  colour: r.colour,
  bodyType: r.body_type ?? undefined,
  plateValidationExpires: r.plate_validation_expires ?? '',
  insurance: r.insurance ?? { provider: '', policyNumber: '', expiresOn: '' },
});

const toCredential = (r: Row): Credential => ({
  id: r.id,
  personId: r.person_id,
  type: r.type,
  documentNumber: r.document_number,
  discriminator: r.discriminator ?? undefined,
  controlNumber: r.control_number ?? undefined,
  issuedOn: r.issued_on ?? '',
  expiresOn: r.expires_on ?? '',
  status: r.status,
  licenceClass: r.licence_class ?? undefined,
  conditions: r.conditions ?? undefined,
  vehicleId: r.vehicle_id ?? undefined,
  licenceStatus: r.licence_status ?? undefined,
});

const toAccount = (r: Row): Account => ({
  id: r.id,
  personId: r.person_id,
  email: r.email,
  phone: r.phone ?? undefined,
  passwordHash: '', // Supabase Auth owns credentials; the API never stores one.
  language: r.language,
  createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  identityAssurance: r.identity_assurance,
  pushTokens: r.push_tokens ?? [],
  pinHash: r.pin_hash ?? undefined,
  savedSignature: r.saved_signature ?? undefined,
});

export interface LoadCounts {
  people: number;
  vehicles: number;
  credentials: number;
  accounts: number;
}

export async function loadFromPostgres(store: Store, databaseUrl: string): Promise<LoadCounts> {
  // Supabase requires TLS; the pooler presents a managed cert.
  const pool = new pg.Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false }, max: 4 });
  try {
    const [people, vehicles, credentials, accounts] = await Promise.all([
      pool.query('select id, licence_number, given_names, surname, date_of_birth::text, sex, height_cm, address, photo_url from public.people'),
      pool.query('select id, owner_person_id, plate, jurisdiction, vin, make, model, year, colour, body_type, plate_validation_expires::text, insurance from public.vehicles'),
      pool.query('select id, person_id, type, document_number, discriminator, control_number, issued_on::text, expires_on::text, status, licence_class, conditions, vehicle_id, licence_status from public.credentials'),
      pool.query('select id, person_id, email, phone, language, identity_assurance, push_tokens, pin_hash, saved_signature, created_at from public.accounts'),
    ]);
    for (const r of people.rows) store.people.set(r.id, toPerson(r));
    for (const r of vehicles.rows) store.vehicles.set(r.id, toVehicle(r));
    for (const r of credentials.rows) store.credentials.set(r.id, toCredential(r));
    for (const r of accounts.rows) store.accounts.set(r.id, toAccount(r));
    return {
      people: people.rowCount ?? 0,
      vehicles: vehicles.rowCount ?? 0,
      credentials: credentials.rowCount ?? 0,
      accounts: accounts.rowCount ?? 0,
    };
  } finally {
    await pool.end();
  }
}
