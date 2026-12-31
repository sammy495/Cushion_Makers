import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import en from '../locales/en.json';
import mr from '../locales/mr.json';

export type Lang = 'en' | 'mr';
type Dictionary = typeof en;

const dictionaries: Record<Lang, Dictionary> = { en, mr };

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Looks up a dotted key, e.g. t('nav.home'). Falls back to English, then to the key. */
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = 'sgai-lang';

function lookup(dict: unknown, key: string): string | undefined {
  return key.split('.').reduce<unknown>((node, part) => {
    if (node && typeof node === 'object') return (node as Record<string, unknown>)[part];
    return undefined;
  }, dict) as string | undefined;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'mr' ? 'mr' : 'en';
  });

  const value = useMemo<LanguageContextValue>(() => {
    const setLang = (next: Lang) => {
      localStorage.setItem(STORAGE_KEY, next);
      setLangState(next);
    };
    const t = (key: string) => lookup(dictionaries[lang], key) ?? lookup(en, key) ?? key;
    return { lang, setLang, t };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
