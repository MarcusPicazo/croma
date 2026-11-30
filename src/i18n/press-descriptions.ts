/**
 * Press descriptions (both languages are shown on /press and reused in
 * docs/SUBMISSIONS.md). Target lengths: short = 50 words, long = 200 words —
 * checked by `npm run audit:seo` (scripts/audit/seo.mjs).
 * TODO(Marcus): review the wording; everything stated here is true of the build today.
 */
export const PRESS_DESCRIPTIONS = {
  en: {
    short:
      'Croma is an interactive web experience by physicist, musician and developer Marcus Escalona, who has chromesthesia: he sees sound as color. Visitors move a cursor, sing, play or step inside 360° places and watch every sound turn into light, in real time, in the browser, mapped from Marcus’s own perception.',
    long:
      'Croma is an interactive web experience about chromesthesia, the form of synesthesia in which sound is perceived as color. It is created by Marcus Escalona, a physicist, musician, audio engineer and developer who sees sound this way, and every color in it comes directly from his personal map of notes, octaves and timbres. ' +
      'On the landing page, moving the cursor plays a pentatonic scale and draws ripples of colored light. The platform lets anyone experience the same translation with their own sound: singing into the microphone, playing an on-screen or MIDI keyboard, or listening to a song, with pitch detection and spectral analysis running live. Visitors can also paint their own color map and compare it with Marcus’s. ' +
      'Synesthetic Spaces places the viewer inside real locations in 360°, with spatial audio that follows the head and each sound shown in its color exactly where it happens. ' +
      'Everything runs on a custom WebGL2 light engine and the Web Audio API. Audio is processed entirely on the device and never uploaded. The experience respects reduced motion, limits flashes for photosensitive visitors, captions every sound with its color and direction, and works in English and Spanish as a web app you can install.',
  },
  es: {
    short:
      'Croma es una experiencia web interactiva de Marcus Escalona, físico, músico y desarrollador con cromestesia: ve el sonido como color. Quien la visita mueve el cursor, canta, toca o entra a lugares en 360° y mira cada sonido volverse luz, en tiempo real, con los colores que Marcus mismo percibe.',
    long:
      'Croma es una experiencia web interactiva sobre la cromestesia, la forma de sinestesia en la que el sonido se percibe como color. La crea Marcus Escalona, físico, músico, ingeniero de audio y desarrollador que percibe el sonido así, y cada uno de sus colores proviene de su mapa personal de notas, octavas y timbres. ' +
      'En la página de inicio, mover el cursor toca una escala pentatónica y dibuja ondas de luz de color. La plataforma permite vivir la misma traducción con tu propio sonido: cantando al micrófono, tocando un teclado en pantalla o MIDI, o escuchando una canción, con detección de tono y análisis espectral en vivo. También puedes pintar tu propio mapa de colores y compararlo con el de Marcus. ' +
      'Espacios sinestésicos te sitúa dentro de lugares reales en 360°, con audio espacial y cada sonido mostrado en su color justo donde ocurre. ' +
      'Todo funciona sobre un motor de luz WebGL2 propio y la Web Audio API. El audio se procesa por completo en el dispositivo y nunca se sube. La experiencia respeta la reducción de movimiento, limita los destellos, subtitula cada sonido con su color y su dirección, y funciona en inglés y español como app web instalable.',
  },
} as const;

export const wordCount = (s: string) => s.trim().split(/\s+/).length;
