/**
 * Public client configuration only. Expo inlines EXPO_PUBLIC_* values at build time, so each
 * variable must be referenced literally. NEVER put service-role, provider, Cloudflare or B2 secrets here.
 * Defaults point to the existing production Ilm AI + Supabase project so a local build is usable
 * without requiring the developer to recreate deployment configuration.
 */
const apiBaseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://ilmai.online').trim().replace(/\/+$/, '');
const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://prtnydbdvenckavliwwr.supabase.co').trim().replace(/\/+$/, '');
const supabasePublishableKey = (
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_hB0IUkBHlgwFHh07l1O56Q_B1dfcirq'
).trim();
const siteUrl = (process.env.EXPO_PUBLIC_SITE_URL || apiBaseUrl).trim().replace(/\/+$/, '');

export const env = {
  apiBaseUrl,
  supabaseUrl,
  supabasePublishableKey,
  /** Website origin used for "open on the web" actions (checkout, tools not yet native). */
  siteUrl,
  /** Opt in only for APKs distributed outside app stores; production defaults to account access only. */
  allowWebCheckout: process.env.EXPO_PUBLIC_BILLING_MODE === 'direct',
  isConfigured: Boolean(apiBaseUrl && supabaseUrl && supabasePublishableKey),
} as const;
