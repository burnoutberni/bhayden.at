import { createContext, startTransition, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { translations } from '@/data/content';
import { extractLangFromPathname, withLangPrefix, type Lang } from '@/lib/i18nRouting';

export type { Lang };

const LANGUAGE_STORAGE_KEY = 'language';

function getInitialLanguage(): Lang {
  if (typeof window === 'undefined') return 'en';

  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === 'en' || stored === 'de') return stored;
  } catch {
    // Ignore storage failures and fall back to document state.
  }

  const documentLang = document.documentElement.lang;
  if (documentLang === 'de') return 'de';

  return 'en';
}

interface LanguageContextValue {
  lang: Lang;
  urlLang: Lang | null;
  setLang: (lang: Lang) => void;
  localizePath: (path: string) => string;
  t: typeof translations.en;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  urlLang: null,
  setLang: () => {},
  localizePath: (path) => path,
  t: translations.en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const urlLang = extractLangFromPathname(pathname);
  const [preference, setPreference] = useState<Lang>();
  const lang = urlLang ?? preference ?? 'en';

  const t = translations[lang];

  const setLang = useCallback((nextLang: Lang) => {
    setPreference(nextLang);
    if (urlLang && nextLang !== urlLang) {
      navigate(`${withLangPrefix(pathname, nextLang)}${search}${hash}`);
    }
  }, [hash, navigate, pathname, search, urlLang]);

  const localizePath = useCallback(
    (path: string) => withLangPrefix(path, urlLang),
    [urlLang],
  );

  useEffect(() => {
    if (!urlLang && !preference) {
      startTransition(() => setPreference(getInitialLanguage()));
      return;
    }
    document.documentElement.lang = lang;

    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures and keep the UI functional.
    }
  }, [lang, preference, urlLang]);

  return (
    <LanguageContext.Provider value={{ lang, urlLang, setLang, localizePath, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
