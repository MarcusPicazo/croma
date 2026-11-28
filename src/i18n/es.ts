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
    mainNav: 'Principal',
  },
  nav: { experience: 'Experiencia', spaces: 'Espacios', about: 'Sobre mí', waitlist: 'Lista de espera' },
  lang_switch: { en: 'EN', es: 'ES', enLabel: 'English', esLabel: 'Español' },
  hero: {
    title: BRAND.tagline.es,
    subtitle: `Una experiencia de sinestesia de ${BRAND.author.name}.`,
    hintPointer: 'Mueve el cursor',
    hintTouch: 'Toca la pantalla',
  },
  sound: { label: 'Sonido', on: 'activado', off: 'apagado' },

  synesthesia: {
    eyebrow: '¿Qué es la sinestesia?',
    statement:
      'La sinestesia es cuando un sentido abre, en silencio, una puerta hacia otro. ' +
      'En la cromestesia, el sonido llega con [color|G]: una voz puede ser [ámbar|D], ' +
      'un acorde puede ser [violeta|A#], una sola nota puede [brillar|F#] como vidrio. ' +
      'No es una metáfora. Es, simplemente, como algunos cerebros [escuchan|C].',
    notes: [
      'Del griego syn, “juntos”, y aisthēsis, “sensación”.',
      // TODO(Marcus): verificar con fuente (p. ej. Simner, Ward, Cytowic y Eagleman) antes del lanzamiento.
      'Para las personas sinestésicas, las asociaciones son involuntarias y notablemente constantes en el tiempo.',
    ],
  },

  story: {
    eyebrow: 'Así lo veo yo',
    title: 'Cada nota que escucho tiene un color.',
    paragraphs: [
      // TODO(Marcus): reemplazar cada placeholder con tus palabras (primera persona).
      '[Placeholder — Marcus: ¿cuándo te diste cuenta de que ves el sonido como color? 2–3 frases.]',
      '[Placeholder — Marcus: ¿cómo se ve para ti una nota, un acorde o una voz? Describe un momento.]',
      '[Placeholder — Marcus: ¿por qué física, música y código, y por qué crear Croma? 2–3 frases.]',
    ],
    signature: BRAND.author.name,
    keyboard: {
      title: 'Toca mi paleta',
      hint: 'Pasa el cursor, toca o usa las flechas. Activa el sonido para oír cada color.',
      groupLabel: 'Teclado de color de doce notas',
      noteNames: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
      noteLabels: [
        'Do', 'Do sostenido', 'Re', 'Re sostenido', 'Mi', 'Fa',
        'Fa sostenido', 'Sol', 'Sol sostenido', 'La', 'La sostenido', 'Si',
      ],
    },
  },

  how: {
    eyebrow: 'Sonido → Frecuencia → Color',
    title: 'Cómo funciona',
    steps: [
      {
        kicker: '01 — Sonido',
        title: 'Escucha.',
        body: 'Tu micrófono capta el sonido mientras sucede: una voz, una guitarra, una sala.',
      },
      {
        kicker: '02 — Frecuencia',
        title: 'Analiza.',
        body: 'Croma mide la frecuencia en tiempo real y encuentra la nota que hay detrás.',
      },
      {
        kicker: '03 — Color',
        title: 'Mira.',
        body: 'Cada nota se convierte en su color, a partir de mi propia sinestesia.',
      },
    ],
    visualLabel: 'Una onda de sonido que se vuelve un tono puro y después se convierte en color.',
  },

  teaser: {
    eyebrow: 'Muy pronto',
    title: 'Canta, toca o habla, y mira tu sonido.',
    body: `La experiencia ${BRAND.name} convierte cualquier sonido a tu alrededor en color vivo, en tiempo real, directamente en tu navegador.`,
    open: 'Abrir la experiencia',
    soon: 'Próximamente',
    secondary: 'Únete a la lista',
    listening: 'Escuchando',
    mockupLabel: 'Vista previa de la experiencia Croma: una melodía convertida en ondas de color.',
  },

  spaces: {
    eyebrow: 'Espacios · 360°',
    title: 'Entra a como yo escucho el mundo.',
    body: 'Espacios inmersivos en 360° donde cada sonido a tu alrededor se convierte en luz.',
    open: 'Entrar a Espacios',
    soon: 'Próximamente',
    secondary: 'Avísame',
    posterLabel: 'Póster de Espacios: ondas de luz de color, lentas y profundas, sobre negro.',
  },

  waitlist: {
    eyebrow: 'Lista de espera',
    title: 'Sé de los primeros en verlo.',
    body: `Únete a la lista de espera para tener acceso anticipado a la experiencia ${BRAND.name}.`,
    email: 'Correo electrónico',
    emailPlaceholder: 'tu@correo.com',
    language: 'Idioma preferido',
    synesthesia: '¿Tienes sinestesia?',
    synesthesiaOptions: { yes: 'Sí', no: 'No', unsure: 'No sé' },
    submit: 'Unirme a la lista',
    sending: 'Enviando…',
    successTitle: 'Ya estás en la lista.',
    successBody: `Te escribiremos en cuanto ${BRAND.name} esté listo. Gracias por escuchar en color.`,
    error: 'Algo salió mal. Inténtalo de nuevo en un momento.',
    invalidEmail: 'Escribe un correo electrónico válido.',
    privacy: `Solo usaremos tu correo para contarte sobre ${BRAND.name}. Nada de spam.`,
    honeypot: 'Deja este campo vacío',
  },

  thanks: {
    title: 'Ya estás en la lista.',
    body: `Te escribiremos en cuanto ${BRAND.name} esté listo.`,
    back: 'Volver al inicio',
  },

  notFound: {
    title: 'Perdido en el silencio.',
    body: 'Esta página no existe, pero el sonido continúa.',
    back: 'Volver al inicio',
  },

  footer: {
    designedBy: `Diseñado y desarrollado por ${BRAND.author.name}:`,
    roles: 'físico, músico, desarrollador.',
    linkedin: 'LinkedIn',
    portfolio: 'marcusescalona.art',
    typeface: 'Tipografía: Geist de Vercel (SIL Open Font License).',
    install: 'Instalar app',
    iosInstall: 'En iPhone o iPad: toca Compartir y luego “Agregar a inicio”.',
    rights: 'Todos los derechos reservados.',
  },
};

export default es;
