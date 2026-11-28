import { BRAND } from '../config/brand';
import type { Dictionary } from './types';

const en: Dictionary = {
  lang: 'en',
  ogLocale: 'en_US',
  meta: {
    title: `${BRAND.name} — ${BRAND.tagline.en}`,
    description: BRAND.description.en,
  },
  a11y: {
    skipToContent: 'Skip to content',
    home: `${BRAND.name}, home`,
    languageNav: 'Language',
    mainNav: 'Main',
  },
  nav: { experience: 'Experience', spaces: 'Spaces', about: 'About', waitlist: 'Waitlist' },
  lang_switch: { en: 'EN', es: 'ES', enLabel: 'English', esLabel: 'Español' },
  hero: {
    title: BRAND.tagline.en,
    subtitle: `A synesthesia experience by ${BRAND.author.name}.`,
    hintPointer: 'Move your cursor',
    hintTouch: 'Touch the screen',
  },
  sound: { label: 'Sound', on: 'on', off: 'off' },

  synesthesia: {
    eyebrow: 'What is synesthesia?',
    statement:
      'Synesthesia is when one sense quietly opens a door into another. ' +
      'In chromesthesia, sound arrives with [color|G]: a voice can be [amber|D], ' +
      'a chord can be [violet|A#], a single note can [glow|F#] like glass. ' +
      'It is not a metaphor. It is simply how some brains [hear|C].',
    notes: [
      'From the Greek syn, “together”, and aisthēsis, “sensation”.',
      // TODO(Marcus): verify with a source (e.g. Simner, Ward, Cytowic & Eagleman) before launch.
      'For synesthetes, the pairings are involuntary and stay remarkably consistent over time.',
    ],
  },

  story: {
    eyebrow: 'This is how I see it',
    title: 'Every note I hear has a color.',
    paragraphs: [
      // TODO(Marcus): replace each placeholder with your own words (first person).
      '[Placeholder — Marcus: when did you first realize that you see sound as color? 2–3 sentences.]',
      '[Placeholder — Marcus: what does a note, a chord or a voice look like to you? Describe one moment.]',
      '[Placeholder — Marcus: why physics, music and code — and why build Croma? 2–3 sentences.]',
    ],
    signature: BRAND.author.name,
    keyboard: {
      title: 'Play my palette',
      hint: 'Hover, tap or use the arrow keys. Turn sound on to hear each color.',
      groupLabel: 'Twelve-note color keyboard',
      noteNames: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
      noteLabels: ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'],
    },
  },

  how: {
    eyebrow: 'Sound → Frequency → Color',
    title: 'How it works',
    steps: [
      {
        kicker: '01 — Sound',
        title: 'Listen.',
        body: 'Your microphone captures sound as it happens: a voice, a guitar, a room.',
      },
      {
        kicker: '02 — Frequency',
        title: 'Analyze.',
        body: 'Croma measures the frequency in real time and finds the note behind it.',
      },
      {
        kicker: '03 — Color',
        title: 'See.',
        body: 'Each note becomes its color, mapped from my own synesthesia.',
      },
    ],
    visualLabel: 'A sound wave becoming a pure tone, then turning into color.',
  },

  teaser: {
    eyebrow: 'Coming soon',
    title: 'Sing, play or speak — and see your sound.',
    body: `The ${BRAND.name} experience turns any sound around you into living color, in real time, right in your browser.`,
    open: 'Open the experience',
    soon: 'Coming soon',
    secondary: 'Join the waitlist',
    listening: 'Listening',
    mockupLabel: 'Preview of the Croma experience: a melody rendered as ripples of color.',
  },

  spaces: {
    eyebrow: 'Spaces · 360°',
    title: 'Step inside the way I hear the world.',
    body: 'Immersive 360° spaces where every sound around you becomes light.',
    open: 'Enter Spaces',
    soon: 'Coming soon',
    secondary: 'Get notified',
    posterLabel: 'Poster for Spaces: slow, deep waves of colored light on black.',
  },

  waitlist: {
    eyebrow: 'Waitlist',
    title: 'Be the first to see it.',
    body: `Join the waitlist for early access to the ${BRAND.name} experience.`,
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    language: 'Preferred language',
    synesthesia: 'Do you have synesthesia?',
    synesthesiaOptions: { yes: 'Yes', no: 'No', unsure: 'Not sure' },
    submit: 'Join the waitlist',
    sending: 'Joining…',
    successTitle: 'You’re on the list.',
    successBody: `We’ll write as soon as ${BRAND.name} is ready. Thank you for listening in color.`,
    error: 'Something went wrong. Please try again in a moment.',
    invalidEmail: 'Please enter a valid email address.',
    privacy: `We’ll only use your email to tell you about ${BRAND.name}. No spam, ever.`,
    honeypot: 'Leave this field empty',
  },

  thanks: {
    title: 'You’re on the list.',
    body: `We’ll write as soon as ${BRAND.name} is ready.`,
    back: 'Back to home',
  },

  notFound: {
    title: 'Lost in the silence.',
    body: 'This page doesn’t exist — but the sound goes on.',
    back: 'Back to home',
  },

  footer: {
    designedBy: `Designed & engineered by ${BRAND.author.name}:`,
    roles: 'physicist, musician, developer.',
    linkedin: 'LinkedIn',
    portfolio: 'marcusescalona.art',
    typeface: 'Typeface: Geist by Vercel (SIL Open Font License).',
    install: 'Install app',
    iosInstall: 'On iPhone or iPad: tap Share, then “Add to Home Screen”.',
    rights: 'All rights reserved.',
  },
};

export default en;
