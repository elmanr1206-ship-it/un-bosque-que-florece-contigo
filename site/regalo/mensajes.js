/* Un bosque que florece contigo · presencia al celular y globos de mensaje en vivo.
   Usa ntfy.sh (gratuito, sin servidor, app oficial en Android e iOS):
   1) Al entrar Mariana a la página, envía un aviso silencioso a tu tema de
      presencia para que te llegue notificación push al celular.
   2) Escucha en tiempo real (SSE) tu tema de mensajes: cada mensaje aparece
      como un globo blanco con letras negras a la izquierda; si mandas otro,
      los anteriores bajan suavemente. Mariana puede darle ♥ y te avisa al cel. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const DEFAULT_CONFIG = {
    server: 'https://ntfy.sh',
    presenceTopic: 'mar-bosque-presencia-84f2a9',
    messageTopic: 'mar-bosque-cartas-84f2a9',
  };

  const PRESENCE_SENT_KEY = 'regalo.presencia.enviada.v1';
  const LAST_MSG_KEY = 'regalo.mensaje.ultimo.v1';
  const MAX_BUBBLES = 4;
  const BUBBLE_TTL_MS = 28000;
  const PRESETS = [
    'Te amo mucho bebe ♥',
    'Animo estudiando, tu puedes ✨',
    'Toma aguita y estira un poco 💧',
  ];

  function readConfig() {
    const ext = window.REGALO_MENSAJES_CONFIG && typeof window.REGALO_MENSAJES_CONFIG === 'object'
      ? window.REGALO_MENSAJES_CONFIG
      : null;
    return {
      server: String((ext && ext.server) || DEFAULT_CONFIG.server).replace(/\/+$/, ''),
      presenceTopic: String((ext && ext.presenceTopic) || DEFAULT_CONFIG.presenceTopic).trim(),
      messageTopic: String((ext && ext.messageTopic) || DEFAULT_CONFIG.messageTopic).trim(),
    };
  }

  let es = null;
  let stackEl = null;
  let lastMsgId = '';
  let initDone = false;
  const activeTimers = new Set();

  try {
    lastMsgId = localStorage.getItem(LAST_MSG_KEY) || '';
  } catch (e) {
    lastMsgId = '';
  }

  function fmtHour() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return hh + ':' + mm;
  }

  function playSoftBell() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const now = ctx.currentTime;
      const notes = [659.25, 880];
      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[i], now + i * 0.14);
        gain.gain.setValueAtTime(0.001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.11, now + i * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.14 + 0.75);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.8);
      }
      setTimeout(() => {
        if (ctx.close) ctx.close().catch(() => {});
      }, 1200);
    } catch (e) {
      /* sin audio */
    }
  }

  function ensureStack(root) {
    if (stackEl || typeof document === 'undefined') return stackEl;
    const el = document.createElement('aside');
    el.className = 'bosque-chat';
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-label', 'Mensajes recibidos');
    (root || document.body).appendChild(el);
    stackEl = el;
    return el;
  }

  function sendHeartReaction(msgText) {
    const cfg = readConfig();
    if (!cfg.presenceTopic || typeof fetch !== 'function') return;
    const snippet = String(msgText || '').slice(0, 60);
    fetch(cfg.server + '/' + encodeURIComponent(cfg.presenceTopic), {
      method: 'POST',
      headers: {
        Title: 'Mariana reacciono a tu mensaje',
        Tags: 'heart',
      },
      body: 'Mariana le dio ♥ a: "' + snippet + '"',
    }).catch(() => {});
  }

  function removeBubble(bubble, timerId) {
    if (timerId) {
      clearTimeout(timerId);
      activeTimers.delete(timerId);
    }
    if (!bubble || !bubble.parentNode) return;
    bubble.classList.remove('bosque-globo--on');
    bubble.classList.add('bosque-globo--out');
    setTimeout(() => {
      if (bubble.parentNode) bubble.parentNode.removeChild(bubble);
    }, 280);
  }

  function showMessage(text, opts) {
    const clean = String(text || '').trim().slice(0, 220);
    if (!clean || typeof document === 'undefined') return;
    const root = (opts && opts.root) || document.getElementById('regalo') || document.body;
    const stack = ensureStack(root);
    if (!stack) return;

    const bubble = document.createElement('div');
    bubble.className = 'bosque-globo';
    bubble.setAttribute('role', 'status');

    const body = document.createElement('p');
    body.className = 'bosque-globo__texto';
    body.textContent = clean;

    const meta = document.createElement('div');
    meta.className = 'bosque-globo__pie';

    const time = document.createElement('span');
    time.className = 'bosque-globo__hora';
    time.textContent = fmtHour();

    const actions = document.createElement('span');
    actions.className = 'bosque-globo__acciones';

    const likeBtn = document.createElement('button');
    likeBtn.type = 'button';
    likeBtn.className = 'bosque-globo__like';
    likeBtn.setAttribute('aria-label', 'Enviar corazón de respuesta');
    likeBtn.textContent = '♡';
    let liked = false;
    likeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (liked) return;
      liked = true;
      likeBtn.textContent = '♥';
      likeBtn.classList.add('is-liked');
      if (R.gato && typeof R.gato.pet === 'function') R.gato.pet(true);
      sendHeartReaction(clean);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'bosque-globo__cerrar';
    closeBtn.setAttribute('aria-label', 'Cerrar mensaje');
    closeBtn.textContent = '×';

    actions.appendChild(likeBtn);
    actions.appendChild(closeBtn);
    meta.appendChild(time);
    meta.appendChild(actions);
    bubble.appendChild(body);
    bubble.appendChild(meta);

    // Nuevo mensaje entra arriba y empuja los anteriores hacia abajo
    if (stack.firstChild) stack.insertBefore(bubble, stack.firstChild);
    else stack.appendChild(bubble);

    while (stack.children.length > MAX_BUBBLES) {
      stack.removeChild(stack.lastChild);
    }

    const timerId = setTimeout(() => removeBubble(bubble, timerId), BUBBLE_TTL_MS);
    activeTimers.add(timerId);
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeBubble(bubble, timerId);
    });

    requestAnimationFrame(() => {
      bubble.classList.add('bosque-globo--on');
    });

    if (!opts || opts.sound !== false) playSoftBell();
    if (R.gato && typeof R.gato.celebrate === 'function') R.gato.celebrate();
  }

  function hideToast() {
    if (!stackEl) return;
    while (stackEl.firstChild) stackEl.removeChild(stackEl.firstChild);
  }

  function notifyPresence() {
    const cfg = readConfig();
    if (!cfg.presenceTopic || typeof fetch !== 'function') return false;
    try {
      if (sessionStorage.getItem(PRESENCE_SENT_KEY)) return false;
      sessionStorage.setItem(PRESENCE_SENT_KEY, String(Date.now()));
    } catch (e) {
      /* continuar */
    }
    fetch(cfg.server + '/' + encodeURIComponent(cfg.presenceTopic), {
      method: 'POST',
      headers: {
        Title: 'Mariana esta en el bosque',
        Tags: 'herb,sparkles',
      },
      body: 'Mariana acaba de abrir el bosque contigo. Escribele desde mar.qd.je/?enviar=1',
    }).catch(() => {});
    return true;
  }

  async function sendMessage(text) {
    const cfg = readConfig();
    const clean = String(text || '').trim().slice(0, 220);
    if (!clean || !cfg.messageTopic || typeof fetch !== 'function') return false;
    const res = await fetch(cfg.server + '/' + encodeURIComponent(cfg.messageTopic), {
      method: 'POST',
      body: clean,
    });
    return !!(res && res.ok);
  }

  function startListening(root) {
    const cfg = readConfig();
    if (!cfg.messageTopic || typeof EventSource === 'undefined' || es) return;
    try {
      es = new EventSource(cfg.server + '/' + encodeURIComponent(cfg.messageTopic) + '/sse?since=2h');
      es.onmessage = (ev) => {
        if (!ev || !ev.data) return;
        try {
          const data = JSON.parse(ev.data);
          if (!data || data.event !== 'message' || !data.message) return;
          if (data.id && data.id === lastMsgId) return;
          lastMsgId = data.id || String(Date.now());
          try {
            localStorage.setItem(LAST_MSG_KEY, lastMsgId);
          } catch (e) {
            /* nada */
          }
          showMessage(data.message, { root });
        } catch (e) {
          /* ignorar keepalive */
        }
      };
    } catch (e) {
      es = null;
    }
  }

  function mountSenderPanel(root) {
    if (typeof document === 'undefined') return;
    const wrap = document.createElement('section');
    wrap.className = 'bosque-enviar';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Enviar mensaje al bosque');

    const card = document.createElement('form');
    card.className = 'bosque-enviar__caja';

    const title = document.createElement('h2');
    title.className = 'bosque-enviar__titulo';
    title.textContent = '♥ Enviar globo al bosque';

    const chips = document.createElement('div');
    chips.className = 'bosque-enviar__chips';

    const input = document.createElement('textarea');
    input.className = 'bosque-enviar__input';
    input.rows = 3;
    input.maxLength = 220;
    input.placeholder = 'Escribe un mensaje lindo para Mariana...';

    const status = document.createElement('p');
    status.className = 'bosque-enviar__estado';

    const row = document.createElement('div');
    row.className = 'bosque-enviar__acciones';

    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.className = 'bosque-enviar__btn';
    btn.textContent = 'Enviar ✨';

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'bosque-enviar__cerrar';
    close.textContent = 'Cerrar';
    close.addEventListener('click', () => wrap.remove());

    async function dispatch(val) {
      const clean = String(val || '').trim();
      if (!clean) return;
      btn.disabled = true;
      status.textContent = 'Enviando...';
      try {
        const ok = await sendMessage(clean);
        if (ok) {
          input.value = '';
          status.textContent = '¡Enviado al bosque! ♥';
        } else {
          status.textContent = 'No se pudo enviar, intenta otra vez.';
        }
      } catch (err) {
        status.textContent = 'Sin conexión.';
      } finally {
        btn.disabled = false;
      }
    }

    for (let i = 0; i < PRESETS.length; i++) {
      const preset = PRESETS[i];
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'bosque-enviar__chip';
      chip.textContent = preset;
      chip.addEventListener('click', () => dispatch(preset));
      chips.appendChild(chip);
    }

    card.addEventListener('submit', (e) => {
      e.preventDefault();
      dispatch(input.value);
    });

    row.appendChild(close);
    row.appendChild(btn);
    card.appendChild(title);
    card.appendChild(chips);
    card.appendChild(input);
    card.appendChild(status);
    card.appendChild(row);
    wrap.appendChild(card);
    (root || document.body).appendChild(wrap);
  }

  function init(opts) {
    if (initDone) return;
    initDone = true;
    const o = opts || {};
    if (o.still) return;
    let isSender = false;
    try {
      const q = new URLSearchParams(location.search);
      isSender = q.get('enviar') === '1';
    } catch (e) {
      isSender = false;
    }
    if (isSender) {
      mountSenderPanel(o.root);
      return;
    }
    notifyPresence();
    startListening(o.root);
  }

  function destroy() {
    if (es) {
      try {
        es.close();
      } catch (e) {
        /* nada */
      }
      es = null;
    }
    for (const id of activeTimers) clearTimeout(id);
    activeTimers.clear();
  }

  R.mensajes = {
    init,
    sendMessage,
    showMessage,
    hideToast,
    getConfig: readConfig,
    destroy,
  };
})();
