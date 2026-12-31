import { useLanguage } from '../context/LanguageContext';

interface Props {
  kind: 'loading' | 'error';
  message?: string | null;
  onRetry?: () => void;
}

/** One consistent look for loading and error states across pages. */
export default function StatusMessage({ kind, message, onRetry }: Props) {
  const { t } = useLanguage();
  if (kind === 'loading') {
    return <p className="py-12 text-center text-slate-400">{t('status.loading')}</p>;
  }
  return (
    <div className="mx-auto max-w-md rounded-xl border border-red-400/40 bg-red-500/10 p-6 text-center">
      <p className="font-semibold text-red-200">{t('status.error')}</p>
      {message && <p className="mt-1 text-sm text-red-300">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-4 rounded-lg border border-red-300/50 px-4 py-2 text-sm text-red-100 hover:bg-red-500/20">
          {t('status.retry')}
        </button>
      )}
    </div>
  );
}
