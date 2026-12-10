import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { withApiFailureTracking } from './analytics/api';
import { fetchWithRetry } from './fetch-with-retry';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

const isServer = typeof window === 'undefined' && Platform.OS === 'web';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    autoRefreshToken: !isServer,
    persistSession: !isServer,
    detectSessionInUrl: false,
  },
  // Reads retry through dropped connections (e.g. resuming from background);
  // writes never retry. See lib/fetch-with-retry.ts. Failures that remain
  // after the retries are tracked as api_failed (lib/analytics/api.ts).
  global: { fetch: withApiFailureTracking(fetchWithRetry) },
});
