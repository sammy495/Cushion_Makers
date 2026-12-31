import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <section className="mx-auto max-w-md py-24 text-center">
      <p className="text-6xl font-extrabold text-gold-400">404</p>
      <p className="mt-4 text-slate-300">Page not found.</p>
      <Link to="/" className="mt-6 inline-block text-gold-400 hover:underline">← {t('nav.home')}</Link>
    </section>
  );
}
