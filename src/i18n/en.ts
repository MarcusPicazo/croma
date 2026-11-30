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

  aboutProject: {
    metaTitle: `About the project — ${BRAND.name}`,
    metaDescription: 'Case study: how Croma turns one synesthete’s perception into a real-time WebGL2 and Web Audio experience — concept, engineering, accessibility and privacy.',
    eyebrow: 'About the project',
    title: 'A synesthete’s map, made playable.',
    lede: `${BRAND.name} is built around one authentic source: the colors ${BRAND.author.name} sees when he hears. Everything else — the light engine, the audio analysis, the 360° spaces — exists to let anyone stand inside that perception for a moment.`,
    facts: [
      { value: '0 bytes', label: 'of your audio leave your device' },
      { value: '≤ 3', label: 'bright flashes per second, enforced in code' },
      { value: '2', label: 'WebGL contexts at most per page, for every canvas' },
      { value: '0', label: 'graphics libraries in the light engine' },
    ],
    sections: [
      {
        id: 'concept',
        eyebrow: '01 — Concept',
        title: 'An authentic map, not a metaphor.',
        body: [
          'Most “sound to color” visualizers invent a palette. Croma does the opposite: a single file holds Marcus’s own map — a color for each of the twelve notes, how octaves deepen or brighten them, and how timbre shifts them. The hero, the keyboard, the platform and the spaces all read from it, so the whole site re-colors itself when the map is refined.',
          '[Placeholder — Marcus: how you first described your colors, how you documented them for Croma, and what it means to share them. 3–4 sentences.]',
        ],
      },
      {
        id: 'engineering',
        eyebrow: '02 — Technical challenge',
        title: 'Light and sound, in real time, in a browser tab.',
        body: ['Four systems had to feel like one instrument: a light engine, live audio analysis, synthesis, and immersive 360° playback.'],
        points: [
          {
            title: 'A light engine written from scratch',
            body: 'ChromaEngine is hand-written WebGL2: a 64-slot ring buffer of “drops”, each drawn as concentric gaussian rings with per-channel radii for chromatic dispersion, crest/trough interference, additive light and soft exponential tone mapping, plus grain and dither so pure black stays black. No allocations per frame; shaders compile asynchronously; resolution adapts if frames slow down; every section canvas shares one offscreen GPU context.',
          },
          {
            title: 'Listening in real time',
            body: 'Your voice is tracked with the McLeod pitch method on the microphone stream; songs are split into octave bands whose onsets become ripples; the computer keyboard and Web MIDI play a synthesizer built on the Web Audio API — FM bell tone, envelope, filter and a reverb whose impulse response is generated in code.',
          },
          {
            title: 'Sound you can stand inside',
            body: 'Synesthetic Spaces streams 360° video onto an inverted sphere with three.js, loaded only when you enter. Ambisonic recordings are decoded to binaural audio that turns with your head, and each tagged sound appears in its color exactly where it happens, modulated live by the audio’s own energy.',
          },
          {
            title: 'Fast by design',
            body: 'Nothing below the fold costs anything at load: GPU contexts, motion libraries and three.js are created on intent. The result scored 100 in all four Lighthouse categories on mobile and desktop in our audits (see the press kit for the method).',
          },
        ],
      },
      {
        id: 'access',
        eyebrow: '03 — Accessibility & privacy',
        title: 'Made for every way of perceiving.',
        body: ['An experience about perception has to respect perception: motion sensitivity, photosensitivity, hearing and privacy were design constraints from the first commit.'],
        points: [
          { title: 'Privacy by architecture', body: 'Microphone and files are analysed in memory on your device. Nothing is recorded, stored or uploaded, and there are no analytics or tracking cookies.' },
          { title: 'Photosensitivity', body: 'A notice before every intense experience, and a guard that caps bright flashes at three per second, softening anything beyond.' },
          { title: 'Reduced motion', body: 'With reduced motion, ripples become slow color fields, particles thin out, smooth scrolling and the gyroscope switch off.' },
          { title: 'Sound for people who don’t hear it', body: 'Captions describe every sound, its color and where it is relative to your view; notes are announced to screen readers; everything works with a keyboard.' },
        ],
      },
      {
        id: 'process',
        eyebrow: '04 — Process',
        title: 'Built in phases, measured at every step.',
        body: [
          'Base and hero engine → Marcus’s colors → landing → the platform → Synesthetic Spaces → polish and audits. Each phase shipped with performance, accessibility and compatibility checks.',
          '[Placeholder — Marcus: the story of the process — a turning point, a hard decision, what you learned. 3–5 sentences.]',
        ],
      },
    ],
    credits: {
      eyebrow: '05 — Credits',
      title: 'Credits',
      rows: [
        { role: 'Concept, synesthetic map, music & sound', name: BRAND.author.name },
        { role: 'Design & engineering', name: BRAND.author.name },
        { role: 'Typeface', name: 'Geist by Vercel (SIL Open Font License)' },
      ],
      built: 'Built with Astro, React, TypeScript, WebGL2, the Web Audio API, GSAP, Lenis, three.js, pitchy and Omnitone.',
      note: '[Placeholder — Marcus: additional credits and thanks (collaborators, recordings, testers).]',
    },
    next: { title: 'Experience it', experience: 'Open the platform', spaces: 'Enter Synesthetic Spaces', press: 'Press kit' },
  },

  press: {
    metaTitle: `Press kit — ${BRAND.name}`,
    metaDescription: `Logos, high-resolution screenshots, descriptions and bio for ${BRAND.name}, a chromesthesia experience by ${BRAND.author.name}.`,
    eyebrow: 'Press kit',
    title: 'Everything you need to write about Croma.',
    lede: 'Logos, screenshots, descriptions in English and Spanish, and a short bio. Free to use for editorial coverage of the project.',
    logos: {
      title: 'Logos',
      body: 'SVG and PNG. Use the light wordmark on dark backgrounds and the dark one on light backgrounds; keep clear space around the mark.',
      items: [
        { file: 'croma-lockup-on-black.png', label: 'Lockup on black (PNG)' },
        { file: 'croma-lockup-on-white.png', label: 'Lockup on white (PNG)' },
        { file: 'croma-wordmark-light.svg', label: 'Wordmark, light (SVG)' },
        { file: 'croma-wordmark-dark.svg', label: 'Wordmark, dark (SVG)' },
        { file: 'croma-wordmark-light.png', label: 'Wordmark, light (PNG)' },
        { file: 'croma-wordmark-dark.png', label: 'Wordmark, dark (PNG)' },
        { file: 'croma-mark.svg', label: 'Mark (SVG, transparent)' },
        { file: 'croma-mark-on-black.png', label: 'Mark on black (PNG)' },
        { file: 'croma-mark-on-white.png', label: 'Mark on white (PNG)' },
      ],
    },
    screens: {
      title: 'Screenshots',
      body: 'High-resolution captures (2880 × 1620), generated from the live site.',
      items: [
        { file: '01-hero.jpg', alt: 'The hero: “Hear in color.” over ripples of colored light on black.' },
        { file: '02-synesthesia.jpg', alt: 'A large statement about chromesthesia with keywords tinted in note colors.' },
        { file: '03-keyboard.jpg', alt: 'The twelve-note color keyboard with a ripple for the note being played.' },
        { file: '04-how-it-works.jpg', alt: 'Sound to frequency to color: a sine wave turning violet.' },
        { file: '05-experience.jpg', alt: 'The platform: ripples from a melody played on the on-screen piano.' },
        { file: '06-spaces.jpg', alt: 'Synesthetic Spaces: a 360° metro platform with sounds shown as rings of color.' },
      ],
      download: 'Download',
    },
    descriptions: {
      title: 'Descriptions',
      short: 'Short (50 words)',
      long: 'Long (200 words)',
      copy: 'Copy',
      copied: 'Copied',
      words: 'words',
    },
    bio: {
      title: `About ${BRAND.author.name}`,
      body: [
        `${BRAND.author.name} is a physicist, musician, audio engineer and developer with chromesthesia: he perceives sound as color.`,
        '[Placeholder — Marcus: 2–3 sentences of bio — background, work, where you are based.]',
      ],
    },
    contact: {
      title: 'Contact',
      body: '[Placeholder — Marcus: press contact email.]',
    },
    footerLinks: { about: 'About the project', press: 'Press' },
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
    newTab: '(opens in a new tab)',
    install: 'Install app',
    iosInstall: 'On iPhone or iPad: tap Share, then “Add to Home Screen”.',
    rights: 'All rights reserved.',
  },
};

export default en;
