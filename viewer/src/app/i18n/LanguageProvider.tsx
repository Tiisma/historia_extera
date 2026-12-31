import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { languageChoice, type Reading } from './languageChoice.ts';
import { translate, type Language, type TranslationKey } from './translations.ts';

interface LanguageContextValue {
  language: Language;
  /** The language that was wanted and could not be fetched. */
  failed?: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey, values?: Readonly<Record<string, string | number | undefined>>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [choice] = useState(() => languageChoice((next) => show(next)));
  // Undefined until the catalog of the first language has come.
  const [reading, show] = useState<Reading | undefined>(() => choice.first ? { language: choice.first } : undefined);

  useEffect(() => void choice.open(), [choice]);

  const language = reading?.language;
  useEffect(() => {
    if (language) document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue | undefined>(() => reading && ({
    ...reading,
    setLanguage: choice.choose,
    t: (key, values) => translate(reading.language, key, values),
  }), [reading, choice]);

  if (!value) return null;

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider.');
  }
  return context;
}
