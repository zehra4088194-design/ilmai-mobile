import { supabase } from './supabase';

/**
 * Profile reads/writes use the signed-in Supabase session directly, exactly like the website's
 * Settings page. Row-level security plus column grants limit this to the user's own
 * full_name / language / preferences (see web migrations 0001, 0003, 0017).
 */
async function userId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Please sign in again.');
  return id;
}

export type ProfileSettings = { fullName: string | null; preferences: Record<string, unknown> };

export const profileApi = {
  async get(): Promise<ProfileSettings> {
    const id = await userId();
    const { data, error } = await supabase.from('profiles').select('full_name,preferences').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    const prefs = data?.preferences;
    return { fullName: (data?.full_name as string | null) ?? null, preferences: prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? (prefs as Record<string, unknown>) : {} };
  },
  async updateName(name: string): Promise<void> {
    const id = await userId();
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', id);
    if (error) throw new Error(error.message);
  },
  /** Merges into `preferences` so other keys written by the website are preserved. */
  async savePreference(key: string, value: unknown): Promise<void> {
    const id = await userId();
    const current = await profileApi.get();
    const { error } = await supabase.from('profiles').update({ preferences: { ...current.preferences, [key]: value } }).eq('id', id);
    if (error) throw new Error(error.message);
  },
};
