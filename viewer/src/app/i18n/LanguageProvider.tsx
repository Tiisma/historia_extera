import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  isLanguage,
  loadLanguage,
  translate,
  type Language,
  type TranslationKey,
} from './translations.ts';

const STORAGE_KEY = 'historia-extera.language';

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey, values?: Readonly<Record<string, string | number | undefined>>) => string;
}

function savedLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // Reading remains available when browser storage is blocked.
  }
  return 'en';
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Undefined until the catalog of the first language has come.
  const [language, show] = useState<Language | undefined>(() => (savedLanguage() === 'en' ? 'en' : undefined));
  const wanted = useRef<Language>(undefined);

  const setLanguage = useCallback((next: Language) => {
    wanted.current = next;
    loadLanguage(next).then(() => {
      if (wanted.current === next) show(next);
    }, (cause) => {
      // The page stays readable in the language it had, or in English.
      console.error(cause);
      show((current) => current ?? 'en');
    });
  }, []);

  useEffect(() => setLanguage(savedLanguage()), [setLanguage]);

  useEffect(() => {
    if (!language) return;
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // The choice still applies for this session.
    }
  }, [language]);

  const value = useMemo<LanguageContextValue | undefined>(() => language && ({
    language,
    setLanguage,
    t: (key, values) => translate(language, key, values),
  }) || undefined, [language, setLanguage]);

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
