// Needs a database with the migrations applied: `npm run test:db`.
import { createServer } from 'node:http';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
const ALEX = { licenceNumber: 'T7654-32109-80514', dateOfBirth: '1990-05-14', idvSessionId: 'idv_test' };

describe.skipIf(!url)('Postgres', () => {
  let admin: pg.Client;
  let token: (userId: string) => Promise<string>;
  let keyServer: ReturnType<typeof createServer>;
  let mods: { buildApp: typeof import('../src/app.js').buildApp; Database: typeof import('../src/db.js').Database; createPool: typeof import('../src/db.js').createPool; Store: typeof import('../src/store.js').Store };

  beforeAll(async () => {
    // Stand in for Supabase Auth: our own key, published the same way.
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
    keyServer = createServer((_req, res) => res.setHeader('content-type', 'application/json').end(JSON.stringify({ keys: [jwk] })));
    await new Promise<void>((done) => keyServer.listen(0, '127.0.0.1', done));
    const base = `http://127.0.0.1:${(keyServer.address() as { port: number }).port}`;
    process.env.SUPABASE_URL = base;
    process.env.SUPABASE_JWKS_URL = `${base}/jwks`;
    token = (userId) =>
      new SignJWT({ email: 'x@example.com' }).setProtectedHeader({ alg: 'ES256', kid: 'k1' }).setSubject(userId).setIssuer(`${base}/auth/v1`).setAudience('authenticated').setExpirationTime('5m').sign(privateKey);
    const [{ buildApp }, { Database, createPool }, { Store }] = await Promise.all([import('../src/app.js'), import('../src/db.js'), import('../src/store.js')]);
    mods = { buildApp, Database, createPool, Store };
    admin = new pg.Client(url);
    await admin.connect();
  });
  afterAll(async () => {
    await admin.end();
    keyServer.close();
  });
  beforeEach(() => admin.query('truncate auth.users, public.people, public.feedback, public.payments, public.reserved_plates, public.processed_events, public.unmatched_events cascade'));

  /** Start the server the way server.ts does. */
  async function boot() {
    const store = new mods.Store();
    const pool = mods.createPool(url!);
    const db = new mods.Database(store, pool);
    const counts = await db.load();
    const app = await mods.buildApp({ store, findAccount: (id) => db.findAccount(id), deleteAccount: (id) => db.deleteAccount(id), ready: () => db.ping() });
    db.attach(app, 60_000);
    return { app, store, db, pool, counts };
  }
  async function signUp() {
    const id = (await admin.query("insert into auth.users (email) values ('tester@example.com') returning id")).rows[0].id as string;
    return { id, headers: { authorization: `Bearer ${await token(id)}` } };
  }
  const link = (app: Awaited<ReturnType<typeof boot>>['app'], headers: Record<string, string>, body: object = {}) =>
    app.inject({ method: 'POST', url: '/v1/auth/link', headers, payload: { ...ALEX, pin: '4826', ...body } });

  it('asks a new sign-up to finish setting up, then gives them documents', async () => {
    const { app } = await boot();
    const user = await signUp(); // after boot: created by the trigger, not in memory
    const before = await app.inject({ url: '/v1/me', headers: user.headers });
    expect([before.statusCode, before.json().error]).toEqual([403, 'registration_required']);
    expect((await link(app, user.headers)).statusCode).toBe(201);
    expect((await app.inject({ url: '/v1/me', headers: user.headers })).json().person.surname).toBe('Tremblay');
    expect((await link(app, user.headers)).statusCode).toBe(409);
    await app.close();
  });

  it('keeps every kind of record across a restart', async () => {
    const first = await boot();
    const user = await signUp();
    await link(first.app, user.headers);
    const call = async (method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, payload?: object) => {
      const res = await first.app.inject({ method, url: path, headers: user.headers, ...(payload ? { payload } : {}) });
      expect(res.statusCode, `${method} ${path}: ${res.body}`).toBeLessThan(300);
      return res.json();
    };
    const fines = await call('GET', '/v1/fines');
    const parking = fines.find((f: { source: string }) => f.source === 'parking');
    await call('POST', `/v1/fines/${parking.id}/pay`, { method: 'card', paymentToken: 'tok_ok', saveCard: { last4: '1111', expiry: '01/30', brand: 'visa' } });
    await call('POST', '/v1/parking/lookup', { penaltyNoticeNumber: 'PKG-9991' });
    await call('POST', '/v1/poa/lookup', { locationCode: '0311', offenceNumber: 'AJ111' });
    await call('POST', '/v1/services/change-address/requests', { data: { line1: '9 New Road', city: 'Ottawa', postalCode: 'K1A 0B1' } });
    const vehicles = await call('GET', '/v1/vehicles');
    await call('POST', '/v1/plates/orders', { plate: 'POLIS', vehicleId: vehicles[0].id });
    await call('POST', '/v1/signatures', { documentTitle: 'Form', documentContent: 'text', consent: true, pin: '4826' });
    await call('PUT', '/v1/me/signature', { path: 'M0 0 L9 9' });
    await call('PUT', '/v1/me/preferences', { notifications: { renewals: false } });
    await call('POST', '/v1/me/push-tokens', { token: 'ab'.repeat(32) });
    await call('POST', '/v1/feedback', { kind: 'rating', rating: 5 });
    const [card] = (await call('GET', '/v1/me/cards')).filter((c: { last4: string }) => c.last4 === '4242');
    await call('DELETE', `/v1/me/cards/${card.id}`);
    const [licence] = await call('GET', '/v1/wallet');
    const { token: qr } = await call('POST', `/v1/wallet/${licence.id}/presentations`, { disclosure: 'age_over_19' });
    expect((await first.app.inject({ method: 'POST', url: '/v1/verify', payload: { token: qr, verifier: 'Shop' } })).json().valid).toBe(true);
    await call('POST', '/v1/me/revoke-wallet');
    // Read everything twice: status checks on open also change records.
    const paths = ['/v1/fines', '/v1/payments', '/v1/inbox', '/v1/service-requests', '/v1/signatures', '/v1/me/access-log', '/v1/appointments', '/v1/consents', '/v1/me/cards', '/v1/me/preferences', '/v1/me/signature', '/v1/vehicles'];
    const read = async (app: typeof first.app) => Object.fromEntries(await Promise.all(paths.map(async (p) => [p, (await app.inject({ url: p, headers: user.headers })).json()])));
    const strip = (o: unknown) => JSON.parse(JSON.stringify(o, (k, v) => (['caseStatus', 'licenceStatus'].includes(k) ? undefined : v)));
    const before = strip(await read(first.app));
    const memory = first.store;
    await first.app.close();

    const second = await boot();
    expect(strip(await read(second.app))).toEqual(before);
    expect(before['/v1/me/cards'].map((c: { last4: string }) => c.last4)).toEqual(['1111']);
    expect(before['/v1/me/access-log']).toHaveLength(1);
    expect(second.store.reservedPlates).toEqual(new Set(['POLIS']));
    expect(second.store.processedParkingEvents).toEqual(memory.processedParkingEvents);
    expect(second.store.processedPoaTickets).toEqual(memory.processedPoaTickets);
    expect(second.store.walletRevokedAt).toEqual(memory.walletRevokedAt);
    expect(second.store.feedback).toEqual(memory.feedback);
    const { person } = (await second.app.inject({ url: '/v1/me', headers: user.headers })).json();
    expect(person.address.line1).toBe('9 New Road');
    const account = second.store.accounts.get(user.id)!;
    expect(account.pushTokens).toEqual(['ab'.repeat(32)]);
    expect(account.pinHash).toMatch(/^scrypt/);
    await second.app.close();
  });

  it('has saved a payment before saying it went through', async () => {
    const { app } = await boot();
    const user = await signUp();
    await link(app, user.headers);
    const fine = (await app.inject({ url: '/v1/fines', headers: user.headers })).json().find((f: { source: string }) => f.source === 'parking');
    const { payment } = (await app.inject({ method: 'POST', url: `/v1/fines/${fine.id}/pay`, headers: user.headers, payload: { method: 'card', paymentToken: 'tok_ok' } })).json();
    // No waiting, no shutdown: it must already be there.
    expect((await admin.query('select 1 from public.payments where id = $1', [payment.id])).rowCount).toBe(1);
    expect((await admin.query('select status from public.fines where id = $1', [fine.id])).rows[0].status).toBe('paid');
    await app.close();
  });

  it('gives each tester a separate copy, with their own plates', async () => {
    const { app, store } = await boot();
    const [a, b] = [await signUp(), await signUp()];
    await Promise.all([link(app, a.headers), link(app, b.headers)]);
    const plates = [...store.vehicles.values()].map((v) => v.plate);
    expect(new Set(plates).size).toBe(4);
    const [fa, fb] = await Promise.all([a, b].map(async (u) => (await app.inject({ url: '/v1/fines', headers: u.headers })).json()));
    expect((await app.inject({ url: `/v1/fines/${fa[0].id}`, headers: b.headers })).statusCode).toBe(404);
    expect(fb).toHaveLength(4);
    await app.close();
  });

  it('makes one copy when setup is submitted twice at once', async () => {
    const { app, store } = await boot();
    const user = await signUp();
    const codes = (await Promise.all([link(app, user.headers), link(app, user.headers)])).map((r) => r.statusCode).sort();
    expect(codes).toEqual([201, 409]);
    expect(store.people.size).toBe(1);
    await app.close();
  });

  it('never links a real record while identity checks are pretend', async () => {
    await admin.query(`insert into public.people (licence_number, given_names, surname, date_of_birth, sex, address) values ('A1111-22222-33333', 'Real', 'Person', '1980-01-01', 'X', '{"line1":"1 St","city":"X","province":"ON","postalCode":"A1A 1A1"}')`);
    const { app } = await boot();
    const user = await signUp();
    const real = await link(app, user.headers, { licenceNumber: 'A1111-22222-33333', dateOfBirth: '1980-01-01' });
    const unknown = await link(app, user.headers, { licenceNumber: 'Z0000-00000-00000' });
    expect([real.statusCode, real.body]).toEqual([422, unknown.body]);
    await app.close();
  });

  it('erases an account for good, keeping only the receipts', async () => {
    const { app } = await boot();
    const [gone, stays] = [await signUp(), await signUp()];
    await link(app, gone.headers);
    await link(app, stays.headers);
    const remove = (pin?: string) => app.inject({ method: 'DELETE', url: '/v1/me', headers: gone.headers, payload: { pin } });
    expect((await remove('0000')).statusCode).toBe(422);
    expect((await remove('4826')).statusCode).toBe(200);
    expect((await app.inject({ url: '/v1/me', headers: gone.headers })).statusCode).toBe(401);
    await app.close();
    const count = async (sql: string) => (await admin.query(`select count(*)::int n from ${sql}`)).rows[0].n as number;
    for (const t of ['auth.users', 'public.people', 'public.accounts', 'public.preferences']) expect(await count(t), t).toBe(1);
    expect(await count(`public.inbox_messages where account_id <> '${stays.id}'`)).toBe(0);
    expect(await count('public.payments where account_id is null')).toBe(3);
    const again = await boot();
    expect((await again.app.inject({ url: '/v1/fines', headers: stays.headers })).json()).toHaveLength(4);
    expect((await again.app.inject({ url: '/v1/me', headers: gone.headers })).statusCode).toBe(401);
    await again.app.close();
  });

  it('switches password sign-in off', async () => {
    const { app } = await boot();
    for (const path of ['login', 'register', 'otp', 'password-reset/start']) {
      expect((await app.inject({ method: 'POST', url: `/v1/auth/${path}`, payload: {} })).statusCode, path).toBe(410);
    }
    await app.close();
  });

  it('keeps going when one record is refused, and when the database drops out', async () => {
    const { app, db, store, pool } = await boot();
    const user = await signUp();
    await link(app, user.headers);
    // The sign-in was deleted meanwhile: their leftovers can't be saved, other people's still are.
    const other = await signUp();
    await link(app, other.headers);
    await admin.query('delete from auth.users where id = $1', [user.id]);
    const rate = (headers: Record<string, string>) => app.inject({ method: 'PUT', url: '/v1/me/preferences', headers, payload: { notifications: { tickets: false } } });
    store.preferences.set(user.id, { ...store.preferences.get(user.id)!, notifications: { renewals: false, tickets: false, requests: false } });
    expect((await rate(other.headers)).statusCode).toBe(200);
    expect((await admin.query('select data from public.preferences where account_id = $1', [other.id])).rows[0].data.notifications.tickets).toBe(false);
    expect(await db.ping()).toBe(true);

    // Outage: writes wait, /ready says so, and they are saved once it is back.
    const connect = pool.connect.bind(pool);
    // The driver itself also calls connect with a callback.
    pool.connect = ((cb?: (err: Error) => void) => (cb ? cb(new Error('down')) : Promise.reject(new Error('down')))) as typeof pool.connect;
    await app.inject({ method: 'POST', url: '/v1/me/push-tokens', headers: other.headers, payload: { token: 'cd'.repeat(32) } });
    expect((await app.inject({ url: '/ready' })).statusCode).toBe(503);
    pool.connect = connect;
    await db.flush();
    expect((await app.inject({ url: '/ready' })).statusCode).toBe(200);
    expect((await admin.query('select push_tokens from public.accounts where id = $1', [other.id])).rows[0].push_tokens).toEqual(['cd'.repeat(32)]);
    await app.close();
  });

  it('lets a signed-in browser read only its own rows, never write, and never see the PIN', async () => {
    const { app } = await boot();
    const [a, b] = [await signUp(), await signUp()];
    await link(app, a.headers);
    await link(app, b.headers);
    await app.close();
    const as = async (role: string, sub: string, sql: string) => {
      await admin.query('begin');
      try {
        await admin.query(`set local role ${role}`);
        await admin.query("select set_config('request.jwt.claim.sub', $1, true)", [sub]);
        return (await admin.query(sql)).rows;
      } finally {
        await admin.query('rollback');
      }
    };
    const tables = (await admin.query("select tablename from pg_tables where schemaname = 'public'")).rows.map((r) => r.tablename as string);
    expect(tables).toHaveLength(18);
    const readable: string[] = [];
    for (const t of tables) {
      await expect(as('anon', '', `select 1 from public.${t}`), `anon reads ${t}`).rejects.toThrow('permission denied');
      await expect(as('authenticated', a.id, `delete from public.${t}`), `resident deletes ${t}`).rejects.toThrow('permission denied');
      const rows = await as('authenticated', a.id, `select 1 from public.${t}`).catch(() => null);
      if (rows) readable.push(t);
      const all = (await admin.query(`select count(*)::int n from public.${t}`)).rows[0].n as number;
      if (rows && all > 1) expect(rows.length, `rows of ${t}`).toBe(all / 2);
    }
    expect(readable).not.toContain('processed_events');
    expect(readable).not.toContain('reserved_plates');
    await expect(as('authenticated', a.id, 'select pin_hash from public.accounts')).rejects.toThrow('permission denied');
    expect(await as('authenticated', a.id, 'select email from public.accounts')).toHaveLength(1);
  });
});
