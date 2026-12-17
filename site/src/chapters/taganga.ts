import { content } from '../content';
import { byId } from '../lib/dom';
import {
  TAGANGA_SPOT_IDS,
  addTagangaSpot,
  type TagangaSpotId,
} from '../story/state';
import { el, setText } from '../ui/el';
import { TagangaScene } from '../world/taganga';
import type { ChapterController, ChapterHost } from './types';

/** 05 · Taganga: malecón, playa y cerros; tres rincones que despiertan la bahía. */
export function mountTagangaChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('taganga-canvas');
  const spotsWrap = byId('taganga-spots');
  const countEl = byId('taganga-count');
  const nextBtn = byId<HTMLButtonElement>('taganga-next');

  const spotTexts = new Map(content.taganga.spots.map((spot) => [spot.id, spot]));
  const buttons = new Map<TagangaSpotId, HTMLButtonElement>();

  let scene: TagangaScene | null = null;
  let active = false;

  const sync = (): void => {
    if (!scene) return;
    const story = host.story();
    scene.setAvatar(host.avatar());
    scene.setVisited(story.tagangaSpots);

    const positions = scene.getSpotPositions();
    let visited = 0;
    for (const [id, btn] of buttons) {
      const pos = positions[id];
      if (pos) {
        btn.style.left = `${(pos.x * 100).toFixed(2)}%`;
        btn.style.top = `${(pos.y * 100).toFixed(2)}%`;
      }
      btn.classList.toggle('hotspot--right', (pos?.x ?? 0) > 0.8);
      btn.classList.toggle('hotspot--left', (pos?.x ?? 1) < 0.2);
      const isVisited = story.tagangaSpots[id] === true;
      if (isVisited) visited += 1;
      btn.classList.toggle('is-found', isVisited);
      btn.setAttribute('aria-pressed', String(isVisited));
    }

    setText(countEl, `${visited} / ${TAGANGA_SPOT_IDS.length}`);
    nextBtn.hidden = visited < TAGANGA_SPOT_IDS.length;
  };

  for (const spot of content.taganga.spots) {
    const id = spot.id as TagangaSpotId;
    if (!TAGANGA_SPOT_IDS.includes(id)) continue;
    const btn = el('button', 'hotspot hotspot--warm');
    btn.type = 'button';
    btn.dataset.spot = id;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `${spot.label}. ${spot.note}.`);
    const spark = el('span', 'hotspot__spark');
    spark.setAttribute('aria-hidden', 'true');
    const label = el('span', 'hotspot__label', spot.label);
    btn.append(spark, label);
    btn.addEventListener('click', () => {
      const story = host.story();
      if (story.tagangaSpots[id]) return;
      host.commitStory(addTagangaSpot(story, id));
      sync();
      const text = spotTexts.get(id);
      if (text) host.announce(`${text.label}: ${text.note}`);
    });
    buttons.set(id, btn);
    spotsWrap.append(btn);
  }

  const onResize = (): void => {
    if (!active) return;
    requestAnimationFrame(() => {
      if (active) sync();
    });
  };
  window.addEventListener('resize', onResize, { passive: true });

  nextBtn.addEventListener('click', () => host.complete('taganga'));

  return {
    enter(): void {
      active = true;
      if (!scene) {
        scene = new TagangaScene(canvas, { reducedMotion: host.reducedMotion });
      }
      scene.start();
      sync();
    },
    leave(): void {
      active = false;
      scene?.stop();
    },
  };
}
