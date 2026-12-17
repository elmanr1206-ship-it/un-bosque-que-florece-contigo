import { content } from '../content';
import { byId, clamp } from '../lib/dom';
import { el, setText } from '../ui/el';
import { CoastScene } from '../world/coast';
import type { ChapterController, ChapterHost } from './types';

const COMPLETE_AT = 0.985;

/** 04 · Hilo de luz: deslizar el recorrido por la costa hasta Taganga. */
export function mountCoastChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('coast-canvas');
  const dragLayer = byId<HTMLElement>('coast-drag');
  const range = byId<HTMLInputElement>('coast-range');
  const fill = byId('coast-fill');
  const thumb = byId('coast-thumb');
  const waypointsWrap = byId('coast-waypoints');
  const nextBtn = byId<HTMLButtonElement>('coast-next');
  const track = (byId('coast-range').closest('.coast-track') as HTMLElement | null) ?? null;

  let scene: CoastScene | null = null;
  let active = false;
  let progress = 0;
  let dragging = false;
  const waypointEls: HTMLElement[] = [];

  for (const wp of content.coast.waypoints) {
    const marker = el('span', 'waypoint');
    const dot = el('span', 'waypoint__dot');
    dot.setAttribute('aria-hidden', 'true');
    marker.append(dot, el('span', 'waypoint__label', wp.label));
    marker.dataset.waypoint = wp.id;
    waypointEls.push(marker);
    waypointsWrap.append(marker);
  }

  const layoutWaypoints = (): void => {
    if (!scene) return;
    const fractions = scene.waypointFractions;
    for (let i = 0; i < waypointEls.length; i += 1) {
      const marker = waypointEls[i];
      if (!marker) continue;
      const fallback = waypointEls.length > 1 ? i / (waypointEls.length - 1) : 0;
      const frac = fractions[i] ?? fallback;
      marker.style.left = `${(clamp(frac, 0, 1) * 100).toFixed(2)}%`;
    }
  };

  const apply = (value: number): void => {
    progress = clamp(value, 0, 1);
    const rounded = Math.round(progress * 1000);
    if (range.value !== String(rounded)) range.value = String(rounded);
    fill.style.width = `${(progress * 100).toFixed(2)}%`;
    thumb.style.left = `${(progress * 100).toFixed(2)}%`;
    range.style.setProperty('--fill', `${(progress * 100).toFixed(2)}%`);
    scene?.setProgress(progress);

    if (scene) {
      const fractions = scene.waypointFractions;
      for (let i = 0; i < waypointEls.length; i += 1) {
        const marker = waypointEls[i];
        if (!marker) continue;
        const frac = fractions[i] ?? 0;
        marker.classList.toggle('is-reached', progress + 0.004 >= frac);
      }
    }

    const complete = host.story().done.coast || progress >= COMPLETE_AT;
    nextBtn.hidden = !complete;
    track?.classList.toggle('is-complete', complete);
  };

  const progressFromEvent = (event: PointerEvent): number => {
    const rect = dragLayer.getBoundingClientRect();
    if (rect.width <= 0) return progress;
    return clamp((event.clientX - rect.left) / rect.width, 0, 1);
  };

  range.addEventListener('input', () => {
    apply(Number(range.value) / 1000);
  });

  dragLayer.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragging = true;
    try {
      dragLayer.setPointerCapture(event.pointerId);
    } catch {
      // Sin captura seguimos recibiendo el movimiento mientras esté dentro.
    }
    apply(progressFromEvent(event));
  });
  dragLayer.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    apply(progressFromEvent(event));
  });
  const endDrag = (): void => {
    dragging = false;
  };
  dragLayer.addEventListener('pointerup', endDrag);
  dragLayer.addEventListener('pointercancel', endDrag);

  const onResize = (): void => {
    if (!active) return;
    requestAnimationFrame(() => {
      if (active) layoutWaypoints();
    });
  };
  window.addEventListener('resize', onResize, { passive: true });

  setText(byId('coast-start'), content.coast.startLabel);
  setText(byId('coast-end'), content.coast.endLabel);
  nextBtn.addEventListener('click', () => host.complete('coast'));

  return {
    enter(): void {
      active = true;
      if (!scene) {
        scene = new CoastScene(canvas, { reducedMotion: host.reducedMotion });
      }
      scene.start();
      layoutWaypoints();
      if (host.story().done.coast) progress = 1;
      apply(progress);
    },
    leave(): void {
      active = false;
      dragging = false;
      scene?.stop();
    },
    reset(): void {
      progress = 0;
      apply(0);
    },
  };
}
