import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 border-t border-white/10 bg-navy-900">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="font-bold text-gold-400">{t('brand')}</p>
          <p className="mt-2 text-sm text-slate-400">{t('tagline')}</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-200">{t('footer.quickLinks')}</p>
          <ul className="mt-2 space-y-1 text-sm text-slate-400">
            <li><Link to="/vehicles" className="hover:text-gold-400">{t('nav.vehicles')}</Link></li>
            <li><Link to="/services" className="hover:text-gold-400">{t('nav.services')}</Link></li>
            <li><Link to="/about" className="hover:text-gold-400">{t('nav.about')}</Link></li>
            <li><Link to="/contact" className="hover:text-gold-400">{t('nav.contact')}</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm text-slate-400">{t('footer.location')}</p>
          <p className="mt-4 text-xs text-slate-500">© {year} {t('brand')}. {t('footer.copyright')}</p>
        </div>
      </div>
    </footer>
  );
}
