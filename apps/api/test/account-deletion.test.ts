import { createServer, type Server } from 'node:http';
import { generateKeyPairSync } from 'node:crypto';
import { exportJWK, generateKeyPair, importSPKI, jwtVerify, SignJWT } from 'jose';
import { afterEach, beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { config } from '../src/config.js';
import { notify, setPushSender, expoPushSender } from '../src/notifications.js';
import { DEMO_PIN, seed } from '../src/seed.js';
import { Store } from '../src/store.js';
import { hashPassword } from '../src/crypto.js';

const apple = generateKeyPairSync('ec', { namedCurve: 'prime256v1', privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
let jwks: Server;
let signer: CryptoKey;
let app: Awaited<ReturnType<typeof buildApp>>;
let store: Store;
const original = { supabase: { ...config.supabase }, apple: { ...config.apple } };

beforeAll(async () => {
  const pair = await generateKeyPair('ES256');
  signer = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k', alg: 'ES256' };
  jwks = createServer((_, r) => r.setHeader('content-type', 'application/json').end(JSON.stringify({ keys: [jwk] })));
  await new Promise<void>((r) => jwks.listen(0, () => r()));
  Object.assign(config.supabase, { enabled: true, url: undefined, jwksUrl: `http://localhost:${(jwks.address() as { port: number }).port}/` });
  Object.assign(config.apple, { teamId: 'TEAM', keyId: 'KEY', privateKeyPem: apple.privateKey });
});
afterAll(() => {
  Object.assign(config.supabase, original.supabase);
  Object.assign(config.apple, original.apple);
  jwks.close();
});
beforeEach(async () => {
  store = new Store();
  await seed(store);
  app = await buildApp({ store });
});
afterEach(() => vi.unstubAllGlobals());

/** A Supabase session whose owner last proved who they are this long ago. */
async function signedIn(minutesAgo: number) {
  const account = [...store.accounts.values()][0]!;
  account.pinHash = await hashPassword(DEMO_PIN);
  const token = await new SignJWT({ amr: [{ method: 'otp', timestamp: Math.floor(Date.now() / 1000) - minutesAgo * 60 }] })
    .setProtectedHeader({ alg: 'ES256', kid: 'k' }).setSubject(account.id).setAudience('authenticated').setIssuedAt().setExpirationTime('1h').sign(signer);
  return { account, remove: (payload: object) => app.inject({ method: 'DELETE', url: '/v1/me', payload, headers: { authorization: `Bearer ${token}` } }) };
}

describe('forgotten PIN', () => {
  it('needs the PIN, or a fresh sign-in, to delete an account', async () => {
    const old = await signedIn(30);
    expect((await old.remove({})).statusCode).toBeGreaterThanOrEqual(400);
    expect((await old.remove({ forgotPin: true })).json().error).toBe('sign_in_again');
    expect(store.accounts.has(old.account.id)).toBe(true);
    const fresh = await signedIn(2);
    expect((await fresh.remove({ forgotPin: true })).json()).toEqual({ ok: true });
    expect(store.accounts.has(fresh.account.id)).toBe(false);
  });
});

describe('Sign in with Apple', () => {
  /** Stands in for Apple; everything else goes to the network. */
  const answer = (status: number) => {
    const calls: { path: string; body: URLSearchParams }[] = [];
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
      if (!String(url).startsWith('https://appleid.apple.com/auth/')) return real(url, init);
      calls.push({ path: String(url).slice(31), body: init!.body as URLSearchParams });
      return new Response(JSON.stringify({ refresh_token: 'r1' }), { status });
    });
    return calls;
  };

  it('is cancelled with Apple when the account is deleted', async () => {
    const calls = answer(200);
    const { account, remove } = await signedIn(30);
    expect((await remove({ pin: DEMO_PIN, appleCode: 'c1' })).json()).toEqual({ ok: true, appleRevoked: true });
    expect(store.accounts.has(account.id)).toBe(false);
    expect(calls.map((c) => c.path)).toEqual(['token', 'revoke']);
    expect(calls[0]!.body.get('code')).toBe('c1');
    expect([calls[1]!.body.get('token'), calls[1]!.body.get('client_id')]).toEqual(['r1', 'com.polispass.app']);
    const { payload, protectedHeader } = await jwtVerify(calls[0]!.body.get('client_secret')!, await importSPKI(apple.publicKey, 'ES256'), { issuer: 'TEAM', subject: 'com.polispass.app', audience: 'https://appleid.apple.com' });
    expect(protectedHeader.kid).toBe('KEY');
    expect(payload.exp! - payload.iat!).toBe(300);
  });

  it('is left alone when the PIN is wrong, and never blocks the deletion', async () => {
    const calls = answer(500);
    const { account, remove } = await signedIn(30);
    expect((await remove({ pin: '9999', appleCode: 'c1' })).statusCode).toBe(422);
    expect(calls).toEqual([]);
    expect((await remove({ pin: DEMO_PIN, appleCode: 'c1' })).json()).toEqual({ ok: true, appleRevoked: false });
    expect(store.accounts.has(account.id)).toBe(false);
  });
});

describe('push notifications', () => {
  it('say nothing about the message', () => {
    const sent: string[] = [];
    setPushSender({ send: async (_, m) => void sent.push(`${m.title} ${m.body}`) });
    const account = [...store.accounts.values()][0]!;
    notify(store, account, { category: 'fine', title: 'New ticket', body: 'Plate CVPS 123, $390.00' });
    notify(store, { ...account, language: 'fr' }, { category: 'fine', title: 'New ticket', body: 'x' });
    setPushSender(expoPushSender);
    expect(sent.join()).not.toMatch(/ticket|CVPS|390/i);
    expect(sent[1]).toContain('nouveau message');
  });
});
