export type Locale = 'en' | 'es';

export interface Dictionary {
  lang: Locale;
  /** Open Graph locale. */
  ogLocale: string;
  meta: { title: string; description: string };
  a11y: { skipToContent: string; home: string; languageNav: string };
  lang_switch: { en: string; es: string; enLabel: string; esLabel: string };
  hero: { title: string; subtitle: string; hintPointer: string; hintTouch: string };
  sound: { label: string; on: string; off: string };
  footer: {
    createdBy: string;
    linkedin: string;
    portfolio: string;
    install: string;
    iosInstall: string;
    rights: string;
  };
}
