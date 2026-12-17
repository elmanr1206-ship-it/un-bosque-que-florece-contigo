import { content } from '../content';
import { byId } from '../lib/dom';
import {
  LAKE_SPOT_IDS,
  addLakeSpot,
  setLakeCalm,
  type LakeSpotId,
} from '../story/state';
import { el, setText } from '../ui/el';
import { mountHold, type HoldControl } from '../ui/hold';
import { NightLakeScene } from '../world/nightLake';
import type { ChapterController, ChapterHost } from './types';

/** 03 · El lago de noche: cuatro destellos y luego calmar el agua. */
export function mountLakeChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('lake-canvas');
  const spotsWrap = byId('lake-spots');
  const countEl = byId('lake-count');
  const calmCard = byId('lake-calm');
  const calmText = byId('lake-calm-text');
  const holdBtn = byId<HTMLButtonElement>('lake-hold');
  const holdFill = byId('lake-hold-fill');
  const holdLabel = byId('lake-hold-label');
  const doneEl = byId('lake-calm-done');
  const nextBtn = byId<HTMLButtonElement>('lake-next');

  const spotTexts = new Map(content.lake.spots.map((spot) => [spot.id, spot]));
  const buttons = new Map<LakeSpotId, HTMLButtonElement>();

  let scene: NightLakeScene | null = null;
  let hold: HoldControl | null = null;
  let active = false;

  calmText.textContent = 'Sostén para calmar el agua.';
  holdLabel.textContent = content.lake.calmCta;
  doneEl.textContent = content.lake.calm;

  const sync = (): void => {
    if (!scene) return;
    const story = host.story();
    scene.setFound(story.lakeSpots);
    scene.setCalm(story.lakeCalm);

    const positions = scene.getSpotPositions();
    const found = new Set(story.lakeSpots);
    for (const [id, btn] of buttons) {
      const pos = positions[id];
      if (pos) {
        btn.style.left = `${(pos.x * 100).toFixed(2)}%`;
        btn.style.top = `${(pos.y * 100).toFixed(2)}%`;
      }
      btn.classList.toggle('hotspot--right', (pos?.x ?? 0) > 0.8);
      btn.classList.toggle('hotspot--left', (pos?.x ?? 1) < 0.2);
      const isFound = found.has(id);
      btn.classList.toggle('is-found', isFound);
      btn.setAttribute('aria-pressed', String(isFound));
    }

    setText(countEl, `${found.size} / ${LAKE_SPOT_IDS.length}`);
    const allFound = found.size >= LAKE_SPOT_IDS.length;
    const calm = story.lakeCalm;

    calmCard.hidden = !(allFound || calm);
    calmCard.classList.toggle('is-done', calm);
    doneEl.hidden = !calm;
    nextBtn.hidden = !calm;
    if (calm) {
      holdBtn.hidden = true;
    } else {
      holdBtn.hidden = false;
      if (!allFound) hold?.reset();
    }
  };

  const collect = (id: LakeSpotId): void => {
    const story = host.story();
    if (story.lakeSpots.includes(id)) return;
    host.commitStory(addLakeSpot(story, id));
    sync();
    const spot = spotTexts.get(id);
    if (spot) host.announce(`${spot.label}: ${spot.note}`);
  };

  for (const spot of content.lake.spots) {
    const id = spot.id as LakeSpotId;
    if (!LAKE_SPOT_IDS.includes(id)) continue;
    const btn = el('button', 'hotspot');
    btn.type = 'button';
    btn.dataset.spot = id;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `${spot.label}. ${spot.note}.`);
    const spark = el('span', 'hotspot__spark');
    spark.setAttribute('aria-hidden', 'true');
    const label = el('span', 'hotspot__label', spot.label);
    btn.append(spark, label);
    btn.addEventListener('click', () => collect(id));
    buttons.set(id, btn);
    spotsWrap.append(btn);
  }

  const ensureHold = (): void => {
    if (hold) return;
    hold = mountHold({
      button: holdBtn,
      fill: holdFill,
      durationMs: content.lake.holdMs,
      onComplete: () => {
        if (host.story().lakeCalm) return;
        host.commitStory(setLakeCalm(host.story()));
        sync();
        host.announce(content.lake.calm);
      },
    });
  };

  const onResize = (): void => {
    if (!active) return;
    requestAnimationFrame(() => {
      if (active) sync();
    });
  };
  window.addEventListener('resize', onResize, { passive: true });

  nextBtn.addEventListener('click', () => host.complete('lake'));

  return {
    enter(): void {
      active = true;
      if (!scene) {
        scene = new NightLakeScene(canvas, { reducedMotion: host.reducedMotion });
      }
      ensureHold();
      if (!host.story().lakeCalm) hold?.reset();
      scene.start();
      sync();
    },
    leave(): void {
      active = false;
      scene?.stop();
    },
    reset(): void {
      hold?.reset();
      if (scene) {
        scene.setFound([]);
        scene.setCalm(false);
      }
    },
  };
}
