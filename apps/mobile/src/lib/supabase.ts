import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';

/**
 * Supabase client. Null when the project URL / anon key aren't configured, so
 * the app still runs (e.g. demo builds) without Supabase. Sessions persist in
 * AsyncStorage (localStorage on web) and refresh automatically.
 */
export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          // RN has no URL to parse a session out of; email codes are verified explicitly.
          detectSessionInUrl: false,
        },
      })
    : null;

// Keep the session fresh only while the app is in the foreground (native).
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
