import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceLanguage } from './types';
import { getSpeechLocale } from './voice-guidance';

export function useVoiceGuidance(language: VoiceLanguage, muted: boolean) {
  const [isSupported] = useState(
    () =>
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      'SpeechSynthesisUtterance' in window
  );
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [isSupported]);

  const stop = useCallback(() => {
    if (isSupported) window.speechSynthesis.cancel();
  }, [isSupported]);

  const speak = useCallback(
    (text: string) => {
      if (!isSupported || muted || !text.trim()) return;
      const synthesis = window.speechSynthesis;
      synthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const locale = getSpeechLocale(language);
      utterance.lang = locale;
      utterance.rate = 0.98;
      utterance.pitch = 1;

      const voices = voicesRef.current.length
        ? voicesRef.current
        : synthesis.getVoices();
      const exactVoice = voices.find(
        (voice) => voice.lang.toLowerCase() === locale.toLowerCase()
      );
      const languageVoice = voices.find((voice) =>
        voice.lang.toLowerCase().startsWith(language.toLowerCase())
      );
      const selectedVoice = exactVoice ?? languageVoice;
      if (selectedVoice) utterance.voice = selectedVoice;

      synthesis.speak(utterance);
    },
    [isSupported, language, muted]
  );

  useEffect(() => {
    if (muted) stop();
  }, [muted, stop]);

  useEffect(() => stop, [stop]);

  return { isSupported, speak, stop };
}
