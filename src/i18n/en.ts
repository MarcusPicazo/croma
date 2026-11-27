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
  },
  lang_switch: { en: 'EN', es: 'ES', enLabel: 'English', esLabel: 'Español' },
  hero: {
    title: BRAND.tagline.en,
    subtitle: `A synesthesia experience by ${BRAND.author.name}.`,
    hintPointer: 'Move your cursor',
    hintTouch: 'Touch the screen',
  },
  sound: { label: 'Sound', on: 'on', off: 'off' },
  footer: {
    createdBy: 'Created by',
    linkedin: 'LinkedIn',
    portfolio: 'Portfolio',
    install: 'Install app',
    iosInstall: 'On iPhone or iPad: tap Share, then “Add to Home Screen”.',
    rights: 'All rights reserved.',
  },
};

export default en;
