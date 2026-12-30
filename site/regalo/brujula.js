/* Un bosque que florece contigo · brújula píxel.
   Constelación mínima de iconos arriba a la derecha, sin palabras. Tres
   columnas: hora (4), época (4) y clima (5). Aparece al acercar el cursor a la
   esquina, se desvanece sola al alejarlo o tras unos segundos de inactividad.
   Un clic elige ese estado y permite elegir otros seguidos sin salir de la
   esquina; el ciclo natural sigue desde ahí. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const W = 384;
  const H = 216;

  /* Panel y rejilla (px lógicos del bosque). La posición se adapta al
     rectángulo visible cuando el encuadre vertical recorta la escena. */
  let PX = 332;
  let PY = 6;
  /* Panel 46×74: borde de 2 px + rejilla uniforme de celdas de 14×14 lógicas
     (3 columnas × 5 filas; las dos primeras columnas usan 4 filas). Cada icono
     de 10×10 queda centrado en su celda con 2 px de aire por lado. */
  const PW = 46;
  const PH = 74;
  const CELL = 14;
  let COLS = [336, 350, 364];
  let ROWS = [10, 24, 38, 52, 66];
  let HOT_X = 308;
  let HOT_Y = 104;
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
    postal: [
      '..........',
      '...####...',
      '.########.',
      '.#..oo..#.',
      '.#.o..o.#.',
      '.#.o..o.#.',
      '.#..oo..#.',
      '.########.',
      '..........',
      '..........',
    ],
  };

  /* Elementos de la brújula, en orden de dibujo (columnas). */
  let ITEMS = [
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
  /* Acción discreta de postal en la celda libre inferior izquierda (col 0, row 4);
     se mantiene fuera de ITEMS para preservar los 13 estados del mundo. */
  let POSTAL_ITEM = { kind: 'action', key: 'postal', col: 0, row: 4, value: 'postal' };
  let hoverPostal = false;
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  let onPick = null;
  let alpha = 0;
  let want = false;
  let idle = 0;
  let lastX = -999;
  let lastY = -999;
  let hoverIdx = -1;
  let inRect = false;
  let tapOpen = false;

  function layout(view, portrait) {
    const v = view || { x: 0, y: 0, w: W, h: H };
    PX = Math.round(v.x + Math.max(6, v.w - PW - 6));
    // En vertical la isla vive arriba al centro: la brújula se aparta siempre
    // bajo ella para no quedar tapada en reposo ni expandida.
    PY = Math.round(v.y + (portrait ? 44 : 6));
    COLS = [PX + 4, PX + 18, PX + 32];
    ROWS = [PY + 4, PY + 18, PY + 32, PY + 46, PY + 60];
    HOT_X = PX - 24;
    HOT_Y = PY + PH + 26;
    ITEMS = ITEMS.map((it) => ({ ...it, cx: COLS[it.col], cy: ROWS[it.row], icon: ICONS[it.key] }));
    POSTAL_ITEM = { ...POSTAL_ITEM, cx: COLS[0], cy: ROWS[4], icon: ICONS.postal };
  }

  function init(opts) {
    const o = opts || {};
    onPick = typeof o.onPick === 'function' ? o.onPick : null;
    alpha = 0;
    want = false;
    idle = 0;
    lastX = -999;
    lastY = -999;
    hoverIdx = -1;
    hoverPostal = false;
    inRect = false;
    tapOpen = false;
    layout();
  }

  /* Cada celda lógica de 14×14 es un objetivo táctil completo y sin solapes:
     en 844×390 mide 25,3 px CSS; en 768×1024, 28 px; en 390×844, 54,7 px. */
  function itemAt(x, y) {
    const lx = x - (PX + 2);
    const ly = y - (PY + 2);
    if (lx < 0 || ly < 0) return -1;
    const col = Math.floor(lx / CELL);
    const row = Math.floor(ly / CELL);
    if (col > 2) return -1;
    if (col < 2) {
      if (row > 3) return -1;
      return col * 4 + row;
    }
    if (row > 4) return -1;
    return 8 + row;
  }
  function isPostalAt(x, y) {
    const lx = x - (PX + 2);
    const ly = y - (PY + 2);
    if (lx < 0 || ly < 0) return false;
    return Math.floor(lx / CELL) === 0 && Math.floor(ly / CELL) === 4;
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
    if (tapOpen && idle >= IDLE_HIDE) tapOpen = false;

    inRect = inside && panelAt(x, y);
    want = idle < IDLE_HIDE && (hot || tapOpen);
    if (want) alpha = clamp01(alpha + dt / 0.22);
    else alpha = clamp01(alpha - dt / 0.34);

    hoverIdx = -1;
    hoverPostal = false;
    if (inside && alpha > 0.15) {
      const idx = itemAt(x, y);
      if (idx >= 0) hoverIdx = idx;
      else if (isPostalAt(x, y)) hoverPostal = true;
    }
    void t;
    void snap;
  }

  /* Devuelve el elemento pulsado o null; consume si el clic cae en el panel.
     `pointerType` separa ratón (que ya tiene hover) de toque/lápiz: en táctil
     el primer toque en la zona caliente solo abre la brújula y la mantiene
     visible; otro toque en la zona caliente la cierra. Nunca cae al bosque por
     error. Tras elegir, el panel sigue disponible (varias elecciones seguidas)
     hasta alejarse, tocar fuera o agotar la inactividad. */
  function pointerDown(x, y, pointerType) {
    const touchLike = pointerType === 'touch' || pointerType === 'pen';
    if (touchLike && !panelAt(x, y)) {
      if (x >= HOT_X && y <= HOT_Y) {
        if (tapOpen) {
          tapOpen = false;
          return { consumed: true, item: null };
        }
        tapOpen = true;
        want = true;
        alpha = Math.max(alpha, 0.35);
        idle = 0;
        return { consumed: true, item: null };
      }
      if (tapOpen) {
        tapOpen = false;
        idle = 0;
      }
      return { consumed: false, item: null };
    }
    if (!(alpha > 0.15 || want)) return { consumed: false, item: null };
    if (!panelAt(x, y)) return { consumed: false, item: null };
    const idx = itemAt(x, y);
    if (idx >= 0) {
      if (touchLike) tapOpen = true;
      idle = 0;
      hoverIdx = -1;
      return { consumed: true, item: ITEMS[idx] };
    }
    if (isPostalAt(x, y)) {
      if (touchLike) tapOpen = true;
      idle = 0;
      hoverPostal = false;
      return { consumed: true, item: POSTAL_ITEM };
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

    // separadores de columna punteados entre celdas
    ctx.fillStyle = '#33251a';
    for (const sx of [PX + 16, PX + 30]) {
      for (let y = PY + 4; y <= PY + PH - 4; y += 3) ctx.fillRect(sx, y, 1, 1);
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
    // Acción discreta de postal (cámara pixel-art en col 0, row 4)
    if (POSTAL_ITEM && POSTAL_ITEM.icon) {
      const cx = POSTAL_ITEM.cx;
      const cy = POSTAL_ITEM.cy;
      if (hoverPostal) {
        ctx.fillStyle = '#221a10';
        ctx.fillRect(cx - 1, cy - 1, 12, 12);
        ctx.fillStyle = '#ffcf73';
        ctx.fillRect(cx - 1, cy - 1, 2, 1);
        ctx.fillRect(cx + 9, cy - 1, 2, 1);
        ctx.fillRect(cx - 1, cy + 10, 2, 1);
        ctx.fillRect(cx + 9, cy + 10, 2, 1);
      }
      const main = hoverPostal ? '#fff7e2' : '#c6b99c';
      const sec = hoverPostal ? '#ffd88a' : '#8f7f62';
      const ic = POSTAL_ITEM.icon;
      for (let r = 0; r < 10; r++) {
        const row = ic[r];
        for (let c = 0; c < 10; c++) {
          const ch = row.charAt(c);
          if (ch === '.') continue;
          ctx.fillStyle = ch === 'o' ? sec : main;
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
      idle,
      hover: hoverIdx >= 0 ? ITEMS[hoverIdx].key : hoverPostal ? 'postal' : null,
      rect: { x: PX, y: PY, w: PW, h: PH },
      items: ITEMS.map((it) => ({ kind: it.kind, key: it.key, value: it.value, x: it.cx, y: it.cy })),
      postal: { kind: POSTAL_ITEM.kind, key: POSTAL_ITEM.key, value: POSTAL_ITEM.value, x: POSTAL_ITEM.cx, y: POSTAL_ITEM.cy },
    };
  }

  /* Iconos y elementos quedan accesibles para validación en QA. */
  R.brujula = {
    init,
    layout,
    update,
    draw,
    pointerDown,
    state,
    icons: ICONS,
    get items() { return ITEMS; },
    get PX() { return PX; },
    get PY() { return PY; },
    PW,
    PH,
  };
})();
