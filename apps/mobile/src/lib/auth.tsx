import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { api, setAccessToken, setUnauthorizedHandler } from './api';
import { secureStorage } from './storage';
import { supabase } from './supabase';
import { USE_SUPABASE_AUTH } from './config';

const TOKEN_KEY = 'polispass.accessToken';
const BIOMETRIC_KEY = 'polispass.biometricLock';
/** Relock after the app has been in the background this long. */
const RELOCK_AFTER_MS = 60_000;

/** When on, the session comes from Supabase Auth (email code) instead of the API token. */
const supabaseMode = USE_SUPABASE_AUTH && !!supabase;

/** `setup`: signed in with an email code, but not yet linked to a person. */
type Status = 'loading' | 'signedOut' | 'locked' | 'setup' | 'signedIn';

interface Auth {
  status: Status;
  biometricLock: boolean;
  /** Password login against the built-in API. Unused in Supabase mode. */
  signIn: (email: string, password: string) => Promise<void>;
  /** Email one-time-code login (Supabase): request a code, then verify it. */
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  /** Whether email-code sign-in is the active method. */
  emailCodeMode: boolean;
  /** Identity setup finished: open the wallet. */
  finishSetup: () => void;
  completeRegistration: (accessToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  unlock: () => Promise<boolean>;
  setBiometricLock: (on: boolean) => Promise<void>;
}

const Ctx = createContext<Auth | null>(null);

async function biometricsAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}

/** Where a signed-in email-code resident goes: the wallet, or identity setup first. */
async function destination(): Promise<Status> {
  try {
    await api.me();
  } catch (e) {
    if ((e as { code?: string }).code === 'registration_required') return 'setup';
    // Offline or a server problem: open the app; its screens show the error with a retry.
  }
  return 'signedIn';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [biometricLock, setBiometricLockState] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  const signOut = useCallback(async () => {
    if (supabaseMode && supabase) await supabase.auth.signOut().catch(() => undefined);
    setAccessToken(null);
    await secureStorage.remove(TOKEN_KEY);
    setStatus('signedOut');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void signOut());
    let cleanup: (() => void) | undefined;
    (async () => {
      const [token, lock] = await Promise.all([secureStorage.get(TOKEN_KEY), secureStorage.get(BIOMETRIC_KEY)]);
      const lockOn = lock === 'true' && (await biometricsAvailable());
      setBiometricLockState(lockOn);

      if (supabaseMode && supabase) {
        // Supabase owns the session. onAuthStateChange fires INITIAL_SESSION on
        // subscribe, so it sets the starting state too.
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
          setAccessToken(session?.access_token ?? null);
          if (!session) return setStatus('signedOut');
          if (event === 'INITIAL_SESSION' && lockOn) return setStatus('locked');
          // Other events (a refreshed token, a tab regaining focus) must not
          // unlock a locked app or move someone who is already in.
          if (event !== 'INITIAL_SESSION' && event !== 'SIGNED_IN') return;
          void destination().then((to) => setStatus((s) => (s === 'loading' || s === 'signedOut' ? to : s)));
        });
        cleanup = () => data.subscription.unsubscribe();
        return;
      }

      // Built-in token mode.
      if (!token) return setStatus('signedOut');
      setAccessToken(token);
      setStatus(lockOn ? 'locked' : 'signedIn');
    })();
    return () => cleanup?.();
  }, [signOut]);

  // Relock when returning from background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') backgroundedAt.current = Date.now();
      if (next === 'active' && backgroundedAt.current && biometricLock) {
        if (Date.now() - backgroundedAt.current > RELOCK_AFTER_MS) setStatus((s) => (s === 'signedIn' ? 'locked' : s));
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, [biometricLock]);

  const persistSession = useCallback(async (token: string) => {
    setAccessToken(token);
    await secureStorage.set(TOKEN_KEY, token);
    setStatus('signedIn');
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { accessToken } = await api.login(email, password);
      await persistSession(accessToken);
    },
    [persistSession],
  );

  const sendEmailCode = useCallback(async (email: string) => {
    if (!supabase) throw new Error('Email sign-in is not configured.');
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    if (error) throw new Error(error.message);
  }, []);

  const verifyEmailCode = useCallback(async (email: string, code: string) => {
    if (!supabase) throw new Error('Email sign-in is not configured.');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) throw new Error(error.message);
    // onAuthStateChange flips status to signedIn.
  }, []);

  const unlock = useCallback(async () => {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Polis Pass' });
    if (result.success) setStatus(supabaseMode ? await destination() : 'signedIn');
    return result.success;
  }, []);

  const setBiometricLock = useCallback(async (on: boolean) => {
    if (on) {
      if (!(await biometricsAvailable())) throw new Error('Biometrics are not set up on this device.');
      const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm to enable' });
      if (!result.success) return;
    }
    await secureStorage.set(BIOMETRIC_KEY, String(on));
    setBiometricLockState(on);
  }, []);

  const value = useMemo(
    () => ({
      status,
      biometricLock,
      signIn,
      sendEmailCode,
      verifyEmailCode,
      emailCodeMode: supabaseMode,
      finishSetup: () => setStatus('signedIn'),
      completeRegistration: persistSession,
      signOut,
      unlock,
      setBiometricLock,
    }),
    [status, biometricLock, signIn, sendEmailCode, verifyEmailCode, persistSession, signOut, unlock, setBiometricLock],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): Auth {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
