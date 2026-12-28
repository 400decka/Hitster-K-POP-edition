// K-Pop Hitster — UI Controller & Interactive Game Loop

(function () {
  const { SONGS, MusicPlayer, SFX, HitsterGame, PLAYER_THEMES, MAX_TOKENS } = window.KpopHitster;

  const LANG_META = {
    KR: { flag: '🇰🇷', label: 'KR' },
    JP: { flag: '🇯🇵', label: 'JP' },
    EN: { flag: '🇬🇧', label: 'EN' },
    CN: { flag: '🇨🇳', label: 'CN' }
  };

  const DEFAULT_NAMES = ['Mina', 'Jungkook', 'Sora', 'Haneul'];

  const game = new HitsterGame(SONGS);
  const player = new MusicPlayer();

  // Local UI state
  let setupConfig = {
    playerCount: 2,
    playerNames: [...DEFAULT_NAMES],
    targetCards: 10,
    mixMode: 'all'
  };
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
    catalogStats: $('catalogStats'),
    mixCountAll: $('mixCountAll'),
    mixCountNonKr: $('mixCountNonKr'),
    btnStartGame: $('btnStartGame'),

    // Game board
    scoreboard: $('scoreboard'),
    turnBadge: $('turnBadge'),
    deckCounter: $('deckCounter'),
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
    btnPlayAgainSame: $('btnPlayAgainSame'),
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
    }, durationMs);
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
  function renderSetupStats() {
    const counts = { KR: 0, JP: 0, EN: 0, CN: 0 };
    for (const s of SONGS) {
      if (counts[s.lang] !== undefined) counts[s.lang]++;
    }
    const nonKr = counts.JP + counts.EN + counts.CN;

    el.mixCountAll.textContent = `${SONGS.length} dal (${counts.KR} KR · ${counts.JP} JP · ${counts.EN} EN · ${counts.CN} CN)`;
    el.mixCountNonKr.textContent = `${nonKr} dal kizárólag japán, angol és kínai kiadásokból`;

    el.catalogStats.innerHTML = `
      <span class="stat-chip">💿 ${SONGS.length} K-pop dal</span>
      <span class="stat-chip">🇰🇷 ${counts.KR} KR</span>
      <span class="stat-chip">🇯🇵 ${counts.JP} JP</span>
      <span class="stat-chip">🇬🇧 ${counts.EN} EN</span>
      <span class="stat-chip">🇨🇳 ${counts.CN} CN</span>
    `;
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
    el.deckCounter.textContent = `Pakli: ${snap.deckRemaining} dal`;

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
    el.victorySub.textContent = `${champ.timeline.length} kártyát gyűjtött össze ${snap.roundNumber} kör alatt!`;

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
  });

  el.targetCardsPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    SFX.click();
    setupConfig.targetCards = Number(btn.dataset.target);
    el.targetCardsPicker.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  el.mixModePicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.mix-card');
    if (!btn) return;
    SFX.click();
    setupConfig.mixMode = btn.dataset.mix;
    el.mixModePicker.querySelectorAll('.mix-card').forEach((b) => b.classList.toggle('active', b === btn));
  });

  function launchGame() {
    const names = setupConfig.playerNames.slice(0, setupConfig.playerCount);
    inspectingPlayerId = null;
    activeThiefId = null;
    game.startGame({
      playerNames: names,
      targetCards: setupConfig.targetCards,
      mixMode: setupConfig.mixMode
    });
    renderGame();
    loadCurrentSongAudio(true);
  }

  el.btnStartGame.addEventListener('click', () => {
    SFX.correct();
    launchGame();
  });

  el.btnPlayAgainSame.addEventListener('click', () => {
    SFX.correct();
    launchGame();
  });

  el.btnBackToSetup.addEventListener('click', () => {
    SFX.click();
    player.stop();
    showScreen('setup');
  });

  el.btnRestartPrompt.addEventListener('click', () => {
    if (confirm('Biztosan visszamész a kezdőképernyőre és új játékot indítasz?')) {
      player.stop();
      showScreen('setup');
    }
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
    SFX.click();
    game.replaceUnplayableSong();
    renderGame();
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
    showToast(`🪙 1 zseton felhasználva — új rejtélyes dal érkezik!`, 2800);
    renderGame();
    loadCurrentSongAudio(true);
  });

  el.btnBuyCard.addEventListener('click', () => {
    const out = game.spendTokensToBuyCard();
    if (!out.ok) {
      showToast(out.reason, 2800);
      return;
    }
    SFX.correct();
    if (!out.winner) {
      showToast(
        `🪙 3 zsetonért vásárolt kártya: ${out.song.artist} – ${out.song.title} (${out.song.year}) bekerült az idővonaladra!`,
        5000
      );
    }
    renderGame();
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
      loadCurrentSongAudio(true);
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
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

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
  renderSetupStats();
  renderPlayerInputs();
  showScreen('setup');
})();
