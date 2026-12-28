// K-Pop Hitster (Unofficial Fan-Made Hobby Edition) — Core Game Engine
// Hitster-inspired timeline rules; pure state machine (zero DOM coupling).

window.KpopHitster = window.KpopHitster || {};

(function () {
  const MAX_TOKENS = 5;
  const STARTING_TOKENS = 2;

  const PLAYER_THEMES = [
    { id: 'pink', name: 'Neon Pink', color: '#ff3d9a', glow: 'rgba(255, 61, 154, 0.45)', emoji: '💖' },
    { id: 'cyan', name: 'Electric Cyan', color: '#00e5ff', glow: 'rgba(0, 229, 255, 0.45)', emoji: '⚡' },
    { id: 'violet', name: 'Seoul Violet', color: '#a855f7', glow: 'rgba(168, 85, 247, 0.45)', emoji: '💜' },
    { id: 'gold', name: 'Lightstick Gold', color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.45)', emoji: '🌟' }
  ];

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function isValidPlacement(timeline, year, slotIndex) {
    if (slotIndex < 0 || slotIndex > timeline.length) return false;
    const prev = slotIndex > 0 ? timeline[slotIndex - 1] : null;
    const next = slotIndex < timeline.length ? timeline[slotIndex] : null;

    if (prev && year < prev.year) return false;
    if (next && year > next.year) return false;
    return true;
  }

  function insertChronologically(timeline, song) {
    const next = timeline.slice();
    let idx = next.findIndex((c) => c.year > song.year);
    if (idx === -1) idx = next.length;
    next.splice(idx, 0, song);
    return { timeline: next, insertedIndex: idx };
  }

  function getEligibleSongs(allSongs, mixMode = 'all', excludedArtists = null) {
    const excludedSet =
      excludedArtists instanceof Set
        ? excludedArtists
        : new Set(Array.isArray(excludedArtists) ? excludedArtists : []);

    let pool = (allSongs || []).filter((s) => !excludedSet.has(s.artist));
    if (mixMode === 'kr_only') {
      pool = pool.filter((s) => s.lang === 'KR');
    } else if (mixMode === 'jp_en_only') {
      pool = pool.filter((s) => s.lang !== 'KR');
    }
    return pool;
  }

  function buildDeck(songs, mixMode = 'all') {
    const pool = (songs || []).slice();

    if (mixMode === 'jp_en_boost') {
      // Interleave non-KR tracks more prominently near the top while still shuffling everything
      const nonKr = shuffle(pool.filter((s) => s.lang !== 'KR'));
      const kr = shuffle(pool.filter((s) => s.lang === 'KR'));
      const mixed = [];
      let i = 0;
      let j = 0;
      while (i < nonKr.length || j < kr.length) {
        if (i < nonKr.length) mixed.push(nonKr[i++]);
        if (j < kr.length) mixed.push(kr[j++]);
      }
      return mixed;
    }

    return shuffle(pool);
  }

  class HitsterGame {
    constructor(allSongs, options = {}) {
      this.allSongs = allSongs || [];
      this.sessionUsedIds = new Set(Array.isArray(options.initialUsedIds) ? options.initialUsedIds : []);
      this.onSessionChange = typeof options.onSessionChange === 'function' ? options.onSessionChange : null;
      this.excludedArtists = new Set();
      this.reset();
    }

    reset() {
      this.phase = 'setup'; // setup | listen | steal | reveal | gameover
      this.targetCards = 10;
      this.mixMode = 'all';
      this.players = [];
      this.deck = [];
      this.discard = [];
      this.activePlayerIndex = 0;
      this.roundNumber = 1;
      this.currentSong = null;
      this.currentTrackMeta = null;
      this.selectedSlot = null;
      this.steals = []; // [{ playerId, slotIndex }]
      this.lastResolution = null;
      this.bonusAwardedThisTurn = false;
      this.winner = null;
      this.buyCardNotice = null;
      this.pendingReshuffleNotice = null;
      this.exhaustedGameEnd = false;
    }

    _notifySessionChange() {
      if (this.onSessionChange) {
        this.onSessionChange(Array.from(this.sessionUsedIds));
      }
    }

    _getEligibleSongs(mixMode = this.mixMode, excludedArtists = this.excludedArtists) {
      return getEligibleSongs(this.allSongs, mixMode, excludedArtists);
    }

    _getInPlaySongIds() {
      const ids = new Set();
      for (const p of this.players) {
        for (const card of p.timeline) {
          ids.add(card.id);
        }
      }
      if (this.currentSong) {
        ids.add(this.currentSong.id);
      }
      return ids;
    }

    getSessionDeckStats({ mixMode = this.mixMode, excludedArtists = this.excludedArtists } = {}) {
      const eligible = this._getEligibleSongs(mixMode, excludedArtists);
      let used = 0;
      for (const s of eligible) {
        if (this.sessionUsedIds.has(s.id)) used++;
      }
      return {
        total: eligible.length,
        used,
        remaining: eligible.length - used
      };
    }

    getRestorableCardCount() {
      if (this.phase === 'setup' || this.phase === 'gameover') {
        return this.getSessionDeckStats().used;
      }
      const eligible = this._getEligibleSongs();
      const inPlay = this._getInPlaySongIds();
      const inDeck = new Set(this.deck.map((s) => s.id));
      let restorable = 0;
      for (const s of eligible) {
        if (!inPlay.has(s.id) && !inDeck.has(s.id)) {
          restorable++;
        }
      }
      return restorable;
    }

    requestFullDeck({ mixMode = this.mixMode, excludedArtists = this.excludedArtists } = {}) {
      const midGame = this.phase === 'listen' || this.phase === 'steal' || this.phase === 'reveal';
      if (midGame) {
        const inPlay = this._getInPlaySongIds();
        const eligible = this._getEligibleSongs(this.mixMode, this.excludedArtists);
        this.sessionUsedIds = new Set(inPlay);
        const refill = eligible.filter((s) => !inPlay.has(s.id));
        this.deck = buildDeck(refill, this.mixMode);
        this.discard = [];
        this._notifySessionChange();
        return {
          ok: true,
          midGame: true,
          deckRemaining: this.deck.length,
          totalEligible: eligible.length,
          inPlayCount: inPlay.size
        };
      }

      this.sessionUsedIds.clear();
      this.discard = [];
      this._notifySessionChange();
      const stats = this.getSessionDeckStats({ mixMode, excludedArtists });
      return {
        ok: true,
        midGame: false,
        deckRemaining: stats.remaining,
        totalEligible: stats.total,
        inPlayCount: 0
      };
    }

    consumeReshuffleNotice() {
      const notice = this.pendingReshuffleNotice;
      this.pendingReshuffleNotice = null;
      return notice;
    }

    startGame({ playerNames, targetCards = 10, mixMode = 'all', excludedArtists = [] }) {
      const excludedSet =
        excludedArtists instanceof Set ? new Set(excludedArtists) : new Set(excludedArtists || []);
      const eligible = getEligibleSongs(this.allSongs, mixMode, excludedSet);
      const minNeeded = playerNames.length + 1;

      if (eligible.length < minNeeded) {
        return {
          ok: false,
          reason: `Legalább ${minNeeded} dal szükséges ${playerNames.length} játékoshoz! Engedélyezz több előadót.`
        };
      }

      this.reset();
      this.targetCards = targetCards;
      this.mixMode = mixMode;
      this.excludedArtists = excludedSet;

      const unused = eligible.filter((s) => !this.sessionUsedIds.has(s.id));
      this.deck = buildDeck(unused, mixMode);

      const cleanNames = playerNames.map((n, i) => (n && n.trim() ? n.trim() : `Játékos ${i + 1}`));

      // Initialize players first so auto-reshuffle during start-card dealing knows already-dealt cards
      this.players = cleanNames.map((name, idx) => {
        const theme = PLAYER_THEMES[idx % PLAYER_THEMES.length];
        return {
          id: `p${idx + 1}`,
          index: idx,
          name,
          theme,
          tokens: STARTING_TOKENS,
          timeline: [],
          stats: {
            correct: 0,
            wrong: 0,
            stealsWon: 0,
            bonusTokens: 0,
            cardsBought: 0
          }
        };
      });

      for (const p of this.players) {
        const startCard = this._drawFromDeck();
        if (startCard) p.timeline.push(startCard);
      }

      this.activePlayerIndex = 0;
      this.roundNumber = 1;
      this.phase = 'listen';
      this.drawNextSong();
      return { ok: true, snapshot: this.getSnapshot() };
    }

    _drawFromDeck() {
      if (this.deck.length === 0) {
        const eligible = this._getEligibleSongs();
        const inPlay = this._getInPlaySongIds();
        const refill = eligible.filter((s) => !inPlay.has(s.id));
        if (refill.length === 0) {
          return null;
        }
        for (const s of refill) {
          this.sessionUsedIds.delete(s.id);
        }
        this.discard = [];
        this.deck = buildDeck(refill, this.mixMode);
        this.pendingReshuffleNotice = {
          type: 'auto',
          deckSize: this.deck.length
        };
      }

      const song = this.deck.shift() || null;
      if (song) {
        this.sessionUsedIds.add(song.id);
        this._notifySessionChange();
      }
      return song;
    }

    peekNextSong() {
      return this.deck.length > 0 ? this.deck[0] : null;
    }

    getActivePlayer() {
      return this.players[this.activePlayerIndex] || null;
    }

    drawNextSong() {
      const next = this._drawFromDeck();
      this.currentSong = next;
      this.currentTrackMeta = null;
      this.selectedSlot = null;
      this.steals = [];
      this.lastResolution = null;
      this.bonusAwardedThisTurn = false;
      this.buyCardNotice = null;

      if (!next && this.players.length > 0) {
        const sorted = this.players
          .slice()
          .sort((a, b) => b.timeline.length - a.timeline.length || b.tokens - a.tokens);
        this.winner = sorted[0];
        this.exhaustedGameEnd = true;
        this.phase = 'gameover';
      }

      return this.currentSong;
    }

    // Used when a song's preview fails to load — free swap without spending a token
    replaceUnplayableSong() {
      const next = this._drawFromDeck();
      if (!next) {
        return null;
      }
      if (this.currentSong) {
        this.discard.push(this.currentSong);
      }
      this.selectedSlot = null;
      this.currentSong = next;
      this.currentTrackMeta = null;
      return this.currentSong;
    }

    selectSlot(slotIndex) {
      if (this.phase !== 'listen') return false;
      const active = this.getActivePlayer();
      if (!active) return false;
      if (slotIndex < 0 || slotIndex > active.timeline.length) return false;
      this.selectedSlot = slotIndex;
      return true;
    }

    spendTokenToSkip() {
      if (this.phase !== 'listen') return { ok: false, reason: 'Csak hallgatás közben cserélhetsz dalt.' };
      const active = this.getActivePlayer();
      if (!active || active.tokens < 1) return { ok: false, reason: 'Nincs elég zsetonod!' };

      if (this.deck.length === 0) {
        const inPlay = this._getInPlaySongIds();
        const hasAnyOther = this._getEligibleSongs().some((s) => !inPlay.has(s.id));
        if (!hasAnyOther) {
          return { ok: false, reason: 'Nincs több szabad dal a pakliban a cseréhez!' };
        }
      }

      active.tokens -= 1;
      if (this.currentSong) this.discard.push(this.currentSong);
      this.drawNextSong();
      return { ok: true, song: this.currentSong };
    }

    spendTokensToBuyCard() {
      if (this.phase !== 'listen') return { ok: false, reason: 'Csak a köröd elején vehetsz kártyát.' };
      const active = this.getActivePlayer();
      if (!active || active.tokens < 3) return { ok: false, reason: '3 zseton szükséges egy kártya megvásárlásához!' };

      const boughtSong = this._drawFromDeck();
      if (!boughtSong) return { ok: false, reason: 'Elfogyott a pakli!' };

      active.tokens -= 3;
      const { timeline, insertedIndex } = insertChronologically(active.timeline, boughtSong);
      active.timeline = timeline;
      active.stats.cardsBought += 1;
      this.selectedSlot = null; // reset any pending slot since timeline length changed
      this.buyCardNotice = {
        playerName: active.name,
        song: boughtSong,
        insertedIndex
      };

      // Check immediate win
      if (active.timeline.length >= this.targetCards) {
        this.winner = active;
        this.phase = 'gameover';
      }

      return { ok: true, song: boughtSong, winner: this.winner };
    }

    lockPlacement() {
      if (this.phase !== 'listen' || this.selectedSlot === null) {
        return { ok: false, reason: 'Előbb válassz egy helyet az idővonalon!' };
      }

      // Check if any opponent actually has tokens to steal
      const anyOpponentCanSteal = this.players.some(
        (p, idx) => idx !== this.activePlayerIndex && p.tokens >= 1
      );

      if (anyOpponentCanSteal) {
        this.phase = 'steal';
      } else {
        // Nobody has tokens to steal -> reveal directly!
        return this.revealTurn();
      }

      return { ok: true, phase: this.phase };
    }

    backToPlacement() {
      if (this.phase !== 'steal') return false;
      // Refund any steals placed during this window
      for (const s of this.steals) {
        const p = this.players.find((pl) => pl.id === s.playerId);
        if (p) p.tokens = Math.min(MAX_TOKENS, p.tokens + 1);
      }
      this.steals = [];
      this.phase = 'listen';
      return true;
    }

    placeSteal(playerId, slotIndex) {
      if (this.phase !== 'steal') return { ok: false, reason: 'Most nem lehet rabolni.' };
      const active = this.getActivePlayer();
      const thief = this.players.find((p) => p.id === playerId);

      if (!thief || thief.id === active.id) return { ok: false, reason: 'Saját körödben nem rabolhatsz.' };
      if (slotIndex === this.selectedSlot) return { ok: false, reason: 'Az aktív játékos helyére nem tehetsz rablás-zsetont!' };
      if (slotIndex < 0 || slotIndex > active.timeline.length) return { ok: false, reason: 'Érvénytelen hely.' };
      if (this.steals.some((s) => s.slotIndex === slotIndex)) {
        return { ok: false, reason: 'Ezt a helyet már lefoglalta valaki más!' };
      }

      const existing = this.steals.find((s) => s.playerId === playerId);
      if (existing) {
        // Move existing steal token to a new slot without charging another token
        existing.slotIndex = slotIndex;
        return { ok: true, moved: true };
      }

      if (thief.tokens < 1) return { ok: false, reason: 'Nincs elég zsetonod a rabláshoz!' };
      thief.tokens -= 1;
      this.steals.push({ playerId, slotIndex });
      return { ok: true, moved: false };
    }

    cancelSteal(playerId) {
      if (this.phase !== 'steal') return false;
      const idx = this.steals.findIndex((s) => s.playerId === playerId);
      if (idx === -1) return false;
      this.steals.splice(idx, 1);
      const thief = this.players.find((p) => p.id === playerId);
      if (thief) thief.tokens = Math.min(MAX_TOKENS, thief.tokens + 1);
      return true;
    }

    revealTurn() {
      if (this.phase !== 'steal' && this.phase !== 'listen') return { ok: false };
      const active = this.getActivePlayer();
      const song = this.currentSong;
      const activeCorrect = isValidPlacement(active.timeline, song.year, this.selectedSlot);

      let outcome = 'missed'; // 'active_won' | 'stolen' | 'missed'
      let cardRecipient = null;
      let insertedIndex = -1;

      if (activeCorrect) {
        outcome = 'active_won';
        const res = insertChronologically(active.timeline, song);
        active.timeline = res.timeline;
        insertedIndex = res.insertedIndex;
        active.stats.correct += 1;
        cardRecipient = active;
      } else {
        active.stats.wrong += 1;
        // Check stealers in chronological order of their steal bids
        const winningSteal = this.steals.find((s) =>
          isValidPlacement(active.timeline, song.year, s.slotIndex)
        );
        if (winningSteal) {
          const thief = this.players.find((p) => p.id === winningSteal.playerId);
          if (thief) {
            outcome = 'stolen';
            const res = insertChronologically(thief.timeline, song);
            thief.timeline = res.timeline;
            insertedIndex = res.insertedIndex;
            thief.stats.stealsWon += 1;
            cardRecipient = thief;
          }
        } else {
          this.discard.push(song);
        }
      }

      this.lastResolution = {
        outcome,
        activePlayerId: active.id,
        activePlayerName: active.name,
        cardRecipientId: cardRecipient ? cardRecipient.id : null,
        cardRecipientName: cardRecipient ? cardRecipient.name : null,
        insertedIndex,
        song,
        activeSlot: this.selectedSlot,
        stealsCount: this.steals.length
      };

      this.phase = 'reveal';
      this.bonusAwardedThisTurn = false;

      // Check victory (either active player OR stealer could have reached targetCards!)
      const champ = this.players.find((p) => p.timeline.length >= this.targetCards);
      if (champ) {
        this.winner = champ;
      }

      return { ok: true, resolution: this.lastResolution, winner: this.winner };
    }

    awardBonusToken(award) {
      if (this.phase !== 'reveal') return false;
      const active = this.getActivePlayer();
      if (!active) return false;

      if (award && !this.bonusAwardedThisTurn) {
        if (active.tokens < MAX_TOKENS) {
          active.tokens += 1;
          active.stats.bonusTokens += 1;
          this.bonusAwardedThisTurn = true;
          return true;
        }
      } else if (!award && this.bonusAwardedThisTurn) {
        active.tokens = Math.max(0, active.tokens - 1);
        active.stats.bonusTokens = Math.max(0, active.stats.bonusTokens - 1);
        this.bonusAwardedThisTurn = false;
        return true;
      }
      return false;
    }

    nextTurn() {
      if (this.phase !== 'reveal') return this.getSnapshot();

      if (this.winner) {
        this.phase = 'gameover';
        return this.getSnapshot();
      }

      this.activePlayerIndex = (this.activePlayerIndex + 1) % this.players.length;
      if (this.activePlayerIndex === 0) {
        this.roundNumber += 1;
      }
      this.phase = 'listen';
      this.drawNextSong();
      return this.getSnapshot();
    }

    getSnapshot() {
      const sessionStats = this.getSessionDeckStats();
      return {
        phase: this.phase,
        targetCards: this.targetCards,
        mixMode: this.mixMode,
        players: this.players,
        activePlayer: this.getActivePlayer(),
        activePlayerIndex: this.activePlayerIndex,
        roundNumber: this.roundNumber,
        currentSong: this.currentSong,
        selectedSlot: this.selectedSlot,
        steals: this.steals,
        lastResolution: this.lastResolution,
        bonusAwardedThisTurn: this.bonusAwardedThisTurn,
        winner: this.winner,
        deckRemaining: this.deck.length,
        deckTotalEligible: sessionStats.total,
        sessionUsedCount: sessionStats.used,
        sessionRemainingCount: sessionStats.remaining,
        restorableCount: this.getRestorableCardCount(),
        excludedArtists: Array.from(this.excludedArtists),
        exhaustedGameEnd: this.exhaustedGameEnd,
        buyCardNotice: this.buyCardNotice
      };
    }
  }

  window.KpopHitster.MAX_TOKENS = MAX_TOKENS;
  window.KpopHitster.PLAYER_THEMES = PLAYER_THEMES;
  window.KpopHitster.isValidPlacement = isValidPlacement;
  window.KpopHitster.getEligibleSongs = getEligibleSongs;
  window.KpopHitster.buildDeck = buildDeck;
  window.KpopHitster.HitsterGame = HitsterGame;
})();
