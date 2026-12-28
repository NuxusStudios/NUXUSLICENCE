import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import pg from 'pg';
import type { Store } from './store.js';
import { SUPABASE_ROOT_CA } from './supabase-ca.js';
import type { Account, Credential, RegistryPerson, Vehicle } from './types.js';

/**
 * Postgres persistence. The Store stays the working copy; this loads it on boot
 * and writes every changed record back before the response to a write request is
 * sent. Handlers mutate store objects directly, so changes are found by
 * comparing each record with what was last saved rather than by hooking setters.
 *
 * Designed for ONE server process. Two processes would each hold their own copy
 * and overwrite each other's changes.
 *
 * Not persisted on purpose: one-time codes and password resets (minutes long)
 * and revoked presentation ids (QR codes live 90 seconds).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

interface Table {
  name: string;
  key: string[];
  /**
   * upsert: insert or update. update: the row is created elsewhere (accounts are
   * created by the sign-up trigger). mirror: upsert, and delete rows that are gone.
   */
  mode: 'upsert' | 'update' | 'mirror';
  rows(store: Store): Iterable<Row>;
}

const orNull = <T>(v: T | undefined | ''): T | null => (v === undefined || v === '' ? null : (v as T));

const personRow = (p: RegistryPerson): Row => ({
  id: p.id, licence_number: p.licenceNumber, given_names: p.givenNames, surname: p.surname, date_of_birth: p.dateOfBirth,
  sex: p.sex, height_cm: p.heightCm || null, address: p.address, photo_url: orNull(p.photoUrl), is_demo: !!p.isDemo,
});
const vehicleRow = (v: Vehicle): Row => ({
  id: v.id, owner_person_id: v.ownerPersonId, plate: v.plate, jurisdiction: v.jurisdiction, vin: v.vin, make: v.make, model: v.model,
  year: v.year, colour: v.colour, body_type: orNull(v.bodyType), plate_validation_expires: orNull(v.plateValidationExpires), insurance: v.insurance,
});
const credentialRow = (c: Credential): Row => ({
  id: c.id, person_id: c.personId, type: c.type, document_number: c.documentNumber, discriminator: orNull(c.discriminator),
  control_number: orNull(c.controlNumber), issued_on: orNull(c.issuedOn), expires_on: orNull(c.expiresOn), status: c.status,
  licence_class: orNull(c.licenceClass), conditions: c.conditions ?? null, vehicle_id: orNull(c.vehicleId), licence_status: c.licenceStatus ?? null,
});
const accountRow = (a: Account, walletRevokedAt?: number): Row => ({
  id: a.id, person_id: orNull(a.personId), phone: orNull(a.phone), language: a.language, identity_assurance: a.identityAssurance,
  push_tokens: a.pushTokens, pin_hash: orNull(a.pinHash), saved_signature: orNull(a.savedSignature),
  wallet_revoked_at: walletRevokedAt ? new Date(walletRevokedAt).toISOString() : null,
});

function* map<T>(items: Iterable<T>, fn: (item: T) => Row): Generator<Row> {
  for (const item of items) yield fn(item);
}
/** A record owned by an account, stored whole as JSON next to its owner and time. */
const owned = <T extends { id: string; accountId?: string }>(name: string, items: (s: Store) => Iterable<T>, at: (item: T) => string, mode: Table['mode'] = 'upsert'): Table => ({
  name, mode, key: ['id'],
  rows: (s) => map(items(s), (r) => ({ id: r.id, account_id: orNull(r.accountId), occurred_at: at(r), data: r })),
});

// Parents first: later tables reference earlier ones.
const TABLES: Table[] = [
  { name: 'people', key: ['id'], mode: 'upsert', rows: (s) => map(s.people.values(), personRow) },
  { name: 'vehicles', key: ['id'], mode: 'upsert', rows: (s) => map(s.vehicles.values(), vehicleRow) },
  { name: 'credentials', key: ['id'], mode: 'upsert', rows: (s) => map(s.credentials.values(), credentialRow) },
  { name: 'accounts', key: ['id'], mode: 'update', rows: (s) => map(s.accounts.values(), (a) => accountRow(a, s.walletRevokedAt.get(a.id))) },
  { name: 'fines', key: ['id'], mode: 'upsert', rows: (s) => map(s.fines.values(), (f) => ({ id: f.id, person_id: f.personId, status: f.status, issued_at: f.issuedAt, data: f })) },
  owned('payments', (s) => s.payments.values(), (p) => p.createdAt),
  owned('inbox_messages', (s) => s.inbox.values(), (m) => m.createdAt),
  owned('service_requests', (s) => s.serviceRequests.values(), (r) => r.createdAt),
  owned('signatures', (s) => s.signatures.values(), (r) => r.signedAt),
  owned('access_log', (s) => s.accessLog.values(), (r) => r.verifiedAt),
  owned('appointments', (s) => s.appointments.values(), (r) => r.createdAt),
  owned('consents', (s) => s.consents.values(), (r) => r.requestedAt),
  owned('saved_cards', (s) => s.cards.values(), (r) => r.addedAt, 'mirror'),
  { name: 'preferences', key: ['account_id'], mode: 'upsert', rows: (s) => map(s.preferences.entries(), ([id, p]) => ({ account_id: id, data: p })) },
  owned('feedback', (s) => s.feedback, (r) => r.createdAt),
  { name: 'reserved_plates', key: ['plate'], mode: 'mirror', rows: (s) => map(s.reservedPlates, (plate) => ({ plate })) },
  {
    name: 'processed_events', key: ['source', 'external_id'], mode: 'upsert',
    rows: function* (s) {
      for (const [source, events] of [['camera', s.processedCameraEvents], ['parking', s.processedParkingEvents], ['poa', s.processedPoaTickets]] as const) {
        for (const [external_id, fine_id] of events) yield { source, external_id, fine_id };
      }
    },
  },
  {
    name: 'unmatched_events', key: ['source', 'external_id'], mode: 'mirror',
    rows: function* (s) {
      for (const u of s.unmatchedCameraEvents) yield { source: 'camera', external_id: u.event.eventId, received_at: u.receivedAt, data: u };
      for (const u of s.unmatchedParkingEvents) yield { source: 'parking', external_id: u.event.penaltyNoticeNumber, received_at: u.receivedAt, data: u };
    },
  },
];

const keyOf = (t: Table, row: Row) => JSON.stringify(t.key.map((k) => row[k]));

function upsertSql(t: Table, columns: string[]): string {
  const values = columns.filter((c) => !t.key.includes(c));
  const from = `jsonb_populate_recordset(null::public.${t.name}, $1::jsonb)`;
  if (t.mode === 'update') {
    return `update public.${t.name} t set ${values.map((c) => `${c} = r.${c}`).join(', ')} from ${from} r where ${t.key.map((k) => `t.${k} = r.${k}`).join(' and ')}`;
  }
  const conflict = values.length ? `do update set ${values.map((c) => `${c} = excluded.${c}`).join(', ')}` : 'do nothing';
  return `insert into public.${t.name} (${columns.join(', ')}) select ${columns.join(', ')} from ${from} on conflict (${t.key.join(', ')}) ${conflict}`;
}

export function createPool(databaseUrl: string): pg.Pool {
  const url = new URL(databaseUrl);
  // `sslmode` in the URL would replace the certificate check below.
  for (const p of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'ssl']) url.searchParams.delete(p);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
  return new pg.Pool({
    connectionString: url.toString(),
    ssl: local ? false : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
    max: 4,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 15_000,
  });
}

interface Change {
  table: Table;
  key: string;
  row: Row;
  /** JSON last saved, or undefined for a deletion. */
  json?: string;
}

/** Bad data in one record (constraint or value errors), as opposed to a database that is down. */
const isRowError = (err: unknown) => /^(22|23)/.test(String((err as { code?: string }).code ?? ''));

export class Database {
  private saved = new Map<string, Map<string, string>>(TABLES.map((t) => [t.name, new Map()]));
  private queue: Promise<void> = Promise.resolve();
  /** False while changes are waiting to be written because the last save failed. */
  healthy = true;

  constructor(
    private store: Store,
    private pool: pg.Pool,
    public log?: Pick<FastifyBaseLogger, 'error' | 'info'>,
  ) {
    // An idle connection dropping must not crash the process.
    pool.on('error', (err) => this.log?.error({ err }, 'database: idle connection lost'));
  }

  async load(): Promise<Record<string, number>> {
    const s = this.store;
    const q = async (sql: string) => (await this.pool.query(sql)).rows as Row[];
    const docs = (table: string) => q(`select data from public.${table} order by seq`);
    const people = await q('select id, licence_number, given_names, surname, date_of_birth::text, sex, height_cm, address, photo_url, is_demo from public.people order by created_at');
    const vehicles = await q('select id, owner_person_id, plate, jurisdiction, vin, make, model, year, colour, body_type, plate_validation_expires::text, insurance from public.vehicles order by created_at');
    const credentials = await q('select id, person_id, type, document_number, discriminator, control_number, issued_on::text, expires_on::text, status, licence_class, conditions, vehicle_id, licence_status from public.credentials order by created_at');
    const accounts = await q(`${ACCOUNT_SQL} order by created_at`);
    for (const r of people) s.people.set(r.id, toPerson(r));
    for (const r of vehicles) s.vehicles.set(r.id, toVehicle(r));
    for (const r of credentials) s.credentials.set(r.id, toCredential(r));
    for (const r of accounts) this.addAccount(r);
    for (const [table, target] of [
      ['fines', s.fines], ['payments', s.payments], ['inbox_messages', s.inbox], ['service_requests', s.serviceRequests], ['signatures', s.signatures],
      ['access_log', s.accessLog], ['appointments', s.appointments], ['consents', s.consents], ['saved_cards', s.cards],
    ] as [string, Map<string, unknown>][]) {
      for (const { data } of await docs(table)) target.set(data.id, data);
    }
    for (const r of await q('select account_id, data from public.preferences')) s.preferences.set(r.account_id, r.data);
    s.feedback.push(...(await docs('feedback')).map((r) => r.data));
    for (const r of await q('select plate from public.reserved_plates')) s.reservedPlates.add(r.plate);
    const processed = { camera: s.processedCameraEvents, parking: s.processedParkingEvents, poa: s.processedPoaTickets };
    for (const r of await q('select source, external_id, fine_id from public.processed_events')) processed[r.source as keyof typeof processed].set(r.external_id, r.fine_id);
    for (const r of await q('select source, data from public.unmatched_events order by received_at')) {
      if (r.source === 'camera') s.unmatchedCameraEvents.push(r.data);
      else s.unmatchedParkingEvents.push(r.data);
    }

    // What was just read is, by definition, saved.
    const counts: Record<string, number> = {};
    for (const c of this.changes()) {
      this.saved.get(c.table.name)!.set(c.key, c.json!);
      counts[c.table.name] = (counts[c.table.name] ?? 0) + 1;
    }
    return counts;
  }

  /** An account created by the sign-up trigger after this server started. */
  async findAccount(id: string): Promise<Account | undefined> {
    const row = (await this.pool.query(`${ACCOUNT_SQL} where id = $1`, [id])).rows[0] as Row | undefined;
    // Another request may have loaded it, and changed it, in the meantime.
    return this.store.accounts.get(id) ?? (row ? this.addAccount(row) : undefined);
  }

  /** Erase an account: its sign-in and, through the foreign keys, everything it owned. */
  async deleteAccount(id: string): Promise<void> {
    await this.flush();
    const run = this.queue.then(async () => {
      const personId = this.store.accounts.get(id)?.personId;
      const client = await this.pool.connect();
      let broken: Error | undefined;
      try {
        await client.query('begin');
        await client.query('delete from auth.users where id = $1', [id]);
        if (personId) await client.query('delete from public.people where id = $1 and is_demo', [personId]);
        await client.query('commit');
      } catch (err) {
        broken = err as Error;
        throw err;
      } finally {
        client.release(broken);
      }
      this.store.removeAccount(id);
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private addAccount(r: Row): Account {
    const account = toAccount(r);
    this.store.accounts.set(account.id, account);
    if (r.wallet_revoked_at) this.store.walletRevokedAt.set(account.id, r.wallet_revoked_at.getTime());
    const table = TABLES.find((t) => t.name === 'accounts')!;
    const row = accountRow(account, this.store.walletRevokedAt.get(account.id));
    this.saved.get('accounts')!.set(keyOf(table, row), JSON.stringify(row));
    return account;
  }

  private changes(): Change[] {
    const out: Change[] = [];
    for (const table of TABLES) {
      const saved = this.saved.get(table.name)!;
      const current = new Map<string, Change>();
      // Keyed, so a record listed twice is written once (last one wins).
      for (const row of table.rows(this.store)) {
        const key = keyOf(table, row);
        current.set(key, { table, key, row, json: JSON.stringify(row) });
      }
      for (const c of current.values()) if (saved.get(c.key) !== c.json) out.push(c);
      if (table.mode !== 'mirror') continue;
      for (const key of saved.keys()) {
        if (current.has(key)) continue;
        const values = JSON.parse(key) as unknown[];
        out.push({ table, key, row: Object.fromEntries(table.key.map((k, i) => [k, values[i]])) });
      }
    }
    return out;
  }

  private async write(client: { query: pg.Pool['query'] }, changes: Change[]): Promise<void> {
    for (const table of TABLES) {
      const mine = changes.filter((c) => c.table === table);
      const upserts = mine.filter((c) => c.json !== undefined);
      const deletes = mine.filter((c) => c.json === undefined);
      if (upserts.length) await client.query(upsertSql(table, Object.keys(upserts[0]!.row)), [`[${upserts.map((c) => c.json).join(',')}]`]);
      for (const c of deletes) {
        await client.query(`delete from public.${table.name} where ${table.key.map((k, i) => `${k} = $${i + 1}`).join(' and ')}`, table.key.map((k) => c.row[k]));
      }
    }
  }

  private markSaved(changes: Change[]) {
    for (const c of changes) {
      const saved = this.saved.get(c.table.name)!;
      if (c.json === undefined) saved.delete(c.key);
      else saved.set(c.key, c.json);
    }
  }

  /** Write everything that changed since the last save. Never rejects: a failure is logged and retried. */
  flush(): Promise<void> {
    this.queue = this.queue.then(async () => {
      const changes = this.changes();
      if (!changes.length) return;
      try {
        await this.save(changes);
        this.healthy = true;
      } catch (err) {
        this.healthy = false;
        this.log?.error({ err, waiting: changes.length }, 'database: save failed, will retry');
      }
    });
    return this.queue;
  }

  private async save(changes: Change[]): Promise<void> {
    const client = await this.pool.connect();
    let broken: Error | undefined;
    try {
      try {
        await client.query('begin');
        await this.write(client, changes);
        await client.query('commit');
        this.markSaved(changes);
      } catch (err) {
        await client.query('rollback');
        if (!isRowError(err)) throw err;
        // One bad record must not hold up everyone else's: save them one by one.
        for (const c of changes) {
          try {
            await this.write(client, [c]);
          } catch (e) {
            if (!isRowError(e)) throw e;
            this.log?.error({ table: c.table.name, key: c.key, code: (e as { code?: string }).code }, 'database: record rejected');
          }
          this.markSaved([c]);
        }
      }
    } catch (err) {
      broken = err as Error;
      throw err;
    } finally {
      client.release(broken);
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('select 1');
      return this.healthy;
    } catch {
      return false;
    }
  }

  /** Save before answering each write, sweep up background changes, and save on shutdown. */
  attach(app: FastifyInstance, intervalMs = 5_000): void {
    this.log = app.log;
    app.addHook('onSend', async (req) => {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) await this.flush();
    });
    const timer = setInterval(() => void this.flush(), intervalMs);
    timer.unref?.();
    app.addHook('onClose', async () => {
      clearInterval(timer);
      await this.flush();
      await this.pool.end();
    });
  }
}

// ---------------------------------------------------------------------------
// rows -> domain objects
// ---------------------------------------------------------------------------
const ACCOUNT_SQL = 'select id, person_id, email, phone, language, identity_assurance, push_tokens, pin_hash, saved_signature, wallet_revoked_at, created_at from public.accounts';

const toPerson = (r: Row): RegistryPerson => ({
  id: r.id, licenceNumber: r.licence_number, givenNames: r.given_names, surname: r.surname, dateOfBirth: r.date_of_birth, sex: r.sex,
  heightCm: r.height_cm ?? 0, address: r.address, photoUrl: r.photo_url ?? undefined, isDemo: r.is_demo,
});
const toVehicle = (r: Row): Vehicle => ({
  id: r.id, ownerPersonId: r.owner_person_id, plate: r.plate, jurisdiction: r.jurisdiction, vin: r.vin, make: r.make, model: r.model, year: r.year,
  colour: r.colour, bodyType: r.body_type ?? undefined, plateValidationExpires: r.plate_validation_expires ?? '',
  insurance: r.insurance ?? { provider: '', policyNumber: '', expiresOn: '' },
});
const toCredential = (r: Row): Credential => ({
  id: r.id, personId: r.person_id, type: r.type, documentNumber: r.document_number, discriminator: r.discriminator ?? undefined,
  controlNumber: r.control_number ?? undefined, issuedOn: r.issued_on ?? '', expiresOn: r.expires_on ?? '', status: r.status,
  licenceClass: r.licence_class ?? undefined, conditions: r.conditions ?? undefined, vehicleId: r.vehicle_id ?? undefined, licenceStatus: r.licence_status ?? undefined,
});
const toAccount = (r: Row): Account => ({
  id: r.id,
  personId: r.person_id ?? '', // empty until identity proofing links a person
  email: r.email,
  phone: r.phone ?? undefined,
  passwordHash: '', // Supabase Auth owns sign-in; the API never stores a password.
  language: r.language,
  createdAt: r.created_at.toISOString(),
  identityAssurance: r.identity_assurance,
  pushTokens: r.push_tokens ?? [],
  pinHash: r.pin_hash ?? undefined,
  savedSignature: r.saved_signature ?? undefined,
});
