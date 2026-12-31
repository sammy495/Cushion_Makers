import type { Lang } from '../context/LanguageContext';
import type { Vehicle } from '../types';

/** Picks the name for the current language, falling back to English. */
export function vehicleName(v: Vehicle, lang: Lang): string {
  return lang === 'mr' && v.nameMr ? v.nameMr : v.nameEn;
}

/** Image path from the server, or null when no photo has been uploaded yet. */
export function photoUrl(path: string | null): string | null {
  return path ? path : null;
}
