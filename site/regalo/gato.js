/* Un bosque que florece contigo · gatito pixel-art artesanal de alta nitidez.
   Se dibuja sobre la rejilla pixelada 2× (768×432) sin suavizado para lograr
   contornos súper nítidos, ojitos grandes con brillo, bigotes, collar con
   cascabel dorado, sueño acurrucado (zZz) al estudiar y ronroneo con corazones
   al acariciarlo. Pool fijo de partículas (cero allocations por frame). */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const HOME_X = 114;
  const HOME_Y = 172;
  const MIN_X = 94;
  const MAX_X = 136;
  const MIN_Y = 166;
  const MAX_Y = 179;

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  /* Pool fijo de partículas (corazones y zZz) */
  const PARTS = [];
  for (let i = 0; i < 8; i++) {
    PARTS.push({ on: false, kind: 'heart', x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1 });
  }

  function spawnPart(kind, x, y, vx, vy, max) {
    for (let i = 0; i < PARTS.length; i++) {
      const p = PARTS[i];
      if (!p.on) {
        p.on = true;
        p.kind = kind;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = 0;
        p.max = max;
        return;
      }
    }
  }

  const cat = {
    x: HOME_X,
    y: HOME_Y,
    tx: HOME_X,
    ty: HOME_Y,
    dir: 1,
    state: 'idle', // 'idle' | 'walk' | 'sleep' | 'happy' | 'alert'
    stateT: 0,
    nextAct: 6.5,
    blinkT: 2.8,
    blinking: false,
    happyT: 0,
    alertT: 0,
    zzzT: 0,
    petCount: 0,
    lastPetAt: 0,
    hoverPetT: 0,
    walkPhase: 0,
    ptrX: -999,
    ptrY: -999,
    ptrNear: false,
  };

  /* ---------- ronroneo suave sintetizado (Web Audio API) ---------- */
  let purrCtx = null;
  function playPurr() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!purrCtx) purrCtx = new AC();
      if (purrCtx.state === 'suspended' && purrCtx.resume) {
        const pr = purrCtx.resume();
        if (pr && pr.catch) pr.catch(() => {});
      }
      const now = purrCtx.currentTime;
      const osc = purrCtx.createOscillator();
      const lfo = purrCtx.createOscillator();
      const lfoGain = purrCtx.createGain();
      const gain = purrCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(52, now);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(24, now);
      lfoGain.gain.setValueAtTime(0.032, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(gain);
      gain.connect(purrCtx.destination);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.88);
      lfo.stop(now + 0.88);
    } catch (e) {
      /* sin audio: sigue visual */
    }
  }

  function pet(withSound) {
    cat.state = 'happy';
    cat.happyT = 2.6;
    cat.stateT = 0;
    cat.petCount++;
    cat.lastPetAt = Date.now();
    spawnPart('heart', cat.x + (cat.dir > 0 ? 6 : -6), cat.y - 23, (cat.petCount % 2 ? 2.2 : -2.2), -8, 1.4);
    spawnPart('heart', cat.x + (cat.petCount % 2 ? -6 : 6), cat.y - 21, 0, -10, 1.2);
    if (withSound !== false) playPurr();
  }

  function celebrate() {
    cat.state = 'alert';
    cat.alertT = 3.0;
    cat.stateT = 0;
    cat.dir = -1; // mira hacia los globos de mensaje a la izquierda
    spawnPart('heart', cat.x - 5, cat.y - 23, -2.5, -9, 1.45);
    spawnPart('heart', cat.x + 6, cat.y - 22, 2.5, -10, 1.45);
  }

  function hitTest(px, py) {
    return Math.abs(px - cat.x) <= 10 && py >= cat.y - 15 && py <= cat.y + 4;
  }

  function pointerMove(px, py) {
    cat.ptrX = px;
    cat.ptrY = py;
    const near = hitTest(px, py);
    cat.ptrNear = near;
    if (!near) cat.hoverPetT = 0;
  }

  function pointerDown(px, py) {
    if (!hitTest(px, py)) return false;
    pet(true);
    return true;
  }

  function update(dt, t, snap) {
    if (!dt) return;
    cat.stateT += dt;

    if (cat.ptrNear && cat.state !== 'happy') {
      cat.hoverPetT += dt;
      if (cat.hoverPetT > 0.45) {
        cat.hoverPetT = 0;
        pet(true);
      }
    }

    cat.blinkT -= dt;
    if (cat.blinkT <= 0) {
      cat.blinking = !cat.blinking;
      cat.blinkT = cat.blinking ? 0.14 : 2.6 + ((Math.sin(t * 1.7) + 1) * 1.4);
    }

    const tm = R.cronometro && typeof R.cronometro.getState === 'function' ? R.cronometro.getState() : null;
    const studying = !!(tm && tm.running);

    if (cat.state === 'happy') {
      cat.happyT -= dt;
      if (cat.happyT <= 0) {
        cat.state = studying ? 'sleep' : 'idle';
        cat.stateT = 0;
      }
    } else if (cat.state === 'alert') {
      cat.alertT -= dt;
      if (cat.alertT <= 0) {
        cat.state = studying ? 'sleep' : 'idle';
        cat.stateT = 0;
      }
    } else if (studying && cat.state !== 'sleep') {
      cat.state = 'sleep';
      cat.stateT = 0;
    } else if (cat.state === 'walk') {
      const dx = cat.tx - cat.x;
      const dy = cat.ty - cat.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.8) {
        cat.x = cat.tx;
        cat.y = cat.ty;
        cat.state = 'idle';
        cat.stateT = 0;
        cat.nextAct = 5.5 + ((Math.sin(t * 2.3) + 1) * 3.5);
      } else {
        const sp = 10;
        cat.x += (dx / dist) * sp * dt;
        cat.y += (dy / dist) * sp * dt;
        cat.dir = dx >= 0 ? 1 : -1;
        cat.walkPhase += dt * 9;
      }
    } else if (cat.state === 'sleep') {
      cat.zzzT += dt;
      if (cat.zzzT > 2.1) {
        cat.zzzT = 0;
        spawnPart('z', cat.x + (cat.dir > 0 ? 5 : -5), cat.y - 9, 1.5, -5.0, 1.8);
      }
      if (!studying && cat.stateT > 16) {
        cat.state = 'idle';
        cat.stateT = 0;
        cat.nextAct = 5;
      }
    } else {
      if (cat.ptrX > 0 && Math.abs(cat.ptrX - cat.x) < 42 && Math.abs(cat.ptrY - cat.y) < 34) {
        cat.dir = cat.ptrX >= cat.x ? 1 : -1;
      }
      cat.nextAct -= dt;
      if (cat.nextAct <= 0) {
        const r = Math.abs(Math.sin(t * 3.17 + cat.x));
        if (r < 0.35 || (snap && snap.night > 0.7 && r < 0.65)) {
          cat.state = 'sleep';
          cat.stateT = 0;
          cat.zzzT = 0.8;
        } else {
          cat.tx = clamp(HOME_X + Math.sin(t * 1.9) * 18, MIN_X, MAX_X);
          cat.ty = clamp(HOME_Y + Math.cos(t * 1.3) * 5, MIN_Y, MAX_Y);
          cat.state = 'walk';
          cat.stateT = 0;
        }
      }
    }

    for (let i = 0; i < PARTS.length; i++) {
      const p = PARTS[i];
      if (!p.on) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.on = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  /* ---------- sprites pixel-art artesanales (rejilla 2× nítida) ---------- */
  // Leyenda:
  // O=contorno oscuro cálido, F=crema, H=crema claro/pecho, S=sombra crema,
  // P=parche naranja, D=naranja oscuro, I=rosa oreja/nariz, E=ojo, W=brillo ojo,
  // C=collar rojo, B=cascabel dorado, .=transparente
  const SPR_SIT = [
    '....OO........OO....',
    '...OPIO......OIPO...',
    '...OPIOO....OOPDO...',
    '...OFFFFOOOOOPPDO...',
    '..OFFFFFFFFPPPPPPO..',
    '..OFFFFFFFFFPPPPPO..',
    '..OFFFFFFFFFFFPFFO..',
    '.OOFFEWFFFFFEWFFFOO.',
    '..OFFEEFFFFFEEFFFO..',
    '..OFFIFFFFIFFIFFF0..',
    '...OFFFFFFIFFFFFO...',
    '....OOCCCCCCCCOO....',
    '...OFFFFFBBFFFFFO...',
    '..OFFFFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFSSO..',
    '..OFFFFHHHHHHFFSSO..',
    '...OFFFHHHHHHFFSO...',
    '...OHHOO....OOHHO...',
    '....OO........OO....',
  ];

  const SPR_HAPPY = [
    '....OO........OO....',
    '...OPIO......OIPO...',
    '...OPIOO....OOPDO...',
    '...OFFFFOOOOOPPDO...',
    '..OFFFFFFFFPPPPPPO..',
    '..OFFFFFFFFFPPPPPO..',
    '..OFFFFFFFFFFFPFFO..',
    '.OOFFEOEFFFFEOEFFOO.',
    '..OFEFFFEFFEFFFEFO..',
    '..OFFIIFFFIFFIIFFO..',
    '...OFFFFFFFFFFFFO...',
    '....OOCCCCCCCCOO....',
    '...OFFFFFBBFFFFFO...',
    '..OFFFFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFSSO..',
    '..OFFFFHHHHHHFFSSO..',
    '...OFFFHHHHHHFFSO...',
    '...OHHOO....OOHHO...',
    '....OO........OO....',
  ];

  const SPR_BLINK = [
    '....OO........OO....',
    '...OPIO......OIPO...',
    '...OPIOO....OOPDO...',
    '...OFFFFOOOOOPPDO...',
    '..OFFFFFFFFPPPPPPO..',
    '..OFFFFFFFFFPPPPPO..',
    '..OFFFFFFFFFFFPFFO..',
    '.OOFFFFFFFFFFFFFFOO.',
    '..OFFEEFFFFFEEFFFO..',
    '..OFFIFFFFIFFIFFF0..',
    '...OFFFFFFIFFFFFO...',
    '....OOCCCCCCCCOO....',
    '...OFFFFFBBFFFFFO...',
    '..OFFFFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFSSO..',
    '..OFFFFHHHHHHFFSSO..',
    '...OFFFHHHHHHFFSO...',
    '...OHHOO....OOHHO...',
    '....OO........OO....',
  ];

  const SPR_SLEEP = [
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '...........OO...OO..',
    '....OOOOOOOPIO.OIPO.',
    '..OOPPPPFFFFFOOOFPO.',
    '.OPPPPPPFFFFFFFFFFO.',
    '.OPPPFFFFFFFFFFFFFO.',
    'OFFFFFFFFFFEEFFFEEO.',
    'OFFFFFFSSSSFFFIFIFO.',
    'OSSSSSSPPPPFFFFFFO..',
    '.OOOOOOPPPPOOOOOO...',
    '.......OOOO.........',
  ];

  function drawSprite(c, grid, ox, oy, pSize, flip, pal) {
    const h = grid.length;
    const w = grid[0].length;
    for (let r = 0; r < h; r++) {
      const row = grid[r];
      for (let col = 0; col < w; col++) {
        const ch = row.charAt(col);
        if (ch === '.') continue;
        const color = pal[ch];
        if (!color) continue;
        const dx = flip ? (w - 1 - col) : col;
        c.fillStyle = color;
        c.fillRect(ox + dx * pSize, oy + r * pSize, pSize, pSize);
      }
    }
  }

  function drawHeart(c, x, y, s, col) {
    c.fillStyle = col;
    c.fillRect(x - 2 * s, y - s, 2 * s, s);
    c.fillRect(x + s, y - s, 2 * s, s);
    c.fillRect(x - 2 * s, y, 5 * s, s);
    c.fillRect(x - s, y + s, 3 * s, s);
    c.fillRect(x, y + 2 * s, s, s);
  }

  function drawMiniZ(c, x, y, s, col) {
    c.fillStyle = col;
    c.fillRect(x, y, 3 * s, s);
    c.fillRect(x + s, y + s, s, s);
    c.fillRect(x, y + 2 * s, 3 * s, s);
  }

  function draw(c, t, snap, sx, sy) {
    const scaleX = sx || 1;
    const scaleY = sy || 1;
    const night = snap ? snap.night || 0 : 0;
    const pSize = Math.max(1, Math.round(scaleX * 0.5));

    const cx = Math.round(cat.x * scaleX);
    const cy = Math.round(cat.y * scaleY);
    const flip = cat.dir < 0;

    const pal = {
      O: night > 0.55 ? '#231c1a' : '#3d2a1e',
      0: night > 0.55 ? '#231c1a' : '#3d2a1e',
      F: night > 0.55 ? '#dfd0b8' : '#fff1d6',
      H: night > 0.55 ? '#f2e8d5' : '#fffbf0',
      S: night > 0.55 ? '#bfa98a' : '#e6cea6',
      P: night > 0.55 ? '#c4834e' : '#e89b5a',
      D: night > 0.55 ? '#965d33' : '#c27538',
      I: '#f29eb0',
      E: '#1b1720',
      W: '#ffffff',
      C: '#d6495c',
      B: '#ffd466',
    };

    // Sombra suave en la hierba
    c.fillStyle = night > 0.55 ? 'rgba(4,8,16,0.45)' : 'rgba(18,26,16,0.3)';
    c.fillRect(cx - 8 * pSize, cy - pSize, 16 * pSize, 3 * pSize);

    if (cat.state === 'sleep') {
      const breath = Math.sin(t * 2.2) > 0.35 ? -pSize : 0;
      drawSprite(c, SPR_SLEEP, cx - 10 * pSize, cy - 15 * pSize + breath, pSize, flip, pal);
    } else {
      const hop = cat.state === 'alert' ? Math.round(Math.abs(Math.sin(t * 10)) * 3 * pSize) : 0;
      const walkBob = cat.state === 'walk' ? Math.round(Math.abs(Math.sin(cat.walkPhase)) * pSize) : 0;
      const ox = cx - 10 * pSize;
      const oy = cy - 19 * pSize - hop - walkBob;

      // Colita animada detrás del cuerpo
      const wag = Math.round(Math.sin(t * (cat.state === 'happy' ? 8.5 : 3.2)) * pSize);
      const tx = flip ? cx + 7 * pSize : cx - 10 * pSize;
      const ty = cy - 7 * pSize - hop;
      c.fillStyle = pal.O;
      c.fillRect(tx - pSize, ty - 4 * pSize, 4 * pSize, 6 * pSize);
      c.fillStyle = pal.P;
      c.fillRect(tx, ty - 3 * pSize, 2 * pSize, 4 * pSize);
      c.fillRect(tx + (flip ? pSize : -pSize) + wag, ty - 5 * pSize, 2 * pSize, 3 * pSize);

      const spr = cat.state === 'happy' ? SPR_HAPPY : cat.blinking ? SPR_BLINK : SPR_SIT;
      drawSprite(c, spr, ox, oy, pSize, flip, pal);
    }

    // Partículas (corazones / zZz) bien por encima de la cabecita
    for (let i = 0; i < PARTS.length; i++) {
      const p = PARTS[i];
      if (!p.on) continue;
      const a = 1 - p.life / p.max;
      const px = Math.round(p.x * scaleX);
      const py = Math.round(p.y * scaleY);
      c.save();
      c.globalAlpha = Math.max(0.2, a);
      if (p.kind === 'heart') {
        drawHeart(c, px, py, pSize, a > 0.45 ? '#ff7c98' : '#ffd466');
      } else {
        drawMiniZ(c, px, py, pSize, night > 0.55 ? '#c4dbff' : '#fff6d8');
      }
      c.restore();
    }
  }

  R.gato = {
    update,
    draw,
    pointerMove,
    pointerDown,
    pet,
    celebrate,
    state: () => ({
      x: cat.x,
      y: cat.y,
      state: cat.state,
      petCount: cat.petCount,
      heartsActive: PARTS.filter((p) => p.on && p.kind === 'heart').length,
    }),
  };
})();
