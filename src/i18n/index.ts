import en from './en';
import es from './es';
import type { Dictionary, Locale } from './types';

export type { Dictionary, Locale };

export const LOCALES: readonly Locale[] = ['en', 'es'];
export const DEFAULT_LOCALE: Locale = 'en';

const DICTIONARIES: Record<Locale, Dictionary> = { en, es };

export function t(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** Path of the home page for a locale (English at "/", Spanish at "/es/"). */
export function localePath(locale: Locale, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return locale === DEFAULT_LOCALE ? clean : `/${locale}${clean === '/' ? '/' : clean}`;
}

export function toLocale(value: string | undefined): Locale {
  return value === 'es' ? 'es' : 'en';
}
