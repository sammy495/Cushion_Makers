import { useLanguage } from '../context/LanguageContext';

export default function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  const next = lang === 'en' ? 'mr' : 'en';
  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      aria-label={next === 'mr' ? 'मराठी भाषा निवडा' : 'Switch to English'}
      className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-sm font-semibold text-gold-400 transition hover:bg-gold-500/10"
    >
      {next === 'mr' ? 'मराठी' : 'English'}
    </button>
  );
}
