import { useMemo, useState, type ReactNode } from 'react';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { useLanguage } from '../context/LanguageContext';
import VehicleCard from '../components/VehicleCard';
import StatusMessage from '../components/StatusMessage';

export default function Vehicles() {
  const { t, lang } = useLanguage();
  const vehicles = useApi(api.vehicles);
  const categories = useApi(api.categories);
  const [selected, setSelected] = useState<string>('all');

  const visible = useMemo(() => {
    if (!vehicles.data) return [];
    return selected === 'all' ? vehicles.data : vehicles.data.filter((v) => v.category.code === selected);
  }, [vehicles.data, selected]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-14">
      <h1 className="text-3xl font-bold text-white">{t('vehicles.title')}</h1>
      <p className="mt-2 max-w-2xl text-slate-400">{t('vehicles.subtitle')}</p>

      <div role="tablist" aria-label="Vehicle categories" className="mt-8 flex flex-wrap gap-2">
        <FilterButton active={selected === 'all'} onClick={() => setSelected('all')}>
          {t('vehicles.all')}
        </FilterButton>
        {categories.data?.vehicleCategories.map((c) => (
          <FilterButton key={c.code} active={selected === c.code} onClick={() => setSelected(c.code)}>
            {lang === 'mr' ? c.nameMr : c.nameEn}
          </FilterButton>
        ))}
      </div>

      <div className="mt-10">
        {vehicles.loading && <StatusMessage kind="loading" />}
        {vehicles.error && <StatusMessage kind="error" message={vehicles.error} onRetry={() => window.location.reload()} />}
        {vehicles.data && visible.length === 0 && <p className="py-12 text-center text-slate-400">{t('vehicles.empty')}</p>}
        {visible.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm transition ${
        active ? 'border-gold-500 bg-gold-500 font-semibold text-navy-900' : 'border-white/20 text-slate-300 hover:border-gold-500/60'
      }`}
    >
      {children}
    </button>
  );
}
