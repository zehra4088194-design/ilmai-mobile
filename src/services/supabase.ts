import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/config/env';
import { chunkedSecureStorage } from './secureStorage';

/** Uses only the public Supabase publishable key; never bundle a service-role or secret key. */
export const supabase = createClient(env.supabaseUrl || 'https://unconfigured.invalid', env.supabasePublishableKey || 'unconfigured', {
  auth: {
    storage: chunkedSecureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
