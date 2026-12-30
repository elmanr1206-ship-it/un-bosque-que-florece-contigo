/* Un bosque que florece contigo · presencia al celular y globos en vivo vía ntfy.
   Un solo tema en la app ntfy de tu celular (mar-bosque-84f2a9):
   - Cuando Mariana entra al bosque, te llega una notificación push al celular
     (usando GET /publish sin Origin ni Referer para no ser bloqueado por CORS).
   - Para escribirle, simplemente abre la app ntfy, entra al mismo tema
     mar-bosque-84f2a9 y publica tu mensaje: aparece al instante como globo
     blanco con letras negras a la izquierda de su pantalla.
   - Si Mariana le da ♥ al globo, te llega aviso de vuelta a tu celular. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const DEFAULT_CONFIG = {
    server: 'https://ntfy.sh',
    /* Un solo tema para todo en la app ntfy de tu celular: */
    topic: 'mar-bosque-84f2a9',
  };

  const PRESENCE_SENT_KEY = 'regalo.presencia.enviada.v2';
  const LAST_MSG_KEY = 'regalo.mensaje.ultimo.v2';
  const MAX_BUBBLES = 4;
  const BUBBLE_TTL_MS = 30000;
  const SYSTEM_TAG = 'bosque_sys';

  function readConfig() {
    const ext = window.REGALO_MENSAJES_CONFIG && typeof window.REGALO_MENSAJES_CONFIG === 'object'
      ? window.REGALO_MENSAJES_CONFIG
      : null;
    const topic = String(
      (ext && (ext.topic || ext.messageTopic || ext.presenceTopic)) || DEFAULT_CONFIG.topic
    ).trim();
    return {
      server: String((ext && ext.server) || DEFAULT_CONFIG.server).replace(/\/+$/, ''),
      topic,
      presenceTopic: topic,
      messageTopic: topic,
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

  /* Publica a ntfy.sh vía GET /publish con referrerPolicy='no-referrer'
     (no envía cabeceras Origin ni Referer, evitando el bloqueo 40399 de ntfy). */
  function publishToPhone(title, message, tags) {
    const cfg = readConfig();
    if (!cfg.topic) return false;
    const params = new URLSearchParams();
    params.set('message', String(message || '').slice(0, 220));
    if (title) params.set('title', String(title));
    if (tags) params.set('tags', String(tags));
    const url = cfg.server + '/' + encodeURIComponent(cfg.topic) + '/publish?' + params.toString();

    if (typeof Image !== 'undefined') {
      try {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.src = url;
        return true;
      } catch (e) {
        /* fallback a fetch */
      }
    }
    if (typeof fetch === 'function') {
      fetch(url, { mode: 'no-cors', referrerPolicy: 'no-referrer' }).catch(() => {});
      return true;
    }
    return false;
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
    const snippet = String(msgText || '').slice(0, 60);
    publishToPhone(
      'Mariana reacciono a tu mensaje',
      'Mariana le dio ♥ a: "' + snippet + '"',
      'heart,' + SYSTEM_TAG
    );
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
    if (!cfg.topic) return false;
    try {
      if (sessionStorage.getItem(PRESENCE_SENT_KEY)) return false;
      sessionStorage.setItem(PRESENCE_SENT_KEY, String(Date.now()));
    } catch (e) {
      /* continuar */
    }
    return publishToPhone(
      'Mariana entro al bosque',
      'Mariana acaba de abrir el bosque contigo. Escribele aqui mismo en ntfy!',
      'herb,' + SYSTEM_TAG
    );
  }

  async function sendMessage(text) {
    const clean = String(text || '').trim().slice(0, 220);
    if (!clean) return false;
    return publishToPhone('', clean, '');
  }

  function isSystemEvent(data) {
    if (!data) return true;
    if (Array.isArray(data.tags) && data.tags.indexOf(SYSTEM_TAG) >= 0) return true;
    return false;
  }

  function startListening(root) {
    const cfg = readConfig();
    if (!cfg.topic || typeof EventSource === 'undefined' || es) return;
    try {
      es = new EventSource(cfg.server + '/' + encodeURIComponent(cfg.topic) + '/sse?since=1h');
      es.onmessage = (ev) => {
        if (!ev || !ev.data) return;
        try {
          const data = JSON.parse(ev.data);
          if (!data || data.event !== 'message' || !data.message) return;
          if (isSystemEvent(data)) return;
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

  function init(opts) {
    if (initDone) return;
    initDone = true;
    const o = opts || {};
    if (o.still) return;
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
