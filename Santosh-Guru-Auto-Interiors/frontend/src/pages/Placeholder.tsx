import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  titleKey: string;
}

/** Stand-in for pages that are built in later steps. Keeps the navigation working. */
export default function Placeholder({ titleKey }: Props) {
  const { t } = useLanguage();
  return (
    <section className="mx-auto max-w-3xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold text-white">{t(titleKey)}</h1>
      <p className="mt-4 text-slate-400">Coming in the next build step.</p>
      <Link to="/" className="mt-8 inline-block text-gold-400 hover:underline">← {t('nav.home')}</Link>
    </section>
  );
}
