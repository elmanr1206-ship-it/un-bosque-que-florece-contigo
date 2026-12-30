/* Un bosque que florece contigo · gatito pixel-art artesanal interactivo.
   Más grande, ultra nítido (rejilla 2× sin suavizado) y lleno de vida:
   - Se sienta, parpadea, mueve orejas/cola y sigue el cursor con la mirada.
   - Camina por la pradera, se estira y se acicala la carita.
   - Se duerme hecho bolita (zZz) cuando estudias con el cronómetro.
   - Al acariciarlo ronronea con corazones; con doble clic da un saltito
     con maullido tierno («miau ♪»); cuando suena música baila al ritmo
     con notitas ♪; y cuando llegan tus mensajes corre a mirar hacia los globos. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const HOME_X = 114;
  const HOME_Y = 174;
  const MIN_X = 82;
  const MAX_X = 148;
  const MIN_Y = 166;
  const MAX_Y = 182;

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  /* Pool fijo de partículas (corazones, zZz y notas musicales ♪) */
  const PARTS = [];
  for (let i = 0; i < 10; i++) {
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
    state: 'idle', // 'idle' | 'walk' | 'sleep' | 'happy' | 'alert' | 'groom' | 'stretch' | 'meow'
    stateT: 0,
    nextAct: 5.5,
    blinkT: 2.6,
    blinking: false,
    happyT: 0,
    alertT: 0,
    meowT: 0,
    zzzT: 0,
    noteT: 0,
    petCount: 0,
    lastClickAt: 0,
    hoverPetT: 0,
    walkPhase: 0,
    ptrX: -999,
    ptrY: -999,
    ptrNear: false,
  };

  /* ---------- sonidos tiernos sintetizados (ronroneo + maullido) ---------- */
  let sfxCtx = null;
  function ensureSfx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!sfxCtx) sfxCtx = new AC();
    if (sfxCtx.state === 'suspended' && sfxCtx.resume) {
      const pr = sfxCtx.resume();
      if (pr && pr.catch) pr.catch(() => {});
    }
    return sfxCtx;
  }

  function playPurr() {
    try {
      const ctx = ensureSfx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();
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
      gain.connect(ctx.destination);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.88);
      lfo.stop(now + 0.88);
    } catch (e) {
      /* sin audio */
    }
  }

  function playMeow() {
    try {
      const ctx = ensureSfx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.34);
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1100, now);
      filt.Q.value = 1.6;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.36);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } catch (e) {
      /* sin audio */
    }
  }

  function pet(withSound) {
    cat.state = 'happy';
    cat.happyT = 2.8;
    cat.stateT = 0;
    cat.petCount++;
    spawnPart('heart', cat.x + (cat.dir > 0 ? 7 : -7), cat.y - 26, (cat.petCount % 2 ? 2.2 : -2.2), -8, 1.4);
    spawnPart('heart', cat.x + (cat.petCount % 2 ? -7 : 7), cat.y - 24, 0, -10, 1.2);
    if (withSound !== false) playPurr();
  }

  function meow(withSound) {
    cat.state = 'meow';
    cat.meowT = 1.6;
    cat.stateT = 0;
    cat.petCount++;
    spawnPart('note', cat.x + (cat.dir > 0 ? 8 : -8), cat.y - 25, cat.dir * 3, -9, 1.4);
    spawnPart('heart', cat.x, cat.y - 27, 0, -11, 1.3);
    if (withSound !== false) playMeow();
  }

  function celebrate() {
    cat.state = 'alert';
    cat.alertT = 3.2;
    cat.stateT = 0;
    cat.dir = -1;
    spawnPart('heart', cat.x - 6, cat.y - 26, -2.5, -9, 1.5);
    spawnPart('heart', cat.x + 7, cat.y - 25, 2.5, -10, 1.5);
  }

  function hitTest(px, py) {
    return Math.abs(px - cat.x) <= 13 && py >= cat.y - 21 && py <= cat.y + 4;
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
    const now = Date.now();
    if (now - cat.lastClickAt < 420) {
      cat.lastClickAt = 0;
      meow(true);
    } else {
      cat.lastClickAt = now;
      pet(true);
    }
    return true;
  }

  function update(dt, t, snap) {
    if (!dt) return;
    cat.stateT += dt;

    if (cat.ptrNear && cat.state !== 'happy' && cat.state !== 'meow') {
      cat.hoverPetT += dt;
      if (cat.hoverPetT > 0.5) {
        cat.hoverPetT = 0;
        pet(true);
      }
    }

    cat.blinkT -= dt;
    if (cat.blinkT <= 0) {
      cat.blinking = !cat.blinking;
      cat.blinkT = cat.blinking ? 0.14 : 2.5 + ((Math.sin(t * 1.7) + 1) * 1.4);
    }

    const tm = R.cronometro && typeof R.cronometro.getState === 'function' ? R.cronometro.getState() : null;
    const studying = !!(tm && tm.running);
    const islaSt = R.isla && R.isla.current && typeof R.isla.current.status === 'function' ? R.isla.current.status() : null;
    const musicOn = !!(islaSt && islaSt.playing);

    // Si suena música y el gatito está despierto, suelta notitas ♪ suavemente
    if (musicOn && cat.state !== 'sleep') {
      cat.noteT += dt;
      if (cat.noteT > 3.2) {
        cat.noteT = 0;
        spawnPart('note', cat.x + (cat.dir > 0 ? 7 : -7), cat.y - 24, cat.dir * 2.2, -7.5, 1.5);
      }
    } else {
      cat.noteT = 0;
    }

    if (cat.state === 'happy') {
      cat.happyT -= dt;
      if (cat.happyT <= 0) {
        cat.state = studying ? 'sleep' : 'idle';
        cat.stateT = 0;
      }
    } else if (cat.state === 'meow') {
      cat.meowT -= dt;
      if (cat.meowT <= 0) {
        cat.state = studying ? 'sleep' : 'idle';
        cat.stateT = 0;
      }
    } else if (cat.state === 'alert') {
      cat.alertT -= dt;
      if (cat.alertT <= 0) {
        cat.state = studying ? 'sleep' : 'idle';
        cat.stateT = 0;
      }
    } else if (cat.state === 'groom') {
      if (cat.stateT > 3.4) {
        cat.state = 'idle';
        cat.stateT = 0;
        cat.nextAct = 4.5;
      }
    } else if (cat.state === 'stretch') {
      if (cat.stateT > 2.3) {
        cat.state = 'idle';
        cat.stateT = 0;
        cat.nextAct = 4.0;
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
        cat.nextAct = 4.8 + ((Math.sin(t * 2.3) + 1) * 3.0);
      } else {
        const sp = 11;
        cat.x += (dx / dist) * sp * dt;
        cat.y += (dy / dist) * sp * dt;
        cat.dir = dx >= 0 ? 1 : -1;
        cat.walkPhase += dt * 9;
      }
    } else if (cat.state === 'sleep') {
      cat.zzzT += dt;
      if (cat.zzzT > 2.0) {
        cat.zzzT = 0;
        spawnPart('z', cat.x + (cat.dir > 0 ? 6 : -6), cat.y - 12, 1.5, -5.0, 1.8);
      }
      if (!studying && cat.stateT > 15) {
        cat.state = 'stretch';
        cat.stateT = 0;
      }
    } else {
      // idle
      if (cat.ptrX > 0 && Math.abs(cat.ptrX - cat.x) < 48 && Math.abs(cat.ptrY - cat.y) < 38) {
        cat.dir = cat.ptrX >= cat.x ? 1 : -1;
      }
      cat.nextAct -= dt;
      if (cat.nextAct <= 0) {
        const r = Math.abs(Math.sin(t * 3.17 + cat.x));
        if (r < 0.24 || (snap && snap.night > 0.7 && r < 0.52)) {
          cat.state = 'sleep';
          cat.stateT = 0;
          cat.zzzT = 0.7;
        } else if (r < 0.44) {
          cat.state = 'groom';
          cat.stateT = 0;
        } else if (r < 0.6) {
          cat.state = 'stretch';
          cat.stateT = 0;
        } else {
          // Si llueve, se acerca un poquito más al tronco/picnic
          const targetCenter = snap && snap.rain > 0.35 ? 102 : HOME_X;
          cat.tx = clamp(targetCenter + Math.sin(t * 1.9) * 24, MIN_X, MAX_X);
          cat.ty = clamp(HOME_Y + Math.cos(t * 1.3) * 6, MIN_Y, MAX_Y);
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

  /* ---------- sprites pixel-art artesanales (más grandes y ultra nítidos) ---------- */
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

  const SPR_MEOW = [
    '....OO........OO....',
    '...OPIO......OIPO...',
    '...OPIOO....OOPDO...',
    '...OFFFFOOOOOPPDO...',
    '..OFFFFFFFFPPPPPPO..',
    '..OFFFFFFFFFPPPPPO..',
    '..OFFFFFFFFFFFPFFO..',
    '.OOFFEWFFFFFEWFFFOO.',
    '..OFFEEFFFFFEEFFFO..',
    '..OFFIIFFIIFFIIFFO..',
    '...OFFFFFIIFFFFFO...',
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

  const SPR_GROOM = [
    '....OO........OO....',
    '...OPIO......OIPO...',
    '...OPIOO....OOPDO...',
    '...OFFFFOOOOOPPDO...',
    '..OFFFFFFFFPPPPPPO..',
    '..OFFFFFFFFFPPPPPO..',
    '..OFFFFFFFFFFFPFFO..',
    '.OOFFEOEFFFFEOEFFOO.',
    '..OFEFFFEFFEFFFEFO..',
    '..OFFIFFFFOHHHOFFO..',
    '...OFFFFFFOHHHOFO...',
    '....OOCCCCOOHHOO....',
    '...OFFFFFBBFFFFFO...',
    '..OFFFFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFFFO..',
    '..OPPPFHHHHHHFFSSO..',
    '..OFFFFHHHHHHFFSSO..',
    '...OFFFHHHHHHFFSO...',
    '...OHHOO....OOHHO...',
    '....OO........OO....',
  ];

  const SPR_STRETCH = [
    '....................',
    '....................',
    '....................',
    '....................',
    '.............OO..OO.',
    '....OOOO....OPIO.OIP',
    '...OPPPPOOO.OFFFFFPO',
    '..OPPPPPFFFFFFFFFFO.',
    '.OFFFFFFFFFEWFFFEWO.',
    '.OFFFFFFFFFFFIFFFFO.',
    '..OFFFFFFFCCCCCCOO..',
    '...OFFFFHHHHBBFFO...',
    '...OOHHHOOO.OOHHHO..',
    '....OOOO.....OOOO...',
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
    const cell = Math.max(1, Math.ceil(pSize));
    for (let r = 0; r < h; r++) {
      const row = grid[r];
      const py = Math.round(oy + r * pSize);
      for (let col = 0; col < w; col++) {
        const ch = row.charAt(col);
        if (ch === '.') continue;
        const color = pal[ch];
        if (!color) continue;
        const dx = flip ? (w - 1 - col) : col;
        c.fillStyle = color;
        c.fillRect(Math.round(ox + dx * pSize), py, cell, cell);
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

  function drawNote(c, x, y, s, col) {
    c.fillStyle = col;
    c.fillRect(x - s, y + s, 2 * s, 2 * s);
    c.fillRect(x, y - 3 * s, s, 4 * s);
    c.fillRect(x, y - 3 * s, 3 * s, s);
  }

  function draw(c, t, snap, sx, sy) {
    const scaleX = sx || 1;
    const scaleY = sy || 1;
    const night = snap ? snap.night || 0 : 0;
    // Tamaño mediano constante (~11.6 px lógicos) sin importar si cambia scaleX (modo ligero 1× vs 2×)
    const pSize = 0.58 * scaleX;
    const cell = Math.max(1, Math.ceil(pSize));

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

    const islaSt = R.isla && R.isla.current && typeof R.isla.current.status === 'function' ? R.isla.current.status() : null;
    const musicOn = !!(islaSt && islaSt.playing);
    const grooveBob = musicOn && cat.state === 'idle' ? Math.round(Math.abs(Math.sin(t * 4.6)) * pSize) : 0;

    // Sombra suave en el pasto
    c.fillStyle = night > 0.55 ? 'rgba(4,8,16,0.45)' : 'rgba(18,26,16,0.32)';
    c.fillRect(Math.round(cx - 8 * pSize), Math.round(cy - pSize), Math.round(16 * pSize), Math.max(2, Math.round(3 * pSize)));

    if (cat.state === 'sleep') {
      const breath = Math.sin(t * 2.2) > 0.35 ? -pSize : 0;
      drawSprite(c, SPR_SLEEP, cx - 10 * pSize, cy - 15 * pSize + breath, pSize, flip, pal);
    } else if (cat.state === 'stretch') {
      drawSprite(c, SPR_STRETCH, cx - 10 * pSize, cy - 13 * pSize, pSize, flip, pal);
    } else {
      const hop = cat.state === 'alert' || cat.state === 'meow'
        ? Math.abs(Math.sin(t * 11)) * 3 * pSize
        : 0;
      const walkBob = cat.state === 'walk' ? Math.abs(Math.sin(cat.walkPhase)) * pSize : 0;
      const ox = cx - 10 * pSize;
      const oy = cy - 19 * pSize - hop - walkBob - grooveBob;

      // Colita animada
      const wagSpeed = cat.state === 'happy' || musicOn ? 7.5 : 3.2;
      const wag = Math.sin(t * wagSpeed) * pSize;
      const tx = flip ? cx + 7 * pSize : cx - 10 * pSize;
      const ty = cy - 7 * pSize - hop;
      c.fillStyle = pal.O;
      c.fillRect(Math.round(tx - pSize), Math.round(ty - 4 * pSize), Math.round(4 * pSize), Math.round(6 * pSize));
      c.fillStyle = pal.P;
      c.fillRect(Math.round(tx), Math.round(ty - 3 * pSize), Math.round(2 * pSize), Math.round(4 * pSize));
      c.fillRect(Math.round(tx + (flip ? pSize : -pSize) + wag), Math.round(ty - 5 * pSize), Math.round(2 * pSize), Math.round(3 * pSize));

      let spr = SPR_SIT;
      if (cat.state === 'happy') spr = SPR_HAPPY;
      else if (cat.state === 'meow') spr = SPR_MEOW;
      else if (cat.state === 'groom') spr = Math.sin(t * 8) > 0 ? SPR_GROOM : SPR_HAPPY;
      else if (cat.blinking) spr = SPR_BLINK;
      drawSprite(c, spr, ox, oy, pSize, flip, pal);
    }

    // Partículas (corazones, zZz, notas ♪)
    const pPart = Math.max(1, Math.round(0.45 * scaleX));
    void cell;
    for (let i = 0; i < PARTS.length; i++) {
      const p = PARTS[i];
      if (!p.on) continue;
      const a = 1 - p.life / p.max;
      const px = Math.round(p.x * scaleX);
      const py = Math.round(p.y * scaleY);
      c.save();
      c.globalAlpha = Math.max(0.2, a);
      if (p.kind === 'heart') {
        drawHeart(c, px, py, pPart, a > 0.45 ? '#ff7c98' : '#ffd466');
      } else if (p.kind === 'note') {
        drawNote(c, px, py, pPart, '#ffd466');
      } else {
        drawMiniZ(c, px, py, pPart, night > 0.55 ? '#c4dbff' : '#fff6d8');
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
    meow,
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
