/* Un bosque que florece contigo · brújula píxel.
   Constelación mínima de iconos arriba a la derecha, sin palabras. Tres
   columnas: hora (4), época (4) y clima (5). Aparece al acercar el cursor a la
   esquina, se desvanece sola al alejarlo o tras unos segundos de inactividad.
   Un clic elige ese estado; el ciclo natural sigue desde ahí. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const W = 384;

  /* Panel y rejilla (px lógicos del bosque). */
  const PX = 334;
  const PY = 6;
  const PW = 44;
  const PH = 66;
  const COLS = [338, 351, 364];
  const ROWS = [10, 22, 34, 46, 58];
  const HOT_X = 310;
  const HOT_Y = 98;
  const IDLE_HIDE = 4.2;

  /* ---------- iconos 10×10: # principal, o secundario, . vacío ---------- */
  const ICONS = {
    amanecer: [
      '....#.....',
      '.#..#..#..',
      '..#.#.#...',
      '...ooo....',
      '..oooo....',
      '.oooooo...',
      '##########',
      '..........',
      '..#..#.#..',
      '..........',
    ],
    tarde: [
      '....#.....',
      '.#..#..#..',
      '..#ooo#...',
      '...ooo....',
      '.#ooooo#..',
      '..ooooo...',
      '.#ooooo#..',
      '...ooo....',
      '..#ooo#...',
      '.#..#..#..',
    ],
    atardecer: [
      '....#.....',
      '.#..#..#..',
      '..#ooo#...',
      '...ooo....',
      '..ooooo...',
      '.ooooooo..',
      '##########',
      '..........',
      '..#..#.#..',
      '..........',
    ],
    noche: [
      '...oooo...',
      '..ooo.....',
      '.ooo....#.',
      '.ooo......',
      '.ooo......',
      '.ooo......',
      '.ooo......',
      '.ooo....#.',
      '..ooo.....',
      '...oooo...',
    ],
    seca: [
      '....#.....',
      '.#..#..#..',
      '..#.#.#...',
      '...ooo....',
      '..ooooo...',
      '..ooooo...',
      '...ooo....',
      '.#..#..#..',
      '##########',
      '.#.#..#.#.',
    ],
    brisa: [
      '.....ooo..',
      '...oooooo.',
      '..ooooooo.',
      '.oooooo...',
      '.ooooo..#.',
      '..ooo..#..',
      '...o..#...',
      '.....#....',
      '.##.......',
      '..........',
    ],
    lluvia: [
      '...oooo...',
      '..oooooo..',
      '.oooooooo.',
      '.oooooooo.',
      '..oooooo..',
      '..........',
      '..#..#.#..',
      '..#..#.#..',
      '....#..#..',
      '..........',
    ],
    remanso: [
      '.....#....',
      '.#..#..#..',
      '..#ooo#...',
      '...ooo....',
      '....o.....',
      '..oooooo..',
      '.oooooooo.',
      '.oooooooo.',
      '..oooooo..',
      '..........',
    ],
    despejado: [
      '....##....',
      '.#..##..#.',
      '..######..',
      '..######..',
      '#.######.#',
      '#.######.#',
      '..######..',
      '..######..',
      '.#..##..#.',
      '....##....',
    ],
    llovizna: [
      '...oooo...',
      '..oooooo..',
      '.oooooooo.',
      '.oooooooo.',
      '..oooooo..',
      '..........',
      '..#..#.#..',
      '..........',
      '..#..#.#..',
      '..........',
    ],
    aguacero: [
      '...oooo...',
      '..oooooo..',
      '.oooooooo.',
      '.oooooooo.',
      '..oooooo..',
      '..........',
      '.##.##.##.',
      '.##.##.##.',
      '..#..#.#..',
      '..........',
    ],
    niebla: [
      '..........',
      '.########.',
      '..........',
      '..#######.',
      '..........',
      '.#########',
      '..........',
      '..######..',
      '..........',
      '...####...',
    ],
    rafaga: [
      '..........',
      '.######...',
      '......##..',
      '..#####...',
      '..........',
      '.########.',
      '.......##.',
      '......##..',
      '..####....',
      '..........',
    ],
  };

  /* Elementos de la brújula, en orden de dibujo (columnas). */
  const ITEMS = [
    { kind: 'hour', key: 'amanecer', col: 0, row: 0, value: 6.5 },
    { kind: 'hour', key: 'tarde', col: 0, row: 1, value: 14.5 },
    { kind: 'hour', key: 'atardecer', col: 0, row: 2, value: 18.5 },
    { kind: 'hour', key: 'noche', col: 0, row: 3, value: 22.5 },
    { kind: 'epoch', key: 'seca', col: 1, row: 0, value: 'seca' },
    { kind: 'epoch', key: 'brisa', col: 1, row: 1, value: 'brisa' },
    { kind: 'epoch', key: 'lluvia', col: 1, row: 2, value: 'lluvia' },
    { kind: 'epoch', key: 'remanso', col: 1, row: 3, value: 'remanso' },
    { kind: 'weather', key: 'despejado', col: 2, row: 0, value: 'despejado' },
    { kind: 'weather', key: 'llovizna', col: 2, row: 1, value: 'llovizna' },
    { kind: 'weather', key: 'aguacero', col: 2, row: 2, value: 'aguacero' },
    { kind: 'weather', key: 'niebla', col: 2, row: 3, value: 'niebla' },
    { kind: 'weather', key: 'rafaga', col: 2, row: 4, value: 'rafaga' },
  ];
  for (const it of ITEMS) {
    it.cx = COLS[it.col];
    it.cy = ROWS[it.row];
    it.icon = ICONS[it.key];
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  let onPick = null;
  let alpha = 0;
  let want = false;
  let suppress = false;
  let idle = 0;
  let lastX = -999;
  let lastY = -999;
  let hoverIdx = -1;
  let inRect = false;

  function init(opts) {
    const o = opts || {};
    onPick = typeof o.onPick === 'function' ? o.onPick : null;
    alpha = 0;
    want = false;
    suppress = false;
    idle = 0;
    lastX = -999;
    lastY = -999;
    hoverIdx = -1;
    inRect = false;
  }

  function itemAt(x, y) {
    for (let i = 0; i < ITEMS.length; i++) {
      const it = ITEMS[i];
      if (x >= it.cx - 2 && x <= it.cx + 11 && y >= it.cy - 2 && y <= it.cy + 11) return i;
    }
    return -1;
  }
  function panelAt(x, y) {
    return x >= PX - 1 && x <= PX + PW + 1 && y >= PY - 1 && y <= PY + PH + 1;
  }
  function active(it, snap) {
    if (!snap) return false;
    if (it.kind === 'hour') return snap.dayPart === it.key;
    if (it.kind === 'epoch') return snap.epoch === it.key;
    return snap.weather === it.key;
  }

  /* Actualiza visibilidad y hover. Devuelve true si el cursor está sobre el panel. */
  function update(dt, t, snap, x, y, inside) {
    const moved = Math.abs(x - lastX) > 0.01 || Math.abs(y - lastY) > 0.01;
    lastX = x;
    lastY = y;
    if (!inside || !moved) idle += dt;
    else idle = 0;

    const hot = inside && x >= HOT_X && y <= HOT_Y;
    if (inside && moved && !hot) suppress = false;

    inRect = inside && panelAt(x, y);
    want = hot && !suppress && idle < IDLE_HIDE;
    if (want) alpha = clamp01(alpha + dt / 0.22);
    else alpha = clamp01(alpha - dt / 0.34);

    hoverIdx = -1;
    if (inside && alpha > 0.15) {
      const idx = itemAt(x, y);
      if (idx >= 0) hoverIdx = idx;
    }
    void t;
    void snap;
  }

  /* Devuelve el elemento pulsado o null; consume si el clic cae en el panel. */
  function pointerDown(x, y) {
    if (!(alpha > 0.15 || want)) return { consumed: false, item: null };
    if (!panelAt(x, y)) return { consumed: false, item: null };
    const idx = itemAt(x, y);
    if (idx >= 0) {
      suppress = true;
      idle = 0;
      hoverIdx = -1;
      return { consumed: true, item: ITEMS[idx] };
    }
    return { consumed: true, item: null };
  }

  /* ---------- dibujo ---------- */
  function cutPanel(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    for (let r = 0; r < h; r++) {
      const cut = r < 2 ? 2 - r : r >= h - 2 ? r - (h - 3) : 0;
      ctx.fillRect(x + cut, y + r, w - cut * 2, 1);
    }
  }

  function draw(ctx, snap) {
    if (alpha < 0.02) return;
    const a = Math.min(1, Math.ceil(alpha * 4) / 4);
    ctx.globalAlpha = a;

    // sombra dura y marco de corteza
    cutPanel(ctx, PX + 2, PY + 2, PW, PH, '#04060a');
    cutPanel(ctx, PX, PY, PW, PH, '#4a3420');
    cutPanel(ctx, PX + 1, PY + 1, PW - 2, PH - 2, '#2b1f14');
    cutPanel(ctx, PX + 2, PY + 2, PW - 4, PH - 4, '#140f0a');
    // luz superior e interior
    ctx.fillStyle = '#5c4226';
    ctx.fillRect(PX + 3, PY + 1, PW - 6, 1);
    ctx.fillStyle = '#0a0705';
    ctx.fillRect(PX + 3, PY + PH - 2, PW - 6, 1);

    // separadores de columna punteados
    ctx.fillStyle = '#33251a';
    for (const sx of [349, 362]) {
      for (let y = 10; y <= 62; y += 3) ctx.fillRect(sx, y, 1, 1);
    }

    for (let i = 0; i < ITEMS.length; i++) {
      const it = ITEMS[i];
      const cx = it.cx;
      const cy = it.cy;
      const isActive = active(it, snap);
      const isHover = i === hoverIdx;

      if (isActive) {
        ctx.fillStyle = '#30220f';
        ctx.fillRect(cx - 1, cy - 1, 12, 12);
        ctx.fillStyle = '#8a6632';
        ctx.fillRect(cx - 1, cy - 1, 12, 1);
        ctx.fillRect(cx - 1, cy + 10, 12, 1);
        ctx.fillRect(cx - 1, cy - 1, 1, 12);
        ctx.fillRect(cx + 10, cy - 1, 1, 12);
        ctx.fillStyle = '#ffcf73';
        ctx.fillRect(cx - 1, cy - 1, 1, 1);
        ctx.fillRect(cx + 10, cy - 1, 1, 1);
        ctx.fillRect(cx - 1, cy + 10, 1, 1);
        ctx.fillRect(cx + 10, cy + 10, 1, 1);
      } else if (isHover) {
        ctx.fillStyle = '#221a10';
        ctx.fillRect(cx - 1, cy - 1, 12, 12);
        ctx.fillStyle = '#b9a67f';
        ctx.fillRect(cx - 1, cy - 1, 2, 1);
        ctx.fillRect(cx + 9, cy - 1, 2, 1);
        ctx.fillRect(cx - 1, cy + 10, 2, 1);
        ctx.fillRect(cx + 9, cy + 10, 2, 1);
      }

      const main = isActive ? '#ffd27a' : isHover ? '#fff7e2' : '#d9cdb2';
      const sec = isActive ? '#fff3cf' : isHover ? '#ffd88a' : '#a39272';
      const ic = it.icon;
      for (let r = 0; r < 10; r++) {
        const row = ic[r];
        for (let c = 0; c < 10; c++) {
          const ch = row.charAt(c);
          if (ch === '.') continue;
          ctx.fillStyle = ch === 'o' ? sec : ch === '#' ? main : sec;
          ctx.fillRect(cx + c, cy + r, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function state() {
    return {
      alpha,
      want,
      suppress,
      idle,
      hover: hoverIdx >= 0 ? ITEMS[hoverIdx].key : null,
      rect: { x: PX, y: PY, w: PW, h: PH },
      items: ITEMS.map((it) => ({ kind: it.kind, key: it.key, value: it.value, x: it.cx, y: it.cy })),
    };
  }

  /* Iconos (para validación de longitudes en QA). */
  const icons = ICONS;
  const items = ITEMS;

  R.brujula = { init, update, draw, pointerDown, state, icons, items, PX, PY, PW, PH };
})();
