import { chunkSpeech, normalizeVoicePrefs, pickVoice, toSpeakableText, DEFAULT_VOICE_PREFS, type DeviceVoice } from '@/utils/voice';
import { hasArabicScript } from '@/utils/script';

const v = (identifier: string, name: string, language: string): DeviceVoice => ({ identifier, name, language });
const voices = [v('1', 'Daniel', 'en-GB'), v('2', 'Samantha', 'en-US'), v('3', 'Uzma', 'ur-PK'), v('4', 'Lekha', 'hi-IN'), v('5', 'Thomas', 'fr-FR')];

describe('voice', () => {
  it('clamps prefs like the website', () => {
    expect(normalizeVoicePrefs({ rate: 9, pitch: 0, gender: 'male', voiceId: 'x' })).toEqual({ voiceId: 'x', gender: 'male', rate: 1.4, pitch: 0.7 });
    expect(normalizeVoicePrefs('junk')).toEqual(DEFAULT_VOICE_PREFS);
  });
  it('picks Urdu voices for Urdu text and gender matches for English', () => {
    expect(pickVoice(voices, DEFAULT_VOICE_PREFS, 'یہ ایک جملہ ہے')?.identifier).toBe('3');
    expect(pickVoice(voices, DEFAULT_VOICE_PREFS, 'hello')?.identifier).toBe('2');
    expect(pickVoice(voices, { ...DEFAULT_VOICE_PREFS, gender: 'male' }, 'hello')?.identifier).toBe('1');
    expect(pickVoice(voices, { ...DEFAULT_VOICE_PREFS, voiceId: '1' }, 'hello')?.identifier).toBe('1');
    expect(pickVoice([v('5', 'Thomas', 'fr-FR')], DEFAULT_VOICE_PREFS, 'hello')).toBeNull();
  });
  it('strips markdown for speech', () => {
    const t = toSpeakableText('# Title\n\n**Bold** and [a link](http://x.y)\n\n```js\nconst a=1\n```\n- item');
    expect(t).toContain('Title'); expect(t).toContain('Bold and a link'); expect(t).toContain('code block'); expect(t).not.toMatch(/[*#`\[\]]|http/);
  });
  it('chunks long text at sentence ends', () => {
    const parts = chunkSpeech('One sentence here. '.repeat(40), 100);
    expect(parts.length).toBeGreaterThan(5); expect(parts.every((p) => p.length <= 100)).toBe(true); expect(parts.join(' ').replace(/\s+/g, ' ')).toContain('One sentence here.');
  });
  it('detects Arabic script', () => { expect(hasArabicScript('abc')).toBe(false); expect(hasArabicScript('abc اردو')).toBe(true); });
});
