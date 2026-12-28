import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';
import { supabase } from './supabase';

/**
 * Sign in with Apple and Google, through Supabase Auth. They replace the email
 * code only: whoever signs in still has to link their licence.
 *
 * The buttons follow the providers switched on in the Supabase dashboard, so
 * turning one on shows it without a new app build (see supabase/README.md).
 */
export interface SocialProviders {
  apple: boolean;
  google: boolean;
}

export const NO_PROVIDERS: SocialProviders = { apple: false, google: false };

// On web the sign-in page opens in a popup that ends up back on this app: this
// hands the address to the window that opened it and closes the popup.
if (Platform.OS === 'web') WebBrowser.maybeCompleteAuthSession();

export async function socialProviders(): Promise<SocialProviders> {
  if (!supabase) return NO_PROVIDERS;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } });
  if (!res.ok) return NO_PROVIDERS;
  const { external } = (await res.json()) as { external?: Partial<SocialProviders> };
  // Apple's own sheet only exists on iPhone and iPad.
  const apple = external?.apple === true && Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync());
  // App Store rules: no Google button on an iPhone without Apple's beside it.
  const google = external?.google === true && (Platform.OS !== 'ios' || apple);
  return { apple, google };
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** Resolves to false when the person closed the sheet. */
export async function signInWithApple(): Promise<boolean> {
  if (!supabase) throw new Error('Sign-in is not configured.');
  // Apple puts the hash in its signed token and Supabase checks it against the
  // original, so a stolen token can't be used again.
  const nonce = hex(Crypto.getRandomValues(new Uint8Array(32)));
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let token: string | null;
  try {
    // The name isn't requested: it comes from the licence.
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    token = credential.identityToken;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
    throw e;
  }
  if (!token) throw new Error('Apple did not return a sign-in token.');
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce });
  if (error) throw new Error(error.message);
  return true;
}

/**
 * A one-time code the server uses to cancel Sign in with Apple when the account
 * is deleted (Apple requires it). `usesApple` is true when there is something to
 * cancel; without a code the person can do it in the iPhone's settings.
 */
export async function appleRevocationCode(): Promise<{ usesApple: boolean; code?: string }> {
  const session = (await supabase?.auth.getSession())?.data.session;
  const providers: unknown = session?.user.app_metadata?.providers;
  if (!Array.isArray(providers) || !providers.includes('apple')) return { usesApple: false };
  if (Platform.OS !== 'ios') return { usesApple: true };
  try {
    return { usesApple: true, code: (await AppleAuthentication.signInAsync()).authorizationCode ?? undefined };
  } catch {
    return { usesApple: true };
  }
}

/**
 * Supabase's PKCE code uses the browser's `crypto`. Phones don't have it, and
 * without it the library quietly falls back to guessable numbers.
 */
function ensureWebCrypto() {
  const g = globalThis as { crypto?: { getRandomValues?: unknown; subtle?: unknown } };
  if (g.crypto?.subtle && g.crypto.getRandomValues) return;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      getRandomValues: Crypto.getRandomValues,
      randomUUID: Crypto.randomUUID,
      subtle: { digest: (_: string, data: BufferSource) => Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data) },
    },
  });
}

/** Resolves to false when the person closed the page or declined. */
export async function signInWithGoogle(): Promise<boolean> {
  if (!supabase) throw new Error('Sign-in is not configured.');
  ensureWebCrypto();
  // PKCE: the link back into the app carries a one-time code that is useless
  // without a secret kept here, because another app could claim the same link.
  // A short-lived client keeps it apart from the email-code sign-in.
  const oauth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { flowType: 'pkce', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'polispass.oauth' },
  });
  // An existing screen, because Android also hands this link to the router.
  const redirectTo = Linking.createURL('sign-in');
  const { data, error } = await oauth.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw new Error(error.message);

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;
  const back = new URL(result.url);
  const params = new URLSearchParams(back.search || back.hash.slice(1));
  if (params.get('error') === 'access_denied') return false;
  const code = params.get('code');
  if (!code) throw new Error(params.get('error_description') ?? 'Google sign-in did not finish.');

  const exchanged = await oauth.auth.exchangeCodeForSession(code);
  if (exchanged.error) throw new Error(exchanged.error.message);
  const { access_token, refresh_token } = exchanged.data.session;
  const { error: failed } = await supabase.auth.setSession({ access_token, refresh_token });
  if (failed) throw new Error(failed.message);
  return true;
}
