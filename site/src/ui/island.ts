/**
 * La isla de música: un reproductor local con forma de Dynamic Island en
 * pixel-art. No reproduce nada hasta que se pide; recuerda pista, volumen y
 * tiempo; deja hueco para canciones futuras y para una cápsula QR.
 */

import { content } from '../content';
import {
  clampVolume,
  formatTime,
  nextTrackIndex,
  progressFraction,
  trackById,
  type PlaylistPrefs,
} from '../lib/playlist';
import { prettyUrl, renderQrSvg, resolveQrTarget } from '../lib/qr';
import {
  loadPlaylistPrefs,
  savePlaylistPrefs,
  type KeyValueStore,
} from '../story/storage';
import { el, setText } from './el';
import { pixelIcon } from './icons';

export interface IslandHandle {
  destroy(): void;
}

function trackCount(tracks: readonly { available: boolean }[]): number {
  return tracks.filter((track) => track.available).length;
}

export function mountIsland(root: HTMLElement, store: KeyValueStore): IslandHandle {
  const tracks = content.playlist.tracks;
  const availableCount = trackCount(tracks);
  let prefs: PlaylistPrefs = loadPlaylistPrefs(store, tracks);
  let currentId = prefs.trackId || (tracks.find((t) => t.available)?.id ?? '');
  let pendingSeek: number | null = prefs.time;
  let lastSaved = 0;
  let expanded = false;
  let scrubbing = false;

  const audio = new Audio();
  audio.preload = 'metadata';
  audio.volume = prefs.volume;
  audio.muted = prefs.muted;
  audio.loop = availableCount <= 1;

  const currentTrack = (): (typeof tracks)[number] | undefined =>
    trackById(tracks, currentId) ?? tracks.find((track) => track.available);

  // ---------------------------------------------------------------- DOM
  const island = el('section', 'island');
  island.setAttribute('aria-label', content.playlist.title);
  island.dataset.expanded = 'false';

  const bar = el('div', 'island__bar');

  const toggle = el('button', 'island__toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'island-panel');

  const art = el('span', 'island__art');
  art.setAttribute('aria-hidden', 'true');
  const artIcon = pixelIcon('music');
  art.append(artIcon);

  const barText = el('span', 'island__text');
  const barTitle = el('span', 'island__title');
  const barArtist = el('span', 'island__artist');
  barText.append(barTitle, barArtist);

  const eq = el('span', 'island__eq');
  eq.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 4; i += 1) eq.append(el('i'));

  const chevron = el('span', 'island__chevron');
  chevron.setAttribute('aria-hidden', 'true');
  chevron.append(pixelIcon('chevron'));

  toggle.append(art, barText, eq, chevron);

  const barPlay = el('button', 'island__play');
  barPlay.type = 'button';
  barPlay.append(pixelIcon('play'));

  bar.append(toggle, barPlay);

  const panel = el('div', 'island__panel');
  panel.id = 'island-panel';
  panel.hidden = true;

  const panelHead = el('div', 'island__head');
  const panelKicker = el('p', 'island__kicker', content.playlist.title);
  const panelHint = el('p', 'island__hint', content.playlist.hint);
  panelHead.append(panelKicker, panelHint);

  const progressRow = el('div', 'island__progress');
  const curTime = el('span', 'island__time', '0:00');
  const progress = el('input', 'island__range island__range--progress');
  progress.type = 'range';
  progress.min = '0';
  progress.max = '1000';
  progress.step = '1';
  progress.value = '0';
  progress.setAttribute('aria-label', 'Progreso de la canción');
  const durTime = el('span', 'island__time', '0:00');
  progressRow.append(curTime, progress, durTime);

  const controls = el('div', 'island__controls');
  const prevBtn = el('button', 'island__ctrl');
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', content.ui.prev);
  prevBtn.append(pixelIcon('prev'));

  const playBtn = el('button', 'island__ctrl island__ctrl--main');
  playBtn.type = 'button';
  playBtn.append(pixelIcon('play'));

  const nextBtn = el('button', 'island__ctrl');
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', content.ui.next);
  nextBtn.append(pixelIcon('next'));

  const volumeWrap = el('div', 'island__volume');
  const muteBtn = el('button', 'island__ctrl island__ctrl--small');
  muteBtn.type = 'button';
  muteBtn.append(pixelIcon('volume'));
  const volume = el('input', 'island__range island__range--volume');
  volume.type = 'range';
  volume.min = '0';
  volume.max = '100';
  volume.step = '1';
  volume.value = String(Math.round(prefs.volume * 100));
  volume.setAttribute('aria-label', 'Volumen');
  volumeWrap.append(muteBtn, volume);

  controls.append(prevBtn, playBtn, nextBtn, volumeWrap);

  const trackList = el('ul', 'island__tracks');
  trackList.setAttribute('aria-label', content.playlist.title);

  const qrCard = el('div', 'island__qr');
  const qrBox = el('div', 'island__qr-box');
  const qrMeta = el('div', 'island__qr-meta');
  const qrLabel = el('p', 'island__qr-label', content.qr.label);
  const qrCaption = el('p', 'island__qr-caption', content.qr.pending);
  qrMeta.append(qrLabel, qrCaption);
  qrCard.append(qrBox, qrMeta);

  panel.append(panelHead, progressRow, controls, trackList, qrCard);
  island.append(bar, panel);
  root.replaceChildren(island);

  // -------------------------------------------------------- QR placeholder
  const placeholderQr = (): void => {
    qrBox.replaceChildren(pixelIcon('qr'));
    qrBox.classList.add('is-placeholder');
    setText(qrCaption, content.qr.pending);
  };

  if (content.qr.url.trim()) {
    const target = resolveQrTarget(content.qr.url, window.location.href);
    qrBox.classList.remove('is-placeholder');
    renderQrSvg(target)
      .then((svg) => {
        qrBox.innerHTML = svg;
        setText(qrCaption, prettyUrl(target));
      })
      .catch(placeholderQr);
  } else {
    placeholderQr();
  }

  // ------------------------------------------------------------ Track list
  const renderTrackList = (): void => {
    trackList.replaceChildren();
    let n = 0;
    for (const track of tracks) {
      if (!track.available) continue;
      n += 1;
      const li = el('li', 'island__track');
      const btn = el('button', 'island__track-btn');
      btn.type = 'button';
      btn.dataset.trackId = track.id;
      const index = el('span', 'island__track-num', String(n).padStart(2, '0'));
      const info = el('span', 'island__track-info');
      const title = el('span', 'island__track-title', track.title);
      const artist = el('span', 'island__track-artist', track.artist);
      info.append(title, artist);
      const mark = el('span', 'island__track-mark');
      mark.setAttribute('aria-hidden', 'true');
      mark.append(pixelIcon('music'));
      btn.append(index, info, mark);
      btn.addEventListener('click', () => selectTrack(track.id, true));
      li.append(btn);
      trackList.append(li);
    }
    for (let slot = 0; slot < content.playlist.upcomingSlots; slot += 1) {
      n += 1;
      const li = el('li', 'island__track island__track--locked');
      const row = el('span', 'island__track-btn');
      const index = el('span', 'island__track-num', String(n).padStart(2, '0'));
      const info = el('span', 'island__track-info');
      const title = el('span', 'island__track-title', content.playlist.upcomingLabel);
      const artist = el('span', 'island__track-artist', '· · ·');
      info.append(title, artist);
      const lock = el('span', 'island__lock');
      lock.setAttribute('aria-hidden', 'true');
      lock.append(pixelIcon('lock'));
      row.append(index, info, lock);
      li.append(row);
      trackList.append(li);
    }
  };

  // --------------------------------------------------------------- Render
  const persist = (force = false): void => {
    const now = performance.now();
    if (!force && now - lastSaved < 1200) return;
    lastSaved = now;
    prefs = {
      ...prefs,
      trackId: currentId,
      time:
        Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : 0,
    };
    savePlaylistPrefs(store, prefs);
  };

  const renderTime = (): void => {
    const track = currentTrack();
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const current = scrubbing ? 0 : Math.min(audio.currentTime || 0, duration || 0);
    const fraction = scrubbing ? Number(progress.value) / 1000 : progressFraction(current, duration);
    if (!scrubbing) progress.value = String(Math.round(fraction * 1000));
    progress.style.setProperty('--fill', `${(fraction * 100).toFixed(1)}%`);
    progress.disabled = duration <= 0;
    setText(curTime, formatTime(scrubbing ? fraction * duration : current));
    setText(durTime, formatTime(duration));
    if (track) {
      setText(barTitle, track.title);
      setText(barArtist, track.artist);
    }
  };

  const renderPlayState = (): void => {
    const playing = !audio.paused && !audio.ended;
    island.classList.toggle('is-playing', playing);
    island.classList.toggle('is-muted', prefs.muted);
    const label = playing ? content.ui.pause : content.ui.play;
    barPlay.replaceChildren(pixelIcon(playing ? 'pause' : 'play'));
    barPlay.setAttribute('aria-label', label);
    barPlay.title = label;
    playBtn.replaceChildren(pixelIcon(playing ? 'pause' : 'play'));
    playBtn.setAttribute('aria-label', label);
    playBtn.title = label;
    muteBtn.replaceChildren(pixelIcon(prefs.muted ? 'mute' : 'volume'));
    const muteLabel = prefs.muted ? content.ui.unmute : content.ui.mute;
    muteBtn.setAttribute('aria-label', muteLabel);
    muteBtn.title = muteLabel;
    muteBtn.setAttribute('aria-pressed', String(prefs.muted));
    const single = availableCount <= 1;
    prevBtn.disabled = single;
    nextBtn.disabled = single;
  };

  const renderTracks = (): void => {
    for (const btn of trackList.querySelectorAll<HTMLButtonElement>('[data-track-id]')) {
      const active = btn.dataset.trackId === currentId;
      btn.classList.toggle('is-current', active);
      btn.setAttribute('aria-current', active ? 'true' : 'false');
    }
  };

  const renderVolume = (): void => {
    volume.value = String(Math.round(prefs.volume * 100));
    volume.style.setProperty('--fill', `${Math.round(prefs.volume * 100)}%`);
  };

  const render = (): void => {
    renderTime();
    renderPlayState();
    renderTracks();
    renderVolume();
  };

  // -------------------------------------------------------------- Actions
  const announce = (text: string): void => {
    const live = document.getElementById('status');
    if (live) live.textContent = text;
  };

  const togglePlay = (): void => {
    if (audio.paused) {
      void audio.play().catch(() => {
        announce('No se pudo reproducir la música.');
      });
    } else {
      audio.pause();
    }
  };

  const selectTrack = (id: string, autoplay: boolean): void => {
    const track = trackById(tracks, id);
    if (!track || !track.available) return;
    if (id === currentId) {
      if (autoplay && audio.paused) togglePlay();
      return;
    }
    const wasPlaying = !audio.paused;
    currentId = id;
    prefs = { ...prefs, trackId: id, time: 0 };
    pendingSeek = 0;
    audio.src = track.src;
    audio.load();
    render();
    persist(true);
    if (autoplay || wasPlaying) {
      void audio.play().catch(() => {
        announce('No se pudo reproducir la música.');
      });
    }
  };

  const stepTrack = (dir: number): void => {
    const index = tracks.findIndex((track) => track.id === currentId);
    const next = nextTrackIndex(tracks, index < 0 ? 0 : index, dir);
    const track = tracks[next];
    if (track) selectTrack(track.id, true);
  };

  const setExpanded = (next: boolean): void => {
    expanded = next;
    island.dataset.expanded = String(expanded);
    panel.hidden = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    if (expanded) {
      renderTime();
      renderTracks();
    }
  };

  // --------------------------------------------------------------- Events
  toggle.addEventListener('click', () => setExpanded(!expanded));
  barPlay.addEventListener('click', togglePlay);
  playBtn.addEventListener('click', togglePlay);
  prevBtn.addEventListener('click', () => stepTrack(-1));
  nextBtn.addEventListener('click', () => stepTrack(1));

  muteBtn.addEventListener('click', () => {
    prefs = { ...prefs, muted: !prefs.muted };
    audio.muted = prefs.muted;
    renderPlayState();
    persist(true);
  });

  volume.addEventListener('input', () => {
    const next = clampVolume(Number(volume.value) / 100);
    prefs = { ...prefs, volume: next };
    audio.volume = next;
    volume.style.setProperty('--fill', `${Math.round(next * 100)}%`);
    persist();
  });
  volume.addEventListener('change', () => persist(true));

  progress.addEventListener('pointerdown', () => {
    scrubbing = true;
  });
  progress.addEventListener('input', () => {
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const fraction = Number(progress.value) / 1000;
    progress.style.setProperty('--fill', `${(fraction * 100).toFixed(1)}%`);
    setText(curTime, formatTime(fraction * duration));
  });
  const commitSeek = (): void => {
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (duration > 0) {
      const fraction = Number(progress.value) / 1000;
      audio.currentTime = fraction * duration;
      prefs = { ...prefs, time: audio.currentTime };
      persist(true);
    }
    scrubbing = false;
    renderTime();
  };
  progress.addEventListener('change', commitSeek);
  progress.addEventListener('pointerup', () => {
    if (scrubbing) commitSeek();
  });

  audio.addEventListener('loadedmetadata', () => {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    if (pendingSeek !== null) {
      const target = duration > 0 ? Math.min(pendingSeek, Math.max(0, duration - 0.4)) : pendingSeek;
      try {
        audio.currentTime = target;
      } catch {
        // Si aún no se puede buscar, se queda en 0.
      }
      pendingSeek = null;
    }
    render();
  });
  audio.addEventListener('durationchange', renderTime);
  audio.addEventListener('timeupdate', () => {
    if (!scrubbing) renderTime();
    persist();
  });
  audio.addEventListener('play', renderPlayState);
  audio.addEventListener('pause', () => {
    renderPlayState();
    persist(true);
  });
  audio.addEventListener('ended', () => {
    render();
    persist(true);
  });
  audio.addEventListener('error', () => {
    announce('No se pudo cargar la música.');
    renderPlayState();
  });

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && expanded) {
      setExpanded(false);
      toggle.focus();
    }
  };
  island.addEventListener('keydown', onKeyDown);

  const onPageHide = (): void => persist(true);
  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') persist(true);
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisibility);

  // ---------------------------------------------------------------- Start
  renderTrackList();
  const first = currentTrack();
  if (first) {
    audio.src = first.src;
    // Solo metadatos: sin autoplay.
    audio.load();
  }
  render();

  return {
    destroy(): void {
      persist(true);
      audio.pause();
      audio.removeAttribute('src');
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
      island.removeEventListener('keydown', onKeyDown);
    },
  };
}
