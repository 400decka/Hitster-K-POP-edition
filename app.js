// K-Pop Hitster — UI Controller & Interactive Game Loop

(function () {
  const { SONGS, MusicPlayer, SFX, HitsterGame, PLAYER_THEMES, MAX_TOKENS, getEligibleSongs } = window.KpopHitster;

  const SESSION_USED_KEY = 'kpop_hitster_session_used_v1';
  const EXCLUDED_ARTISTS_KEY = 'kpop_hitster_excluded_artists_v1';
  const DEFAULT_DECK_HINT =
    'Megnyitástól bezárásig nem ismétlődnek a kihúzott dalok; ha elfogy a pakli, automatikusan újrakeveredik.';

  const VALID_SONG_IDS = new Set(SONGS.map((s) => s.id));
  const VALID_ARTISTS = new Set(SONGS.map((s) => s.artist));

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

  const LANG_META = {
    KR: { flag: '🇰🇷', label: 'KR' },
    JP: { flag: '🇯🇵', label: 'JP' },
    EN: { flag: '🇬🇧', label: 'EN' },
    CN: { flag: '🇨🇳', label: 'CN' }
  };

  const DEFAULT_NAMES = ['Mina', 'Jungkook', 'Sora', 'Haneul'];

  const game = new HitsterGame(SONGS, {
    initialUsedIds: readSessionList(SESSION_USED_KEY).filter((id) => VALID_SONG_IDS.has(id)),
    onSessionChange: (usedIds) => writeSessionList(SESSION_USED_KEY, usedIds)
  });
  const player = new MusicPlayer();

  // Local UI state
  let setupConfig = {
    playerCount: 2,
    playerNames: [...DEFAULT_NAMES],
    targetCards: 10,
    mixMode: 'all',
    excludedArtists: new Set(readSessionList(EXCLUDED_ARTISTS_KEY).filter((a) => VALID_ARTISTS.has(a)))
  };
  let artistFilterOpen = false;
  let artistSearchQuery = '';
  let artistSortMode = 'count'; // 'count' | 'alpha'
  let deckHintTimer = null;
  let inspectingPlayerId = null; // allows peeking at other players' timelines
  let activeThiefId = null;      // opponent currently choosing a steal slot
  let currentArtworkUrl = '';
  let toastTimer = null;
  let confettiAnimId = null;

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
    playerInputs: $('playerInputs'),
    targetCardsPicker: $('targetCardsPicker'),
    mixModePicker: $('mixModePicker'),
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
    btnStartGame: $('btnStartGame'),

    // Game board
    scoreboard: $('scoreboard'),
    turnBadge: $('turnBadge'),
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
    btnFreeSwap: $('btnFreeSwap'),
    tokenActions: $('tokenActions'),
    btnSkipSong: $('btnSkipSong'),
    btnBuyCard: $('btnBuyCard'),

    // Panels
    panelListen: $('panelListen'),
    panelSteal: $('panelSteal'),
    panelReveal: $('panelReveal'),
    listenHeading: $('listenHeading'),
    placementPreview: $('placementPreview'),
    btnLockPlacement: $('btnLockPlacement'),

    stealHint: $('stealHint'),
    stealRoster: $('stealRoster'),
    stealSelectingTip: $('stealSelectingTip'),
    btnBackToPlace: $('btnBackToPlace'),
    btnRevealNow: $('btnRevealNow'),

    revealBanner: $('revealBanner'),
    revealYear: $('revealYear'),
    revealBadges: $('revealBadges'),
    revealTitle: $('revealTitle'),
    revealArtist: $('revealArtist'),
    revealNote: $('revealNote'),
    bonusBox: $('bonusBox'),
    bonusQuestion: $('bonusQuestion'),
    btnBonusYes: $('btnBonusYes'),
    btnBonusNo: $('btnBonusNo'),
    btnNextTurn: $('btnNextTurn'),

    toastBanner: $('toastBanner'),
    timelineOwnerDot: $('timelineOwnerDot'),
    timelineOwnerTitle: $('timelineOwnerTitle'),
    timelineCount: $('timelineCount'),
    timelineTabs: $('timelineTabs'),
    timelineTrack: $('timelineTrack'),

    // Victory
    victoryName: $('victoryName'),
    victorySub: $('victorySub'),
    victoryStats: $('victoryStats'),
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
      el.audioStatus.textContent = '⏸ Szüneteltetve — kattints a ▶ gombra a hallgatáshoz';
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

  async function loadCurrentSongAudio(autoplay = true) {
    const song = game.currentSong;
    if (!song) return;

    currentArtworkUrl = '';
    el.vinylArtwork.classList.add('hidden');
    el.vinylArtwork.removeAttribute('src');
    el.vinylMystery.classList.remove('hidden');
    el.progressFill.style.width = '0%';
    el.timeCurrent.textContent = '0:00';
    el.timeDuration.textContent = '0:30';

    const resolved = await player.loadSong(song, autoplay);
    if (resolved && game.currentSong && game.currentSong.id === song.id) {
      currentArtworkUrl = resolved.artworkUrl || '';
      if (game.phase === 'reveal' && currentArtworkUrl) {
        revealVinylArtwork();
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
  function getMixArtistEntries(mixMode = setupConfig.mixMode) {
    const pool = getEligibleSongs(SONGS, mixMode, []);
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
    const sorted = sortArtistEntries(getMixArtistEntries(setupConfig.mixMode));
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
    const mixEntries = sortArtistEntries(getMixArtistEntries(setupConfig.mixMode));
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
        : 'Nincs megjeleníthető előadó ebben a mixben.';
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
    // Per-mix counts reflecting currently active artist exclusions
    const allEligible = getEligibleSongs(SONGS, 'all', setupConfig.excludedArtists);
    const allCounts = { KR: 0, JP: 0, EN: 0, CN: 0 };
    for (const s of allEligible) {
      if (allCounts[s.lang] !== undefined) allCounts[s.lang]++;
    }
    const nonKrEligible = allCounts.JP + allCounts.EN + allCounts.CN;

    el.mixCountAll.textContent = `${allEligible.length} dal (${allCounts.KR} KR · ${allCounts.JP} JP · ${allCounts.EN} EN · ${allCounts.CN} CN)`;
    el.mixCountNonKr.textContent = `${nonKrEligible} dal kizárólag japán, angol és kínai kiadásokból`;

    // Active pool stats for current mixMode + excludedArtists
    const activeEligible = getEligibleSongs(SONGS, setupConfig.mixMode, setupConfig.excludedArtists);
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
      excludedArtists: setupConfig.excludedArtists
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
      el.setupWarning.textContent = `⚠️ Legalább ${minNeeded} dal szükséges ${setupConfig.playerCount} játékoshoz (jelenleg csak ${activeEligible.length} aktív dal van). Engedélyezz több előadót vagy válassz másik mixet!`;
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

  function refreshSetupUI() {
    renderArtistFilter();
    renderSetupStats();
  }

  function renderPlayerInputs() {
    el.playerInputs.innerHTML = '';
    for (let i = 0; i < setupConfig.playerCount; i++) {
      const theme = PLAYER_THEMES[i % PLAYER_THEMES.length];
      const row = document.createElement('div');
      row.className = 'player-input-row';
      row.innerHTML = `
        <div class="player-avatar-dot" style="background:${theme.glow}; border:1px solid ${theme.color};">
          ${theme.emoji}
        </div>
        <input
          type="text"
          maxlength="18"
          placeholder="Játékos ${i + 1} neve"
          value="${escapeHtml(setupConfig.playerNames[i] || '')}"
          data-idx="${i}"
        />
      `;
      const input = row.querySelector('input');
      input.addEventListener('input', (e) => {
        setupConfig.playerNames[i] = e.target.value;
      });
      el.playerInputs.appendChild(row);
    }
  }

  // ===================== GAME RENDER =====================
  function showScreen(name) {
    el.screenSetup.classList.toggle('hidden', name !== 'setup');
    el.screenGame.classList.toggle('hidden', name !== 'game');
    el.screenVictory.classList.toggle('hidden', name !== 'victory');
    el.btnRestartPrompt.classList.toggle('hidden', name === 'setup');
    if (name !== 'victory') stopConfetti();
  }

  function describeSlot(timeline, slotIndex) {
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
            ${p.theme.emoji}
          </div>
          <div class="score-name-wrap">
            <div class="score-name">${escapeHtml(p.name)}</div>
            <div class="score-active-tag">${isActive ? '● Aktív játékos' : 'Idővonal megtekintése'}</div>
          </div>
        </div>
        <div class="score-right">
          <div class="score-cards-count" style="color:${p.theme.color}">${p.timeline.length} / ${snap.targetCards}</div>
          <div class="score-tokens" title="${p.tokens} Hitster-zseton">${tokensHtml}</div>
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
    // During steal phase, always show the active player's timeline so stealers can place tokens
    const viewedPlayer =
      snap.phase === 'steal' || !inspectingPlayerId
        ? active
        : snap.players.find((p) => p.id === inspectingPlayerId) || active;

    const isViewingActive = viewedPlayer.id === active.id;

    el.timelineOwnerDot.style.background = viewedPlayer.theme.color;
    el.timelineOwnerDot.style.boxShadow = `0 0 12px ${viewedPlayer.theme.color}`;
    el.timelineOwnerTitle.textContent = `${viewedPlayer.name} idővonala`;
    el.timelineCount.textContent = `${viewedPlayer.timeline.length} / ${snap.targetCards} kártya`;

    // Tabs to switch inspected timeline quickly
    el.timelineTabs.innerHTML = '';
    if (snap.phase !== 'steal') {
      snap.players.forEach((p) => {
        const tab = document.createElement('button');
        tab.className = `tl-tab ${p.id === viewedPlayer.id ? 'active' : ''}`;
        tab.textContent = `${p.theme.emoji} ${p.name} (${p.timeline.length})`;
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
    const showSlots = isViewingActive && (snap.phase === 'listen' || snap.phase === 'steal');

    const res = snap.lastResolution;
    const newlyAddedSongId =
      snap.phase === 'reveal' && res && res.cardRecipientId === viewedPlayer.id
        ? res.song.id
        : snap.buyCardNotice && isViewingActive
        ? snap.buyCardNotice.song.id
        : null;

    const appendSlot = (slotIdx) => {
      if (!showSlots) return;
      const btn = document.createElement('button');
      btn.className = 'tl-slot';

      const isActiveSelected = snap.selectedSlot === slotIdx;
      const stealAtSlot = snap.steals.find((s) => s.slotIndex === slotIdx);

      let rangeLabel = '';
      if (slotIdx === 0 && tl.length > 0) rangeLabel = `≤ ${tl[0].year}`;
      else if (slotIdx === tl.length && tl.length > 0) rangeLabel = `≥ ${tl[tl.length - 1].year}`;
      else if (tl.length > 0) rangeLabel = `${tl[slotIdx - 1].year}–${tl[slotIdx].year}`;

      if (snap.phase === 'listen') {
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
          game.selectSlot(slotIdx);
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
            const out = game.placeSteal(activeThiefId, slotIdx);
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

    el.turnBadge.textContent = `${snap.roundNumber}. kör · ${active.theme.emoji} ${active.name} következik`;
    el.turnBadge.style.borderColor = active.theme.color;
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
    el.panelReveal.classList.toggle('hidden', snap.phase !== 'reveal');

    if (snap.phase === 'listen') {
      el.listenHeading.textContent = `${active.name}, hová kerül ez a dal?`;
      if (snap.selectedSlot !== null) {
        const desc = describeSlot(active.timeline, snap.selectedSlot);
        el.placementPreview.textContent = `📍 Kiválasztott hely: ${desc}`;
        el.placementPreview.classList.add('chosen');
        el.btnLockPlacement.disabled = false;
      } else {
        el.placementPreview.textContent = 'Kattints egy "+ Ide teszem" helyre az idővonalon!';
        el.placementPreview.classList.remove('chosen');
        el.btnLockPlacement.disabled = true;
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
        btn.className = `steal-player-btn ${isSelecting ? 'selecting' : ''} ${existingSteal ? 'placed' : ''}`;

        if (existingSteal) {
          btn.innerHTML = `${opp.theme.emoji} ${escapeHtml(opp.name)} — <strong>Rablás letéve ✓</strong> (visszavonás)`;
          btn.addEventListener('click', () => {
            SFX.click();
            game.cancelSteal(opp.id);
            activeThiefId = null;
            renderGame();
          });
        } else {
          const canAfford = opp.tokens >= 1;
          btn.disabled = !canAfford;
          btn.innerHTML = `${opp.theme.emoji} ${escapeHtml(opp.name)} (${opp.tokens} 🪙) — ${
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

      el.revealBanner.className = 'reveal-banner';
      if (res.outcome === 'active_won') {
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
      el.revealNote.textContent = song.note || '';

      // Bonus token toggle
      const atMax = active.tokens >= MAX_TOKENS && !snap.bonusAwardedThisTurn;
      el.bonusQuestion.textContent = atMax
        ? `${active.name} már elérte a maximum 5 zsetont.`
        : `Eltalálta ${active.name} az előadót ÉS a dal címét?`;
      el.btnBonusYes.disabled = atMax;
      el.btnBonusYes.classList.toggle('active', snap.bonusAwardedThisTurn);
      el.btnBonusNo.classList.toggle('active', !snap.bonusAwardedThisTurn);

      el.btnNextTurn.textContent = snap.winner
        ? `🏆 Eredményhirdetés (${snap.winner.name} nyert!)`
        : 'Következő kör →';

      // Auto-focus stealer's timeline if someone stole the card so everyone sees it inserted!
      if (res.outcome === 'stolen' && res.cardRecipientId && inspectingPlayerId === null) {
        inspectingPlayerId = res.cardRecipientId;
      }
    }

    renderTimeline(snap);
  }

  // ===================== VICTORY SCREEN & CONFETTI =====================
  function renderVictory(snap) {
    player.stop();
    showScreen('victory');
    SFX.win();

    const champ = snap.winner;
    el.victoryName.textContent = `${champ.theme.emoji} ${champ.name} a K-Pop Hitster Bajnok!`;
    el.victorySub.textContent = snap.exhaustedGameEnd
      ? `Elfogyott az összes szabad dal a pakliból! ${champ.name} nyert a legtöbb kártyával (${champ.timeline.length} kártya, ${champ.tokens} zseton) ${snap.roundNumber} kör alatt!`
      : `${champ.timeline.length} kártyát gyűjtött össze ${snap.roundNumber} kör alatt!`;

    el.victoryDeckStatus.textContent =
      snap.sessionRemainingCount > 0
        ? `🃏 Munkamenet pakli: ${snap.sessionRemainingCount} / ${snap.deckTotalEligible} fel nem használt dal maradt (${snap.sessionUsedCount} már lejátszva).`
        : `🃏 Mind a ${snap.deckTotalEligible} aktív dal sorra került ebben a munkamenetben — a következő kör automatikusan újrakeveri a teljes paklit!`;

    el.btnPlayAgainSame.textContent =
      snap.sessionRemainingCount > 0
        ? '🔁 Új kör (maradék pakliból)'
        : '🔁 Új kör (automatikus újrakeveréssel)';
    el.btnPlayAgainFullDeck.disabled = snap.sessionUsedCount <= 0;

    const sortedPlayers = snap.players
      .slice()
      .sort((a, b) => b.timeline.length - a.timeline.length || b.tokens - a.tokens);

    el.victoryStats.innerHTML = sortedPlayers
      .map(
        (p, idx) => `
        <div class="v-stat-card" style="border-color:${idx === 0 ? p.theme.color : 'rgba(255,255,255,0.1)'}">
          <div class="v-stat-name">${idx === 0 ? '👑 ' : `${idx + 1}. `}${p.theme.emoji} ${escapeHtml(p.name)}</div>
          <div class="v-stat-line">Kártyák: <strong>${p.timeline.length} / ${snap.targetCards}</strong> · Zseton: ${p.tokens} 🪙</div>
          <div class="v-stat-line">Helyes: ${p.stats.correct} · Rablás: ${p.stats.stealsWon} · Bónusz: ${p.stats.bonusTokens}</div>
        </div>
      `
      )
      .join('');

    el.victoryTimeline.innerHTML = champ.timeline
      .map(
        (card) => `
        <div class="tl-card">
          <div class="tl-card-top">
            <span class="tl-year">${card.year}</span>
            ${langPillHtml(card.lang)}
          </div>
          <div class="tl-card-body">
            <div class="tl-title">${escapeHtml(card.title)}</div>
            <div class="tl-artist">${escapeHtml(card.artist)}</div>
          </div>
          <div class="tl-gen">${escapeHtml(card.gen)}</div>
        </div>
      `
      )
      .join('');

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
      excludedArtists: setupConfig.excludedArtists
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
    const names = setupConfig.playerNames.slice(0, setupConfig.playerCount);
    inspectingPlayerId = null;
    activeThiefId = null;
    clearToast();
    const startResult = game.startGame({
      playerNames: names,
      targetCards: setupConfig.targetCards,
      mixMode: setupConfig.mixMode,
      excludedArtists: Array.from(setupConfig.excludedArtists)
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
    if (launchGame()) {
      SFX.correct();
    }
  });

  el.btnPlayAgainSame.addEventListener('click', () => {
    if (launchGame()) {
      SFX.correct();
    }
  });

  el.btnPlayAgainFullDeck.addEventListener('click', () => {
    game.requestFullDeck({
      mixMode: setupConfig.mixMode,
      excludedArtists: setupConfig.excludedArtists
    });
    if (launchGame()) {
      SFX.correct();
    }
  });

  el.btnBackToSetup.addEventListener('click', () => {
    SFX.click();
    player.stop();
    clearToast();
    game.reset();
    refreshSetupUI();
    showScreen('setup');
  });

  el.btnRestartPrompt.addEventListener('click', () => {
    if (confirm('Biztosan visszamész a kezdőképernyőre és új játékot indítasz?')) {
      player.stop();
      clearToast();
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
  el.btnPlayPause.addEventListener('click', () => player.togglePlay());
  el.btnReplay.addEventListener('click', () => player.replay());
  el.volumeSlider.addEventListener('input', (e) => player.setVolume(Number(e.target.value)));
  el.progressBarWrap.addEventListener('click', (e) => {
    const rect = el.progressBarWrap.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    player.seek(pct);
  });

  el.btnFreeSwap.addEventListener('click', () => {
    const swapped = game.replaceUnplayableSong();
    if (!swapped) {
      showToast('⚠️ Nincs több szabad dal a pakliban az ingyenes cseréhez!', 3600);
      return;
    }
    SFX.click();
    renderGame();
    checkAndNotifyReshuffle('🎲 Ingyenes dalcsere — új rejtélyes dal érkezik!', 3600);
    loadCurrentSongAudio(true);
  });

  // Token powerups
  el.btnSkipSong.addEventListener('click', () => {
    const out = game.spendTokenToSkip();
    if (!out.ok) {
      showToast(out.reason, 2600);
      return;
    }
    SFX.token();
    renderGame();
    checkAndNotifyReshuffle('🪙 1 zseton felhasználva — új rejtélyes dal érkezik!', 3200);
    if (game.phase === 'listen') {
      loadCurrentSongAudio(true);
    }
  });

  el.btnBuyCard.addEventListener('click', () => {
    const out = game.spendTokensToBuyCard();
    if (!out.ok) {
      showToast(out.reason, 2800);
      return;
    }
    SFX.correct();
    renderGame();
    if (!out.winner) {
      checkAndNotifyReshuffle(
        `🪙 3 zsetonért vásárolt kártya: ${out.song.artist} – ${out.song.title} (${out.song.year}) bekerült az idővonaladra!`,
        5000
      );
    } else {
      game.consumeReshuffleNotice();
    }
  });

  // Placement & Steal & Reveal controls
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
    } else {
      SFX.place();
    }
    renderGame();
  });

  el.btnBackToPlace.addEventListener('click', () => {
    SFX.click();
    activeThiefId = null;
    game.backToPlacement();
    renderGame();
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
  });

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
    SFX.click();
    inspectingPlayerId = null;
    activeThiefId = null;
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
