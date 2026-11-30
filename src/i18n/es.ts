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

  experience: {
    metaTitle: `Experiencia — ${BRAND.name}`,
    metaDescription: `Mira tu propio sonido como color, en tiempo real. Canta, toca o escucha: todo ocurre en tu dispositivo.`,
    heading: 'Mira tu sonido',
    notice: {
      title: 'Antes de empezar',
      body: 'Esta experiencia convierte el sonido en luz y color en movimiento. Si eres sensible a los destellos o a la luz en movimiento, ten precaución.',
      limits: 'El brillo está limitado y nunca hay más de tres destellos por segundo.',
      reducedMotion: 'Tienes activado reducir movimiento: el color cambiará suavemente, sin ondas.',
      continue: 'Continuar',
    },
    tabsLabel: 'Modo de entrada',
    tabs: { voice: 'Tu voz', play: 'Toca', listen: 'Escucha', colors: 'Mis colores' },
    toolbar: {
      capture: 'Capturar',
      captured: 'Imagen guardada',
      fullscreen: 'Pantalla completa',
      exitFullscreen: 'Salir de pantalla completa',
      lowPower: 'Modo de bajo consumo',
      back: 'Inicio',
    },
    srNote: 'Nota detectada: {note}',
    voice: {
      title: 'Canta, tararea o habla.',
      body: 'Croma escucha tu micrófono, encuentra la altura de tu voz y convierte cada nota en su color.',
      privacy: 'Tu audio se procesa en este dispositivo, en tiempo real. Nunca se graba, ni se guarda, ni se envía a ningún lado.',
      allow: 'Permitir micrófono',
      stop: 'Detener micrófono',
      listening: 'Escuchando…',
      sensitivity: 'Sensibilidad',
      level: 'Nivel de entrada',
      errors: {
        denied: 'Se bloqueó el acceso al micrófono. Permítelo en la configuración del sitio de tu navegador e inténtalo de nuevo.',
        notfound: 'No se encontró ningún micrófono.',
        insecure: 'El micrófono requiere una conexión segura (HTTPS).',
        unsupported: 'Este navegador no puede acceder al micrófono.',
        unknown: 'No se pudo iniciar el micrófono. Inténtalo de nuevo.',
      },
    },
    play: {
      keyboardLabel: 'Teclado de dos octavas',
      hint: 'O usa el teclado de tu computadora: A S D F G H J K L Ñ para las teclas blancas, W E T Y U O P para las negras. Z / X cambian de octava.',
      octave: 'Octava',
      octaveDown: 'Bajar una octava',
      octaveUp: 'Subir una octava',
      midiConnect: 'Conectar MIDI',
      midi: {
        unsupported: 'Web MIDI no está disponible en este navegador.',
        denied: 'Se bloqueó el acceso MIDI.',
        none: 'Aún no hay un controlador MIDI. Conecta uno y se enlazará solo.',
        connected: 'MIDI conectado: {names}',
      },
    },
    listen: {
      title: 'Escucha una canción en color.',
      body: 'Elige una canción o grabación. Se reproduce y se analiza por completo en este dispositivo: no se sube nada.',
      choose: 'Elegir un archivo de audio',
      formats: 'MP3, WAV o M4A',
      drop: 'o suéltalo sobre el escenario',
      play: 'Reproducir',
      pause: 'Pausar',
      progress: 'Posición',
      error: 'No se pudo reproducir este archivo. Prueba con un MP3, WAV o M4A.',
    },
    colors: {
      title: 'Pinta tu propio mapa.',
      body: 'Elige el color que ves —o imaginas— para cada nota y compáralo con el mío.',
      marcus: 'Marcus',
      yours: 'Tú',
      noteColor: '{note}: tu color',
      useOnStage: 'Ver con mis colores',
      resetMarcus: 'Partir del mapa de Marcus',
      resetBlank: 'Empezar en blanco',
      name: 'Tu nombre (opcional)',
      export: 'Exportar mi mapa (JSON)',
      fingerprint: 'Crear mi huella (PNG)',
      saved: 'Guardado en este dispositivo.',
      notSaved: 'No se pudo guardar en este dispositivo (¿modo privado?). Expórtalo para conservarlo.',
      fingerprintTitle: 'Mi huella sinestésica',
      fingerprintFooter: `${BRAND.tagline.es} · ${new URL(BRAND.siteUrl).host}`,
    },
  },

  spacesPage: {
    metaTitle: `Espacios sinestésicos — ${BRAND.name}`,
    metaDescription: 'Entra a lugares reales en 360° y mira cada sonido del color que percibe Marcus.',
    gallery: {
      eyebrow: 'Espacios sinestésicos',
      title: 'Entra a como yo escucho el mundo.',
      body: 'Lugares reales en 360°. Mira a tu alrededor: cada sonido aparece donde sucede, del color en que yo lo veo.',
      enter: 'Entrar',
      preview: 'Escena de prueba',
      minutes: '{n} s',
    },
    pre: {
      headphones: 'Usa audífonos',
      headphonesBody: 'El sonido es espacial: cada sonido llega desde donde ocurre.',
      controlsTitle: 'Cómo mirar',
      controls: [
        'Arrastra o desliza para mirar; pellizca o usa la rueda para acercar.',
        'Teclado: flechas para girar, + / − para acercar, Espacio para reproducir o pausar.',
        'En el celular, activa Movimiento y muévelo para mirar alrededor.',
        'Con un visor de realidad virtual, elige Entrar en RV.',
      ],
      noticeTitle: 'Fotosensibilidad',
      notice: 'Esta experiencia muestra luz y color en movimiento. El brillo está limitado y nunca hay más de tres destellos por segundo.',
      reducedMotion: 'Tienes activado reducir movimiento: menos partículas, luz más lenta y el giroscopio apagado salvo que lo actives.',
      enter: 'Entrar',
      captions: 'Subtítulos (WebVTT)',
      back: 'Todos los espacios',
    },
    player: {
      loading: 'Cargando video 360°…',
      error: 'No se pudo cargar el video. Revisa tu conexión e inténtalo de nuevo.',
      play: 'Reproducir',
      pause: 'Pausar',
      progress: 'Posición',
      synesthesia: 'Sinestesia',
      solo: 'Solo sinestesia',
      captions: 'Subtítulos',
      motion: 'Movimiento',
      vr: 'Entrar en RV',
      fullscreen: 'Pantalla completa',
      exitFullscreen: 'Salir de pantalla completa',
      lowPower: 'Modo de bajo consumo',
      preview: 'Escena de prueba — la grabación real llega pronto.',
      back: 'Todos los espacios',
    },
    caption: {
      template: '{label} · {color} · {where}',
      noteColor: 'el color de',
      where: {
        ahead: 'al frente',
        right: 'a tu derecha',
        left: 'a tu izquierda',
        behind: 'detrás de ti',
        above: 'arriba',
        below: 'abajo',
      },
    },
  },

  aboutProject: {
    metaTitle: `Sobre el proyecto — ${BRAND.name}`,
    metaDescription: 'Caso de estudio: cómo Croma convierte la percepción de un sinestésico en una experiencia en tiempo real con WebGL2 y Web Audio, accesible y privada.',
    eyebrow: 'Sobre el proyecto',
    title: 'El mapa de un sinestésico, hecho para tocarse.',
    lede: `${BRAND.name} nace de una sola fuente auténtica: los colores que ${BRAND.author.name} ve cuando escucha. Todo lo demás —el motor de luz, el análisis de audio, los espacios en 360°— existe para que cualquiera pueda habitar esa percepción por un momento.`,
    facts: [
      { value: '0 bytes', label: 'de tu audio salen de tu dispositivo' },
      { value: '≤ 3', label: 'destellos intensos por segundo, garantizado en el código' },
      { value: '2', label: 'contextos WebGL como máximo por página, para todos los lienzos' },
      { value: '0', label: 'librerías gráficas en el motor de luz' },
    ],
    sections: [
      {
        id: 'concept',
        eyebrow: '01 — Concepto',
        title: 'Un mapa auténtico, no una metáfora.',
        body: [
          'La mayoría de los visualizadores “de sonido a color” inventan una paleta. Croma hace lo contrario: un solo archivo guarda el mapa de Marcus —un color para cada una de las doce notas, cómo las octavas los oscurecen o iluminan, y cómo el timbre los modifica—. El hero, el teclado, la plataforma y los espacios leen de ahí, así que todo el sitio se recolorea cuando el mapa se afina.',
          '[Placeholder — Marcus: cómo describiste tus colores por primera vez, cómo los documentaste para Croma y qué significa compartirlos. 3–4 frases.]',
        ],
      },
      {
        id: 'engineering',
        eyebrow: '02 — Reto técnico',
        title: 'Luz y sonido, en tiempo real, en una pestaña del navegador.',
        body: ['Cuatro sistemas debían sentirse como un solo instrumento: un motor de luz, análisis de audio en vivo, síntesis y reproducción inmersiva en 360°.'],
        points: [
          {
            title: 'Un motor de luz escrito desde cero',
            body: 'ChromaEngine es WebGL2 escrito a mano: un búfer circular de 64 “gotas”, cada una dibujada como anillos gaussianos concéntricos con radios distintos por canal para la dispersión cromática, interferencia entre crestas y valles, luz aditiva y un tone mapping exponencial suave, más grano y dithering para que el negro siga siendo negro. Sin asignaciones de memoria por fotograma; los shaders compilan en segundo plano; la resolución se adapta si bajan los fps; todos los lienzos de sección comparten un solo contexto GPU fuera de pantalla.',
          },
          {
            title: 'Escuchar en tiempo real',
            body: 'Tu voz se sigue con el método de McLeod sobre el micrófono; las canciones se dividen en bandas por octava cuyos ataques se vuelven ondas; el teclado de la computadora y Web MIDI tocan un sintetizador hecho con la Web Audio API —timbre de campana FM, envolvente, filtro y una reverberación cuya respuesta al impulso se genera en código.',
          },
          {
            title: 'Sonido que puedes habitar',
            body: 'Espacios sinestésicos proyecta video 360° sobre una esfera invertida con three.js, que se carga solo al entrar. Las grabaciones ambisónicas se decodifican a audio binaural que gira con tu cabeza, y cada sonido etiquetado aparece en su color justo donde ocurre, modulado en vivo por la energía del propio audio.',
          },
          {
            title: 'Rápido por diseño',
            body: 'Nada de lo que está fuera de la vista cuesta al cargar: los contextos GPU, las librerías de movimiento y three.js se crean cuando hay intención de usarlos. El resultado obtuvo 100 en las cuatro categorías de Lighthouse en móvil y escritorio en nuestras auditorías (el método está en el kit de prensa).',
          },
        ],
      },
      {
        id: 'access',
        eyebrow: '03 — Accesibilidad y privacidad',
        title: 'Hecho para todas las formas de percibir.',
        body: ['Una experiencia sobre la percepción tiene que respetarla: la sensibilidad al movimiento, la fotosensibilidad, la audición y la privacidad fueron restricciones de diseño desde el primer commit.'],
        points: [
          { title: 'Privacidad por arquitectura', body: 'El micrófono y los archivos se analizan en memoria, en tu dispositivo. Nada se graba, se guarda ni se sube, y no hay analítica ni cookies de rastreo.' },
          { title: 'Fotosensibilidad', body: 'Un aviso antes de cada experiencia intensa y un límite de tres destellos intensos por segundo, suavizando todo lo que lo exceda.' },
          { title: 'Movimiento reducido', body: 'Con reducir movimiento, las ondas se vuelven campos de color lentos, hay menos partículas y se apagan el scroll suave y el giroscopio.' },
          { title: 'Sonido para quien no lo oye', body: 'Los subtítulos describen cada sonido, su color y dónde está respecto a tu vista; las notas se anuncian al lector de pantalla; todo funciona con teclado.' },
        ],
      },
      {
        id: 'process',
        eyebrow: '04 — Proceso',
        title: 'Construido por fases, medido en cada paso.',
        body: [
          'Base y motor del hero → los colores de Marcus → landing → la plataforma → Espacios sinestésicos → pulido y auditorías. Cada fase se entregó con pruebas de rendimiento, accesibilidad y compatibilidad.',
          '[Placeholder — Marcus: la historia del proceso — un punto de quiebre, una decisión difícil, lo que aprendiste. 3–5 frases.]',
        ],
      },
    ],
    credits: {
      eyebrow: '05 — Créditos',
      title: 'Créditos',
      rows: [
        { role: 'Concepto, mapa sinestésico, música y sonido', name: BRAND.author.name },
        { role: 'Diseño y desarrollo', name: BRAND.author.name },
        { role: 'Tipografía', name: 'Geist de Vercel (SIL Open Font License)' },
      ],
      built: 'Hecho con Astro, React, TypeScript, WebGL2, la Web Audio API, GSAP, Lenis, three.js, pitchy y Omnitone.',
      note: '[Placeholder — Marcus: créditos y agradecimientos adicionales (colaboradores, grabaciones, testers).]',
    },
    next: { title: 'Vívelo', experience: 'Abrir la plataforma', spaces: 'Entrar a Espacios sinestésicos', press: 'Kit de prensa' },
  },

  press: {
    metaTitle: `Kit de prensa — ${BRAND.name}`,
    metaDescription: `Logos, capturas en alta resolución, descripciones y bio de ${BRAND.name}, una experiencia de cromestesia de ${BRAND.author.name}.`,
    eyebrow: 'Kit de prensa',
    title: 'Todo lo que necesitas para escribir sobre Croma.',
    lede: 'Logos, capturas, descripciones en inglés y español, y una bio breve. De uso libre para cobertura editorial del proyecto.',
    logos: {
      title: 'Logos',
      body: 'SVG y PNG. Usa el logotipo claro sobre fondos oscuros y el oscuro sobre fondos claros; respeta el espacio alrededor del símbolo.',
      items: [
        { file: 'croma-lockup-on-black.png', label: 'Logo completo sobre negro (PNG)' },
        { file: 'croma-lockup-on-white.png', label: 'Logo completo sobre blanco (PNG)' },
        { file: 'croma-wordmark-light.svg', label: 'Logotipo claro (SVG)' },
        { file: 'croma-wordmark-dark.svg', label: 'Logotipo oscuro (SVG)' },
        { file: 'croma-wordmark-light.png', label: 'Logotipo claro (PNG)' },
        { file: 'croma-wordmark-dark.png', label: 'Logotipo oscuro (PNG)' },
        { file: 'croma-mark.svg', label: 'Símbolo (SVG, transparente)' },
        { file: 'croma-mark-on-black.png', label: 'Símbolo sobre negro (PNG)' },
        { file: 'croma-mark-on-white.png', label: 'Símbolo sobre blanco (PNG)' },
      ],
    },
    screens: {
      title: 'Capturas',
      body: 'Capturas en alta resolución (2880 × 1620), generadas desde el sitio en vivo.',
      items: [
        { file: '01-hero.jpg', alt: 'El hero: “Hear in color.” sobre ondas de luz de color en negro.' },
        { file: '02-synesthesia.jpg', alt: 'Una frase grande sobre la cromestesia con palabras clave teñidas con colores de notas.' },
        { file: '03-keyboard.jpg', alt: 'El teclado de color de doce notas con una onda de la nota que suena.' },
        { file: '04-how-it-works.jpg', alt: 'Sonido a frecuencia a color: una onda sinusoidal que se vuelve violeta.' },
        { file: '05-experience.jpg', alt: 'La plataforma: ondas de una melodía tocada en el piano en pantalla.' },
        { file: '06-spaces.jpg', alt: 'Espacios sinestésicos: un andén de metro en 360° con sonidos como anillos de color.' },
      ],
      download: 'Descargar',
    },
    descriptions: {
      title: 'Descripciones',
      short: 'Corta (50 palabras)',
      long: 'Larga (200 palabras)',
      copy: 'Copiar',
      copied: 'Copiado',
      words: 'palabras',
    },
    bio: {
      title: `Sobre ${BRAND.author.name}`,
      body: [
        `${BRAND.author.name} es físico, músico, ingeniero de audio y desarrollador con cromestesia: percibe el sonido como color.`,
        '[Placeholder — Marcus: 2–3 frases de bio — formación, trabajo, dónde vives.]',
      ],
    },
    contact: {
      title: 'Contacto',
      body: '[Placeholder — Marcus: correo de contacto para prensa.]',
    },
    footerLinks: { about: 'Sobre el proyecto', press: 'Prensa' },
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
    newTab: '(se abre en una pestaña nueva)',
    install: 'Instalar app',
    iosInstall: 'En iPhone o iPad: toca Compartir y luego “Agregar a inicio”.',
    rights: 'Todos los derechos reservados.',
  },
};

export default es;
