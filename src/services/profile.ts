import { supabase } from './supabase';

/** Online profile settings belong to online.profiles. Study billing/profile tables remain public. */
async function userId(expected?: string): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (error || !id) throw new Error('Please sign in again.');
  if (expected && expected !== id) throw new Error('Your account changed. Reopen Settings.');
  return id;
}

export type ProfileSettings = { fullName: string | null; preferences: Record<string, unknown> };

async function readProfile(id: string): Promise<ProfileSettings> {
  await userId(id);
  const { data, error } = await supabase.schema('online').from('profiles').select('full_name,preferences').eq('id', id).single();
  if (error) throw new Error(error.message);
  await userId(id);
  const prefs = data?.preferences;
  return { fullName: (data?.full_name as string | null) ?? null, preferences: prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? (prefs as Record<string, unknown>) : {} };
}

export const profileApi = {
  async get(expectedUserId?: string): Promise<ProfileSettings> {
    return readProfile(await userId(expectedUserId));
  },
  async updateName(name: string, expectedUserId?: string): Promise<void> {
    const id = await userId(expectedUserId);
    const { error } = await supabase.schema('online').from('profiles').update({ full_name: name.trim() }).eq('id', id).select('id').single();
    if (error) throw new Error(error.message);
    await userId(id);
  },
  /** Preserve other preference keys; only the expected user's own row may be updated. */
  async savePreference(key: string, value: unknown, expectedUserId?: string): Promise<void> {
    const id = await userId(expectedUserId);
    const current = await readProfile(id);
    await userId(id);
    const { error } = await supabase.schema('online').from('profiles').update({ preferences: { ...current.preferences, [key]: value } }).eq('id', id).select('id').single();
    if (error) throw new Error(error.message);
    await userId(id);
  },
};
