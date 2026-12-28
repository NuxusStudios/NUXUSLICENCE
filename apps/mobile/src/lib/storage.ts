import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Tokens live in the iOS Keychain / Android Keystore via SecureStore. The web
// build (used for previews and QA only) falls back to sessionStorage.
const web = {
  get(key: string) {
    try {
      return globalThis.sessionStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      globalThis.sessionStorage?.setItem(key, value);
    } catch {
      // storage unavailable (private mode) — session simply won't persist
    }
  },
  del(key: string) {
    try {
      globalThis.sessionStorage?.removeItem(key);
    } catch {
      // ignore
    }
  },
};

// The Keychain/Keystore only promises to hold about 2 KB per item, and a
// Supabase session is larger, so long values are split into numbered parts.
const PART = 1800;

/** `secureStorage` for values of any length, in the shape supabase-js expects. */
export const secureLargeStorage = {
  async getItem(key: string): Promise<string | null> {
    const parts = Number(await secureStorage.get(`${key}.parts`));
    if (!parts) return null;
    const values = await Promise.all(Array.from({ length: parts }, (_, i) => secureStorage.get(`${key}.${i}`)));
    return values.includes(null) ? null : values.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const before = Number(await secureStorage.get(`${key}.parts`)) || 0;
    const parts = Math.ceil(value.length / PART);
    for (let i = 0; i < parts; i++) await secureStorage.set(`${key}.${i}`, value.slice(i * PART, (i + 1) * PART));
    await secureStorage.set(`${key}.parts`, String(parts));
    for (let i = parts; i < before; i++) await secureStorage.remove(`${key}.${i}`);
  },
  async removeItem(key: string): Promise<void> {
    const parts = Number(await secureStorage.get(`${key}.parts`)) || 0;
    await secureStorage.remove(`${key}.parts`);
    for (let i = 0; i < parts; i++) await secureStorage.remove(`${key}.${i}`);
  },
};

export const secureStorage = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return web.get(key);
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') return web.set(key, value);
    await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  },
  async remove(key: string): Promise<void> {
    if (Platform.OS === 'web') return web.del(key);
    await SecureStore.deleteItemAsync(key);
  },
};
