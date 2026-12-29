// K-Pop Beatline — UI Controller & Interactive Game Loop

(function () {
  const {
    SONGS,
    GENERATIONS,
    ZOE_ARTISTS,
    ZOE_FANDOM_NAMES,
    getSoloTopFandom,
    MusicPlayer,
    SFX,
    BeatlineGame,
    PLAYER_THEMES,
    PLAYER_EMOJIS,
    PLAYER_AVATARS,
    MAX_TOKENS,
    getEligibleSongs,
    isGapSlotSelectable,
    getSandwichedYears,
    placementEquals
  } = window.KpopBeatline;

  const SESSION_USED_KEY = 'kpop_beatline_session_used_v1';
  const EXCLUDED_ARTISTS_KEY = 'kpop_beatline_excluded_artists_v1';
  const EXCLUDED_GENS_KEY = 'kpop_beatline_excluded_gens_v1';
  const PLAYER_EMOJIS_KEY = 'kpop_beatline_player_emojis_v1';
  const SOLO_BEST_KEY = 'kpop_beatline_solo_best_v1';
  const DEFAULT_DECK_HINT =
    'Megnyitástól bezárásig nem ismétlődnek a kihúzott dalok; ha elfogy a pakli, automatikusan újrakeveredik.';

  const ALL_GENERATIONS =
    Array.isArray(GENERATIONS) && GENERATIONS.length
      ? GENERATIONS
      : ['1st Gen', '2nd Gen', '3rd Gen', '4th Gen', '5th Gen'];

  const VALID_SONG_IDS = new Set(SONGS.map((s) => s.id));
  const VALID_ARTISTS = new Set(SONGS.map((s) => s.artist));
  const VALID_GENS = new Set(ALL_GENERATIONS);

  function readSessionList(key) {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return [];
      const raw = window.sessionStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }

  function writeSessionList(key, items) {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return;
      window.sessionStorage.setItem(key, JSON.stringify(items));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }

  function readSoloBest() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return 0;
      const val = Number(window.localStorage.getItem(SOLO_BEST_KEY));
      return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
    } catch {
      return 0;
    }
  }

  function saveSoloBest(score) {
    const num = Math.max(0, Math.floor(Number(score) || 0));
    const prevBest = readSoloBest();
    const isNewRecord = num > 0 && num > prevBest;
    const best = Math.max(prevBest, num);
    if (isNewRecord) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(SOLO_BEST_KEY, String(best));
        }
      } catch {
        // Ignore storage quota or private browsing errors
      }
    }
    return { best, prevBest, isNewRecord };
  }

  function formatHuDate(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return '';
    const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return isoDate;
    return `${m[1]}. ${m[2]}. ${m[3]}.`;
  }

  const LANG_META = {
    KR: { flag: '🇰🇷', label: 'KR' },
    JP: { flag: '🇯🇵', label: 'JP' },
    EN: { flag: '🇬🇧', label: 'EN' },
    CN: { flag: '🇨🇳', label: 'CN' }
  };

  const SHARE_PLATFORM_META = {
    youtube: { name: 'YouTube', label: 'YouTube' },
    apple: { name: 'Apple Music', label: 'Apple Music' },
    spotify: { name: 'Spotify', label: 'Spotify' }
  };

  const DEFAULT_NAMES = ['Mina', 'Jungkook', 'Sora', 'Haneul'];
  const AVATAR_LIST =
    Array.isArray(PLAYER_AVATARS) && PLAYER_AVATARS.length
      ? PLAYER_AVATARS
      : PLAYER_THEMES.map((t) => ({ id: t.avatar || t.emoji, name: t.name, group: '', src: `avatars/${t.avatar || t.emoji}.svg` }));
  const AVATAR_MAP = new Map(AVATAR_LIST.map((a) => [a.id, a]));
  const EMOJI_POOL = AVATAR_LIST.map((a) => a.id);
  const VALID_EMOJIS = new Set(EMOJI_POOL);

  function renderAvatarHtml(avatarId, extraClass) {
    const info = AVATAR_MAP.get(avatarId) || AVATAR_LIST[0];
    if (!info) return '';
    const cls = extraClass ? `avatar-img ${extraClass}` : 'avatar-img';
    return `<img src="${escapeHtml(info.src)}" alt="${escapeHtml(info.name)}" class="${cls}" draggable="false" />`;
  }

  function loadInitialPlayerEmojis() {
    const saved = readSessionList(PLAYER_EMOJIS_KEY);
    return PLAYER_THEMES.map((theme, idx) =>
      saved[idx] && VALID_EMOJIS.has(saved[idx]) ? saved[idx] : theme.avatar || theme.emoji
    );
  }

  const game = new BeatlineGame(SONGS, {
    initialUsedIds: readSessionList(SESSION_USED_KEY).filter((id) => VALID_SONG_IDS.has(id)),
    onSessionChange: (usedIds) => writeSessionList(SESSION_USED_KEY, usedIds)
  });
  const player = new MusicPlayer();

  // Local UI state
  let setupConfig = {
    playerCount: 2,
    playerNames: [...DEFAULT_NAMES],
    playerEmojis: loadInitialPlayerEmojis(),
    targetCards: 10,
    mixMode: 'all',
    excludedArtists: new Set(readSessionList(EXCLUDED_ARTISTS_KEY).filter((a) => VALID_ARTISTS.has(a))),
    excludedGenerations: new Set(readSessionList(EXCLUDED_GENS_KEY).filter((g) => VALID_GENS.has(g)))
  };
  let openEmojiPickerIndex = null;
  let artistFilterOpen = false;
  let artistSearchQuery = '';
  let artistSortMode = 'count'; // 'count' | 'alpha'
  let deckHintTimer = null;
  let inspectingPlayerId = null; // allows peeking at other players' timelines
  let activeThiefId = null;      // opponent currently choosing a steal target
  let currentArtworkUrl = '';
  let currentTrackMeta = null;
  let lastRevealSongId = null;
  let soloVictoryRecord = null;
  let toastTimer = null;
  let confettiAnimId = null;
  const shareResetTimers = {};

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const el = {
    screenSetup: $('screenSetup'),
    screenGame: $('screenGame'),
    screenVictory: $('screenVictory'),
    btnToggleSfx: $('btnToggleSfx'),
    btnOpenRules: $('btnOpenRules'),
    btnCloseRules: $('btnCloseRules'),
    btnRestartPrompt: $('btnRestartPrompt'),
    rulesModal: $('rulesModal'),

    // Setup
    playerCountPicker: $('playerCountPicker'),
    btnRandomAllIcons: $('btnRandomAllIcons'),
    playerInputs: $('playerInputs'),
    soloModeBanner: $('soloModeBanner'),
    soloBannerBest: $('soloBannerBest'),
    targetCardsPicker: $('targetCardsPicker'),
    mixModePicker: $('mixModePicker'),
    genFilterSection: $('genFilterSection'),
    genFilterSummary: $('genFilterSummary'),
    btnGensResetAll: $('btnGensResetAll'),
    genPillRow: $('genPillRow'),
    artistFilterSection: $('artistFilterSection'),
    artistFilterToggle: $('artistFilterToggle'),
    artistFilterSummary: $('artistFilterSummary'),
    artistFilterChevron: $('artistFilterChevron'),
    excludedArtistsPreview: $('excludedArtistsPreview'),
    artistFilterBody: $('artistFilterBody'),
    artistSearchInput: $('artistSearchInput'),
    btnClearArtistSearch: $('btnClearArtistSearch'),
    btnArtistsSelectAll: $('btnArtistsSelectAll'),
    btnArtistsDeselectAll: $('btnArtistsDeselectAll'),
    btnArtistsSortToggle: $('btnArtistsSortToggle'),
    artistChipGrid: $('artistChipGrid'),
    sessionDeckBar: $('sessionDeckBar'),
    setupDeckCount: $('setupDeckCount'),
    setupDeckMeterFill: $('setupDeckMeterFill'),
    setupDeckHint: $('setupDeckHint'),
    btnResetSessionDeck: $('btnResetSessionDeck'),
    setupWarning: $('setupWarning'),
    catalogStats: $('catalogStats'),
    mixCountAll: $('mixCountAll'),
    mixCountNonKr: $('mixCountNonKr'),
    mixCountZoe: $('mixCountZoe'),
    btnStartGame: $('btnStartGame'),

    // Game board
    scoreboard: $('scoreboard'),
    turnBadge: $('turnBadge'),
    finalRoundBadge: $('finalRoundBadge'),
    deckCounter: $('deckCounter'),
    btnMidGameFullDeck: $('btnMidGameFullDeck'),
    vinylDisc: $('vinylDisc'),
    vinylTonearm: $('vinylTonearm'),
    vinylArtwork: $('vinylArtwork'),
    vinylMystery: $('vinylMystery'),
    visualizer: $('visualizer'),
    audioStatus: $('audioStatus'),
    progressBarWrap: $('progressBarWrap'),
    progressFill: $('progressFill'),
    timeCurrent: $('timeCurrent'),
    timeDuration: $('timeDuration'),
    btnReplay: $('btnReplay'),
    btnPlayPause: $('btnPlayPause'),
    volumeSlider: $('volumeSlider'),
    audioFallbackRow: $('audioFallbackRow'),
    btnRetryAudio: $('btnRetryAudio'),
    btnFreeSwap: $('btnFreeSwap'),
    tokenActions: $('tokenActions'),
    btnSkipSong: $('btnSkipSong'),
    btnBuyCard: $('btnBuyCard'),

    // Panels
    panelListen: $('panelListen'),
    panelSteal: $('panelSteal'),
    panelSoloGuess: $('panelSoloGuess'),
    panelReveal: $('panelReveal'),
    listenHeading: $('listenHeading'),
    listenHint: $('listenHint'),
    placementPreview: $('placementPreview'),
    btnLockPlacement: $('btnLockPlacement'),

    stealHint: $('stealHint'),
    stealRoster: $('stealRoster'),
    stealSelectingTip: $('stealSelectingTip'),
    btnBackToPlace: $('btnBackToPlace'),
    btnRevealNow: $('btnRevealNow'),

    soloGuessPlacementNote: $('soloGuessPlacementNote'),
    soloDateInput: $('soloDateInput'),
    soloArtistInput: $('soloArtistInput'),
    soloTitleInput: $('soloTitleInput'),
    soloAlbumInput: $('soloAlbumInput'),
    btnSoloBackToPlace: $('btnSoloBackToPlace'),
    btnSoloReveal: $('btnSoloReveal'),

    revealBanner: $('revealBanner'),
    revealYear: $('revealYear'),
    revealBadges: $('revealBadges'),
    revealTitle: $('revealTitle'),
    revealArtist: $('revealArtist'),
    revealMeta: $('revealMeta'),
    revealNote: $('revealNote'),
    revealShareBar: $('revealShareBar'),
    btnCopyYoutube: $('btnCopyYoutube'),
    btnCopyApple: $('btnCopyApple'),
    btnCopySpotify: $('btnCopySpotify'),
    linkOpenYoutube: $('linkOpenYoutube'),
    linkOpenApple: $('linkOpenApple'),
    linkOpenSpotify: $('linkOpenSpotify'),
    bonusBox: $('bonusBox'),
    bonusQuestion: $('bonusQuestion'),
    btnBonusYes: $('btnBonusYes'),
    btnBonusNo: $('btnBonusNo'),
    soloScoreCard: $('soloScoreCard'),
    soloScoreHeader: $('soloScoreHeader'),
    soloScoreChips: $('soloScoreChips'),
    btnNextTurn: $('btnNextTurn'),

    toastBanner: $('toastBanner'),
    timelineOwnerDot: $('timelineOwnerDot'),
    timelineOwnerTitle: $('timelineOwnerTitle'),
    timelineCount: $('timelineCount'),
    timelineTabs: $('timelineTabs'),
    timelineTrack: $('timelineTrack'),

    // Victory
    victoryBadge: $('victoryBadge'),
    victoryName: $('victoryName'),
    victorySub: $('victorySub'),
    victoryStats: $('victoryStats'),
    victoryTimelineHeading: $('victoryTimelineHeading'),
    victoryTimeline: $('victoryTimeline'),
    victoryDeckStatus: $('victoryDeckStatus'),
    btnPlayAgainSame: $('btnPlayAgainSame'),
    btnPlayAgainFullDeck: $('btnPlayAgainFullDeck'),
    btnBackToSetup: $('btnBackToSetup'),
    confettiCanvas: $('confettiCanvas')
  };

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function langPillHtml(lang) {
    const meta = LANG_META[lang] || { flag: '🎵', label: lang };
    return `<span class="lang-pill lang-${lang}">${meta.flag} ${meta.label}</span>`;
  }

  function showToast(msg, durationMs = 4500) {
    el.toastBanner.textContent = msg;
    el.toastBanner.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toastBanner.classList.add('hidden');
      toastTimer = null;
    }, durationMs);
  }

  function clearToast() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    el.toastBanner.classList.add('hidden');
  }

  function formatNamesList(names) {
    if (!Array.isArray(names) || names.length === 0) return 'Egy játékos';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} és ${names[1]}`;
    return `${names.slice(0, -1).join(', ')} és ${names[names.length - 1]}`;
  }

  function buildFinalRoundMessage(notice) {
    if (!notice) return '';
    const names = formatNamesList(notice.names);
    if (notice.isLastPlayerInRound) {
      return `🏁 UTOLSÓ KÖR! ${names} elérte a célszámot a kör végén — jöhet az eredményhirdetés!`;
    }
    return `🏁 UTOLSÓ KÖR! ${names} elérte a célszámot — a kör hátralévő játékosai még egyenlíthetnek!`;
  }

  function checkAndNotifyFinalRound(prefixMsg = '', durationMs = 6000) {
    const notice = typeof game.consumeFinalRoundNotice === 'function' ? game.consumeFinalRoundNotice() : null;
    if (!notice) return false;
    const msg = buildFinalRoundMessage(notice);
    showToast(prefixMsg ? `${prefixMsg} · ${msg}` : msg, durationMs);
    return true;
  }

  function checkAndNotifyReshuffle(prefixMsg = '', durationMs = 5200) {
    const notice = game.consumeReshuffleNotice();
    if (notice) {
      const reshuffleText = `🔄 Elfogyott a pakli — automatikusan újrakevertük a szabad dalokat (${notice.deckSize} dal a pakliban)!`;
      showToast(prefixMsg ? `${prefixMsg} · ${reshuffleText}` : reshuffleText, Math.max(durationMs, 5200));
      return true;
    }
    if (prefixMsg) {
      showToast(prefixMsg, durationMs);
    }
    return false;
  }

  function persistExcludedArtists() {
    writeSessionList(EXCLUDED_ARTISTS_KEY, Array.from(setupConfig.excludedArtists));
  }

  function persistExcludedGenerations() {
    writeSessionList(EXCLUDED_GENS_KEY, Array.from(setupConfig.excludedGenerations));
  }

  // ===================== SHARE / CLIPBOARD HELPERS =====================
  function buildShareUrls(song, trackMeta) {
    if (!song) return { youtube: '#', apple: '#', spotify: '#' };
    const searchTerm = `${song.artist} ${song.title}`.trim();
    const encoded = encodeURIComponent(searchTerm);
    const appleUrl =
      trackMeta && trackMeta.itunesTrackUrl
        ? trackMeta.itunesTrackUrl
        : `https://music.apple.com/search?term=${encoded}`;
    return {
      youtube: `https://www.youtube.com/results?search_query=${encoded}`,
      apple: appleUrl,
      spotify: `https://open.spotify.com/search/${encoded}`
    };
  }

  function resetShareButtonStates() {
    const buttons = [
      { key: 'youtube', btn: el.btnCopyYoutube },
      { key: 'apple', btn: el.btnCopyApple },
      { key: 'spotify', btn: el.btnCopySpotify }
    ];
    buttons.forEach(({ key, btn }) => {
      if (shareResetTimers[key]) {
        clearTimeout(shareResetTimers[key]);
        shareResetTimers[key] = null;
      }
      if (!btn) return;
      btn.classList.remove('copied');
      const labelEl = btn.querySelector('.share-label');
      if (labelEl) labelEl.textContent = SHARE_PLATFORM_META[key].label;
    });
  }

  function updateShareLinks(song) {
    if (!song) return;
    const urls = buildShareUrls(song, currentTrackMeta);
    el.linkOpenYoutube.href = urls.youtube;
    el.linkOpenApple.href = urls.apple;
    el.linkOpenSpotify.href = urls.spotify;
    el.btnCopyApple.title =
      currentTrackMeta && currentTrackMeta.itunesTrackUrl
        ? 'Apple Music közvetlen dal link másolása'
        : 'Apple Music keresési link másolása';
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below for file:// or restricted contexts
      }
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return Boolean(copied);
    } catch {
      return false;
    }
  }

  async function handleShareCopy(platform, btn) {
    const song = (game.lastResolution && game.lastResolution.song) || game.currentSong;
    if (!song) return;
    const urls = buildShareUrls(song, currentTrackMeta);
    const url = urls[platform];
    if (!url || url === '#') return;

    const ok = await copyTextToClipboard(url);
    SFX.click();

    const meta = SHARE_PLATFORM_META[platform];
    if (ok) {
      btn.classList.add('copied');
      const labelEl = btn.querySelector('.share-label');
      if (labelEl) labelEl.textContent = '✓ Másolva!';
      if (shareResetTimers[platform]) clearTimeout(shareResetTimers[platform]);
      shareResetTimers[platform] = setTimeout(() => {
        btn.classList.remove('copied');
        if (labelEl) labelEl.textContent = meta.label;
        shareResetTimers[platform] = null;
      }, 1800);
      showToast(`📋 ${meta.name} link kimásolva: ${song.artist} – ${song.title}`, 3200);
    } else {
      showToast(`⚠️ Nem sikerült a vágólapra másolni — használd a ↗ megnyitás gombot!`, 3600);
    }
  }

  // ===================== AUDIO PLAYER EVENTS =====================
  player.on('state', (st) => {
    const playing = st === 'playing';
    el.vinylDisc.classList.toggle('spinning', playing);
    el.vinylTonearm.classList.toggle('engaged', playing);
    el.visualizer.classList.toggle('active', playing);
    el.btnPlayPause.textContent = playing ? '⏸' : '▶';

    if (st === 'loading') {
      el.audioStatus.textContent = '🎧 Rejtélyes dal betöltése...';
      el.audioFallbackRow.classList.add('hidden');
      el.btnPlayPause.disabled = true;
      el.btnReplay.disabled = true;
    } else if (st === 'playing') {
      el.audioStatus.textContent = '🎵 Lejátszás folyamatban (30 mp előnézet)';
      el.audioFallbackRow.classList.add('hidden');
      el.btnPlayPause.disabled = false;
      el.btnReplay.disabled = false;
    } else if (st === 'paused') {
      el.audioStatus.textContent = '▶ Koppints a ▶ gombra a dal elindításához!';
      el.audioFallbackRow.classList.add('hidden');
      el.btnPlayPause.disabled = false;
      el.btnReplay.disabled = false;
    } else if (st === 'ended') {
      el.audioStatus.textContent = '↺ A 30 mp-es részlet véget ért — bármikor újrajátszhatod!';
      el.btnPlayPause.disabled = false;
      el.btnReplay.disabled = false;
    } else if (st === 'error') {
      el.audioStatus.textContent = '⚠️ Ez az előnézet most nem érhető el.';
      el.audioFallbackRow.classList.remove('hidden');
      el.btnPlayPause.disabled = true;
      el.btnReplay.disabled = true;
    }
  });

  player.on('progress', ({ current, duration, pct }) => {
    el.progressFill.style.width = `${pct}%`;
    el.timeCurrent.textContent = formatTime(current);
    el.timeDuration.textContent = formatTime(duration);
  });

  player.on('error', () => {
    el.audioStatus.textContent = '⚠️ Hang betöltési hiba — húzz ingyen új dalt!';
    el.audioFallbackRow.classList.remove('hidden');
  });

  function clearSoloGuessInputs() {
    if (el.soloDateInput) el.soloDateInput.value = '';
    if (el.soloArtistInput) el.soloArtistInput.value = '';
    if (el.soloTitleInput) el.soloTitleInput.value = '';
    if (el.soloAlbumInput) el.soloAlbumInput.value = '';
  }

  function renderRevealMetadata(song, trackMeta) {
    if (!el.revealMeta) return;
    const soloScoring = game.lastResolution && game.lastResolution.soloScoring;
    const actualDate =
      (trackMeta && trackMeta.releaseDate) ||
      (soloScoring && soloScoring.dateResult && soloScoring.dateResult.actualDate) ||
      '';
    const albumName =
      (trackMeta && trackMeta.albumName) ||
      (soloScoring && soloScoring.album && soloScoring.album.actual) ||
      '';

    const parts = [];
    if (actualDate) {
      parts.push(`<span class="reveal-meta-item">📅 ${escapeHtml(formatHuDate(actualDate))}</span>`);
    }
    if (albumName) {
      parts.push(`<span class="reveal-meta-item">💿 Album: <strong>${escapeHtml(albumName)}</strong></span>`);
    }

    if (parts.length > 0) {
      el.revealMeta.innerHTML = parts.join('<span class="reveal-meta-sep" aria-hidden="true">·</span>');
      el.revealMeta.classList.remove('hidden');
    } else {
      el.revealMeta.innerHTML = '';
      el.revealMeta.classList.add('hidden');
    }
  }

  async function loadCurrentSongAudio(autoplay = true, options = {}) {
    const song = game.currentSong;
    if (!song) return;

    currentArtworkUrl = '';
    currentTrackMeta = null;
    el.vinylArtwork.classList.add('hidden');
    el.vinylArtwork.removeAttribute('src');
    el.vinylMystery.classList.remove('hidden');
    el.progressFill.style.width = '0%';
    el.timeCurrent.textContent = '0:00';
    el.timeDuration.textContent = '0:30';

    const resolved = await player.loadSong(song, autoplay, options);
    if (resolved && game.currentSong && game.currentSong.id === song.id) {
      currentTrackMeta = resolved;
      currentArtworkUrl = resolved.artworkUrl || '';
      if (game.phase === 'reveal') {
        if (currentArtworkUrl) revealVinylArtwork();
        updateShareLinks(song);
        renderRevealMetadata(song, currentTrackMeta);
      }
    }

    // Prefetch upcoming track for snappy next turn
    const nextSong = game.peekNextSong();
    if (nextSong) player.prefetch(nextSong);
  }

  function revealVinylArtwork() {
    if (currentArtworkUrl) {
      el.vinylArtwork.src = currentArtworkUrl;
      el.vinylArtwork.classList.remove('hidden');
      el.vinylMystery.classList.add('hidden');
    }
  }

  // ===================== SETUP SCREEN RENDER =====================
  function renderGenerationFilter() {
    const mixPool = getEligibleSongs(SONGS, setupConfig.mixMode, [], []);
    const genCounts = new Map(ALL_GENERATIONS.map((g) => [g, 0]));
    for (const s of mixPool) {
      if (genCounts.has(s.gen)) {
        genCounts.set(s.gen, genCounts.get(s.gen) + 1);
      }
    }

    const excludedCount = setupConfig.excludedGenerations.size;
    const activeCount = ALL_GENERATIONS.length - excludedCount;

    el.genFilterSection.classList.toggle('has-exclusions', excludedCount > 0);
    el.genFilterSummary.classList.toggle('filtered', excludedCount > 0);
    el.btnGensResetAll.classList.toggle('hidden', excludedCount === 0);

    el.genFilterSummary.textContent =
      excludedCount === 0
        ? `Mind az ${ALL_GENERATIONS.length} generáció aktív`
        : `${activeCount} / ${ALL_GENERATIONS.length} generáció aktív`;

    el.genPillRow.innerHTML = '';
    ALL_GENERATIONS.forEach((gen) => {
      const count = genCounts.get(gen) || 0;
      const isExcluded = setupConfig.excludedGenerations.has(gen);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gen-filter-pill${isExcluded ? ' is-excluded' : ''}`;
      btn.setAttribute('aria-pressed', String(!isExcluded));
      btn.title = isExcluded
        ? `${gen} visszakapcsolása (${count} dal)`
        : `${gen} kikapcsolása (${count} dal)`;
      btn.innerHTML = `
        <span class="gen-pill-name">${escapeHtml(gen)}</span>
        <span class="gen-pill-count">${count}</span>
      `;
      btn.addEventListener('click', () => {
        SFX.click();
        if (setupConfig.excludedGenerations.has(gen)) {
          setupConfig.excludedGenerations.delete(gen);
        } else {
          setupConfig.excludedGenerations.add(gen);
        }
        persistExcludedGenerations();
        refreshSetupUI();
      });
      el.genPillRow.appendChild(btn);
    });
  }

  function getMixArtistEntries(
    mixMode = setupConfig.mixMode,
    excludedGenerations = setupConfig.excludedGenerations
  ) {
    const pool = getEligibleSongs(SONGS, mixMode, [], excludedGenerations);
    const counts = new Map();
    for (const song of pool) {
      counts.set(song.artist, (counts.get(song.artist) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([artist, count]) => ({ artist, count }));
  }

  function sortArtistEntries(entries) {
    return entries.slice().sort((a, b) => {
      if (artistSortMode === 'alpha') {
        return a.artist.localeCompare(b.artist, 'hu', { sensitivity: 'base' });
      }
      return b.count - a.count || a.artist.localeCompare(b.artist, 'hu', { sensitivity: 'base' });
    });
  }

  function getFilteredArtistEntries() {
    const sorted = sortArtistEntries(
      getMixArtistEntries(setupConfig.mixMode, setupConfig.excludedGenerations)
    );
    const q = artistSearchQuery.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((entry) => entry.artist.toLowerCase().includes(q));
  }

  function setArtistFilterOpen(nextOpen) {
    artistFilterOpen = Boolean(nextOpen);
    el.artistFilterBody.classList.toggle('hidden', !artistFilterOpen);
    el.artistFilterToggle.setAttribute('aria-expanded', String(artistFilterOpen));
    el.artistFilterChevron.textContent = artistFilterOpen ? 'Bezárás ▴' : 'Szűrés megnyitása ▾';
  }

  function renderArtistFilter() {
    const mixEntries = sortArtistEntries(
      getMixArtistEntries(setupConfig.mixMode, setupConfig.excludedGenerations)
    );
    const excludedInMix = mixEntries.filter((e) => setupConfig.excludedArtists.has(e.artist));
    const activeArtistCount = mixEntries.length - excludedInMix.length;
    const excludedSongCount = excludedInMix.reduce((sum, e) => sum + e.count, 0);

    el.artistFilterSection.classList.toggle('has-exclusions', excludedInMix.length > 0);
    el.artistFilterSummary.classList.toggle('filtered', excludedInMix.length > 0);

    if (excludedInMix.length === 0) {
      el.artistFilterSummary.textContent = `Összes előadó aktív (${mixEntries.length} előadó)`;
      el.excludedArtistsPreview.classList.add('hidden');
      el.excludedArtistsPreview.innerHTML = '';
    } else {
      el.artistFilterSummary.textContent = `${excludedInMix.length} előadó kizárva (−${excludedSongCount} dal) · ${activeArtistCount} aktív`;
      el.excludedArtistsPreview.classList.remove('hidden');
      el.excludedArtistsPreview.innerHTML = '';

      const label = document.createElement('span');
      label.className = 'excluded-preview-label';
      label.textContent = 'Kizárva:';
      el.excludedArtistsPreview.appendChild(label);

      excludedInMix.forEach((entry) => {
        const tag = document.createElement('button');
        tag.type = 'button';
        tag.className = 'excluded-tag';
        tag.title = `${entry.artist} visszakapcsolása (${entry.count} dal)`;
        tag.innerHTML = `<span>${escapeHtml(entry.artist)} (${entry.count})</span><span aria-hidden="true">✕</span>`;
        tag.addEventListener('click', () => {
          SFX.click();
          setupConfig.excludedArtists.delete(entry.artist);
          persistExcludedArtists();
          refreshSetupUI();
        });
        el.excludedArtistsPreview.appendChild(tag);
      });
    }

    el.btnClearArtistSearch.classList.toggle('hidden', artistSearchQuery.length === 0);
    el.btnArtistsSortToggle.textContent = artistSortMode === 'count' ? '⇅ Dalok száma' : '⇅ A–Z';

    const visibleEntries = getFilteredArtistEntries();
    el.btnArtistsSelectAll.disabled =
      visibleEntries.length === 0 || visibleEntries.every((e) => !setupConfig.excludedArtists.has(e.artist));
    el.btnArtistsDeselectAll.disabled =
      visibleEntries.length === 0 || visibleEntries.every((e) => setupConfig.excludedArtists.has(e.artist));

    el.artistChipGrid.innerHTML = '';
    if (visibleEntries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'artist-empty-state';
      empty.textContent = artistSearchQuery.trim()
        ? `Nincs találat erre a keresésre: „${artistSearchQuery.trim()}”`
        : 'Nincs megjeleníthető előadó a kiválasztott generációkban és mixben.';
      el.artistChipGrid.appendChild(empty);
      return;
    }

    visibleEntries.forEach((entry) => {
      const isExcluded = setupConfig.excludedArtists.has(entry.artist);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `artist-chip${isExcluded ? ' is-excluded' : ''}`;
      chip.setAttribute('aria-pressed', String(!isExcluded));
      chip.title = isExcluded
        ? `${entry.artist} visszakapcsolása (${entry.count} dal)`
        : `${entry.artist} kikapcsolása (${entry.count} dal)`;
      chip.innerHTML = `
        <span class="artist-chip-name">${escapeHtml(entry.artist)}</span>
        <span class="artist-chip-count">${entry.count}</span>
      `;
      chip.addEventListener('click', () => {
        SFX.click();
        if (setupConfig.excludedArtists.has(entry.artist)) {
          setupConfig.excludedArtists.delete(entry.artist);
        } else {
          setupConfig.excludedArtists.add(entry.artist);
        }
        persistExcludedArtists();
        refreshSetupUI();
      });
      el.artistChipGrid.appendChild(chip);
    });
  }

  function renderSetupStats() {
    // Per-mix counts reflecting currently active artist + generation exclusions
    const allEligible = getEligibleSongs(
      SONGS,
      'all',
      setupConfig.excludedArtists,
      setupConfig.excludedGenerations
    );
    const allCounts = { KR: 0, JP: 0, EN: 0, CN: 0 };
    for (const s of allEligible) {
      if (allCounts[s.lang] !== undefined) allCounts[s.lang]++;
    }
    const nonKrEligible = allCounts.JP + allCounts.EN + allCounts.CN;

    const zoeEligible = getEligibleSongs(
      SONGS,
      'zoe_mode',
      setupConfig.excludedArtists,
      setupConfig.excludedGenerations
    );
    const skzCount = zoeEligible.filter((s) => s.artist === 'Stray Kids').length;
    const zoeArtistCount = Array.isArray(ZOE_ARTISTS) && ZOE_ARTISTS.length ? ZOE_ARTISTS.length : 13;

    el.mixCountAll.textContent = `${allEligible.length} dal (${allCounts.KR} KR · ${allCounts.JP} JP · ${allCounts.EN} EN · ${allCounts.CN} CN)`;
    el.mixCountNonKr.textContent = `${nonKrEligible} dal kizárólag japán, angol és kínai kiadásokból`;
    if (el.mixCountZoe) {
      el.mixCountZoe.textContent = `${zoeEligible.length} dal Zoé ${zoeArtistCount} kedvencéből (${skzCount} Stray Kids + ATEEZ, ENHYPEN, CORTIS, KATSEYE, J.Y. Park...)`;
    }

    // Active pool stats for current mixMode + excludedArtists + excludedGenerations
    const activeEligible = getEligibleSongs(
      SONGS,
      setupConfig.mixMode,
      setupConfig.excludedArtists,
      setupConfig.excludedGenerations
    );
    const activeCounts = { KR: 0, JP: 0, EN: 0, CN: 0 };
    const activeArtists = new Set();
    for (const s of activeEligible) {
      if (activeCounts[s.lang] !== undefined) activeCounts[s.lang]++;
      activeArtists.add(s.artist);
    }

    const statChips = [
      `<span class="stat-chip">💿 ${activeEligible.length} aktív dal</span>`,
      `<span class="stat-chip">🎤 ${activeArtists.size} előadó</span>`
    ];
    if (activeCounts.KR > 0 || setupConfig.mixMode !== 'jp_en_only') {
      statChips.push(`<span class="stat-chip">🇰🇷 ${activeCounts.KR} KR</span>`);
    }
    statChips.push(`<span class="stat-chip">🇯🇵 ${activeCounts.JP} JP</span>`);
    statChips.push(`<span class="stat-chip">🇬🇧 ${activeCounts.EN} EN</span>`);
    statChips.push(`<span class="stat-chip">🇨🇳 ${activeCounts.CN} CN</span>`);
    el.catalogStats.innerHTML = statChips.join('');

    // Session deck bar
    const deckStats = game.getSessionDeckStats({
      mixMode: setupConfig.mixMode,
      excludedArtists: setupConfig.excludedArtists,
      excludedGenerations: setupConfig.excludedGenerations
    });
    const pct = deckStats.total > 0 ? Math.round((deckStats.remaining / deckStats.total) * 100) : 0;

    el.setupDeckCount.textContent =
      deckStats.used > 0
        ? `${deckStats.remaining} / ${deckStats.total} fel nem használt dal (${deckStats.used} már lejátszva)`
        : `${deckStats.remaining} / ${deckStats.total} fel nem használt dal`;
    el.setupDeckMeterFill.style.width = `${pct}%`;
    el.btnResetSessionDeck.disabled = deckStats.used <= 0;

    if (!deckHintTimer) {
      el.setupDeckHint.textContent =
        deckStats.total > 0 && deckStats.remaining === 0
          ? 'Minden aktív dal sorra került ebben a munkamenetben — a következő indításkor automatikusan újrakeveredik, vagy kérhetsz most teljes paklit.'
          : DEFAULT_DECK_HINT;
    }

    // Minimum-song validation & soft recommendation warning
    const minNeeded = setupConfig.playerCount + 1;
    const recommended = setupConfig.playerCount * setupConfig.targetCards;

    if (activeEligible.length < minNeeded) {
      el.btnStartGame.disabled = true;
      el.setupWarning.className = 'setup-warning';
      el.setupWarning.textContent = `⚠️ Legalább ${minNeeded} dal szükséges ${setupConfig.playerCount} játékoshoz (jelenleg csak ${activeEligible.length} aktív dal van). Engedélyezz több generációt / előadót vagy válassz másik mixet!`;
    } else if (activeEligible.length < recommended) {
      el.btnStartGame.disabled = false;
      el.setupWarning.className = 'setup-warning soft';
      el.setupWarning.textContent = `💡 Kevés aktív dal (${activeEligible.length} db) a ${setupConfig.playerCount} játékos × ${setupConfig.targetCards} kártyás célhoz (${recommended} ajánlott). Ha elfogy a pakli, a szabad dalok automatikusan újrakeverednek.`;
    } else {
      el.btnStartGame.disabled = false;
      el.setupWarning.className = 'setup-warning hidden';
      el.setupWarning.textContent = '';
    }
  }

  function renderSoloModeSetupBanner() {
    const isSolo = setupConfig.playerCount === 1;
    if (el.btnRandomAllIcons) {
      el.btnRandomAllIcons.classList.toggle('hidden', isSolo);
    }
    if (!el.soloModeBanner) return;
    el.soloModeBanner.classList.toggle('hidden', !isSolo);
    if (isSolo && el.soloBannerBest) {
      const best = readSoloBest();
      if (best > 0) {
        el.soloBannerBest.textContent = `⭐ Egyéni rekordod: ${best} pont`;
        el.soloBannerBest.classList.remove('hidden');
      } else {
        el.soloBannerBest.textContent = '';
        el.soloBannerBest.classList.add('hidden');
      }
    }
  }

  function refreshSetupUI() {
    renderSoloModeSetupBanner();
    renderGenerationFilter();
    renderArtistFilter();
    renderSetupStats();
  }

  function persistPlayerEmojis() {
    writeSessionList(PLAYER_EMOJIS_KEY, setupConfig.playerEmojis);
  }

  function pickRandomEmojiFor(playerIdx) {
    const current = setupConfig.playerEmojis[playerIdx];
    const usedByOthers = new Set(
      setupConfig.playerEmojis
        .slice(0, setupConfig.playerCount)
        .filter((_, idx) => idx !== playerIdx)
    );
    const preferred = EMOJI_POOL.filter((e) => e !== current && !usedByOthers.has(e));
    const fallback = EMOJI_POOL.filter((e) => e !== current);
    const pool = preferred.length > 0 ? preferred : fallback.length > 0 ? fallback : EMOJI_POOL;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setupConfig.playerEmojis[playerIdx] = chosen;
    persistPlayerEmojis();
    return chosen;
  }

  function randomizeAllPlayerEmojis() {
    const shuffled = EMOJI_POOL.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const count = setupConfig.playerEmojis.length;
    for (let i = 0; i < count; i++) {
      const candidate = shuffled.find((e) => e !== setupConfig.playerEmojis[i]) || shuffled[i % shuffled.length];
      setupConfig.playerEmojis[i] = candidate;
      const idxInShuffled = shuffled.indexOf(candidate);
      if (idxInShuffled !== -1) shuffled.splice(idxInShuffled, 1);
    }
    persistPlayerEmojis();
  }

  function closeEmojiPicker() {
    if (openEmojiPickerIndex === null) return;
    openEmojiPickerIndex = null;
    el.playerInputs.querySelectorAll('.emoji-picker-popover').forEach((p) => p.remove());
    el.playerInputs.querySelectorAll('.player-input-wrap.picker-open').forEach((w) => w.classList.remove('picker-open'));
    el.playerInputs.querySelectorAll('.player-avatar-btn.active').forEach((b) => {
      b.classList.remove('active');
      b.setAttribute('aria-expanded', 'false');
    });
  }

  function renderPlayerInputs() {
    el.playerInputs.innerHTML = '';
    for (let i = 0; i < setupConfig.playerCount; i++) {
      const theme = PLAYER_THEMES[i % PLAYER_THEMES.length];
      const currentEmoji = setupConfig.playerEmojis[i] || theme.emoji;
      const isPickerOpen = openEmojiPickerIndex === i;

      const wrap = document.createElement('div');
      wrap.className = `player-input-wrap${isPickerOpen ? ' picker-open' : ''}`;

      const row = document.createElement('div');
      row.className = 'player-input-row';
      row.innerHTML = `
        <button
          type="button"
          class="player-avatar-dot player-avatar-btn${isPickerOpen ? ' active' : ''}"
          style="background:${theme.glow}; border:1px solid ${theme.color};"
          title="Ikon választása"
          aria-label="Játékos ${i + 1} ikonjának választása"
          aria-expanded="${isPickerOpen}"
        >
          <span class="player-avatar-emoji">${renderAvatarHtml(currentEmoji)}</span>
        </button>
        <input
          type="text"
          maxlength="18"
          placeholder="Játékos ${i + 1} neve"
          value="${escapeHtml(setupConfig.playerNames[i] || '')}"
          data-idx="${i}"
        />
        <button
          type="button"
          class="btn-random-icon"
          title="Véletlenszerű ikon húzása"
          aria-label="Véletlenszerű ikon játékos ${i + 1} számára"
        >🎲</button>
      `;

      const avatarBtn = row.querySelector('.player-avatar-btn');
      avatarBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        SFX.click();
        openEmojiPickerIndex = isPickerOpen ? null : i;
        renderPlayerInputs();
      });

      const input = row.querySelector('input');
      input.addEventListener('input', (e) => {
        setupConfig.playerNames[i] = e.target.value;
      });
      input.addEventListener('focus', () => {
        closeEmojiPicker();
      });

      const randomBtn = row.querySelector('.btn-random-icon');
      randomBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        SFX.click();
        pickRandomEmojiFor(i);
        renderPlayerInputs();
      });

      wrap.appendChild(row);

      if (isPickerOpen) {
        const usedByOthers = new Set(
          setupConfig.playerEmojis
            .slice(0, setupConfig.playerCount)
            .filter((_, idx) => idx !== i)
        );
        const popover = document.createElement('div');
        popover.className = 'emoji-picker-popover';
        popover.setAttribute('role', 'dialog');
        popover.setAttribute('aria-label', `Ikon választása: ${setupConfig.playerNames[i] || `Játékos ${i + 1}`}`);
        popover.addEventListener('click', (e) => e.stopPropagation());

        const header = document.createElement('div');
        header.className = 'emoji-picker-header';
        header.innerHTML = `
          <span>Válassz ikont</span>
          <button type="button" class="btn-ghost btn-xs emoji-picker-random-btn">🎲 Random</button>
        `;
        header.querySelector('.emoji-picker-random-btn').addEventListener('click', () => {
          SFX.click();
          pickRandomEmojiFor(i);
          renderPlayerInputs();
        });
        popover.appendChild(header);

        const grid = document.createElement('div');
        grid.className = 'emoji-grid';
        EMOJI_POOL.forEach((avatarId) => {
          const info = AVATAR_MAP.get(avatarId);
          const opt = document.createElement('button');
          opt.type = 'button';
          const isSelected = avatarId === currentEmoji;
          const isOther = !isSelected && usedByOthers.has(avatarId);
          opt.className = `emoji-option${isSelected ? ' is-selected' : ''}${isOther ? ' is-used-by-other' : ''}`;
          opt.innerHTML = renderAvatarHtml(avatarId);
          const label = info ? `${info.name}${info.group ? ` (${info.group})` : ''}` : avatarId;
          opt.title = isSelected ? `${label} — Kiválasztva` : isOther ? `${label} — Másik játékosnál aktív` : label;
          opt.setAttribute('aria-label', label);
          opt.addEventListener('click', () => {
            SFX.click();
            setupConfig.playerEmojis[i] = avatarId;
            persistPlayerEmojis();
            openEmojiPickerIndex = null;
            renderPlayerInputs();
          });
          grid.appendChild(opt);
        });
        popover.appendChild(grid);
        wrap.appendChild(popover);
      }

      el.playerInputs.appendChild(wrap);
    }
  }

  // ===================== GAME RENDER =====================
  function showScreen(name) {
    const inGame = name === 'game';
    document.body.classList.toggle('in-game', inGame);
    el.screenSetup.classList.toggle('hidden', name !== 'setup');
    el.screenGame.classList.toggle('hidden', !inGame);
    el.screenVictory.classList.toggle('hidden', name !== 'victory');
    el.btnRestartPrompt.classList.toggle('hidden', name === 'setup');
    if (name !== 'victory') stopConfetti();
    if (!inGame) {
      window.scrollTo(0, 0);
    }
  }

  function describeTarget(timeline, target) {
    if (!target) return '';
    if (target.kind === 'exact') {
      return `Pontos év: ${target.year} (azonos év)`;
    }
    const slotIndex = target.index;
    if (slotIndex === null || slotIndex === undefined) return '';
    if (timeline.length === 0) return 'Az idővonal elejére';
    if (slotIndex === 0) return `${timeline[0].year} ELÉ (≤ ${timeline[0].year})`;
    if (slotIndex === timeline.length) {
      const last = timeline[timeline.length - 1];
      return `${last.year} UTÁN (≥ ${last.year})`;
    }
    const prev = timeline[slotIndex - 1];
    const next = timeline[slotIndex];
    return `${prev.year} és ${next.year} KÖZÉ`;
  }

  function renderScoreboard(snap) {
    el.scoreboard.innerHTML = '';
    el.scoreboard.classList.toggle('is-solo', Boolean(snap.isSoloMode));

    if (snap.isSoloMode) {
      const p = snap.players[0];
      if (!p) return;
      const card = document.createElement('div');
      card.className = 'score-card is-active';
      card.style.setProperty('--player-color', p.theme.color);
      card.style.setProperty('--player-glow', p.theme.glow);

      const tokensHtml = Array.from({ length: MAX_TOKENS }, (_, i) =>
        `<span style="opacity:${i < p.tokens ? 1 : 0.2}">🪙</span>`
      ).join('');
      const currentScore = p.score || 0;
      const savedBest = readSoloBest();
      const beatBest = savedBest > 0 && currentScore > savedBest;
      const bestPillHtml =
        savedBest > 0
          ? `<span class="score-best-pill${beatBest ? ' is-new-record' : ''}">${
              beatBest ? `🔥 Új rekord! (${savedBest} pt felett)` : `⭐ Rekord: ${savedBest} pt`
            }</span>`
          : '';

      card.innerHTML = `
        <div class="score-left">
          <div class="score-avatar" style="background:${p.theme.glow}; border:1px solid ${p.theme.color};">
            ${renderAvatarHtml(p.theme.avatar || p.theme.emoji)}
          </div>
          <div class="score-name-wrap">
            <div class="score-name">${escapeHtml(p.name)}</div>
            <div class="score-active-tag">🏆 Szóló Pontvadászat</div>
          </div>
        </div>
        <div class="score-solo-meta">
          <span class="score-points-pill">🏆 ${currentScore} pont</span>
          ${bestPillHtml}
        </div>
        <div class="score-right">
          <div class="score-cards-count" style="color:${p.theme.color}">${p.timeline.length} / ${snap.targetCards}</div>
          <div class="score-tokens" title="${p.tokens} Beatline-zseton">${tokensHtml}</div>
        </div>
      `;
      el.scoreboard.appendChild(card);
      return;
    }

    snap.players.forEach((p) => {
      const isActive = p.id === snap.activePlayer.id;
      const card = document.createElement('div');
      card.className = `score-card ${isActive ? 'is-active' : ''}`;
      card.style.setProperty('--player-color', p.theme.color);
      card.style.setProperty('--player-glow', p.theme.glow);

      const tokensHtml = Array.from({ length: MAX_TOKENS }, (_, i) =>
        `<span style="opacity:${i < p.tokens ? 1 : 0.2}">🪙</span>`
      ).join('');

      card.innerHTML = `
        <div class="score-left">
          <div class="score-avatar" style="background:${p.theme.glow}; border:1px solid ${p.theme.color};">
            ${renderAvatarHtml(p.theme.avatar || p.theme.emoji)}
          </div>
          <div class="score-name-wrap">
            <div class="score-name">${escapeHtml(p.name)}</div>
            <div class="score-active-tag">${isActive ? '● Aktív játékos' : 'Idővonal megtekintése'}</div>
          </div>
        </div>
        <div class="score-right">
          <div class="score-cards-count" style="color:${p.theme.color}">${p.timeline.length} / ${snap.targetCards}</div>
          <div class="score-tokens" title="${p.tokens} Beatline-zseton">${tokensHtml}</div>
        </div>
      `;

      card.addEventListener('click', () => {
        if (snap.phase === 'steal') return; // keep focus on active player's timeline during steal
        SFX.click();
        inspectingPlayerId = p.id === snap.activePlayer.id ? null : p.id;
        renderTimeline(game.getSnapshot());
      });

      el.scoreboard.appendChild(card);
    });
  }

  function renderTimeline(snap) {
    const active = snap.activePlayer;
    // During steal or solo_guess phase, always show the active player's timeline
    const viewedPlayer =
      snap.phase === 'steal' || snap.phase === 'solo_guess' || !inspectingPlayerId
        ? active
        : snap.players.find((p) => p.id === inspectingPlayerId) || active;

    const isViewingActive = viewedPlayer.id === active.id;

    el.timelineOwnerDot.style.background = viewedPlayer.theme.color;
    el.timelineOwnerDot.style.boxShadow = `0 0 12px ${viewedPlayer.theme.color}`;
    el.timelineOwnerTitle.textContent = `${viewedPlayer.name} idővonala`;
    el.timelineCount.textContent = `${viewedPlayer.timeline.length} / ${snap.targetCards} kártya`;

    // Tabs to switch inspected timeline quickly (hidden in solo mode & steal phase)
    el.timelineTabs.innerHTML = '';
    if (snap.phase !== 'steal' && snap.players.length > 1) {
      snap.players.forEach((p) => {
        const tab = document.createElement('button');
        tab.className = `tl-tab ${p.id === viewedPlayer.id ? 'active' : ''}`;
        tab.innerHTML = `${renderAvatarHtml(p.theme.avatar || p.theme.emoji, 'avatar-img-inline')} ${escapeHtml(p.name)} (${p.timeline.length})`;
        tab.addEventListener('click', () => {
          SFX.click();
          inspectingPlayerId = p.id === active.id ? null : p.id;
          renderTimeline(game.getSnapshot());
        });
        el.timelineTabs.appendChild(tab);
      });
    }

    el.timelineTrack.innerHTML = '';
    const tl = viewedPlayer.timeline;
    const showSlots =
      isViewingActive && (snap.phase === 'listen' || snap.phase === 'steal' || snap.phase === 'solo_guess');
    const sandwichedYears = new Set(showSlots ? getSandwichedYears(tl) : []);
    const renderedExactYears = new Set();

    const res = snap.lastResolution;
    const newlyAddedSongId =
      snap.phase === 'reveal' && res && res.cardRecipientId === viewedPlayer.id
        ? res.song.id
        : snap.buyCardNotice && isViewingActive
        ? snap.buyCardNotice.song.id
        : null;

    const appendSlot = (slotIdx) => {
      if (!showSlots) return;
      if (!isGapSlotSelectable(tl, slotIdx)) return;

      const target = { kind: 'slot', index: slotIdx };
      const isActiveSelected = placementEquals(snap.selectedTarget, target);

      // During solo_guess, show ONLY the player's locked slot cleanly
      if (snap.phase === 'solo_guess' && !isActiveSelected) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tl-slot';

      const stealAtSlot = snap.steals.find((s) => placementEquals(s.target, target));

      let rangeLabel = '';
      if (slotIdx === 0 && tl.length > 0) rangeLabel = `≤ ${tl[0].year}`;
      else if (slotIdx === tl.length && tl.length > 0) rangeLabel = `≥ ${tl[tl.length - 1].year}`;
      else if (tl.length > 0) rangeLabel = `${tl[slotIdx - 1].year}–${tl[slotIdx].year}`;

      if (snap.phase === 'solo_guess') {
        btn.classList.add('selected-active');
        btn.disabled = true;
        btn.innerHTML = `
          <span class="slot-plus">🔒</span>
          <span>RÖGZÍTVE</span>
          <span class="slot-range">${rangeLabel}</span>
        `;
      } else if (snap.phase === 'listen') {
        if (isActiveSelected) {
          btn.classList.add('selected-active');
          btn.innerHTML = `
            <span class="slot-plus">💿</span>
            <span>IDE KERÜL</span>
            <span class="slot-range">${rangeLabel}</span>
          `;
        } else {
          btn.innerHTML = `
            <span class="slot-plus">+</span>
            <span>Ide teszem</span>
            <span class="slot-range">${rangeLabel}</span>
          `;
        }
        btn.addEventListener('click', () => {
          SFX.place();
          game.selectSlot(target);
          renderGame();
        });
      } else if (snap.phase === 'steal') {
        if (isActiveSelected) {
          btn.classList.add('selected-active');
          btn.disabled = true;
          btn.innerHTML = `
            <span class="slot-plus">🔒</span>
            <span>${escapeHtml(active.name)} tippje</span>
            <span class="slot-range">${rangeLabel}</span>
          `;
        } else if (stealAtSlot) {
          const thief = snap.players.find((p) => p.id === stealAtSlot.playerId);
          btn.classList.add('selected-steal');
          btn.disabled = true;
          btn.innerHTML = `
            <span class="slot-plus">🪙</span>
            <span>RABLÁS:<br>${escapeHtml(thief ? thief.name : '')}</span>
            <span class="slot-range">${rangeLabel}</span>
          `;
        } else {
          const canTarget = Boolean(activeThiefId);
          if (canTarget) btn.classList.add('steal-targetable');
          btn.disabled = !canTarget;
          btn.innerHTML = `
            <span class="slot-plus">${canTarget ? '⚡' : '+'}</span>
            <span>${canTarget ? 'Rablás ide!' : 'Szabad hely'}</span>
            <span class="slot-range">${rangeLabel}</span>
          `;
          btn.addEventListener('click', () => {
            if (!activeThiefId) return;
            const out = game.placeSteal(activeThiefId, target);
            if (out.ok) {
              SFX.steal();
              activeThiefId = null;
              renderGame();
            } else if (out.reason) {
              showToast(out.reason, 2600);
            }
          });
        }
      }

      el.timelineTrack.appendChild(btn);
    };

    appendSlot(0);
    tl.forEach((card, idx) => {
      const div = document.createElement('div');
      div.className = `tl-card ${card.id === newlyAddedSongId ? 'newly-added' : ''}`;
      div.innerHTML = `
        <div class="tl-card-top">
          <span class="tl-year">${card.year}</span>
          ${langPillHtml(card.lang)}
        </div>
        <div class="tl-card-body">
          <div class="tl-title" title="${escapeHtml(card.title)}">${escapeHtml(card.title)}</div>
          <div class="tl-artist" title="${escapeHtml(card.artist)}">${escapeHtml(card.artist)}</div>
        </div>
        <div class="tl-gen">${escapeHtml(card.gen)}</div>
      `;

      // Render sandwiched exact-year button on the FIRST card of any sandwiched year
      if (showSlots && sandwichedYears.has(card.year) && !renderedExactYears.has(card.year)) {
        renderedExactYears.add(card.year);
        const exactTarget = { kind: 'exact', year: card.year };
        const isExactActive = placementEquals(snap.selectedTarget, exactTarget);
        const exactSteal = snap.steals.find((s) => placementEquals(s.target, exactTarget));

        const exactBtn = document.createElement('button');
        exactBtn.type = 'button';
        exactBtn.className = 'btn-exact-year';

        if (snap.phase === 'listen') {
          if (isExactActive) {
            div.classList.add('exact-selected-active');
            exactBtn.classList.add('selected-active');
            exactBtn.textContent = `💿 = ${card.year} (Azonos év)`;
          } else {
            exactBtn.textContent = `= ${card.year} (Azonos év)`;
          }
          exactBtn.title = `Pontos év tippelése: ${card.year}`;
          exactBtn.addEventListener('click', () => {
            SFX.place();
            game.selectSlot(exactTarget);
            renderGame();
          });
        } else if (snap.phase === 'steal') {
          if (isExactActive) {
            div.classList.add('exact-selected-active');
            exactBtn.classList.add('selected-active');
            exactBtn.disabled = true;
            exactBtn.textContent = `🔒 ${active.name}: = ${card.year}`;
          } else if (exactSteal) {
            const thief = snap.players.find((p) => p.id === exactSteal.playerId);
            div.classList.add('exact-selected-steal');
            exactBtn.classList.add('selected-steal');
            exactBtn.disabled = true;
            exactBtn.textContent = `🪙 ${thief ? thief.name : 'Rablás'}: = ${card.year}`;
          } else {
            const canTarget = Boolean(activeThiefId);
            if (canTarget) exactBtn.classList.add('steal-targetable');
            exactBtn.disabled = !canTarget;
            exactBtn.textContent = canTarget ? `⚡ Rablás: = ${card.year}` : `= ${card.year} (Azonos év)`;
            exactBtn.addEventListener('click', () => {
              if (!activeThiefId) return;
              const out = game.placeSteal(activeThiefId, exactTarget);
              if (out.ok) {
                SFX.steal();
                activeThiefId = null;
                renderGame();
              } else if (out.reason) {
                showToast(out.reason, 2600);
              }
            });
          }
        }

        div.appendChild(exactBtn);
      }

      el.timelineTrack.appendChild(div);
      appendSlot(idx + 1);
    });
  }

  function renderGame() {
    const snap = game.getSnapshot();
    if (snap.phase === 'gameover') {
      renderVictory(snap);
      return;
    }

    showScreen('game');
    const active = snap.activePlayer;

    el.turnBadge.innerHTML = `${snap.roundNumber}. kör · ${renderAvatarHtml(active.theme.avatar || active.theme.emoji, 'avatar-img-inline')} ${escapeHtml(active.name)}`;
    el.turnBadge.style.borderColor = active.theme.color;
    el.turnBadge.classList.toggle('is-final-round', Boolean(snap.finalRoundTriggered));
    el.finalRoundBadge.classList.toggle('hidden', !snap.finalRoundTriggered);

    el.deckCounter.textContent = `Pakli: ${snap.deckRemaining} / ${snap.deckTotalEligible}`;
    el.btnMidGameFullDeck.disabled = snap.restorableCount <= 0;
    el.btnMidGameFullDeck.title =
      snap.restorableCount > 0
        ? `Teljes pakli kérése (+${snap.restorableCount} korábban kihúzott dal visszakerül)`
        : 'Már az összes szabad dal a pakliban van';

    renderScoreboard(snap);

    // Token powerups only available during listen phase
    el.tokenActions.classList.toggle('hidden', snap.phase !== 'listen');
    el.btnSkipSong.disabled = active.tokens < 1;
    el.btnBuyCard.disabled = active.tokens < 3;

    // Phase panels visibility
    el.panelListen.classList.toggle('hidden', snap.phase !== 'listen');
    el.panelSteal.classList.toggle('hidden', snap.phase !== 'steal');
    if (el.panelSoloGuess) {
      el.panelSoloGuess.classList.toggle('hidden', snap.phase !== 'solo_guess');
    }
    el.panelReveal.classList.toggle('hidden', snap.phase !== 'reveal');

    if (snap.phase === 'listen') {
      el.listenHeading.textContent = `${active.name}, hová kerül ez a dal?`;
      if (el.listenHint) {
        el.listenHint.innerHTML = snap.isSoloMode
          ? 'Kattints az idővonalon egy <strong>+ Ide teszem</strong> helyre! Rögzítés után tippelhetsz a <strong>pontos dátumra, előadóra, dalcímre és albumra</strong> extra pontokért!'
          : 'Kattints az alábbi idővonalon egy <strong>+ Ide teszem</strong> helyre! Ha biztos vagy az <strong>előadóban és a dal címében</strong>, mondd ki hangosan a többieknek, hogy bónusz Beatline-zsetont kapj!';
      }
      if (snap.selectedTarget) {
        const desc = describeTarget(active.timeline, snap.selectedTarget);
        el.placementPreview.textContent = `📍 Kiválasztott hely: ${desc}`;
        el.placementPreview.classList.add('chosen');
        el.btnLockPlacement.disabled = false;
      } else {
        const hasSandwiched = getSandwichedYears(active.timeline).length > 0;
        el.placementPreview.textContent = hasSandwiched
          ? 'Kattints egy "+ Ide teszem" helyre vagy egy "= Év (Azonos év)" gombra az idővonalon!'
          : 'Kattints egy "+ Ide teszem" helyre az idővonalon!';
        el.placementPreview.classList.remove('chosen');
        el.btnLockPlacement.disabled = true;
      }
    }

    if (snap.phase === 'solo_guess') {
      inspectingPlayerId = null;
      if (el.soloGuessPlacementNote) {
        const desc = describeTarget(active.timeline, snap.selectedTarget);
        el.soloGuessPlacementNote.textContent = desc
          ? `📍 Rögzített hely: ${desc} — Töltsd ki, amit ismersz, vagy nyomj Enter-t a felfedéshez!`
          : 'Töltsd ki, amiben biztos vagy, vagy hagyd üresen — minden találat extra pontot ér!';
      }
    }

    if (snap.phase === 'steal') {
      inspectingPlayerId = null;
      const opponents = snap.players.filter((p) => p.id !== active.id);
      el.stealRoster.innerHTML = '';

      opponents.forEach((opp) => {
        const existingSteal = snap.steals.find((s) => s.playerId === opp.id);
        const isSelecting = activeThiefId === opp.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `steal-player-btn ${isSelecting ? 'selecting' : ''} ${existingSteal ? 'placed' : ''}`;

        if (existingSteal) {
          btn.innerHTML = `${renderAvatarHtml(opp.theme.avatar || opp.theme.emoji, 'avatar-img-inline')} ${escapeHtml(opp.name)} — <strong>Rablás letéve ✓</strong> (visszavonás)`;
          btn.addEventListener('click', () => {
            SFX.click();
            game.cancelSteal(opp.id);
            activeThiefId = null;
            renderGame();
          });
        } else {
          const canAfford = opp.tokens >= 1;
          btn.disabled = !canAfford;
          btn.innerHTML = `${renderAvatarHtml(opp.theme.avatar || opp.theme.emoji, 'avatar-img-inline')} ${escapeHtml(opp.name)} (${opp.tokens} 🪙) — ${
            isSelecting ? 'Válassz helyet lent!' : 'Rablás! (1 🪙)'
          }`;
          btn.addEventListener('click', () => {
            SFX.click();
            activeThiefId = isSelecting ? null : opp.id;
            renderGame();
          });
        }
        el.stealRoster.appendChild(btn);
      });

      if (activeThiefId) {
        const thief = snap.players.find((p) => p.id === activeThiefId);
        el.stealSelectingTip.textContent = `⚡ ${thief.name}: kattints az idővonalon egy szabad sárga helyre a rablás-zsetonod letételéhez!`;
        el.stealSelectingTip.classList.remove('hidden');
      } else {
        el.stealSelectingTip.classList.add('hidden');
      }
    }

    if (snap.phase === 'reveal' && snap.lastResolution) {
      const res = snap.lastResolution;
      const song = res.song;

      revealVinylArtwork();

      if (lastRevealSongId !== song.id) {
        lastRevealSongId = song.id;
        resetShareButtonStates();
      }
      updateShareLinks(song);

      el.revealBanner.className = 'reveal-banner';
      if (snap.isSoloMode && res.soloScoring) {
        const turnPts = res.soloScoring.turnTotal || 0;
        if (res.outcome === 'active_won') {
          el.revealBanner.classList.add('win');
          el.revealBanner.textContent = `🎉 TELITALÁLAT! Jó helyre tetted — +${turnPts} pont ebben a körben!`;
        } else {
          el.revealBanner.classList.add('miss');
          el.revealBanner.textContent =
            turnPts > 0
              ? `😬 Az idővonal most nem talált, de +${turnPts} bónusz pontot szereztél!`
              : '😬 Nem talált! A kártya eldobásra került — jöhet a következő dal!';
        }
      } else if (res.outcome === 'active_won') {
        el.revealBanner.classList.add('win');
        el.revealBanner.textContent = `🎉 TELITALÁLAT! ${res.activePlayerName} jó helyre tette, és megtartja a kártyát!`;
      } else if (res.outcome === 'stolen') {
        el.revealBanner.classList.add('stolen');
        el.revealBanner.textContent = `⚡ SIKERES RABLÁS! ${res.activePlayerName} tévedett — ${res.cardRecipientName} elrabolta a kártyát!`;
      } else {
        el.revealBanner.classList.add('miss');
        el.revealBanner.textContent = `😬 Nem talált! ${res.activePlayerName} mellélőtt${res.stealsCount ? ', és a rablás sem jött be' : ''}. A kártya eldobásra került.`;
      }

      el.revealYear.textContent = song.year;
      el.revealBadges.innerHTML = `
        ${langPillHtml(song.lang)}
        <span class="gen-pill">${escapeHtml(song.gen)}</span>
      `;
      el.revealTitle.textContent = song.title;
      el.revealArtist.textContent = song.artist;
      renderRevealMetadata(song, currentTrackMeta);
      el.revealNote.textContent = song.note || '';

      if (snap.isSoloMode && res.soloScoring && el.soloScoreCard) {
        el.bonusBox.classList.add('hidden');
        el.soloScoreCard.classList.remove('hidden');

        const s = res.soloScoring;
        el.soloScoreHeader.innerHTML = `
          <div class="solo-score-summary">
            🏆 <strong>+${s.turnTotal} pont</strong> ebben a körben · Összesen: <strong class="solo-total-accent">${active.score || 0} pont</strong>
            ${snap.bonusAwardedThisTurn ? '<span class="solo-token-earned">+1 🪙</span>' : ''}
          </div>
          <span class="solo-override-hint" title="Kattints az Előadó, Dalcím vagy Album gombra a kézi +1 pt módosításához">Kézi javítás ✎</span>
        `;

        el.soloScoreChips.innerHTML = '';

        // 1. Timeline chip
        const tlChip = document.createElement('span');
        tlChip.className = `solo-score-chip${s.timelinePts > 0 ? ' is-hit' : ''}`;
        tlChip.textContent = `📍 Idővonal: ${s.timelinePts > 0 ? `+${s.timelinePts} pt` : '0 pt'}`;
        el.soloScoreChips.appendChild(tlChip);

        // 2. Date accuracy chip
        const dr = s.dateResult || { points: 0, label: '📅 Dátum: 0 pt', actualDate: '' };
        const formattedActual = dr.actualDate ? formatHuDate(dr.actualDate) : '';
        const labelStr = String(dr.label || `📅 Dátum: +${dr.points || 0} pt`);
        const hasDateInLabel =
          formattedActual && (labelStr.includes(dr.actualDate) || labelStr.includes(formattedActual));
        const dateChip = document.createElement('span');
        dateChip.className = `solo-score-chip${dr.points > 0 ? ' is-hit' : ''}`;
        dateChip.textContent =
          formattedActual && !hasDateInLabel ? `${labelStr} (${formattedActual})` : labelStr;
        dateChip.title = s.dateGuess
          ? `Tipped: ${formatHuDate(s.dateGuess)} · Valós: ${formattedActual || song.year}`
          : `Nem adtál meg dátumtippet · Valós: ${formattedActual || song.year}`;
        el.soloScoreChips.appendChild(dateChip);

        // 3. Clickable override toggle chips: artist, title, album (ALWAYS toggleable!)
        const toggleDefs = [
          { key: 'artist', icon: '🎤', label: 'Előadó', data: s.artist, fallbackActual: song.artist },
          { key: 'title', icon: '🎵', label: 'Dalcím', data: s.title, fallbackActual: song.title },
          { key: 'album', icon: '💿', label: 'Album', data: s.album, fallbackActual: '' }
        ];

        toggleDefs.forEach(({ key, icon, label, data, fallbackActual }) => {
          const awarded = Boolean(data && data.awarded);
          const guess = (data && data.guess) || '';
          const actual = (data && data.actual) || fallbackActual;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `solo-score-chip solo-score-toggle${awarded ? ' is-awarded' : ''}`;
          btn.setAttribute('aria-pressed', String(awarded));
          btn.textContent = `${icon} ${label} (${awarded ? '+1 ✓' : '+1'})`;
          btn.title = actual
            ? `Tipped: ${guess || '—'} · Valós: ${actual} (kattints a kézi váltáshoz)`
            : `Tipped: ${guess || '—'} · Album adat nem volt elérhető, kattints a kézi jóváíráshoz`;
          btn.addEventListener('click', () => {
            if (typeof game.toggleSoloFieldAward === 'function') {
              game.toggleSoloFieldAward(key);
              SFX.click();
              renderGame();
            }
          });
          el.soloScoreChips.appendChild(btn);
        });
      } else {
        el.bonusBox.classList.remove('hidden');
        if (el.soloScoreCard) el.soloScoreCard.classList.add('hidden');

        // Bonus token toggle (multiplayer)
        const atMax = active.tokens >= MAX_TOKENS && !snap.bonusAwardedThisTurn;
        el.bonusQuestion.textContent = atMax
          ? `${active.name} már elérte a maximum ${MAX_TOKENS} Beatline-zsetont.`
          : `Eltalálta ${active.name} az előadót ÉS a dal címét?`;
        el.btnBonusYes.disabled = atMax;
        el.btnBonusYes.classList.toggle('active', snap.bonusAwardedThisTurn);
        el.btnBonusNo.classList.toggle('active', !snap.bonusAwardedThisTurn);
      }

      if (snap.isFinalTurnOfRound) {
        el.btnNextTurn.textContent = '🏆 Eredményhirdetés!';
      } else if (snap.finalRoundTriggered) {
        el.btnNextTurn.textContent = 'Következő játékos (Utolsó kör) →';
      } else if (snap.isSoloMode) {
        el.btnNextTurn.textContent = 'Következő dal →';
      } else {
        el.btnNextTurn.textContent = 'Következő kör →';
      }

      // Auto-focus stealer's timeline if someone stole the card so everyone sees it inserted!
      if (res.outcome === 'stolen' && res.cardRecipientId && inspectingPlayerId === null) {
        inspectingPlayerId = res.cardRecipientId;
      }
    }

    renderTimeline(snap);
  }

  function renderTimelineCardsHtml(cards) {
    return cards
      .map(
        (card) => `
        <div class="tl-card">
          <div class="tl-card-top">
            <span class="tl-year">${card.year}</span>
            ${langPillHtml(card.lang)}
          </div>
          <div class="tl-card-body">
            <div class="tl-title" title="${escapeHtml(card.title)}">${escapeHtml(card.title)}</div>
            <div class="tl-artist" title="${escapeHtml(card.artist)}">${escapeHtml(card.artist)}</div>
          </div>
          <div class="tl-gen">${escapeHtml(card.gen)}</div>
        </div>
      `
      )
      .join('');
  }

  // ===================== VICTORY SCREEN & CONFETTI =====================
  function renderVictory(snap) {
    player.stop();
    showScreen('victory');
    SFX.win();

    const winners =
      Array.isArray(snap.winners) && snap.winners.length > 0
        ? snap.winners
        : snap.winner
        ? [snap.winner]
        : [];
    const winnerIdSet = new Set(winners.map((w) => w.id));
    const isTie = winners.length > 1;
    const champ = winners[0] || snap.players[0];
    const modePrefix = snap.mixMode === 'zoe_mode' ? '💖 Zoé játékmód · ' : '';

    if (snap.isSoloMode && champ) {
      if (!soloVictoryRecord) {
        soloVictoryRecord = saveSoloBest(champ.score || 0);
      }
      const { best, prevBest, isNewRecord } = soloVictoryRecord;
      const totalScore = champ.score || 0;
      const st = champ.stats || {};
      const correct = st.correct || 0;
      const wrong = st.wrong || 0;
      const attempts = correct + wrong;
      const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : 100;

      const topFandom = typeof getSoloTopFandom === 'function' ? getSoloTopFandom(champ) : null;

      el.victoryBadge.textContent = topFandom
        ? `${isNewRecord ? '🔥 ÚJ REKORD' : '🏆 SZÓLÓ EREDMÉNY'} · IGAZI ${topFandom.fandom.toUpperCase()}`
        : isNewRecord
        ? '🔥 ÚJ EGYÉNI REKORD · SZÓLÓ BAJNOK'
        : '🏆 SZÓLÓ EREDMÉNY · K-POP BEATLINE';
      el.victoryName.innerHTML = `${renderAvatarHtml(champ.theme.avatar || champ.theme.emoji, 'avatar-img-victory')} ${escapeHtml(champ.name)} — ${totalScore} pont!`;
      el.victorySub.textContent =
        modePrefix +
        (snap.exhaustedGameEnd
          ? `Elfogyott az összes szabad dal a pakliból! ${champ.timeline.length} kártyát gyűjtöttél ${snap.roundNumber} kör alatt.`
          : `${champ.timeline.length} / ${snap.targetCards} kártyát gyűjtöttél ${snap.roundNumber} kör alatt!`) +
        (isNewRecord && prevBest > 0
          ? ` Megdöntötted a korábbi ${prevBest} pontos rekordodat!`
          : best > 0
          ? ` Egyéni rekord: ${best} pont.`
          : '');

      el.victoryDeckStatus.textContent =
        snap.sessionRemainingCount > 0
          ? `🃏 Munkamenet pakli: ${snap.sessionRemainingCount} / ${snap.deckTotalEligible} fel nem használt dal maradt (${snap.sessionUsedCount} már lejátszva).`
          : `🃏 Mind a ${snap.deckTotalEligible} aktív dal sorra került ebben a munkamenetben — a következő kör automatikusan újrakeveri a teljes paklit!`;

      el.btnPlayAgainSame.textContent =
        snap.sessionRemainingCount > 0
          ? '🔁 Új kör (maradék pakliból)'
          : '🔁 Új kör (automatikus újrakeveréssel)';
      el.btnPlayAgainFullDeck.disabled = snap.sessionUsedCount <= 0;

      const fandomCardHtml = topFandom
        ? `
        <div class="v-stat-card is-fandom" style="border-color:${champ.theme.color}">
          <div class="v-stat-name">💖 Fandom rang</div>
          <div class="v-stat-value">Igazi ${escapeHtml(topFandom.fandom)}!</div>
          <div class="v-stat-line">Legtöbb pont: <strong>${escapeHtml(topFandom.artist)}</strong> (+${topFandom.points} pt · ${topFandom.songs} dal)</div>
        </div>`
        : '';

      el.victoryStats.innerHTML = `
        <div class="v-stat-card is-winner" style="border-color:${champ.theme.color}">
          <div class="v-stat-name">🏆 Összpontszám</div>
          <div class="v-stat-value">${totalScore} pont</div>
          <div class="v-stat-line">Egyéni rekord: <strong>${best} pt</strong>${isNewRecord ? ' 🔥' : ''} · Zseton: ${champ.tokens} 🪙</div>
        </div>
        ${fandomCardHtml}
        <div class="v-stat-card">
          <div class="v-stat-name">📍 Idővonal pontosság</div>
          <div class="v-stat-value">${accuracy}% (${correct} / ${attempts})</div>
          <div class="v-stat-line">Kártyák: <strong>${champ.timeline.length} / ${snap.targetCards}</strong>${st.cardsBought ? ` · Vásárolt: ${st.cardsBought}` : ''}</div>
        </div>
        <div class="v-stat-card">
          <div class="v-stat-name">📅 Dátum pontosság</div>
          <div class="v-stat-value">+${st.datePoints || 0} pont</div>
          <div class="v-stat-line">Nap: <strong>${st.exactDateHits || 0}</strong> · Hónap/±31n: <strong>${st.closeDateHits || 0}</strong> · Év: <strong>${st.yearDateHits || 0}</strong></div>
        </div>
        <div class="v-stat-card">
          <div class="v-stat-name">🎤 Zenei felismerés</div>
          <div class="v-stat-value">${(st.artistHits || 0) + (st.titleHits || 0) + (st.albumHits || 0)} találat</div>
          <div class="v-stat-line">Előadó: <strong>${st.artistHits || 0}</strong> · Cím: <strong>${st.titleHits || 0}</strong> · Album: <strong>${st.albumHits || 0}</strong></div>
        </div>
      `;

      el.victoryTimelineHeading.textContent = 'Az idővonalad';
      el.victoryTimeline.classList.remove('is-multi');
      el.victoryTimeline.innerHTML = renderTimelineCardsHtml(champ.timeline);

      startConfetti();
      return;
    }

    if (isTie) {
      const winnerNames = formatNamesList(winners.map((w) => escapeHtml(w.name)));
      el.victoryBadge.textContent = 'MEGOSZTOTT GYŐZELEM · K-POP BEATLINE BAJNOKOK';
      el.victoryName.textContent = `👑 Megosztott győzelem! ${winnerNames} a K-Pop Beatline Bajnokok!`;
      el.victorySub.textContent =
        modePrefix +
        (snap.exhaustedGameEnd
          ? `Elfogyott az összes szabad dal a pakliból! ${winners.length} játékos holtversenyben végzett az élen (${champ.timeline.length} kártya) ${snap.roundNumber} kör alatt!`
          : `${winners.length} játékos egyenlő kártyaszámmal (${champ.timeline.length} kártya) zárta az utolsó kört ${snap.roundNumber} kör alatt!`);
    } else if (champ) {
      el.victoryBadge.textContent = 'GYŐZTES · K-POP BEATLINE BAJNOK';
      el.victoryName.innerHTML = `👑 ${renderAvatarHtml(champ.theme.avatar || champ.theme.emoji, 'avatar-img-victory')} ${escapeHtml(champ.name)} a K-Pop Beatline Bajnok!`;
      el.victorySub.textContent =
        modePrefix +
        (snap.exhaustedGameEnd
          ? `Elfogyott az összes szabad dal a pakliból! ${champ.name} nyert a legtöbb kártyával (${champ.timeline.length} kártya, ${champ.tokens} zseton) ${snap.roundNumber} kör alatt!`
          : `${champ.timeline.length} kártyát gyűjtött össze ${snap.roundNumber} kör alatt!`);
    }

    el.victoryDeckStatus.textContent =
      snap.sessionRemainingCount > 0
        ? `🃏 Munkamenet pakli: ${snap.sessionRemainingCount} / ${snap.deckTotalEligible} fel nem használt dal maradt (${snap.sessionUsedCount} már lejátszva).`
        : `🃏 Mind a ${snap.deckTotalEligible} aktív dal sorra került ebben a munkamenetben — a következő kör automatikusan újrakeveri a teljes paklit!`;

    el.btnPlayAgainSame.textContent =
      snap.sessionRemainingCount > 0
        ? '🔁 Új kör (maradék pakliból)'
        : '🔁 Új kör (automatikus újrakeveréssel)';
    el.btnPlayAgainFullDeck.disabled = snap.sessionUsedCount <= 0;

    const sortedPlayers = snap.players.slice().sort((a, b) => {
      const aWin = winnerIdSet.has(a.id) ? 1 : 0;
      const bWin = winnerIdSet.has(b.id) ? 1 : 0;
      if (bWin !== aWin) return bWin - aWin;
      return b.timeline.length - a.timeline.length || b.tokens - a.tokens;
    });

    el.victoryStats.innerHTML = sortedPlayers
      .map((p, idx) => {
        const isWinner = winnerIdSet.has(p.id);
        return `
        <div class="v-stat-card${isWinner ? ' is-winner' : ''}" style="border-color:${isWinner ? p.theme.color : 'rgba(255,255,255,0.1)'}">
          <div class="v-stat-name">${isWinner ? '👑 ' : `${idx + 1}. `}${renderAvatarHtml(p.theme.avatar || p.theme.emoji, 'avatar-img-inline')} ${escapeHtml(p.name)}</div>
          <div class="v-stat-line">Kártyák: <strong>${p.timeline.length} / ${snap.targetCards}</strong> · Zseton: ${p.tokens} 🪙</div>
          <div class="v-stat-line">Helyes: ${p.stats.correct} · Rablás: ${p.stats.stealsWon} · Bónusz: ${p.stats.bonusTokens}</div>
        </div>
      `;
      })
      .join('');

    if (isTie) {
      el.victoryTimelineHeading.textContent = 'A bajnokok idővonalai';
      el.victoryTimeline.classList.add('is-multi');
      el.victoryTimeline.innerHTML = winners
        .map(
          (w) => `
          <div class="victory-co-winner-block">
            <div class="victory-co-winner-label" style="color:${w.theme.color}">
              👑 ${renderAvatarHtml(w.theme.avatar || w.theme.emoji, 'avatar-img-inline')} ${escapeHtml(w.name)} (${w.timeline.length} kártya)
            </div>
            <div class="victory-timeline-row">
              ${renderTimelineCardsHtml(w.timeline)}
            </div>
          </div>
        `
        )
        .join('');
    } else if (champ) {
      el.victoryTimelineHeading.textContent = 'A bajnok idővonala';
      el.victoryTimeline.classList.remove('is-multi');
      el.victoryTimeline.innerHTML = renderTimelineCardsHtml(champ.timeline);
    }

    startConfetti();
  }

  function startConfetti() {
    const canvas = el.confettiCanvas;
    canvas.classList.remove('hidden');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    const colors = ['#ff3d9a', '#00e5ff', '#a855f7', '#fbbf24', '#22c55e', '#ffffff'];
    const particles = Array.from({ length: 130 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      w: 6 + Math.random() * 8,
      h: 4 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 3,
      vy: 2 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > canvas.height + 20) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      confettiAnimId = requestAnimationFrame(tick);
    };
    tick();
  }

  function stopConfetti() {
    if (confettiAnimId) {
      cancelAnimationFrame(confettiAnimId);
      confettiAnimId = null;
    }
    el.confettiCanvas.classList.add('hidden');
  }

  // ===================== EVENT BINDINGS =====================
  el.playerCountPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    SFX.click();
    openEmojiPickerIndex = null;
    setupConfig.playerCount = Number(btn.dataset.count);
    el.playerCountPicker.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderPlayerInputs();
    refreshSetupUI();
  });

  el.targetCardsPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    SFX.click();
    setupConfig.targetCards = Number(btn.dataset.target);
    el.targetCardsPicker.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    refreshSetupUI();
  });

  el.mixModePicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.mix-card');
    if (!btn) return;
    SFX.click();
    setupConfig.mixMode = btn.dataset.mix;
    el.mixModePicker.querySelectorAll('.mix-card').forEach((b) => b.classList.toggle('active', b === btn));
    refreshSetupUI();
  });

  // Generation Filter reset
  el.btnGensResetAll.addEventListener('click', () => {
    if (setupConfig.excludedGenerations.size === 0) return;
    SFX.click();
    setupConfig.excludedGenerations.clear();
    persistExcludedGenerations();
    refreshSetupUI();
  });

  // Artist Filter controls
  function toggleArtistFilterPanel() {
    SFX.click();
    setArtistFilterOpen(!artistFilterOpen);
  }

  el.artistFilterToggle.addEventListener('click', toggleArtistFilterPanel);
  el.artistFilterToggle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      toggleArtistFilterPanel();
    }
  });

  el.artistSearchInput.addEventListener('input', (e) => {
    artistSearchQuery = e.target.value;
    renderArtistFilter();
  });

  el.btnClearArtistSearch.addEventListener('click', () => {
    SFX.click();
    artistSearchQuery = '';
    el.artistSearchInput.value = '';
    el.artistSearchInput.focus();
    renderArtistFilter();
  });

  el.btnArtistsSelectAll.addEventListener('click', () => {
    const visible = getFilteredArtistEntries();
    if (visible.length === 0) return;
    SFX.click();
    visible.forEach((entry) => setupConfig.excludedArtists.delete(entry.artist));
    persistExcludedArtists();
    refreshSetupUI();
  });

  el.btnArtistsDeselectAll.addEventListener('click', () => {
    const visible = getFilteredArtistEntries();
    if (visible.length === 0) return;
    SFX.click();
    visible.forEach((entry) => setupConfig.excludedArtists.add(entry.artist));
    persistExcludedArtists();
    refreshSetupUI();
  });

  el.btnArtistsSortToggle.addEventListener('click', () => {
    SFX.click();
    artistSortMode = artistSortMode === 'count' ? 'alpha' : 'count';
    renderArtistFilter();
  });

  // Setup Session Deck reset
  el.btnResetSessionDeck.addEventListener('click', () => {
    SFX.click();
    const res = game.requestFullDeck({
      mixMode: setupConfig.mixMode,
      excludedArtists: setupConfig.excludedArtists,
      excludedGenerations: setupConfig.excludedGenerations
    });
    if (deckHintTimer) clearTimeout(deckHintTimer);
    el.setupDeckHint.textContent = `✓ Teljes pakli visszaállítva! Mind a ${res.totalEligible} aktív dal újra bekerült a munkamenet pakliba.`;
    deckHintTimer = setTimeout(() => {
      deckHintTimer = null;
      refreshSetupUI();
    }, 4200);
    refreshSetupUI();
  });

  function launchGame() {
    closeEmojiPicker();
    const names = setupConfig.playerNames.slice(0, setupConfig.playerCount);
    const emojis = setupConfig.playerEmojis.slice(0, setupConfig.playerCount);
    inspectingPlayerId = null;
    activeThiefId = null;
    lastRevealSongId = null;
    soloVictoryRecord = null;
    clearSoloGuessInputs();
    resetShareButtonStates();
    clearToast();
    const startResult = game.startGame({
      playerNames: names,
      playerEmojis: emojis,
      targetCards: setupConfig.targetCards,
      mixMode: setupConfig.mixMode,
      excludedArtists: Array.from(setupConfig.excludedArtists),
      excludedGenerations: Array.from(setupConfig.excludedGenerations)
    });
    if (!startResult || !startResult.ok) {
      refreshSetupUI();
      if (startResult && startResult.reason) {
        el.setupWarning.className = 'setup-warning';
        el.setupWarning.textContent = `⚠️ ${startResult.reason}`;
      }
      return false;
    }
    renderGame();
    checkAndNotifyReshuffle();
    if (game.phase === 'listen') {
      loadCurrentSongAudio(true);
    }
    return true;
  }

  el.btnStartGame.addEventListener('click', () => {
    player.unlock();
    if (launchGame()) {
      SFX.correct();
    }
  });

  el.btnPlayAgainSame.addEventListener('click', () => {
    player.unlock();
    if (launchGame()) {
      SFX.correct();
    }
  });

  el.btnPlayAgainFullDeck.addEventListener('click', () => {
    player.unlock();
    game.requestFullDeck({
      mixMode: setupConfig.mixMode,
      excludedArtists: setupConfig.excludedArtists,
      excludedGenerations: setupConfig.excludedGenerations
    });
    if (launchGame()) {
      SFX.correct();
    }
  });

  el.btnBackToSetup.addEventListener('click', () => {
    SFX.click();
    player.stop();
    clearToast();
    clearSoloGuessInputs();
    game.reset();
    refreshSetupUI();
    showScreen('setup');
  });

  el.btnRestartPrompt.addEventListener('click', () => {
    if (confirm('Biztosan visszamész a kezdőképernyőre és új játékot indítasz?')) {
      player.stop();
      clearToast();
      clearSoloGuessInputs();
      game.reset();
      refreshSetupUI();
      showScreen('setup');
    }
  });

  // Mid-game full deck refresh
  el.btnMidGameFullDeck.addEventListener('click', () => {
    const snap = game.getSnapshot();
    if (snap.restorableCount <= 0) return;
    const confirmed = confirm(
      `Teljes paklit kérsz? ${snap.restorableCount} korábban kihúzott dal visszakerül és újrakeveredik (az idővonalakon lévő és az aktuális kártyák nem ismétlődnek).`
    );
    if (!confirmed) return;
    SFX.click();
    const res = game.requestFullDeck();
    renderGame();
    showToast(
      `🔄 Teljes pakli újrakeverve! ${res.deckRemaining} szabad dal van a pakliban (${res.inPlayCount} kártya jelenleg játékban).`,
      4800
    );
    const nextSong = game.peekNextSong();
    if (nextSong) player.prefetch(nextSong);
  });

  // Audio controls
  el.btnPlayPause.addEventListener('click', () => {
    player.unlock();
    player.togglePlay();
  });
  el.btnReplay.addEventListener('click', () => {
    player.unlock();
    player.replay();
  });
  el.volumeSlider.addEventListener('input', (e) => player.setVolume(Number(e.target.value)));
  el.progressBarWrap.addEventListener('click', (e) => {
    const rect = el.progressBarWrap.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    player.seek(pct);
  });

  if (el.btnRetryAudio) {
    el.btnRetryAudio.addEventListener('click', () => {
      player.unlock();
      SFX.click();
      loadCurrentSongAudio(true, { forceRefresh: true, preferProvider: 'deezer' });
    });
  }

  el.btnFreeSwap.addEventListener('click', () => {
    player.unlock();
    const swapped = game.replaceUnplayableSong();
    if (!swapped) {
      showToast('⚠️ Nincs több szabad dal a pakliban az ingyenes cseréhez!', 3600);
      return;
    }
    SFX.click();
    clearSoloGuessInputs();
    renderGame();
    checkAndNotifyReshuffle('🎲 Ingyenes dalcsere — új rejtélyes dal érkezik!', 3600);
    loadCurrentSongAudio(true);
  });

  // Token powerups
  el.btnSkipSong.addEventListener('click', () => {
    player.unlock();
    const out = game.spendTokenToSkip();
    if (!out.ok) {
      showToast(out.reason, 2600);
      return;
    }
    SFX.token();
    clearSoloGuessInputs();
    renderGame();
    checkAndNotifyReshuffle(
      '🪙 1 zseton felhasználva — a dal visszakerült a pakliba, új rejtélyes dal érkezik!',
      3600
    );
    if (game.phase === 'listen') {
      loadCurrentSongAudio(true);
    }
  });

  el.btnBuyCard.addEventListener('click', () => {
    player.unlock();
    const out = game.spendTokensToBuyCard();
    if (!out.ok) {
      showToast(out.reason, 2800);
      return;
    }
    SFX.correct();
    clearSoloGuessInputs();
    inspectingPlayerId = null;
    activeThiefId = null;

    const boughtMsg = `🪙 3 zsetonért megvásároltad az aktuális dalt: ${out.song.artist} – ${out.song.title} (${out.song.year})!`;

    renderGame();
    if (out.winner || (Array.isArray(out.winners) && out.winners.length > 0)) {
      game.consumeReshuffleNotice();
      if (typeof game.consumeFinalRoundNotice === 'function') game.consumeFinalRoundNotice();
      return;
    }

    const finalNotice =
      typeof game.consumeFinalRoundNotice === 'function' ? game.consumeFinalRoundNotice() : null;
    const reshuffleNotice = game.consumeReshuffleNotice();
    const parts = [boughtMsg];
    if (finalNotice) parts.push(buildFinalRoundMessage(finalNotice));
    if (reshuffleNotice) {
      parts.push(
        `🔄 Elfogyott a pakli — automatikusan újrakevertük a szabad dalokat (${reshuffleNotice.deckSize} dal)!`
      );
    }
    showToast(parts.join(' · '), finalNotice || reshuffleNotice ? 6200 : 5000);

    if ((out.needsNewSong || out.finalRoundAdvanced) && game.phase === 'listen') {
      loadCurrentSongAudio(true);
    }
  });

  // Placement & Steal & Solo Guess & Reveal controls
  el.btnLockPlacement.addEventListener('click', () => {
    const out = game.lockPlacement();
    if (!out.ok) {
      showToast(out.reason || 'Válassz helyet!', 2400);
      return;
    }
    activeThiefId = null;
    inspectingPlayerId = null;
    if (game.phase === 'reveal') {
      playRevealSfx();
      renderGame();
      checkAndNotifyFinalRound();
    } else {
      SFX.place();
      renderGame();
    }
  });

  el.btnBackToPlace.addEventListener('click', () => {
    SFX.click();
    activeThiefId = null;
    game.backToPlacement();
    renderGame();
  });

  function submitSoloGuess() {
    if (game.phase !== 'solo_guess') return;
    if (typeof game.submitSoloGuessAndReveal !== 'function') return;
    const guessPayload = {
      dateGuess: el.soloDateInput ? el.soloDateInput.value.trim() : '',
      artistGuess: el.soloArtistInput ? el.soloArtistInput.value.trim() : '',
      titleGuess: el.soloTitleInput ? el.soloTitleInput.value.trim() : '',
      albumGuess: el.soloAlbumInput ? el.soloAlbumInput.value.trim() : ''
    };
    const out = game.submitSoloGuessAndReveal(guessPayload, currentTrackMeta);
    if (!out || !out.ok) return;
    playRevealSfx();
    renderGame();
    checkAndNotifyFinalRound();
  }

  if (el.btnSoloBackToPlace) {
    el.btnSoloBackToPlace.addEventListener('click', () => {
      SFX.click();
      game.backToPlacement();
      renderGame();
    });
  }

  if (el.btnSoloReveal) {
    el.btnSoloReveal.addEventListener('click', submitSoloGuess);
  }

  [el.soloDateInput, el.soloArtistInput, el.soloTitleInput, el.soloAlbumInput].forEach((inp) => {
    if (!inp) return;
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitSoloGuess();
      }
    });
  });

  function playRevealSfx() {
    const res = game.lastResolution;
    if (!res) return;
    if (res.outcome === 'active_won') SFX.correct();
    else if (res.outcome === 'stolen') SFX.steal();
    else SFX.wrong();
  }

  el.btnRevealNow.addEventListener('click', () => {
    activeThiefId = null;
    inspectingPlayerId = null;
    game.revealTurn();
    playRevealSfx();
    renderGame();
    checkAndNotifyFinalRound();
  });

  // Share / copy links on Reveal
  el.btnCopyYoutube.addEventListener('click', () => handleShareCopy('youtube', el.btnCopyYoutube));
  el.btnCopyApple.addEventListener('click', () => handleShareCopy('apple', el.btnCopyApple));
  el.btnCopySpotify.addEventListener('click', () => handleShareCopy('spotify', el.btnCopySpotify));

  el.btnBonusYes.addEventListener('click', () => {
    if (game.awardBonusToken(true)) {
      SFX.token();
      renderGame();
    }
  });

  el.btnBonusNo.addEventListener('click', () => {
    if (game.awardBonusToken(false)) {
      SFX.click();
      renderGame();
    }
  });

  el.btnNextTurn.addEventListener('click', () => {
    player.unlock();
    SFX.click();
    inspectingPlayerId = null;
    activeThiefId = null;
    clearSoloGuessInputs();
    const snap = game.nextTurn();
    renderGame();
    if (snap.phase === 'listen') {
      checkAndNotifyReshuffle();
      loadCurrentSongAudio(true);
    } else {
      game.consumeReshuffleNotice();
    }
  });

  // Topbar controls & modal
  el.btnToggleSfx.addEventListener('click', () => {
    SFX.muted = !SFX.muted;
    el.btnToggleSfx.textContent = SFX.muted ? '🔇' : '🔊';
    if (!SFX.muted) SFX.click();
  });

  el.btnOpenRules.addEventListener('click', () => {
    SFX.click();
    el.rulesModal.classList.remove('hidden');
  });

  el.btnCloseRules.addEventListener('click', () => {
    SFX.click();
    el.rulesModal.classList.add('hidden');
  });

  el.rulesModal.addEventListener('click', (e) => {
    if (e.target === el.rulesModal) el.rulesModal.classList.add('hidden');
  });

  if (el.btnRandomAllIcons) {
    el.btnRandomAllIcons.addEventListener('click', (e) => {
      e.stopPropagation();
      SFX.click();
      randomizeAllPlayerEmojis();
      openEmojiPickerIndex = null;
      renderPlayerInputs();
    });
  }

  document.addEventListener('click', () => {
    if (openEmojiPickerIndex !== null) {
      closeEmojiPicker();
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.code === 'Escape' && e.target === el.artistSearchInput && artistSearchQuery) {
        artistSearchQuery = '';
        el.artistSearchInput.value = '';
        renderArtistFilter();
      }
      return;
    }

    if (e.code === 'Escape' && openEmojiPickerIndex !== null) {
      closeEmojiPicker();
      return;
    }

    if (e.code === 'Escape' && !el.rulesModal.classList.contains('hidden')) {
      el.rulesModal.classList.add('hidden');
      return;
    }

    if (e.code === 'Space' && game.phase !== 'setup' && game.phase !== 'gameover') {
      e.preventDefault();
      player.togglePlay();
    }
  });

  // Initial boot
  setArtistFilterOpen(false);
  renderPlayerInputs();
  refreshSetupUI();
  showScreen('setup');
})();
