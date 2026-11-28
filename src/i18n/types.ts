export type Locale = 'en' | 'es';

/**
 * Rich text convention used in some strings:  "[word|NOTE]"
 * renders `word` tinted with the color of NOTE from synesthesia-map.ts
 * (e.g. "[amber|D]", "[violet|A#]"). See src/lib/rich-text.ts.
 */
export type RichText = string;

export interface Dictionary {
  lang: Locale;
  /** Open Graph locale. */
  ogLocale: string;
  meta: { title: string; description: string };
  a11y: {
    skipToContent: string;
    home: string;
    languageNav: string;
    mainNav: string;
  };
  nav: { experience: string; spaces: string; about: string; waitlist: string };
  lang_switch: { en: string; es: string; enLabel: string; esLabel: string };
  hero: { title: string; subtitle: string; hintPointer: string; hintTouch: string };
  sound: { label: string; on: string; off: string };

  synesthesia: {
    eyebrow: string;
    /** Word-by-word reveal. Keywords use the [word|NOTE] convention. */
    statement: RichText;
    notes: string[];
  };

  story: {
    eyebrow: string;
    title: string;
    /** First-person story. PLACEHOLDERS — Marcus writes these. */
    paragraphs: string[];
    signature: string;
    keyboard: {
      title: string;
      hint: string;
      groupLabel: string;
      /** 12 display names, C → B (EN letters, ES solfège). */
      noteNames: string[];
      /** Accessible names, C → B. */
      noteLabels: string[];
    };
  };

  how: {
    eyebrow: string;
    title: string;
    steps: { kicker: string; title: string; body: string }[];
    visualLabel: string;
  };

  teaser: {
    eyebrow: string;
    title: string;
    body: string;
    open: string;
    soon: string;
    secondary: string;
    listening: string;
    mockupLabel: string;
  };

  spaces: {
    eyebrow: string;
    title: string;
    body: string;
    open: string;
    soon: string;
    secondary: string;
    posterLabel: string;
  };

  waitlist: {
    eyebrow: string;
    title: string;
    body: string;
    email: string;
    emailPlaceholder: string;
    language: string;
    synesthesia: string;
    synesthesiaOptions: { yes: string; no: string; unsure: string };
    submit: string;
    sending: string;
    successTitle: string;
    successBody: string;
    error: string;
    invalidEmail: string;
    privacy: string;
    honeypot: string;
  };

  thanks: { title: string; body: string; back: string };

  notFound: { title: string; body: string; back: string };

  footer: {
    designedBy: string;
    roles: string;
    linkedin: string;
    portfolio: string;
    typeface: string;
    install: string;
    iosInstall: string;
    rights: string;
  };
}
