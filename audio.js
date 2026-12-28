// K-Pop Beatline — iTunes JSONP Audio Resolver & Web Audio SFX Engine
// Uses JSONP so it works seamlessly from both file:// and http://localhost with zero CORS issues.

window.KpopBeatline = window.KpopBeatline || {};

(function () {
  const CACHE_KEY = 'kpop_beatline_itunes_cache_v1';
  const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours (preview URLs stay fresh)
  let jsonpSeq = 0;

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
            previewUrl: v.previewUrl,
            artworkUrl: v.artworkUrl || '',
            itunesTrackUrl: v.itunesTrackUrl || '',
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
      // ignore storage quota issues
    }
  }

  const memoryCache = loadCache();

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

  function jsonpRequest(url, timeoutMs = 8000) {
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
          reject(new Error('iTunes időtúllépés'));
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

      script.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          cleanup();
          reject(new Error('Hálózati hiba az iTunes betöltésekor'));
        }
      };

      const sep = url.includes('?') ? '&' : '?';
      script.src = `${url}${sep}callback=${cbName}`;
      document.head.appendChild(script);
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

    // Prefer Japanese / English version match when relevant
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

    return score;
  }

  async function searchItunes(term, country) {
    const encoded = encodeURIComponent(term);
    const url = `https://itunes.apple.com/search?term=${encoded}&media=music&entity=song&limit=12&country=${country}`;
    const res = await jsonpRequest(url);
    return Array.isArray(res && res.results) ? res.results : [];
  }

  async function resolveTrack(song) {
    if (memoryCache[song.id]) {
      return memoryCache[song.id];
    }

    const primaryStore = song.store || 'US';
    const secondaryStore = primaryStore === 'JP' ? 'US' : 'JP';

    let candidates = [];
    try {
      candidates = await searchItunes(song.query || `${song.artist} ${song.title}`, primaryStore);
    } catch {
      candidates = [];
    }

    let best = null;
    let bestScore = -9999;

    const evaluate = (list) => {
      for (const item of list) {
        const s = scoreCandidate(song, item);
        if (s > bestScore) {
          bestScore = s;
          best = item;
        }
      }
    };

    evaluate(candidates);

    // Fallback to alternate storefront if weak match
    if (!best || bestScore < 45) {
      try {
        const alt = await searchItunes(song.query || `${song.artist} ${song.title}`, secondaryStore);
        evaluate(alt);
      } catch {
        // ignore fallback failure
      }
    }

    // Last resort: simpler artist + core title search
    if (!best || bestScore < 20) {
      try {
        const simple = `${song.artist.split('&')[0].trim()} ${song.title.replace(/\([^)]*\)/g, '').trim()}`;
        const alt2 = await searchItunes(simple, 'US');
        evaluate(alt2);
      } catch {
        // ignore
      }
    }

    if (!best || !best.previewUrl || bestScore < 0) {
      return null;
    }

    const artwork = (best.artworkUrl100 || '').replace('100x100bb', '400x400bb');
    const resolved = {
      previewUrl: best.previewUrl,
      artworkUrl: artwork,
      itunesTrackUrl: best.trackViewUrl || '',
      ts: Date.now()
    };

    memoryCache[song.id] = resolved;
    saveCache(memoryCache);
    return resolved;
  }

  // ===================== HTML5 Audio Player Controller =====================
  class MusicPlayer {
    constructor() {
      this.audio = new Audio();
      this.audio.preload = 'auto';
      this.audio.volume = 0.85;
      this.currentSongId = null;
      this.listeners = {
        state: [],
        progress: [],
        error: []
      };

      this.audio.addEventListener('play', () => this._emit('state', 'playing'));
      this.audio.addEventListener('pause', () => {
        if (!this.audio.ended) this._emit('state', 'paused');
      });
      this.audio.addEventListener('ended', () => this._emit('state', 'ended'));
      this.audio.addEventListener('timeupdate', () => {
        const cur = this.audio.currentTime || 0;
        const dur = this.audio.duration || 30;
        this._emit('progress', { current: cur, duration: dur, pct: Math.min(100, (cur / dur) * 100) });
      });
      this.audio.addEventListener('error', () => {
        this._emit('error', 'A hangfájl lejátszása sikertelen.');
      });
    }

    on(event, fn) {
      if (this.listeners[event]) this.listeners[event].push(fn);
    }

    _emit(event, payload) {
      (this.listeners[event] || []).forEach((fn) => fn(payload));
    }

    async loadSong(song, autoplay = true) {
      this.stop();
      this.currentSongId = song.id;
      this._emit('state', 'loading');

      const resolved = await resolveTrack(song);
      if (this.currentSongId !== song.id) return null; // stale load

      if (!resolved) {
        this._emit('state', 'error');
        return null;
      }

      this.audio.src = resolved.previewUrl;
      this.audio.currentTime = 0;
      this._emit('progress', { current: 0, duration: 30, pct: 0 });

      if (autoplay) {
        try {
          await this.audio.play();
        } catch {
          // Browser autoplay policy blocked; user can click play
          this._emit('state', 'paused');
        }
      } else {
        this._emit('state', 'paused');
      }

      return resolved;
    }

    async togglePlay() {
      if (!this.audio.src) return;
      if (this.audio.paused) {
        if (this.audio.ended) this.audio.currentTime = 0;
        try {
          await this.audio.play();
        } catch {
          this._emit('state', 'paused');
        }
      } else {
        this.audio.pause();
      }
    }

    async replay() {
      if (!this.audio.src) return;
      this.audio.currentTime = 0;
      try {
        await this.audio.play();
      } catch {
        this._emit('state', 'paused');
      }
    }

    seek(pct) {
      if (!this.audio.src || !this.audio.duration) return;
      this.audio.currentTime = (pct / 100) * this.audio.duration;
    }

    setVolume(val) {
      this.audio.volume = Math.max(0, Math.min(1, val));
    }

    stop() {
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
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

  window.KpopBeatline.resolveTrack = resolveTrack;
  window.KpopBeatline.MusicPlayer = MusicPlayer;
  window.KpopBeatline.SFX = new SoundEffects();
})();
