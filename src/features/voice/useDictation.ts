import { useCallback, useState } from 'react';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';

/**
 * Voice typing for the composer (the web's mic button). `lang` defaults to English; pass 'ur-PK' for Urdu.
 * Needs a development/production build (not Expo Go) and the microphone + speech permissions.
 */
export function useDictation(onText: (text: string) => void, onError: (message: string) => void) {
  const [listening, setListening] = useState(false);
  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (event) => { const t = event.results[0]?.transcript; if (t) onText(t); });
  useSpeechRecognitionEvent('error', (event) => {
    setListening(false);
    if (event.error !== 'no-speech' && event.error !== 'aborted') onError(event.message || 'Microphone error. Please check permissions.');
  });

  const toggle = useCallback(async (lang = 'en-US') => {
    if (listening) { ExpoSpeechRecognitionModule.stop(); return; }
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) { onError('Allow microphone and speech recognition in Settings to use voice typing.'); return; }
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) { onError('Voice typing is not available on this device.'); return; }
    ExpoSpeechRecognitionModule.start({ lang, interimResults: true, continuous: false });
  }, [listening, onError]);

  return { listening, toggle };
}
