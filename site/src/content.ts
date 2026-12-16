/**
 * SOLAZ — fuente única de verdad.
 *
 * Todo el texto, las fechas y los ajustes que Roberto puede querer cambiar
 * viven aquí. El resto del código solo lee de este archivo.
 *
 * Para editar la carta: busca `letter.body` más abajo.
 * Para cambiar el destino del QR: busca `final.qrTarget`.
 * Para cambiar la canción: reemplaza `public/audio/so-fine.mp3` y ajusta `song`.
 */

export interface ChapterCopy {
  kicker: string;
  meta: string;
  hint: string;
  continueLabel: string;
}

export interface Content {
  readonly meta: {
    readonly title: string;
    readonly subtitle: string;
    readonly description: string;
    readonly startDate: string;
    readonly startDateLabel: string;
    readonly timezone: string;
  };
  readonly people: {
    readonly her: string;
    readonly him: string;
    readonly himFull: string;
    readonly initials: string;
  };
  readonly song: {
    readonly title: string;
    readonly artist: string;
    readonly src: string;
    readonly volume: number;
    readonly loop: boolean;
  };
  readonly intro: {
    readonly kicker: string;
    readonly title: string;
    readonly caller: string;
    readonly waitingLines: readonly string[];
    readonly answerLabel: string;
    readonly hint: string;
    readonly foot: string;
  };
  readonly title: {
    readonly kicker: string;
    readonly word: string;
    readonly subtitle: string;
    readonly bootLines: readonly string[];
    readonly enterHint: string;
  };
  readonly lake: ChapterCopy & {
    readonly line: string;
    readonly lineSecondary: string;
    readonly photo: string;
    readonly photoAlt: string;
  };
  readonly heart: ChapterCopy & {
    readonly line: string;
    readonly daysLabel: string;
    readonly daysSub: string;
    readonly daysFuture: string;
  };
  readonly sunflower: ChapterCopy & {
    readonly line1: string;
    readonly line2: string;
  };
  readonly letter: {
    readonly kicker: string;
    readonly greeting: string;
    readonly body: readonly string[];
    readonly ps: string;
    readonly signature: string;
    readonly date: string;
    readonly revealLabel: string;
    readonly continueLabel: string;
  };
  readonly final: {
    readonly kicker: string;
    readonly title: string;
    readonly caption: string;
    /**
     * 'self' usa la URL actual (recomendado: así el QR siempre apunta al
     * mismo lugar donde está publicado). También acepta una URL absoluta.
     */
    readonly qrTarget: string;
    readonly showUrl: boolean;
    readonly sign: string;
    readonly copyLabel: string;
    readonly copiedLabel: string;
    readonly replayLabel: string;
    readonly creditsLabel: string;
    readonly foot: string;
  };
  readonly credits: {
    readonly title: string;
    readonly lines: readonly string[];
    readonly closeLabel: string;
  };
  readonly easterEgg: {
    readonly word: string;
    readonly toast: string;
  };
}

export const content: Content = {
  meta: {
    title: 'SOLAZ',
    subtitle: 'para Mariana · desde el 13 · 09 · 2026',
    description: 'Hay lugares que se quedan con uno. Este es el nuestro.',
    startDate: '2026-09-13',
    startDateLabel: '13 · 09 · 2026',
    timezone: 'America/Bogota',
  },

  people: {
    her: 'Mariana',
    him: 'Roberto',
    himFull: 'Roberto Rico',
    initials: 'M & R',
  },

  song: {
    title: 'So Fine',
    artist: 'Mint Condition',
    src: 'audio/so-fine.mp3',
    volume: 0.55,
    loop: true,
  },

  intro: {
    kicker: 'LLAMADA ENTRANTE',
    title: '¿Aló?',
    caller: 'ROBERTO RICO',
    waitingLines: [
      '¿me escuchas?',
      'soy yo.',
      'contesta, mi amor.',
      'es importante.',
      'aló…',
    ],
    answerLabel: 'contestar',
    hint: 'o pulsa cualquier tecla',
    foot: 'SOLAZ · una experiencia para Mariana',
  },

  title: {
    kicker: 'PROYECTO · SOLAZ',
    word: 'SOLAZ',
    subtitle: 'para Mariana · desde el 13 · 09 · 2026',
    bootLines: [
      '> abriendo un lugar que solo existe para ti',
      '> cargando noches, agua y un girasol',
      '> reproduciendo: So Fine — Mint Condition',
      '> listo. respira.',
    ],
    enterHint: 'haz clic para entrar',
  },

  lake: {
    kicker: '01 — SOLAZ',
    meta: '13 · 09 · 2026',
    line: 'Hay lugares que se quedan con uno.\nEste es el nuestro.',
    lineSecondary: 'Aquí el tiempo se sienta a esperar contigo.',
    hint: 'mueve el cursor · el lago responde',
    continueLabel: 'continuar',
    photo: 'images/lake-night.jpg',
    photoAlt: 'El lago de noche, con las luces reflejadas en el agua.',
  },

  heart: {
    kicker: '02 — LATIDO',
    meta: 'M · R',
    line: 'Todos estos días no caben en un número.',
    daysLabel: 'días desde el 13 de septiembre',
    daysSub: 'y los que faltan.',
    daysFuture: 'cada punto es una vez que pensé en ti',
    hint: 'haz clic · el corazón late contigo',
    continueLabel: 'continuar',
  },

  sunflower: {
    kicker: '03 — GIRASOL',
    meta: 'SIEMPRE HACIA TI',
    line1: 'Los girasoles tienen una sola idea.',
    line2: 'Yo también.',
    hint: 'pasa el cursor sobre la flor',
    continueLabel: 'continuar',
  },

  letter: {
    kicker: '04 — CARTA',
    greeting: 'Mariana,',
    body: [
      'No sé bien cómo se empieza una carta que lleva meses escribiéndose sola. Quizá así: aló. Porque sé que si te llamo y digo esa palabra, del otro lado vas a sonreír antes de responder.',
      'Hay una banca frente al lago donde el tiempo se comporta distinto. No importa cuántas veces hayamos ido: siempre encontramos una razón para quedarnos un rato más, para hablar más bajito, para no movernos. Ahí, con So Fine de fondo, entendí que la felicidad no hace ruido. Se parece más a estar sentado a tu lado sin necesitar nada más.',
      'Me gusta cómo ves el mundo. Me gusta que te rías de mis chistes malos y que tengas los tuyos. Me gusta que incluso en los días grises encuentres la manera de hacer que todo pese menos. Contigo aprendí que el descanso también es una forma de amor.',
      'Este lugar que acabas de recorrer es mi manera de decirte lo que a veces no me sale con palabras. No es un regalo por una fecha. Es un lugar para volver cuando quieras, como volvemos al lago.',
    ],
    ps: 'P.D. Si algún día me pierdo, búscame donde huelan los girasoles.',
    signature: 'Tuyo, Roberto',
    date: '13 · 09 · 2026 — y todos los días después',
    revealLabel: 'mostrar todo',
    continueLabel: 'una última cosa',
  },

  final: {
    kicker: '05 — PARA TI',
    title: 'Guarda este lugar.',
    caption:
      'Escanea el código y llévalo contigo. O compártelo con quien necesite saber que cosas así todavía pasan.',
    qrTarget: 'self',
    showUrl: true,
    sign: 'SOLAZ · M & R',
    copyLabel: 'copiar link',
    copiedLabel: 'link copiado',
    replayLabel: 'volver a verlo',
    creditsLabel: 'créditos',
    foot: 'hecho a mano · con código y cariño',
  },

  credits: {
    title: 'Hecho con cariño',
    lines: [
      'Una experiencia privada, hecha a mano, sin analytics y sin prisa.',
      'Código y escenas: Roberto Rico, 2026.',
      'Fotografía del lago: Roberto Rico.',
      'Motor 3D: Three.js (licencia MIT). Código QR: qrcode (MIT).',
      'Tipografías: Instrument Serif (OFL), Departure Mono (MIT) y JetBrains Mono (OFL).',
      'Música: «So Fine» — Mint Condition. Reproducción privada, sin fines comerciales.',
    ],
    closeLabel: 'cerrar',
  },

  easterEgg: {
    word: 'aló',
    toast: 'aló. te escucho.',
  },
};
