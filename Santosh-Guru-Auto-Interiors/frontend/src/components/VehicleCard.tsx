import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import type { Vehicle } from '../types';
import { photoUrl, vehicleName } from '../utils';

interface Props {
  vehicle: Vehicle;
}

/** Image card with name, category, and the two calls to action from the brief. */
export default function VehicleCard({ vehicle }: Props) {
  const { t, lang } = useLanguage();
  const photo = photoUrl(vehicle.imagePath);
  const categoryName = lang === 'mr' ? vehicle.category.nameMr : vehicle.category.nameEn;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-navy-700 shadow-lg shadow-black/30 transition duration-300 hover:-translate-y-1 hover:border-gold-500/50">
      <div className="flex aspect-[4/3] items-center justify-center bg-navy-900">
        {photo ? (
          <img src={photo} alt={vehicleName(vehicle, lang)} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="px-4 text-center text-sm text-slate-500">{t('vehicles.photoSoon')}</span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">{categoryName}</p>
        <h3 className="text-lg font-bold text-white">{vehicleName(vehicle, lang)}</h3>
        {vehicle.description && <p className="text-sm text-slate-400">{vehicle.description}</p>}

        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <Link
            to={`/vehicles/${vehicle.slug}`}
            className="rounded-lg bg-gold-500 px-3 py-2 text-sm font-semibold text-navy-900 transition hover:bg-gold-400"
          >
            {t('vehicles.explore')}
          </Link>
          <Link
            to={`/vehicles/${vehicle.slug}`}
            className="rounded-lg border border-white/20 px-3 py-2 text-sm text-slate-200 transition hover:border-gold-500/60 hover:text-gold-400"
          >
            {t('vehicles.viewAccessories')}
          </Link>
        </div>
      </div>
    </article>
  );
}
