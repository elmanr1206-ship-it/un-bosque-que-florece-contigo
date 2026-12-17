/**
 * SOLAZ — dos orillas. Fuente única de verdad.
 *
 * Casi todo es imagen; aquí solo viven los textos mínimos, los ids que
 * comparten las escenas y la configuración de la playlist y del QR futuro.
 */

import type { PlaylistTrack } from './lib/playlist';

export interface SpotText {
  readonly id: string;
  readonly label: string;
  readonly note: string;
}

export interface Content {
  readonly meta: {
    readonly title: string;
    readonly subtitle: string;
    readonly her: string;
    readonly description: string;
  };
  readonly intro: {
    readonly autoAnswerMs: number;
    readonly prompt: string;
    readonly skip: string;
  };
  readonly avatar: {
    readonly title: string;
    readonly hint: string;
    readonly random: string;
    readonly done: string;
  };
  readonly lake: {
    readonly title: string;
    readonly hint: string;
    readonly holdMs: number;
    readonly calm: string;
    readonly calmCta: string;
    readonly spots: readonly SpotText[];
  };
  readonly coast: {
    readonly title: string;
    readonly hint: string;
    readonly startLabel: string;
    readonly endLabel: string;
    readonly waypoints: readonly { readonly id: string; readonly label: string }[];
  };
  readonly taganga: {
    readonly title: string;
    readonly hint: string;
    readonly spots: readonly SpotText[];
  };
  readonly shells: {
    readonly title: string;
    readonly hint: string;
    readonly jarSize: number;
    readonly common: number;
    readonly special: number;
    readonly goldenOptional: boolean;
    readonly goldenHint: string;
  };
  readonly bracelet: {
    readonly title: string;
    readonly hint: string;
    readonly size: number;
    readonly threads: number;
    readonly charms: number;
    readonly cta: string;
    readonly thread: string;
    readonly charm: string;
  };
  readonly obby: {
    readonly title: string;
    readonly jump: string;
    readonly take: string;
  };
  readonly sunset: {
    readonly title: string;
    readonly holdMs: number;
    readonly hold: string;
    readonly views: readonly { readonly id: string; readonly label: string; readonly line: string }[];
  };
  readonly closing: {
    readonly title: string;
    readonly line: string;
  };
  readonly playlist: {
    readonly title: string;
    readonly hint: string;
    readonly upcomingSlots: number;
    readonly upcomingLabel: string;
    readonly tracks: readonly PlaylistTrack[];
  };
  readonly qr: {
    readonly url: string;
    readonly label: string;
    readonly pending: string;
  };
  readonly ui: {
    readonly play: string;
    readonly pause: string;
    readonly mute: string;
    readonly unmute: string;
    readonly next: string;
    readonly prev: string;
    readonly replay: string;
    readonly continue: string;
  };
}

export const content: Content = {
  meta: {
    title: 'SOLAZ',
    subtitle: 'dos orillas',
    her: 'Mariana',
    description: 'Un lago y una bahía.',
  },

  intro: {
    autoAnswerMs: 6800,
    prompt: 'Una llamada que se contesta sola.',
    skip: 'Entrar',
  },

  avatar: {
    title: 'Mariana',
    hint: 'Elige pelo, ropa y detalle.',
    random: 'Al azar',
    done: 'Listo',
  },

  lake: {
    title: 'El lago de noche',
    hint: 'Toca los destellos.',
    holdMs: 1800,
    calm: 'El agua está en calma.',
    calmCta: 'Calmar el agua',
    spots: [
      { id: 'casita', label: 'Casita azul', note: 'Sobre el agua' },
      { id: 'puente', label: 'Puente', note: 'Luces quietas' },
      { id: 'fuente', label: 'Fuente', note: 'Agua que canta' },
      { id: 'arbol', label: 'Árbol grande', note: 'Sombra y brisa' },
    ],
  },

  coast: {
    title: 'Hilo de luz',
    hint: 'Desliza y sigue la costa.',
    startLabel: 'Lago',
    endLabel: 'Taganga',
    waypoints: [
      { id: 'campus', label: 'Campus' },
      { id: 'centro', label: 'Centro' },
      { id: 'puerto', label: 'Puerto' },
      { id: 'bahia', label: 'Bahía' },
    ],
  },

  taganga: {
    title: 'Taganga',
    hint: 'Tres rincones.',
    spots: [
      { id: 'malecon', label: 'Malecón', note: 'Lanchas de colores' },
      { id: 'playa', label: 'Playa', note: 'Arena tibia' },
      { id: 'cerros', label: 'Cerros', note: 'Viento seco' },
    ],
  },

  shells: {
    title: 'Conchas',
    hint: 'Toca las conchas para el frasco.',
    jarSize: 12,
    common: 9,
    special: 3,
    goldenOptional: true,
    goldenHint: 'Tres saltos entre rocas.',
  },

  bracelet: {
    title: 'Pulsera',
    hint: 'Cinco conchas, hilo y dije.',
    size: 5,
    threads: 5,
    charms: 4,
    cta: 'Anudar pulsera',
    thread: 'Hilo',
    charm: 'Dije',
  },

  obby: {
    title: 'La concha dorada',
    jump: 'Saltar',
    take: 'Tomar',
  },

  sunset: {
    title: 'Atardecer',
    holdMs: 2600,
    hold: 'Sostener la mirada',
    views: [
      { id: 'mirador', label: 'Mirador', line: 'Todo el azul se vuelve naranja.' },
      { id: 'playa', label: 'Playa', line: 'La arena guarda la luz.' },
      { id: 'malecon', label: 'Malecón', line: 'Las lanchas se mecen.' },
    ],
  },

  closing: {
    title: 'Dos orillas',
    line: 'Una misma luz.',
  },

  playlist: {
    title: 'Música',
    hint: 'Suena solo si lo pides.',
    upcomingSlots: 3,
    upcomingLabel: 'Próxima canción',
    tracks: [
      {
        id: 'so-fine',
        title: 'So Fine',
        artist: 'Mint Condition',
        src: 'audio/so-fine.mp3',
        available: true,
        mood: 'night',
      },
    ],
  },

  qr: {
    url: '',
    label: 'Cápsula del tiempo',
    pending: 'Muy pronto',
  },

  ui: {
    play: 'Reproducir',
    pause: 'Pausar',
    mute: 'Silenciar',
    unmute: 'Activar sonido',
    next: 'Siguiente',
    prev: 'Anterior',
    replay: 'Volver a ver',
    continue: 'Seguir',
  },
};
