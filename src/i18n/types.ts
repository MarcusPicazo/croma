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

  experience: ExperienceDict;

  spacesPage: SpacesDict;

  aboutProject: AboutProjectDict;

  press: PressDict;

  notFound: { title: string; body: string; back: string };

  footer: {
    designedBy: string;
    roles: string;
    linkedin: string;
    portfolio: string;
    typeface: string;
    /** Screen-reader hint for links that open a new tab. */
    newTab: string;
    install: string;
    iosInstall: string;
    rights: string;
  };
}

/** Copy for /experience. `{x}` tokens are interpolated at runtime. */
export interface ExperienceDict {
  metaTitle: string;
  metaDescription: string;
  heading: string;
  notice: { title: string; body: string; limits: string; reducedMotion: string; continue: string };
  tabsLabel: string;
  tabs: { voice: string; play: string; listen: string; colors: string };
  toolbar: {
    capture: string;
    captured: string;
    fullscreen: string;
    exitFullscreen: string;
    lowPower: string;
    back: string;
  };
  /** e.g. "Detected note: {note}" */
  srNote: string;
  voice: {
    title: string;
    body: string;
    privacy: string;
    allow: string;
    stop: string;
    listening: string;
    sensitivity: string;
    level: string;
    errors: { denied: string; notfound: string; insecure: string; unsupported: string; unknown: string };
  };
  play: {
    keyboardLabel: string;
    hint: string;
    octave: string;
    octaveDown: string;
    octaveUp: string;
    midiConnect: string;
    midi: { unsupported: string; denied: string; none: string; connected: string };
  };
  listen: {
    title: string;
    body: string;
    choose: string;
    formats: string;
    drop: string;
    play: string;
    pause: string;
    progress: string;
    error: string;
  };
  colors: {
    title: string;
    body: string;
    marcus: string;
    yours: string;
    /** e.g. "{note}: your color" */
    noteColor: string;
    useOnStage: string;
    resetMarcus: string;
    resetBlank: string;
    name: string;
    export: string;
    fingerprint: string;
    saved: string;
    notSaved: string;
    fingerprintTitle: string;
    fingerprintFooter: string;
  };
}

/** Copy for /spaces (gallery + player). */
export interface SpacesDict {
  metaTitle: string;
  metaDescription: string;
  gallery: { eyebrow: string; title: string; body: string; enter: string; preview: string; minutes: string };
  pre: {
    headphones: string;
    headphonesBody: string;
    controlsTitle: string;
    controls: string[];
    noticeTitle: string;
    notice: string;
    reducedMotion: string;
    enter: string;
    captions: string;
    back: string;
  };
  player: {
    loading: string;
    error: string;
    play: string;
    pause: string;
    progress: string;
    synesthesia: string;
    solo: string;
    captions: string;
    motion: string;
    vr: string;
    fullscreen: string;
    exitFullscreen: string;
    lowPower: string;
    preview: string;
    back: string;
  };
  /** Caption template and words (live captions + WebVTT). */
  caption: {
    template: string;
    noteColor: string;
    where: { ahead: string; right: string; left: string; behind: string; above: string; below: string };
  };
}

export interface CaseSection {
  id: string;
  eyebrow: string;
  title: string;
  /** Paragraphs. Strings starting with "[Placeholder" render as dashed boxes. */
  body: string[];
  points?: { title: string; body: string }[];
}

/** /about-project — case study for juries. */
export interface AboutProjectDict {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  lede: string;
  facts: { value: string; label: string }[];
  sections: CaseSection[];
  credits: { eyebrow: string; title: string; rows: { role: string; name: string }[]; built: string; note: string };
  next: { title: string; experience: string; spaces: string; press: string };
}

/** /press — press kit. */
export interface PressDict {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  lede: string;
  logos: { title: string; body: string; items: { file: string; label: string }[] };
  screens: { title: string; body: string; items: { file: string; alt: string }[]; download: string };
  descriptions: { title: string; short: string; long: string; copy: string; copied: string; words: string };
  bio: { title: string; body: string[] };
  contact: { title: string; body: string };
  footerLinks: { about: string; press: string };
}
