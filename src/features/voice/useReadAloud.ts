import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { chunkSpeech, pickVoice, speechLanguage, toSpeakableText, type DeviceVoice } from '@/utils/voice';
import { loadVoicePrefs } from './voicePrefs';

/** Reads one assistant answer aloud (the web's "Read aloud"). Only one message speaks at a time. */
export function useReadAloud() {
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const token = useRef(0);

  const stop = useCallback(() => { token.current += 1; void Speech.stop(); setSpeakingKey(null); }, []);
  useEffect(() => () => { token.current += 1; void Speech.stop(); }, []);

  const speak = useCallback(async (key: string, markdown: string) => {
    if (speakingKey === key) { stop(); return; }
    token.current += 1;
    const mine = token.current;
    await Speech.stop();
    const text = toSpeakableText(markdown);
    if (!text) return;
    setSpeakingKey(key);
    try {
      const prefs = await loadVoicePrefs();
      const voices = (await Speech.getAvailableVoicesAsync().catch(() => [])) as DeviceVoice[];
      const voice = pickVoice(voices, prefs, text);
      const parts = chunkSpeech(text, Math.min(Speech.maxSpeechInputLength || 3000, 3000));
      parts.forEach((part, i) => Speech.speak(part, {
        language: voice?.language ?? speechLanguage(text), voice: voice?.identifier, rate: prefs.rate, pitch: prefs.pitch,
        onDone: () => { if (token.current === mine && i === parts.length - 1) setSpeakingKey(null); },
        onStopped: () => { if (token.current === mine) setSpeakingKey(null); },
        onError: () => { if (token.current === mine) setSpeakingKey(null); },
      }));
    } catch { if (token.current === mine) setSpeakingKey(null); }
  }, [speakingKey, stop]);

  return { speakingKey, speak, stop };
}
