import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { useLanguage } from '../context/LanguageContext';
import VehicleCard from '../components/VehicleCard';
import StatusMessage from '../components/StatusMessage';

const highlights = ['highlights.upholstery', 'highlights.fabrication', 'highlights.electrical', 'highlights.interior'];

export default function Home() {
  const { t } = useLanguage();
  const vehicles = useApi(api.vehicles);

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-navy-700 to-navy-600">
        <div className="mx-auto max-w-6xl px-4 py-24">
          <p className="text-sm font-semibold uppercase tracking-widest text-gold-400">Sawantwadi · Sindhudurg · Konkan</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-tight text-white md:text-5xl">
            {t('hero.heading')}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-300">{t('hero.subheading')}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/vehicles" className="rounded-lg bg-gold-500 px-5 py-3 font-semibold text-navy-900 transition hover:bg-gold-400">
              {t('hero.exploreVehicles')}
            </Link>
            <Link to="/services" className="rounded-lg border border-white/30 px-5 py-3 font-semibold text-white transition hover:border-gold-400 hover:text-gold-400">
              {t('hero.exploreServices')}
            </Link>
            <Link to="/contact" className="rounded-lg border border-white/30 px-5 py-3 font-semibold text-white transition hover:border-gold-400 hover:text-gold-400">
              {t('hero.getQuote')}
            </Link>
          </div>

          <ul className="mt-10 flex flex-wrap gap-2">
            {highlights.map((key) => (
              <li key={key} className="rounded-full border border-gold-500/40 px-3 py-1 text-sm text-gold-400">
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-white">{t('vehicles.title')}</h2>
            <p className="mt-2 text-slate-400">{t('vehicles.subtitle')}</p>
          </div>
          <Link to="/vehicles" className="text-sm font-semibold text-gold-400 hover:underline">
            {t('vehicles.seeAll')} →
          </Link>
        </div>

        <div className="mt-10">
          {vehicles.loading && <StatusMessage kind="loading" />}
          {vehicles.error && <StatusMessage kind="error" message={vehicles.error} />}
          {vehicles.data && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {vehicles.data.slice(0, 4).map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
