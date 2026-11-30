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

  experience: {
    metaTitle: `Experience — ${BRAND.name}`,
    metaDescription: `See your own sound as color, in real time. Sing, play or listen — everything runs on your device.`,
    heading: 'See your sound',
    notice: {
      title: 'Before you start',
      body: 'This experience turns sound into moving light and color. If you are sensitive to flashing or moving light, please take care.',
      limits: 'Brightness is limited and there are never more than three flashes per second.',
      reducedMotion: 'Reduced motion is on: color will change softly, without ripples.',
      continue: 'Continue',
    },
    tabsLabel: 'Input mode',
    tabs: { voice: 'Your voice', play: 'Play', listen: 'Listen', colors: 'My colors' },
    toolbar: {
      capture: 'Capture',
      captured: 'Image saved',
      fullscreen: 'Full screen',
      exitFullscreen: 'Exit full screen',
      lowPower: 'Low-power mode',
      back: 'Home',
    },
    srNote: 'Detected note: {note}',
    voice: {
      title: 'Sing, hum or speak.',
      body: 'Croma listens to your microphone, finds the pitch of your voice and turns each note into its color.',
      privacy: 'Your audio is processed on this device, in real time. It is never recorded, stored or sent anywhere.',
      allow: 'Allow microphone',
      stop: 'Stop microphone',
      listening: 'Listening…',
      sensitivity: 'Sensitivity',
      level: 'Input level',
      errors: {
        denied: 'Microphone access was blocked. Allow it in your browser’s site settings and try again.',
        notfound: 'No microphone was found.',
        insecure: 'The microphone needs a secure (HTTPS) connection.',
        unsupported: 'This browser can’t access the microphone.',
        unknown: 'The microphone could not be started. Please try again.',
      },
    },
    play: {
      keyboardLabel: 'Two-octave keyboard',
      hint: 'Or use your computer keyboard: A S D F G H J K L ; for white keys, W E T Y U O P for black keys. Z / X change the octave.',
      octave: 'Octave',
      octaveDown: 'Octave down',
      octaveUp: 'Octave up',
      midiConnect: 'Connect MIDI',
      midi: {
        unsupported: 'Web MIDI isn’t available in this browser.',
        denied: 'MIDI access was blocked.',
        none: 'No MIDI controller found yet. Plug one in and it will connect.',
        connected: 'MIDI connected: {names}',
      },
    },
    listen: {
      title: 'Listen to a song in color.',
      body: 'Choose a song or recording. It plays and is analysed entirely on this device — nothing is uploaded.',
      choose: 'Choose an audio file',
      formats: 'MP3, WAV or M4A',
      drop: 'or drop it on the stage',
      play: 'Play',
      pause: 'Pause',
      progress: 'Position',
      error: 'This file could not be played. Try an MP3, WAV or M4A.',
    },
    colors: {
      title: 'Paint your own map.',
      body: 'Pick the color you see — or imagine — for each note, and compare it with mine.',
      marcus: 'Marcus',
      yours: 'You',
      noteColor: '{note}: your color',
      useOnStage: 'See with my colors',
      resetMarcus: 'Start from Marcus’s map',
      resetBlank: 'Start from blank',
      name: 'Your name (optional)',
      export: 'Export my map (JSON)',
      fingerprint: 'Create my fingerprint (PNG)',
      saved: 'Saved on this device.',
      notSaved: 'Couldn’t save on this device (private mode?). Export it to keep it.',
      fingerprintTitle: 'My synesthetic fingerprint',
      fingerprintFooter: `${BRAND.tagline.en} · ${new URL(BRAND.siteUrl).host}`,
    },
  },

  spacesPage: {
    metaTitle: `Synesthetic Spaces — ${BRAND.name}`,
    metaDescription: 'Step inside real places in 360° and see every sound as the color Marcus perceives.',
    gallery: {
      eyebrow: 'Synesthetic Spaces',
      title: 'Step inside the way I hear the world.',
      body: 'Real places in 360°. Look around: every sound appears where it happens, in the color I see it.',
      enter: 'Enter',
      preview: 'Preview scene',
      minutes: '{n} s',
    },
    pre: {
      headphones: 'Use headphones',
      headphonesBody: 'The sound is spatial: each sound comes from where it happens.',
      controlsTitle: 'Looking around',
      controls: [
        'Drag or swipe to look around; pinch or scroll to zoom.',
        'Keyboard: arrow keys to turn, + / − to zoom, Space to play or pause.',
        'On a phone, turn on Motion and move it to look around.',
        'With a VR headset, choose Enter VR.',
      ],
      noticeTitle: 'Photosensitivity',
      notice: 'This experience shows moving light and color. Brightness is limited and there are never more than three flashes per second.',
      reducedMotion: 'Reduced motion is on: fewer particles, slower light, and the gyroscope stays off unless you turn it on.',
      enter: 'Enter',
      captions: 'Captions (WebVTT)',
      back: 'All spaces',
    },
    player: {
      loading: 'Loading 360° video…',
      error: 'The video could not be loaded. Check your connection and try again.',
      play: 'Play',
      pause: 'Pause',
      progress: 'Position',
      synesthesia: 'Synesthesia',
      solo: 'Synesthesia only',
      captions: 'Captions',
      motion: 'Motion',
      vr: 'Enter VR',
      fullscreen: 'Full screen',
      exitFullscreen: 'Exit full screen',
      lowPower: 'Low-power mode',
      preview: 'Preview scene — the real recording is coming soon.',
      back: 'All spaces',
    },
    caption: {
      template: '{label} · {color} · {where}',
      noteColor: 'the color of',
      where: {
        ahead: 'ahead',
        right: 'to your right',
        left: 'to your left',
        behind: 'behind you',
        above: 'above you',
        below: 'below you',
      },
    },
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
