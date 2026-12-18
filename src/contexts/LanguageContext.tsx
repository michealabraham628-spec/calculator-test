import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  formatMessage,
  getLanguageOption,
  resolveLanguage,
  type LanguageCode,
  type LanguageOption,
  type TranslationDictionary,
} from '../utils/i18n';
import { STORAGE_KEYS } from '../utils/plans';

interface LanguageContextValue {
  language: LanguageCode;
  languageOption: LanguageOption;
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  options: readonly LanguageOption[];
  t: TranslationDictionary;
  setLanguage: (code: LanguageCode) => void;
  fmt: (template: string, vars: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStoredLanguage(): LanguageCode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.language);
    if (!raw) return DEFAULT_LANGUAGE;
    try {
      const parsed: unknown = JSON.parse(raw);
      return resolveLanguage(parsed);
    } catch {
      return resolveLanguage(raw);
    }
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(readStoredLanguage);

  const languageOption = useMemo(() => getLanguageOption(language), [language]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = languageOption.code;
    root.dir = languageOption.dir;
    try {
      localStorage.setItem(STORAGE_KEYS.language, JSON.stringify(languageOption.code));
    } catch {
      // ignore storage write error
    }
  }, [languageOption]);

  const setLanguage = useCallback((code: LanguageCode) => {
    setLanguageState(resolveLanguage(code));
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languageOption,
      dir: languageOption.dir,
      isRtl: languageOption.dir === 'rtl',
      options: LANGUAGE_OPTIONS,
      t: TRANSLATIONS[language],
      setLanguage,
      fmt: formatMessage,
    }),
    [language, languageOption, setLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useI18n must be used within a LanguageProvider');
  }
  return ctx;
}
