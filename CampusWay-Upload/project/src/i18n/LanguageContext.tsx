import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { formatMessage, type Language } from './translations';

type TranslationParams = Record<string, string | number>;

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string, params?: TranslationParams) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>('en');

  const setLang = useCallback((next: Language) => setLangState(next), []);
  const t = useCallback(
    (key: string, params?: TranslationParams) =>
      formatMessage({ key, params }, lang),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
