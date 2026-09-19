import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

const getEnv = (key: string): string => {
  if (typeof process !== 'undefined' && process?.env?.[key]) {
    return process.env[key]!;
  }
  try {
    const metaEnv = new Function('return import.meta.env')();
    return metaEnv?.[key] || '';
  } catch {
    return '';
  }
};

const supabaseUrl = getEnv('VITE_SUPABASE_URL') || getEnv('EXPO_PUBLIC_SUPABASE_URL') || 'https://placeholder.supabase.co';
const supabaseAnonKey = getEnv('VITE_SUPABASE_ANON_KEY') || getEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY') || 'placeholder-key';

const isBrowser = typeof window !== 'undefined' && typeof window.location !== 'undefined' && typeof window.document !== 'undefined' && typeof window.location.protocol === 'string';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: isBrowser,
  },
});


