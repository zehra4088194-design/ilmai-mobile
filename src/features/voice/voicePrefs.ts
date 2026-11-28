import * as SecureStore from 'expo-secure-store';
import { DEFAULT_VOICE_PREFS, normalizeVoicePrefs, type VoicePrefs } from '@/utils/voice';

const KEY = 'ilmai.voice.prefs';
export async function loadVoicePrefs(): Promise<VoicePrefs> {
  try { const raw = await SecureStore.getItemAsync(KEY); return raw ? normalizeVoicePrefs(JSON.parse(raw)) : DEFAULT_VOICE_PREFS; } catch { return DEFAULT_VOICE_PREFS; }
}
export async function saveVoicePrefs(prefs: VoicePrefs): Promise<void> {
  try { await SecureStore.setItemAsync(KEY, JSON.stringify(prefs)); } catch { /* device storage optional */ }
}
