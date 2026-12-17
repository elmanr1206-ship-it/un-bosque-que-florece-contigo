/**
 * Contrato entre el motor de capítulos (main.ts) y cada capítulo.
 * Cada capítulo posee su DOM, su escena y su estado local; el motor solo
 * le avisa cuándo entra, cuándo sale y le presta el estado persistente.
 */

import type { AvatarConfig } from '../avatar/options';
import type { ChapterId, StoryState } from '../story/state';

export interface ChapterHost {
  readonly reducedMotion: boolean;
  story(): StoryState;
  commitStory(next: StoryState): void;
  avatar(): AvatarConfig;
  commitAvatar(next: AvatarConfig): void;
  announce(message: string): void;
  /** Marca el capítulo como hecho, desbloquea el siguiente y baja hasta él. */
  complete(chapter: ChapterId): void;
  /** Vuelve a empezar la historia (botón «Volver a ver»). */
  replay(): void;
}

export interface ChapterController {
  /** El capítulo pasa a estar visible (o vuelve a ser el actual). */
  enter(): void;
  /** El capítulo deja de ser el actual. */
  leave(): void;
  /** Vuelta a empezar (botón «Volver a ver»). */
  reset?(): void;
}
