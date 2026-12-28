import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { AttemptLimiter } from '../src/attempts.js';
import { config } from '../src/config.js';
import { setIdentityProvider, demoIdentityProvider } from '../src/identity.js';
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_PEOPLE, DEMO_PIN, seed } from '../src/seed.js';
import { Store } from '../src/store.js';

let app: Awaited<ReturnType<typeof buildApp>>;
let store: Store;
beforeEach(async () => {
  store = new Store();
  await seed(store);
  app = await buildApp({ store });
});

const post = (url: string, payload: object, headers: Record<string, string> = {}) => app.inject({ method: 'POST', url, payload, headers });
const signIn = (email: string, password: string) => post('/v1/auth/login', { email, password });
const session = async () => ({ authorization: `Bearer ${(await signIn(DEMO_EMAIL, DEMO_PASSWORD)).json().accessToken}` });

describe('guessing', () => {
  it('locks an account after 5 wrong passwords, by email or licence number, even for the right one', async () => {
    for (let i = 0; i < 4; i++) expect((await signIn(DEMO_EMAIL, `wrong${i}`)).statusCode).toBe(401);
    expect((await signIn(DEMO_PEOPLE.alex.licenceNumber, 'wrong')).statusCode).toBe(401);
    expect((await signIn(DEMO_EMAIL, DEMO_PASSWORD)).statusCode).toBe(429);
  });

  it('does not allow extra guesses by sending them all at once', async () => {
    const codes = (await Promise.all(Array.from({ length: 12 }, (_, i) => signIn(DEMO_EMAIL, `wrong${i}`)))).map((r) => r.statusCode);
    expect(codes.filter((c) => c === 401)).toHaveLength(5);
  });

  it('starts counting again after a correct sign-in', async () => {
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 4; i++) await signIn(DEMO_EMAIL, 'wrong');
      expect((await signIn(DEMO_EMAIL, DEMO_PASSWORD)).statusCode).toBe(200);
    }
  });

  it('gives the same answer for an unknown account as for a wrong password', async () => {
    const [unknown, wrong] = [await signIn('nobody@example.com', 'x'), await signIn(DEMO_EMAIL, 'x')];
    expect([unknown.statusCode, unknown.body]).toEqual([wrong.statusCode, wrong.body]);
  });

  it('locks the PIN after 5 wrong tries', async () => {
    const headers = await session();
    const sign = (pin: string) => post('/v1/signatures', { documentTitle: 'a', documentContent: 'b', consent: true, pin }, headers);
    for (let i = 0; i < 5; i++) expect((await sign('9999')).statusCode).toBe(422);
    expect((await sign(DEMO_PIN)).statusCode).toBe(429);
  });

  it('limits how often codes are sent to one number', async () => {
    for (let i = 0; i < 5; i++) expect((await post('/v1/auth/otp', { phone: '+1 416 555 0123' })).statusCode).toBe(200);
    expect((await post('/v1/auth/otp', { phone: '416-555-0123' })).statusCode).toBe(429);
    expect((await post('/v1/auth/otp', { phone: '+1 416 555 0124' })).statusCode).toBe(200);
  });

  it('limits sign-in attempts from one address across accounts, but not health checks', async () => {
    let blocked;
    for (let i = 0; i <= config.rateLimit.authPerMinute; i++) blocked = await signIn(`user${i}@example.com`, 'x');
    expect([blocked!.statusCode, blocked!.json().error]).toEqual([429, 'too_many_requests']);
    for (let i = 0; i <= config.rateLimit.perMinute; i++) expect((await app.inject({ url: '/health' })).statusCode).toBe(200);
  });

  it('forgets old tries once the window has passed', () => {
    const l = new AttemptLimiter(2, 1000);
    expect([l.allow('a', 0), l.allow('a', 0), l.allow('a', 999), l.allow('b', 999), l.allow('a', 1000)]).toEqual([true, true, false, true, true]);
  });
});

describe('browser access', () => {
  it('allows our own websites only, and sends protective headers', async () => {
    const from = async (origin: string) => (await app.inject({ url: '/health', headers: { origin } })).headers;
    expect((await from('https://polispass.com'))['access-control-allow-origin']).toBe('https://polispass.com');
    const other = await from('https://evil.example');
    expect(other['access-control-allow-origin']).toBeUndefined();
    expect(other).toMatchObject({ 'x-content-type-options': 'nosniff', 'strict-transport-security': expect.stringContaining('max-age=31536000') });
  });
});

describe('identity proofing', () => {
  it('refuses a scan of a different licence, even with the same birth date', async () => {
    const claim = (documentNumber: string) => setIdentityProvider({ verify: async () => ({ verified: true, assurance: 'IAL2', claims: { dateOfBirth: DEMO_PEOPLE.sam.dateOfBirth, documentNumber } }) });
    const body = { email: 'sam@example.com', password: 'Longenough1!', ...DEMO_PEOPLE.sam, idvSessionId: 'idv_1' };
    try {
      claim('X9999-99999-99999');
      expect((await post('/v1/auth/register', body)).json().error).toBe('identity_not_matched');
      claim(DEMO_PEOPLE.sam.licenceNumber.replace(/-/g, ' '));
      expect((await post('/v1/auth/register', body)).statusCode).toBe(201);
    } finally {
      setIdentityProvider(demoIdentityProvider);
    }
  });
});

describe('settings', () => {
  const load = async (env: Record<string, string | undefined>) => {
    vi.resetModules();
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    try {
      return await import('../src/config.js');
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  };
  const bare = { SESSION_SECRET: undefined, INTEGRATION_API_KEY: undefined, SEED_DEMO_DATA: undefined, EXPOSE_DEV_CODES: undefined };

  it('makes up a different secret each run when none is set, and reports it', async () => {
    const [a, b] = [await load(bare), await load(bare)];
    expect(a.config.sessionSecret).not.toBe(b.config.sessionSecret);
    expect(a.config.sessionSecret.length).toBeGreaterThan(40);
    expect(a.missingSecrets).toEqual(['SESSION_SECRET', 'INTEGRATION_API_KEY']);
  });
  it('has demo accounts and visible codes off unless asked for', async () => {
    const { config: c } = await load(bare);
    expect([c.seedDemoData, c.exposeDevCodes]).toEqual([false, false]);
  });
  it('refuses to start in production without secrets, or with short ones', async () => {
    await expect(load({ ...bare, NODE_ENV: 'production' })).rejects.toThrow('SESSION_SECRET must be set');
    await expect(load({ ...bare, NODE_ENV: 'production', SESSION_SECRET: 'short' })).rejects.toThrow('too short');
  });
  it('runs on simulated services in production only when PILOT_MODE asks for it', async () => {
    const secrets = { SESSION_SECRET: 'x'.repeat(32), INTEGRATION_API_KEY: 'y'.repeat(32) };
    const live = (await load({ ...bare, ...secrets, NODE_ENV: 'production' })).config;
    expect([live.identity.provider, live.payments.provider]).toEqual(['vendor', 'stripe']);
    const pilot = await load({ ...bare, NODE_ENV: 'production', PILOT_MODE: 'true', EXPOSE_DEV_CODES: 'true' });
    expect([pilot.config.identity.provider, pilot.config.payments.provider, pilot.config.poa.provider]).toEqual(['demo', 'demo', 'demo']);
    expect(pilot.config.camera.mode).toBe('live');
    expect(pilot.config.exposeDevCodes).toBe(false);
    expect(pilot.missingSecrets).toEqual(['SESSION_SECRET', 'INTEGRATION_API_KEY']);
  });
  it('accepts signing keys whose line breaks were flattened', async () => {
    const { config: c } = await load({ SIGNING_PRIVATE_KEY_PEM: 'A\\nB' });
    expect(c.signingKeyPem).toBe('A\nB');
  });
});
