/**
 * Botón de sostener: llena una barra mientras se mantiene pulsado (puntero o
 * teclado) y avisa al completar. Sin tiempo límite ni castigo: si se suelta
 * antes, la barra se vacía y se puede volver a intentar.
 */

export interface HoldOptions {
  readonly button: HTMLButtonElement;
  readonly fill: HTMLElement;
  readonly durationMs: number;
  readonly onProgress?: (progress: number) => void;
  readonly onComplete: () => void;
  readonly onCancel?: (progress: number) => void;
}

export interface HoldControl {
  reset(): void;
  destroy(): void;
  readonly completed: boolean;
}

export function mountHold(options: HoldOptions): HoldControl {
  const { button, fill, durationMs } = options;
  let raf = 0;
  let holding = false;
  let completed = false;
  let progress = 0;
  let startedAt = 0;

  const setFill = (value: number): void => {
    progress = value;
    fill.style.transform = `scaleX(${value})`;
    button.style.setProperty('--hold', value.toFixed(3));
    button.setAttribute('aria-valuenow', String(Math.round(value * 100)));
    options.onProgress?.(value);
  };

  const cancel = (): void => {
    if (!holding) return;
    holding = false;
    cancelAnimationFrame(raf);
    if (completed) return;
    const at = progress;
    setFill(0);
    options.onCancel?.(at);
  };

  const finish = (): void => {
    holding = false;
    completed = true;
    cancelAnimationFrame(raf);
    setFill(1);
    button.classList.add('is-done');
    options.onComplete();
  };

  const tick = (now: number): void => {
    if (!holding) return;
    const next = Math.min(1, (now - startedAt) / Math.max(1, durationMs));
    setFill(next);
    if (next >= 1) {
      finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const start = (event?: Event): void => {
    if (holding || completed) return;
    if (event && event.cancelable) event.preventDefault();
    holding = true;
    startedAt = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.button !== undefined && event.button !== 0) return;
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Algunos navegadores no permiten capturar; seguimos igual.
    }
    start(event);
  };
  const onPointerUp = (): void => cancel();
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    start(event);
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    cancel();
  };
  // Evita que un clic de teclado/lector dispare navegación tras soltar.
  const onClick = (event: MouseEvent): void => {
    event.preventDefault();
  };

  button.setAttribute('role', 'button');
  button.setAttribute('aria-valuemin', '0');
  button.setAttribute('aria-valuemax', '100');
  button.setAttribute('aria-valuenow', '0');
  button.addEventListener('pointerdown', onPointerDown);
  button.addEventListener('pointerup', onPointerUp);
  button.addEventListener('pointercancel', onPointerUp);
  button.addEventListener('lostpointercapture', onPointerUp);
  button.addEventListener('keydown', onKeyDown);
  button.addEventListener('keyup', onKeyUp);
  button.addEventListener('blur', cancel);
  button.addEventListener('click', onClick);

  return {
    reset(): void {
      holding = false;
      completed = false;
      cancelAnimationFrame(raf);
      button.classList.remove('is-done');
      setFill(0);
    },
    destroy(): void {
      holding = false;
      cancelAnimationFrame(raf);
      button.removeEventListener('pointerdown', onPointerDown);
      button.removeEventListener('pointerup', onPointerUp);
      button.removeEventListener('pointercancel', onPointerUp);
      button.removeEventListener('lostpointercapture', onPointerUp);
      button.removeEventListener('keydown', onKeyDown);
      button.removeEventListener('keyup', onKeyUp);
      button.removeEventListener('blur', cancel);
      button.removeEventListener('click', onClick);
    },
    get completed(): boolean {
      return completed;
    },
  };
}
