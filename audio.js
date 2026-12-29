// K-Pop Beatline — Resilient Multi-Source Audio Resolver (iTunes + Deezer MP3 fallback) & iOS-Safe Audio Engine
// Works seamlessly on iOS Safari (iPhone/iPad), macOS Safari, Chrome, Firefox, and local file://.

window.KpopBeatline = window.KpopBeatline || {};

(function () {
  const CACHE_KEY = 'kpop_beatline_audio_cache_v3';
  const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours (preview URLs stay fresh)
  const SILENT_WAV_DATA_URI =
    'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  let jsonpSeq = 0;

  function toHttps(url) {
    return typeof url === 'string' ? url.replace(/^http:\/\//i, 'https://') : '';
  }

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      const now = Date.now();
      const cleaned = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (v && v.ts && now - v.ts < CACHE_TTL_MS && v.previewUrl) {
          cleaned[k] = {
            previewUrl: toHttps(v.previewUrl),
            artworkUrl: toHttps(v.artworkUrl || ''),
            itunesTrackUrl: toHttps(v.itunesTrackUrl || ''),
            releaseDate: typeof v.releaseDate === 'string' ? v.releaseDate : '',
            albumName: typeof v.albumName === 'string' ? v.albumName : '',
            source: v.source || 'itunes',
            ts: v.ts
          };
        }
      }
      return cleaned;
    } catch {
      return {};
    }
  }

  function saveCache(cache) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // ignore storage quota or private browsing issues
    }
  }

  const memoryCache = loadCache();

  function parseIsoDateParts(raw) {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(trimmed);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day
    ) {
      return null;
    }
    let utcYear = year;
    if (trimmed.length > 10) {
      const ms = Date.parse(trimmed);
      if (!Number.isFinite(ms)) return null;
      utcYear = new Date(ms).getUTCFullYear();
    }
    return {
      iso: `${match[1]}-${match[2]}-${match[3]}`,
      year,
      utcYear,
      month,
      day
    };
  }

  function extractIsoDate(raw, expectedYear) {
    const parsed = parseIsoDateParts(raw);
    if (!parsed) return '';
    if (typeof expectedYear === 'number' && Number.isFinite(expectedYear)) {
      if (Math.abs(parsed.year - expectedYear) > 1) return '';
    }
    return parsed.iso;
  }

  function normalizeText(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 6500) {
    if (typeof fetch !== 'function') {
      throw new Error('fetch unavailable');
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function jsonpRequest(url, timeoutMs = 9500) {
    return new Promise((resolve, reject) => {
      const cbName = `__kpopBeatlineCb_${Date.now()}_${++jsonpSeq}`;
      const script = document.createElement('script');
      let settled = false;

      const cleanup = () => {
        if (script.parentNode) script.parentNode.removeChild(script);
        try {
          delete window[cbName];
        } catch {
          window[cbName] = undefined;
        }
      };

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          reject(new Error('Időtúllépés az előnézet betöltésekor'));
        }
      }, timeoutMs);

      window[cbName] = (data) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          cleanup();
          resolve(data);
        }
      };

      script.async = true;
      script.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          cleanup();
          reject(new Error('Hálózati hiba az előnézet betöltésekor'));
        }
      };

      const sep = url.includes('?') ? '&' : '?';
      script.src = `${url}${sep}callback=${cbName}`;
      (document.head || document.documentElement).appendChild(script);
    });
  }

  const BAD_WORDS = [
    'karaoke',
    'instrumental',
    'tribute',
    'lullaby',
    'music box',
    'piano version',
    'piano cover',
    '8-bit',
    'ringtone',
    'covered by',
    'originally performed',
    'made famous',
    'sped up',
    'slowed'
  ];

  function scoreCandidate(song, item) {
    if (!item || !item.previewUrl) return -9999;

    const trackRaw = (item.trackName || '').toLowerCase();
    const artistRaw = (item.artistName || '').toLowerCase();
    const albumRaw = (item.collectionName || '').toLowerCase();

    for (const bad of BAD_WORDS) {
      if (trackRaw.includes(bad) || artistRaw.includes(bad) || albumRaw.includes(bad)) {
        return -500;
      }
    }

    const wantTitle = normalizeText(song.title);
    const wantArtist = normalizeText(song.artist);
    const gotTitle = normalizeText(item.trackName);
    const gotArtist = normalizeText(item.artistName);

    let score = 0;

    // Exact or strong title match
    if (gotTitle === wantTitle) score += 60;
    else if (gotTitle.includes(wantTitle) || wantTitle.includes(gotTitle)) score += 35;
    else {
      const titleTokens = wantTitle.split(' ').filter((w) => w.length > 1);
      const matched = titleTokens.filter((w) => gotTitle.includes(w)).length;
      if (titleTokens.length > 0) score += Math.round((matched / titleTokens.length) * 30);
    }

    // Artist match
    const artistTokens = wantArtist.split(' ').filter((w) => w.length > 1);
    if (gotArtist === wantArtist) score += 55;
    else if (gotArtist.includes(wantArtist) || wantArtist.includes(gotArtist)) score += 40;
    else {
      const matched = artistTokens.filter((w) => gotArtist.includes(w)).length;
      if (artistTokens.length > 0) score += Math.round((matched / artistTokens.length) * 32);
    }

    // Prefer Japanese / English / Chinese version match when relevant
    if (song.lang === 'EN' && (trackRaw.includes('english') || trackRaw.includes('twin'))) {
      score += 12;
    }
    if (song.lang === 'JP' && (trackRaw.includes('japanese') || trackRaw.includes('jp'))) {
      score += 8;
    }
    if (song.lang === 'CN' && (trackRaw.includes('chinese') || artistRaw.includes('exo-m') || artistRaw.includes('wayv'))) {
      score += 12;
    }

    // Penalize remixes/live versions unless the title asks for it
    if (!wantTitle.includes('remix') && trackRaw.includes('remix')) score -= 22;
    if (!wantTitle.includes('live') && trackRaw.includes('live')) score -= 25;
    if (!wantTitle.includes('japanese') && song.lang === 'KR' && trackRaw.includes('japanese')) score -= 20;

    // Prefer original release year over later reissues/compilations for accurate releaseDate & albumName
    if (item.releaseDate && typeof song.year === 'number' && Number.isFinite(song.year)) {
      const parsedDate = parseIsoDateParts(item.releaseDate);
      if (parsedDate) {
        if (parsedDate.utcYear === song.year) {
          score += 12;
        } else if (parsedDate.utcYear > song.year + 2) {
          score -= 8;
        }
      }
    }

    return score;
  }

  async function searchItunes(term, country) {
    const encoded = encodeURIComponent(term);
    const url = `https://itunes.apple.com/search?term=${encoded}&media=music&entity=song&limit=12&country=${country}`;
    // Try direct CORS fetch first (more reliable on modern iOS Safari when script tags are filtered),
    // then gracefully fall back to JSONP (works on file:// and browsers blocking iTunes CORS).
    try {
      const res = await fetchJsonWithTimeout(url, 6000);
      if (res && Array.isArray(res.results)) return res.results;
    } catch {
      // fall through to JSONP
    }
    const res = await jsonpRequest(url, 9000);
    return Array.isArray(res && res.results) ? res.results : [];
  }

  async function searchDeezer(term) {
    const encoded = encodeURIComponent(term);
    const url = `https://api.deezer.com/search?q=${encoded}&limit=12&output=jsonp`;
    const res = await jsonpRequest(url, 9000);
    const list = Array.isArray(res && res.data) ? res.data : [];
    return list
      .filter((item) => item && item.preview)
      .map((item) => ({
        trackName: item.title || item.title_short || '',
        artistName: (item.artist && item.artist.name) || '',
        collectionName: (item.album && item.album.title) || '',
        album: item.album || null,
        releaseDate: item.release_date || (item.album && item.album.release_date) || '',
        previewUrl: toHttps(item.preview),
        artworkUrl100: toHttps(
          (item.album && (item.album.cover_big || item.album.cover_medium || item.album.cover)) || ''
        ),
        trackViewUrl: '',
        _source: 'deezer'
      }));
  }

  function pickBestCandidate(song, candidates, currentBest) {
    let best = currentBest ? currentBest.item : null;
    let bestScore = currentBest ? currentBest.score : -9999;
    for (const item of candidates || []) {
      const s = scoreCandidate(song, item);
      if (s > bestScore) {
        bestScore = s;
        best = item;
      }
    }
    return { item: best, score: bestScore };
  }

  function buildSimpleQuery(song) {
    return `${song.artist.split('&')[0].trim()} ${song.title.replace(/\([^)]*\)/g, '').trim()}`;
  }

  async function resolveFromItunes(song) {
    const primaryStore = song.store || 'US';
    const secondaryStore = primaryStore === 'JP' ? 'US' : 'JP';
    const query = song.query || `${song.artist} ${song.title}`;

    let result = { item: null, score: -9999 };
    try {
      const candidates = await searchItunes(query, primaryStore);
      result = pickBestCandidate(song, candidates, result);
    } catch {
      // continue to fallbacks
    }

    if (!result.item || result.score < 45) {
      try {
        const alt = await searchItunes(query, secondaryStore);
        result = pickBestCandidate(song, alt, result);
      } catch {
        // ignore fallback failure
      }
    }

    if (!result.item || result.score < 20) {
      try {
        const alt2 = await searchItunes(buildSimpleQuery(song), 'US');
        result = pickBestCandidate(song, alt2, result);
      } catch {
        // ignore
      }
    }

    if (!result.item || !result.item.previewUrl || result.score < 0) {
      return null;
    }

    const artwork = toHttps((result.item.artworkUrl100 || '').replace('100x100bb', '400x400bb'));
    return {
      previewUrl: toHttps(result.item.previewUrl),
      artworkUrl: artwork,
      itunesTrackUrl: toHttps(result.item.trackViewUrl || ''),
      releaseDate: extractIsoDate(result.item.releaseDate, song.year),
      albumName: (result.item.collectionName || '').trim(),
      source: 'itunes',
      ts: Date.now()
    };
  }

  async function resolveFromDeezer(song) {
    const query = song.query || `${song.artist} ${song.title}`;
    let result = { item: null, score: -9999 };

    try {
      const candidates = await searchDeezer(query);
      result = pickBestCandidate(song, candidates, result);
    } catch {
      // try simplified query below
    }

    if (!result.item || result.score < 25) {
      try {
        const alt = await searchDeezer(buildSimpleQuery(song));
        result = pickBestCandidate(song, alt, result);
      } catch {
        // ignore
      }
    }

    if (!result.item || !result.item.previewUrl || result.score < 0) {
      return null;
    }

    const albumName = (
      (result.item.album && result.item.album.title) ||
      result.item.collectionName ||
      ''
    ).trim();
    return {
      previewUrl: toHttps(result.item.previewUrl),
      artworkUrl: toHttps(result.item.artworkUrl100 || ''),
      itunesTrackUrl: '',
      releaseDate: extractIsoDate(result.item.releaseDate, song.year),
      albumName,
      source: 'deezer',
      ts: Date.now()
    };
  }

  async function resolveTrack(song, options = {}) {
    const { forceRefresh = false, preferProvider = 'itunes' } = options;

    if (!forceRefresh && memoryCache[song.id]) {
      return memoryCache[song.id];
    }

    let resolved = null;
    if (preferProvider === 'deezer') {
      resolved = (await resolveFromDeezer(song)) || (await resolveFromItunes(song));
    } else {
      resolved = (await resolveFromItunes(song)) || (await resolveFromDeezer(song));
    }

    if (!resolved || !resolved.previewUrl) {
      return null;
    }

    memoryCache[song.id] = resolved;
    saveCache(memoryCache);
    return resolved;
  }

  // ===================== HTML5 Audio Player Controller (iOS Safari safe) =====================
  class MusicPlayer {
    constructor() {
      this.audio = document.createElement('audio');
      this.audio.preload = 'metadata';
      this.audio.playsInline = true;
      this.audio.setAttribute('playsinline', '');
      this.audio.setAttribute('webkit-playsinline', '');
      this.audio.style.display = 'none';
      this._setVolumeSafe(0.85);
      this._mountAudioElement();

      this.currentSong = null;
      this.currentSongId = null;
      this.currentSource = null;
      this._unlocked = false;
      this._isUnlocking = false;
      this._retriedFallback = false;
      this._loadSeq = 0;

      this.listeners = {
        state: [],
        progress: [],
        error: []
      };

      this.audio.addEventListener('play', () => {
        if (this._isUnlocking) return;
        this._emit('state', 'playing');
      });

      this.audio.addEventListener('pause', () => {
        if (this._isUnlocking) return;
        if (!this.audio.ended && this.currentSongId) {
          this._emit('state', 'paused');
        }
      });

      this.audio.addEventListener('ended', () => {
        if (this._isUnlocking) return;
        this._emit('state', 'ended');
      });

      this.audio.addEventListener('timeupdate', () => {
        if (this._isUnlocking || !this.currentSongId) return;
        const cur = this.audio.currentTime || 0;
        const dur = Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : 30;
        this._emit('progress', { current: cur, duration: dur, pct: Math.min(100, (cur / dur) * 100) });
      });

      this.audio.addEventListener('error', () => {
        if (this._isUnlocking || !this.currentSongId || !this.audio.getAttribute('src')) return;
        this._handlePlaybackError();
      });
    }

    _mountAudioElement() {
      const mount = () => {
        if (document.body && !this.audio.parentNode) {
          document.body.appendChild(this.audio);
        }
      };
      if (document.body) {
        mount();
      } else {
        document.addEventListener('DOMContentLoaded', mount, { once: true });
      }
    }

    _setVolumeSafe(val) {
      try {
        this.audio.volume = Math.max(0, Math.min(1, val));
      } catch {
        // iOS Safari treats volume as read-only; ignore safely
      }
    }

    _safeResetTime() {
      try {
        if (this.audio.readyState > 0) {
          this.audio.currentTime = 0;
        }
      } catch {
        // Prevent iOS Safari InvalidStateError when metadata isn't ready
      }
    }

    // Call synchronously inside any user click/tap handler to unlock iOS Safari audio playback
    unlock() {
      this._mountAudioElement();
      if (window.KpopBeatline && window.KpopBeatline.SFX) {
        window.KpopBeatline.SFX._ensureCtx();
      }
      if (this._unlocked || this._isUnlocking) return;
      // Only run silent unlock pulse when no real track is actively playing
      if (this.currentSongId && !this.audio.paused) {
        this._unlocked = true;
        return;
      }
      this._isUnlocking = true;
      const unlockSeq = this._loadSeq;
      const hadSrc = this.audio.getAttribute('src');
      try {
        if (!hadSrc) {
          this.audio.src = SILENT_WAV_DATA_URI;
        }
        const p = this.audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this._unlocked = true;
            if (this._loadSeq === unlockSeq && !this.currentSongId) {
              try {
                this.audio.pause();
              } catch {
                // ignore
              }
              if (!hadSrc) {
                this.audio.removeAttribute('src');
              }
            }
            this._isUnlocking = false;
          }).catch(() => {
            if (this._loadSeq === unlockSeq && !this.currentSongId && !hadSrc) {
              this.audio.removeAttribute('src');
            }
            this._isUnlocking = false;
          });
        } else {
          this._unlocked = true;
          this._isUnlocking = false;
        }
      } catch {
        if (this._loadSeq === unlockSeq && !this.currentSongId && !hadSrc) {
          this.audio.removeAttribute('src');
        }
        this._isUnlocking = false;
      }
    }

    async _handlePlaybackError() {
      const song = this.currentSong;
      const seq = this._loadSeq;
      if (song && !this._retriedFallback) {
        this._retriedFallback = true;
        const altProvider = this.currentSource === 'deezer' ? 'itunes' : 'deezer';
        delete memoryCache[song.id];
        saveCache(memoryCache);
        this._emit('state', 'loading');
        try {
          const fallback = await resolveTrack(song, {
            forceRefresh: true,
            preferProvider: altProvider
          });
          if (seq !== this._loadSeq || !this.currentSong || this.currentSong.id !== song.id) return;
          if (fallback && fallback.previewUrl) {
            this.currentSource = fallback.source || altProvider;
            this.audio.src = fallback.previewUrl;
            this.audio.load();
            try {
              await this.audio.play();
            } catch {
              this._emit('state', 'paused');
            }
            return;
          }
        } catch {
          // fall through to error state
        }
      }

      if (seq !== this._loadSeq) return;
      this._emit('state', 'error');
      this._emit('error', 'A hangfájl lejátszása sikertelen.');
    }

    on(event, fn) {
      if (this.listeners[event]) this.listeners[event].push(fn);
    }

    _emit(event, payload) {
      (this.listeners[event] || []).forEach((fn) => fn(payload));
    }

    async loadSong(song, autoplay = true, options = {}) {
      const seq = ++this._loadSeq;
      this.stop();
      this.currentSong = song;
      this.currentSongId = song.id;
      this.currentSource = null;
      this._retriedFallback = false;
      this._emit('state', 'loading');

      let resolved = null;
      try {
        resolved = await resolveTrack(song, options);
      } catch {
        resolved = null;
      }

      if (seq !== this._loadSeq || this.currentSongId !== song.id) return null; // stale load

      if (!resolved || !resolved.previewUrl) {
        this._emit('state', 'error');
        return null;
      }

      this.currentSource = resolved.source || 'itunes';
      this._isUnlocking = false;
      this.audio.src = resolved.previewUrl;
      this.audio.load();
      this._emit('progress', { current: 0, duration: 30, pct: 0 });

      if (autoplay) {
        try {
          await this.audio.play();
        } catch {
          // iOS Safari / browser autoplay policy blocked; leave Play button enabled for 1 tap
          if (seq === this._loadSeq) {
            this._emit('state', 'paused');
          }
        }
      } else {
        this._emit('state', 'paused');
      }

      return resolved;
    }

    async togglePlay() {
      if (!this.audio.getAttribute('src')) return;
      if (this.audio.paused) {
        if (this.audio.ended) this._safeResetTime();
        try {
          await this.audio.play();
        } catch {
          // Retry once after explicit load() in case iOS dropped the buffered stream
          try {
            this.audio.load();
            await this.audio.play();
          } catch {
            this._emit('state', 'paused');
          }
        }
      } else {
        this.audio.pause();
      }
    }

    async replay() {
      if (!this.audio.getAttribute('src')) return;
      this._safeResetTime();
      try {
        await this.audio.play();
      } catch {
        this._emit('state', 'paused');
      }
    }

    seek(pct) {
      if (!this.audio.getAttribute('src') || !Number.isFinite(this.audio.duration) || this.audio.duration <= 0) {
        return;
      }
      try {
        this.audio.currentTime = (pct / 100) * this.audio.duration;
      } catch {
        // ignore iOS seek errors before metadata ready
      }
    }

    setVolume(val) {
      this._setVolumeSafe(val);
    }

    stop() {
      this.currentSongId = null;
      this.currentSong = null;
      try {
        this.audio.pause();
        this._safeResetTime();
      } catch {
        // ignore
      }
      this._emit('state', 'idle');
    }

    prefetch(song) {
      if (song && !memoryCache[song.id]) {
        resolveTrack(song).catch(() => {});
      }
    }
  }

  // ===================== Web Audio API Synthesized SFX =====================
  class SoundEffects {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _tone(freq, duration, type = 'sine', gainVal = 0.12, delay = 0) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    click() {
      this._tone(540, 0.06, 'triangle', 0.08);
    }

    place() {
      this._tone(440, 0.08, 'sine', 0.1);
      this._tone(660, 0.11, 'sine', 0.1, 0.06);
    }

    steal() {
      this._tone(587.33, 0.08, 'sawtooth', 0.07);
      this._tone(783.99, 0.12, 'sawtooth', 0.08, 0.08);
      this._tone(987.77, 0.18, 'triangle', 0.1, 0.16);
    }

    correct() {
      this._tone(523.25, 0.12, 'triangle', 0.13, 0);
      this._tone(659.25, 0.12, 'triangle', 0.13, 0.09);
      this._tone(783.99, 0.14, 'triangle', 0.14, 0.18);
      this._tone(1046.5, 0.3, 'sine', 0.15, 0.27);
    }

    wrong() {
      this._tone(310, 0.18, 'sawtooth', 0.09, 0);
      this._tone(233, 0.32, 'sawtooth', 0.09, 0.15);
    }

    token() {
      this._tone(880, 0.07, 'sine', 0.1, 0);
      this._tone(1318.5, 0.16, 'sine', 0.11, 0.06);
    }

    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      const times = [0, 0.1, 0.2, 0.3, 0.44, 0.55, 0.7];
      notes.forEach((n, i) => {
        this._tone(n, i === notes.length - 1 ? 0.55 : 0.16, 'triangle', 0.14, times[i]);
      });
    }
  }

  window.KpopBeatline.extractIsoDate = extractIsoDate;
  window.KpopBeatline.scoreCandidate = scoreCandidate;
  window.KpopBeatline.resolveTrack = resolveTrack;
  window.KpopBeatline.MusicPlayer = MusicPlayer;
  window.KpopBeatline.SFX = new SoundEffects();
})();
