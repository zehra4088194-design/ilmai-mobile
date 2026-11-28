import { hasArabicScript } from './script';

export type VoiceGender = 'any' | 'female' | 'male';
export type VoicePrefs = { voiceId: string; gender: VoiceGender; rate: number; pitch: number };
export const DEFAULT_VOICE_PREFS: VoicePrefs = { voiceId: '', gender: 'female', rate: 1, pitch: 1 };

const clamp = (n: number, lo: number, hi: number, fallback: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback);

/** Same limits as the website's voice settings. */
export function normalizeVoicePrefs(raw: unknown): VoicePrefs {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    voiceId: typeof o.voiceId === 'string' ? o.voiceId : '',
    gender: o.gender === 'male' || o.gender === 'any' ? o.gender : 'female',
    rate: clamp(Number(o.rate), 0.6, 1.4, 1),
    pitch: clamp(Number(o.pitch), 0.7, 1.3, 1),
  };
}

export type DeviceVoice = { identifier: string; name: string; language: string; quality?: string };
const FEMALE = /female|woman|zira|aria|jenny|samantha|victoria|karen|moira|tessa|fiona|susan|hazel|heera|sonia|libby|emma|michelle|natasha|joanna|salli|kendra|kimberly|ivy|uzma|catherine|allison|ava\b|siri.*female|en-us-x-(iob|iog|tpf|sfg)|-female/i;
const MALE = /\bmale\b|david|\bmark\b|guy|davis|james|george|richard|ryan|christopher|eric|roger|asad|prabhat|madhur|hemant|rishi|daniel|alex|fred|\btom\b|aaron|arthur|brian|matthew|joey|en-us-x-(iol|iom|tpd|tpc)|-male/i;

export const voiceGender = (v: DeviceVoice): 'female' | 'male' | 'unknown' => (FEMALE.test(`${v.name} ${v.identifier}`) ? 'female' : MALE.test(`${v.name} ${v.identifier}`) ? 'male' : 'unknown');
const quality = (v: DeviceVoice) => (/enhanced|premium|neural|natural|network/i.test(`${v.quality ?? ''} ${v.name} ${v.identifier}`) ? 2 : 1);

/** English + Urdu/Hindi voices only (the languages the app speaks), best quality first. */
export function listVoiceOptions(voices: DeviceVoice[]): DeviceVoice[] {
  return voices.filter((v) => /^(en|ur|hi)/i.test(v.language)).sort((a, b) => quality(b) - quality(a) || a.name.localeCompare(b.name));
}

/** Urdu/Arabic-script text prefers an Urdu (then Hindi) voice; otherwise the saved voice, else a gender match in English. */
export function pickVoice(voices: DeviceVoice[], prefs: VoicePrefs, text: string): DeviceVoice | null {
  const options = listVoiceOptions(voices);
  if (hasArabicScript(text)) return options.find((v) => /^ur/i.test(v.language)) ?? options.find((v) => /^hi/i.test(v.language)) ?? null;
  const saved = options.find((v) => v.identifier === prefs.voiceId);
  if (saved) return saved;
  const english = options.filter((v) => /^en/i.test(v.language));
  if (prefs.gender !== 'any') { const match = english.find((v) => voiceGender(v) === prefs.gender); if (match) return match; }
  return english[0] ?? null;
}

/** Strips markdown so text-to-speech reads prose, not symbols. */
export function toSpeakableText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' (code block) ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$/g, ' (formula) ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/(\*\*|__|\*|_|~~)/g, '')
    .replace(/\|/g, ' ')
    .replace(/^[-=]{3,}$/gm, '')
    .replace(/\s*\n\s*/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\.{2,}/g, '.')
    .trim();
}

/** Splits long text at sentence boundaries so each utterance stays under the engine's input limit. */
export function chunkSpeech(text: string, limit = 3000): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    const window = rest.slice(0, limit);
    const cut = Math.max(window.lastIndexOf('. '), window.lastIndexOf('۔'), window.lastIndexOf('? '), window.lastIndexOf('! '));
    const at = cut > limit * 0.4 ? cut + 1 : window.lastIndexOf(' ') > 0 ? window.lastIndexOf(' ') : limit;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** BCP-47 tag to hand to the speech engine / recogniser. */
export const speechLanguage = (text: string) => (hasArabicScript(text) ? 'ur-PK' : 'en-US');
