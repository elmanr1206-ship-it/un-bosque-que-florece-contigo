(function () {
  'use strict';
  const S = window.SOLAZ;
  const scenes = (S.scenes || []).slice();
  const $ = (sel) => document.querySelector(sel);
  const params = new URLSearchParams(location.search);
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stillForced = params.get('still') === '1';
  let still = reduced || stillForced;

  const grid = $('#grid');
  const stage = $('#stage');
  const stageCanvas = $('#stage-canvas');
  const chrome = $('#chrome');
  const stageTitle = $('#stage-title');
  const stageSub = $('#stage-sub');
  const stageCount = $('#stage-count');
  const stageBack = $('#stage-back');
  const stagePrev = $('#stage-prev');
  const stageNext = $('#stage-next');
  const stageFs = $('#stage-fs');

  let previewRunners = [];
  let stageRunner = null;
  let current = -1;
  let idleTimer = 0;

  /* ---------- tarjetas ---------- */
  scenes.forEach((scene, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.dataset.id = scene.id;
    card.setAttribute('aria-label', 'Ver ' + scene.title + ' a pantalla completa');

    const view = document.createElement('div');
    view.className = 'card__view';
    const canvas = document.createElement('canvas');
    canvas.width = S.W;
    canvas.height = S.H;
    canvas.setAttribute('aria-hidden', 'true');
    const num = document.createElement('span');
    num.className = 'card__num';
    num.textContent = String(i + 1).padStart(2, '0');
    view.append(canvas, num);

    const body = document.createElement('div');
    body.className = 'card__body';
    const title = document.createElement('h2');
    title.className = 'card__title';
    title.textContent = scene.title;
    const sub = document.createElement('p');
    sub.className = 'card__sub';
    sub.textContent = scene.subtitle;
    const ref = document.createElement('p');
    ref.className = 'card__ref';
    ref.textContent = scene.ref;
    body.append(title, sub, ref);

    card.append(view, body);
    card.addEventListener('click', () => openScene(i, true));
    grid.append(card);

    const runner = S.SceneRunner(scene, canvas);
    runner.setStill(still);
    runner.setFps(8);
    previewRunners.push({ runner, canvas, card });
  });

  // animar solo las tarjetas visibles
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = previewRunners.findIndex((p) => p.card === entry.target);
          if (idx < 0) continue;
          if (entry.isIntersecting) previewRunners[idx].runner.start();
          else previewRunners[idx].runner.stop();
        }
      },
      { rootMargin: '80px' }
    );
    previewRunners.forEach((p) => io.observe(p.card));
  } else {
    previewRunners.forEach((p) => p.runner.start());
  }

  /* ---------- escenario ---------- */
  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function showChrome() {
    chrome.classList.remove('is-idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!stage.hidden) chrome.classList.add('is-idle');
    }, 3200);
  }

  function openScene(index, push) {
    if (index < 0) index = scenes.length - 1;
    if (index >= scenes.length) index = 0;
    current = index;
    const scene = scenes[current];
    stage.hidden = false;
    document.body.style.overflow = 'hidden';
    previewRunners.forEach((p) => p.runner.stop());

    if (stageRunner) stageRunner.destroy();
    stageRunner = S.SceneRunner(scene, stageCanvas);
    stageRunner.setStill(still);
    stageRunner.setFps(24);
    stageRunner.start();

    stageTitle.textContent = scene.title;
    stageSub.textContent = scene.subtitle;
    stageCount.textContent = pad(current + 1) + ' / ' + pad(scenes.length);
    if (push) {
      history.pushState({ stage: true }, '', '?v=' + encodeURIComponent(scene.id));
    } else {
      history.replaceState({ stage: false }, '', '?v=' + encodeURIComponent(scene.id));
    }
    showChrome();
  }

  function closeStage() {
    if (stage.hidden) return;
    stage.hidden = true;
    document.body.style.overflow = '';
    if (stageRunner) {
      stageRunner.destroy();
      stageRunner = null;
    }
    current = -1;
    history.replaceState(null, '', location.pathname);
    previewRunners.forEach((p) => p.runner.start());
  }

  function goBack() {
    if (history.state && history.state.stage) history.back();
    else closeStage();
  }

  function step(dir) {
    if (current < 0) return;
    openScene(current + dir, false);
  }

  stageBack.addEventListener('click', goBack);
  stagePrev.addEventListener('click', () => step(-1));
  stageNext.addEventListener('click', () => step(1));
  stageFs.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  });
  document.addEventListener('fullscreenchange', () => {
    stageFs.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
  });

  ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach((ev) => {
    window.addEventListener(ev, showChrome, { passive: true });
  });

  window.addEventListener('keydown', (e) => {
    if (/^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const idx = Number(e.key) - 1;
      if (idx < scenes.length) {
        openScene(idx, stage.hidden);
        return;
      }
    }
    if (stage.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      goBack();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'f' || e.key === 'F') {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    }
  });

  window.addEventListener('popstate', () => {
    const v = new URLSearchParams(location.search).get('v');
    const idx = scenes.findIndex((s) => s.id === v);
    if (idx >= 0) openScene(idx, false);
    else if (!stage.hidden) {
      stage.hidden = true;
      document.body.style.overflow = '';
      if (stageRunner) {
        stageRunner.destroy();
        stageRunner = null;
      }
      current = -1;
      previewRunners.forEach((p) => p.runner.start());
    }
  });

  // deep link ?v=id
  const initial = params.get('v');
  if (initial) {
    const idx = scenes.findIndex((s) => s.id === initial);
    if (idx >= 0) {
      previewRunners.forEach((p) => p.runner.stop());
      openScene(idx, false);
    }
  }

  // hook para QA / capturas
  window.__solazProps = {
    scenes: scenes.map((s) => s.id),
    open(id) {
      const i = scenes.findIndex((s) => s.id === id);
      if (i >= 0) openScene(i, true);
    },
    close: closeStage,
    setStill(v) {
      still = !!v;
      previewRunners.forEach((p) => p.runner.setStill(still));
      if (stageRunner) stageRunner.setStill(still);
    },
    setTime() {},
  };
})();
