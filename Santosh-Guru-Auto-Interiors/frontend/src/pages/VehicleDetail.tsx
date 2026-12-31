import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { useLanguage } from '../context/LanguageContext';
import StatusMessage from '../components/StatusMessage';
import { photoUrl, vehicleName } from '../utils';

/** Vehicle page. The full accessory list is added in the catalogue step. */
export default function VehicleDetail() {
  const { slug } = useParams();
  const { t, lang } = useLanguage();
  const vehicles = useApi(api.vehicles);
  const vehicle = vehicles.data?.find((v) => v.slug === slug);

  if (vehicles.loading) return <StatusMessage kind="loading" />;
  if (vehicles.error) return <StatusMessage kind="error" message={vehicles.error} />;
  if (!vehicle) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="text-slate-300">{t('vehicles.empty')}</p>
        <Link to="/vehicles" className="mt-4 inline-block text-gold-400 hover:underline">← {t('vehicles.seeAll')}</Link>
      </div>
    );
  }

  const photo = photoUrl(vehicle.imagePath);
  return (
    <section className="mx-auto max-w-6xl px-4 py-14">
      <Link to="/vehicles" className="text-sm text-gold-400 hover:underline">← {t('vehicles.seeAll')}</Link>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-navy-900">
          {photo ? (
            <img src={photo} alt={vehicleName(vehicle, lang)} className="h-full w-full object-cover" />
          ) : (
            <span className="text-slate-500">{t('vehicles.photoSoon')}</span>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
            {lang === 'mr' ? vehicle.category.nameMr : vehicle.category.nameEn}
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">{vehicleName(vehicle, lang)}</h1>
          {vehicle.description && <p className="mt-4 text-slate-300">{vehicle.description}</p>}
          <p className="mt-8 rounded-lg border border-gold-500/30 bg-gold-500/5 p-4 text-sm text-slate-300">
            {t('vehicles.explore')}: the accessory list for this vehicle is added in the next build step.
          </p>
        </div>
      </div>
    </section>
  );
}
