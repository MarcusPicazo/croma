import { BRAND } from '../config/brand';
import type { Dictionary } from './types';

const es: Dictionary = {
  lang: 'es',
  ogLocale: 'es_ES',
  meta: {
    title: `${BRAND.name} — ${BRAND.tagline.es}`,
    description: BRAND.description.es,
  },
  a11y: {
    skipToContent: 'Saltar al contenido',
    home: `${BRAND.name}, inicio`,
    languageNav: 'Idioma',
  },
  lang_switch: { en: 'EN', es: 'ES', enLabel: 'English', esLabel: 'Español' },
  hero: {
    title: BRAND.tagline.es,
    subtitle: `Una experiencia de sinestesia de ${BRAND.author.name}.`,
    hintPointer: 'Mueve el cursor',
    hintTouch: 'Toca la pantalla',
  },
  sound: { label: 'Sonido', on: 'activado', off: 'apagado' },
  footer: {
    createdBy: 'Creado por',
    linkedin: 'LinkedIn',
    portfolio: 'Portafolio',
    install: 'Instalar app',
    iosInstall: 'En iPhone o iPad: toca Compartir y luego “Agregar a inicio”.',
    rights: 'Todos los derechos reservados.',
  },
};

export default es;
