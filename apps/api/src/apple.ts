import { importPKCS8, SignJWT } from 'jose';
import { config } from './config.js';

/**
 * Cancel someone's Sign in with Apple when they delete their account, which
 * Apple requires. The app asks Apple for a fresh one-time code; it is swapped
 * for a token here and that token is revoked. Nothing is stored.
 * https://developer.apple.com/support/offering-account-deletion-in-your-app/
 */
export async function revokeAppleSignIn(code: string): Promise<void> {
  const { teamId, keyId, privateKeyPem, clientId } = config.apple;
  if (!teamId || !keyId || !privateKeyPem) throw new Error('APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY_PEM are not set');
  const client_secret = await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: keyId })
    .setIssuer(teamId)
    .setSubject(clientId)
    .setAudience('https://appleid.apple.com')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(await importPKCS8(privateKeyPem, 'ES256'));

  const call = async (path: string, body: Record<string, string>) => {
    const res = await fetch(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: clientId, client_secret, ...body }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Apple ${path} answered ${res.status}`);
    return res;
  };
  const { refresh_token } = (await (await call('token', { grant_type: 'authorization_code', code })).json()) as { refresh_token?: string };
  if (!refresh_token) throw new Error('Apple returned no refresh token');
  await call('revoke', { token: refresh_token, token_type_hint: 'refresh_token' });
}
