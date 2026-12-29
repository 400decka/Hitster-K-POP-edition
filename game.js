// K-Pop Beatline (Unofficial Fan-Made Hobby Edition) — Core Game Engine
// Timeline-based music party game rules; pure state machine (zero DOM coupling).

window.KpopBeatline = window.KpopBeatline || {};

(function () {
  const MAX_TOKENS = 5;
  const STARTING_TOKENS = 2;

  const GENERATIONS = ['1st Gen', '2nd Gen', '3rd Gen', '4th Gen', '5th Gen'];

  const ZOE_ARTISTS = [
    'Stray Kids',
    'ATEEZ',
    'ENHYPEN',
    'ITZY',
    'ILLIT',
    'CORTIS',
    'P1Harmony',
    'KATSEYE',
    'LE SSERAFIM',
    'aespa',
    'J.Y. Park',
    'BLACKPINK',
    'NMIXX'
  ];
  const ZOE_ARTIST_SET = new Set(ZOE_ARTISTS);

  const ZOE_FANDOM_NAMES = {
    'Stray Kids': 'STAY',
    ATEEZ: 'ATINY',
    ENHYPEN: 'ENGENE',
    ITZY: 'MIDZY',
    ILLIT: 'GLLIT',
    P1Harmony: 'P1ece',
    KATSEYE: 'EYEKONS',
    'LE SSERAFIM': 'FEARNOT',
    aespa: 'MY',
    BLACKPINK: 'BLINK',
    NMIXX: 'NSWER'
  };

  const PLAYER_AVATARS = [
    { id: 'skz-wolfchan', name: 'Wolf Chan', group: 'Stray Kids', src: 'avatars/skz-wolfchan.svg' },
    { id: 'skz-leebit', name: 'Leebit', group: 'Stray Kids', src: 'avatars/skz-leebit.svg' },
    { id: 'skz-dwaekki', name: 'DWAEKKI', group: 'Stray Kids', src: 'avatars/skz-dwaekki.svg' },
    { id: 'skz-jiniret', name: 'Jiniret', group: 'Stray Kids', src: 'avatars/skz-jiniret.svg' },
    { id: 'skz-hanquokka', name: 'HAN QUOKKA', group: 'Stray Kids', src: 'avatars/skz-hanquokka.svg' },
    { id: 'skz-bbokari', name: 'BbokAri', group: 'Stray Kids', src: 'avatars/skz-bbokari.svg' },
    { id: 'skz-puppym', name: 'PuppyM', group: 'Stray Kids', src: 'avatars/skz-puppym.svg' },
    { id: 'skz-foxiny', name: 'FoxI.Ny', group: 'Stray Kids', src: 'avatars/skz-foxiny.svg' },
    { id: 'enhypen-jungwon-cat', name: 'Jungwon (Cica)', group: 'ENHYPEN', src: 'avatars/enhypen-jungwon-cat.svg' },
    { id: 'enhypen-heeseung-deer', name: 'Heeseung (Szarvas)', group: 'ENHYPEN', src: 'avatars/enhypen-heeseung-deer.svg' },
    { id: 'enhypen-jay-blackcat', name: 'Jay (Fekete cica)', group: 'ENHYPEN', src: 'avatars/enhypen-jay-blackcat.svg' },
    { id: 'enhypen-jake-retriever', name: 'Jake (Retriever)', group: 'ENHYPEN', src: 'avatars/enhypen-jake-retriever.svg' },
    { id: 'enhypen-sunghoon-penguin', name: 'Sunghoon (Pingvin)', group: 'ENHYPEN', src: 'avatars/enhypen-sunghoon-penguin.svg' },
    { id: 'enhypen-sunoo-fox', name: 'Sunoo (Róka)', group: 'ENHYPEN', src: 'avatars/enhypen-sunoo-fox.svg' },
    { id: 'enhypen-niki-cheetah', name: 'Ni-ki (Gepárd)', group: 'ENHYPEN', src: 'avatars/enhypen-niki-cheetah.svg' },
    { id: 'idol-psy', name: 'PSY', group: 'K-pop ikon', src: 'avatars/idol-psy.svg' },
    { id: 'idol-gdragon', name: 'G-Dragon', group: 'K-pop ikon', src: 'avatars/idol-gdragon.svg' },
    { id: 'idol-jennie', name: 'Jennie', group: 'K-pop ikon', src: 'avatars/idol-jennie.svg' },
    { id: 'idol-lisa', name: 'Lisa', group: 'K-pop ikon', src: 'avatars/idol-lisa.svg' },
    { id: 'idol-chaeryeong', name: 'Chaeryeong', group: 'K-pop ikon', src: 'avatars/idol-chaeryeong.svg' }
  ];

  const PLAYER_AVATAR_MAP = new Map(PLAYER_AVATARS.map((a) => [a.id, a]));

  const PLAYER_THEMES = [
    { id: 'pink', name: 'Neon Pink', color: '#ff3d9a', glow: 'rgba(255, 61, 154, 0.45)', emoji: 'skz-wolfchan', avatar: 'skz-wolfchan' },
    { id: 'cyan', name: 'Electric Cyan', color: '#00e5ff', glow: 'rgba(0, 229, 255, 0.45)', emoji: 'enhypen-jungwon-cat', avatar: 'enhypen-jungwon-cat' },
    { id: 'violet', name: 'Seoul Violet', color: '#a855f7', glow: 'rgba(168, 85, 247, 0.45)', emoji: 'idol-jennie', avatar: 'idol-jennie' },
    { id: 'gold', name: 'Lightstick Gold', color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.45)', emoji: 'idol-psy', avatar: 'idol-psy' }
  ];

  const PLAYER_EMOJIS = PLAYER_AVATARS.map((a) => a.id);

  function getSoloTopFandom(player) {
    if (!player || !player.stats || !player.stats.artistScores) return null;
    const entries = Object.entries(player.stats.artistScores)
      .filter(([artist, info]) => {
        const pts = info && typeof info.points === 'number' ? info.points : 0;
        return Boolean(ZOE_FANDOM_NAMES[artist]) && pts > 0;
      })
      .map(([artist, info]) => ({
        artist,
        fandom: ZOE_FANDOM_NAMES[artist],
        points: info.points || 0,
        songs: info.songs || 0
      }));
    if (entries.length === 0) return null;
    entries.sort((a, b) => b.points - a.points || b.songs - a.songs || a.artist.localeCompare(b.artist));
    return entries[0];
  }

  const GUESS_ALIAS_MAP = {
    skz: 'stray kids',
    lsf: 'le sserafim',
    lesserafim: 'le sserafim',
    bp: 'blackpink',
    txt: 'tomorrow x together',
    zb1: 'zerobaseone',
    jyp: 'j y park',
    gidle: 'g i dle',
    kiof: 'kiss of life',
    svt: 'seventeen',
    snsd: 'girls generation',
    rv: 'red velvet',
    bnd: 'boynextdoor',
    enha: 'enhypen',
    atz: 'ateez',
    p1h: 'p1harmony'
  };

  function stripParentheticalsAll(str) {
    return String(str || '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');
  }

  function normalizeGuessText(str) {
    if (typeof str !== 'string') return '';
    let text = str.trim();
    if (!text) return '';

    // Remove Hangul / Kana / CJK parentheticals before NFD (NFD decomposes Hangul syllables into Jamo)
    text = text.replace(
      /\([^)]*[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u4e00-\u9fff\uac00-\ud7af][^)]*\)/g,
      ' '
    );
    text = text.replace(
      /\[[^\]]*[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u4e00-\u9fff\uac00-\ud7af][^\]]*\]/g,
      ' '
    );

    text = text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    // Remove common feature / version parentheticals
    text = text.replace(/\(\s*(?:feat\.?|ft\.?|with)\b[^)]*\)/gi, ' ');
    text = text.replace(/\[\s*(?:feat\.?|ft\.?|with)\b[^\]]*\]/gi, ' ');
    text = text.replace(/\([^)]*\b(?:ver\.?|version)\b[^)]*\)/gi, ' ');
    text = text.replace(/\[[^\]]*\b(?:ver\.?|version)\b[^\]]*\]/gi, ' ');

    // Remove trailing release-format suffixes (e.g. " - EP", " - Single", " - The 3rd Mini Album")
    text = text.replace(
      /\s*[-–—]\s*(?:(?:the\s+)?\d+(?:st|nd|rd|th)\s+(?:mini\s+album|full\s+album|studio\s+album|repackage\s+album|single\s+album|album|ep|single)|mini\s+album|single\s+album|repackage|deluxe|ep|single)\b.*$/i,
      ''
    );

    // Strip apostrophes cleanly so "God's Menu" === "Gods Menu" and "Girls' Generation" === "Girls Generation"
    text = text.replace(/['’`]/g, '');

    // Replace remaining punctuation with spaces & collapse whitespace
    text = text.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    return text;
  }

  function isWithinOneEdit(a, b) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) {
        i++;
        j++;
      } else {
        edits++;
        if (edits > 1) return false;
        if (la > lb) i++;
        else if (lb > la) j++;
        else {
          i++;
          j++;
        }
      }
    }
    if (i < la || j < lb) edits++;
    return edits <= 1;
  }

  function buildGuessVariants(raw, applyAliases) {
    const variants = new Set();
    const full = normalizeGuessText(raw);
    const stripped = normalizeGuessText(stripParentheticalsAll(raw));
    if (full) variants.add(full);
    if (stripped) variants.add(stripped);

    if (applyAliases) {
      for (const v of Array.from(variants)) {
        const compact = v.replace(/\s+/g, '');
        if (GUESS_ALIAS_MAP[v]) variants.add(GUESS_ALIAS_MAP[v]);
        if (GUESS_ALIAS_MAP[compact]) variants.add(GUESS_ALIAS_MAP[compact]);
      }
    }
    return Array.from(variants);
  }

  function matchSongField(guess, actual) {
    if (typeof guess !== 'string' || typeof actual !== 'string') return false;
    const rawGuess = guess.trim().toLowerCase().replace(/\s+/g, ' ');
    const rawActual = actual.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!rawGuess || !rawActual) return false;
    if (rawGuess === rawActual) return true;

    const guessVariants = buildGuessVariants(guess, true);
    const actualVariants = buildGuessVariants(actual, false);
    if (guessVariants.length === 0 || actualVariants.length === 0) return false;

    for (const g of guessVariants) {
      const gCompact = g.replace(/\s+/g, '');
      const gTokens = g.split(' ').filter(Boolean);

      for (const a of actualVariants) {
        if (g === a) return true;

        const aCompact = a.replace(/\s+/g, '');
        if (gCompact.length >= 3 && gCompact === aCompact) return true;

        if (gCompact.length >= 4 && aCompact.length >= 4) {
          // Strong substring match (prevent short accidental hits like "love" in "love scenario")
          if (aCompact.includes(gCompact) || gCompact.includes(aCompact)) {
            const minLen = Math.min(gCompact.length, aCompact.length);
            const maxLen = Math.max(gCompact.length, aCompact.length);
            if (minLen / maxLen >= 0.7) return true;
          }

          // Strong token match (>= 80% token overlap)
          const aTokens = a.split(' ').filter(Boolean);
          const aTokenSet = new Set(aTokens);
          const maxTokens = Math.max(gTokens.length, aTokens.length);
          if (maxTokens > 0) {
            let matched = 0;
            for (const tok of gTokens) {
              if (aTokenSet.has(tok)) matched++;
            }
            if (matched / maxTokens >= 0.8) return true;
          }

          // Tolerate 1 minor typo on longer names (e.g. "enhyphen" -> "enhypen")
          if (gCompact.length >= 7 && aCompact.length >= 7 && isWithinOneEdit(gCompact, aCompact)) {
            return true;
          }
        }
      }
    }

    return false;
  }

  function parseYmdUtc(str) {
    if (typeof str !== 'string') return null;
    const trimmed = str.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const utc = Date.UTC(y, m - 1, d);
    const dt = new Date(utc);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
      return null;
    }
    return { y, m, d, utc, str: trimmed };
  }

  function scoreReleaseDateGuess(guessDateStr, actualDateStr, fallbackYear) {
    const actualParsed = parseYmdUtc(actualDateStr);
    const guessParsed = parseYmdUtc(guessDateStr);

    if (!guessParsed) {
      return {
        points: 0,
        tier: 'none',
        diffDays: null,
        label: 'Nem adtál meg dátumot',
        actualDate: actualParsed ? actualParsed.str : actualDateStr || null
      };
    }

    if (actualParsed) {
      const diffDays = Math.round(Math.abs(guessParsed.utc - actualParsed.utc) / 86400000);
      if (diffDays === 0) {
        return {
          points: 3,
          tier: 'exact',
          diffDays: 0,
          label: '🎯 Napra pontos! (+3 pont)',
          actualDate: actualParsed.str
        };
      }
      if (diffDays <= 31 || (guessParsed.y === actualParsed.y && guessParsed.m === actualParsed.m)) {
        return {
          points: 2,
          tier: 'month',
          diffDays,
          label: `📅 Nagyon közeli (${diffDays} nap eltérés · +2 pont)`,
          actualDate: actualParsed.str
        };
      }
      if (guessParsed.y === actualParsed.y) {
        return {
          points: 1,
          tier: 'year',
          diffDays,
          label: `🗓️ Pontos év (${diffDays} nap eltérés · +1 pont)`,
          actualDate: actualParsed.str
        };
      }
      return {
        points: 0,
        tier: 'miss',
        diffDays,
        label: `Eltérés: ${diffDays} nap (0 pont)`,
        actualDate: actualParsed.str
      };
    }

    if (guessParsed.y === fallbackYear) {
      return {
        points: 1,
        tier: 'year',
        diffDays: null,
        label: '🗓️ Pontos év (pontos nap nem elérhető · +1 pont)',
        actualDate: null
      };
    }

    return {
      points: 0,
      tier: 'miss',
      diffDays: null,
      label: `Eltérő év (${guessParsed.y} ≠ ${fallbackYear} · 0 pont)`,
      actualDate: null
    };
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function isGapSlotSelectable(timeline, slotIndex) {
    if (!Array.isArray(timeline) || !Number.isInteger(slotIndex)) return false;
    if (slotIndex < 0 || slotIndex > timeline.length) return false;
    if (slotIndex === 0 || slotIndex === timeline.length) return true;
    // Allow gaps between consecutive or further-apart years, disallow only identical years (e.g. 2011–2011)
    return timeline[slotIndex].year > timeline[slotIndex - 1].year;
  }

  function getSandwichedYears() {
    // Every distinct year has an open gap slot adjacent to it, so no year is ever sandwiched.
    return [];
  }

  function normalizeTarget(target) {
    if (typeof target === 'number' && Number.isInteger(target)) {
      return { kind: 'slot', index: target };
    }
    if (!target || typeof target !== 'object') return null;
    if (target.kind === 'slot' && Number.isInteger(target.index)) {
      return { kind: 'slot', index: target.index };
    }
    if (target.kind === 'exact' && Number.isInteger(target.year)) {
      return { kind: 'exact', year: target.year };
    }
    return null;
  }

  function placementEquals(a, b) {
    const na = normalizeTarget(a);
    const nb = normalizeTarget(b);
    if (!na || !nb || na.kind !== nb.kind) return false;
    return na.kind === 'slot' ? na.index === nb.index : na.year === nb.year;
  }

  function isTargetSelectable(timeline, target) {
    const norm = normalizeTarget(target);
    if (!norm || !Array.isArray(timeline)) return false;
    if (norm.kind === 'slot') {
      return isGapSlotSelectable(timeline, norm.index);
    }
    if (norm.kind === 'exact') {
      return getSandwichedYears(timeline).includes(norm.year);
    }
    return false;
  }

  function isValidPlacement(timeline, year, target) {
    const norm = normalizeTarget(target);
    if (!norm || !Array.isArray(timeline) || typeof year !== 'number' || !Number.isFinite(year)) {
      return false;
    }
    if (norm.kind === 'slot') {
      if (norm.index < 0 || norm.index > timeline.length) return false;
      const prev = norm.index > 0 ? timeline[norm.index - 1] : null;
      const next = norm.index < timeline.length ? timeline[norm.index] : null;
      return (prev ? year >= prev.year : true) && (next ? year <= next.year : true);
    }
    if (norm.kind === 'exact') {
      return year === norm.year;
    }
    return false;
  }

  function insertChronologically(timeline, song) {
    const next = timeline.slice();
    let idx = next.findIndex((c) => c.year > song.year);
    if (idx === -1) idx = next.length;
    next.splice(idx, 0, song);
    return { timeline: next, insertedIndex: idx };
  }

  function getEligibleSongs(allSongs, mixMode = 'all', excludedArtists = null, excludedGenerations = null) {
    const excludedArtistSet =
      excludedArtists instanceof Set
        ? excludedArtists
        : new Set(Array.isArray(excludedArtists) ? excludedArtists : []);
    const excludedGenSet =
      excludedGenerations instanceof Set
        ? excludedGenerations
        : new Set(Array.isArray(excludedGenerations) ? excludedGenerations : []);

    let pool = (allSongs || []).filter(
      (s) => !excludedArtistSet.has(s.artist) && !excludedGenSet.has(s.gen)
    );
    if (mixMode === 'kr_only') {
      pool = pool.filter((s) => s.lang === 'KR');
    } else if (mixMode === 'jp_en_only') {
      pool = pool.filter((s) => s.lang !== 'KR');
    } else if (mixMode === 'zoe_mode') {
      pool = pool.filter((s) => ZOE_ARTIST_SET.has(s.artist));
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

  class BeatlineGame {
    constructor(allSongs, options = {}) {
      this.allSongs = allSongs || [];
      this.sessionUsedIds = new Set(Array.isArray(options.initialUsedIds) ? options.initialUsedIds : []);
      this.onSessionChange = typeof options.onSessionChange === 'function' ? options.onSessionChange : null;
      this.excludedArtists = new Set();
      this.excludedGenerations = new Set();
      this.reset();
    }

    reset() {
      this.phase = 'setup'; // setup | listen | steal | solo_guess | reveal | gameover
      this.isSoloMode = false;
      this.targetCards = 10;
      this.mixMode = 'all';
      this.players = [];
      this.deck = [];
      this.discard = [];
      this.activePlayerIndex = 0;
      this.roundNumber = 1;
      this.currentSong = null;
      this.currentTrackMeta = null;
      this.selectedTarget = null;
      this.steals = []; // [{ playerId, target }]
      this.lastResolution = null;
      this.bonusAwardedThisTurn = false;
      this.finalRoundTriggered = false;
      this.pendingFinalRoundNotice = null;
      this.winners = [];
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

    _getEligibleSongs(
      mixMode = this.mixMode,
      excludedArtists = this.excludedArtists,
      excludedGenerations = this.excludedGenerations
    ) {
      return getEligibleSongs(this.allSongs, mixMode, excludedArtists, excludedGenerations);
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

    _resolveFinalWinners() {
      const qualifiers = this.players.filter((p) => p.timeline.length >= this.targetCards);
      if (qualifiers.length === 0) {
        this.winners = [];
        this.winner = null;
        return this.winners;
      }
      const maxCards = Math.max(...qualifiers.map((p) => p.timeline.length));
      this.winners = qualifiers.filter((p) => p.timeline.length === maxCards);
      this.winner = this.winners[0] || null;
      return this.winners;
    }

    getSessionDeckStats({
      mixMode = this.mixMode,
      excludedArtists = this.excludedArtists,
      excludedGenerations = this.excludedGenerations
    } = {}) {
      const eligible = this._getEligibleSongs(mixMode, excludedArtists, excludedGenerations);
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

    requestFullDeck({
      mixMode = this.mixMode,
      excludedArtists = this.excludedArtists,
      excludedGenerations = this.excludedGenerations
    } = {}) {
      const midGame =
        this.phase === 'listen' ||
        this.phase === 'steal' ||
        this.phase === 'solo_guess' ||
        this.phase === 'reveal';
      if (midGame) {
        const inPlay = this._getInPlaySongIds();
        const eligible = this._getEligibleSongs(
          this.mixMode,
          this.excludedArtists,
          this.excludedGenerations
        );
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
      const stats = this.getSessionDeckStats({ mixMode, excludedArtists, excludedGenerations });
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

    consumeFinalRoundNotice() {
      const notice = this.pendingFinalRoundNotice;
      this.pendingFinalRoundNotice = null;
      return notice;
    }

    startGame({
      playerNames,
      playerEmojis = [],
      targetCards = 10,
      mixMode = 'all',
      excludedArtists = [],
      excludedGenerations = []
    }) {
      const excludedArtistSet =
        excludedArtists instanceof Set
          ? new Set(excludedArtists)
          : new Set(Array.isArray(excludedArtists) ? excludedArtists : []);
      const excludedGenSet =
        excludedGenerations instanceof Set
          ? new Set(excludedGenerations)
          : new Set(Array.isArray(excludedGenerations) ? excludedGenerations : []);
      const eligible = getEligibleSongs(this.allSongs, mixMode, excludedArtistSet, excludedGenSet);
      const minNeeded = playerNames.length + 1;

      if (eligible.length < minNeeded) {
        return {
          ok: false,
          reason: `Legalább ${minNeeded} dal szükséges ${playerNames.length} játékoshoz! Engedélyezz több generációt vagy előadót.`
        };
      }

      this.reset();
      this.targetCards = targetCards;
      this.mixMode = mixMode;
      this.excludedArtists = excludedArtistSet;
      this.excludedGenerations = excludedGenSet;

      const unused = eligible.filter((s) => !this.sessionUsedIds.has(s.id));
      this.deck = buildDeck(unused, mixMode);

      const cleanNames = playerNames.map((n, i) => (n && n.trim() ? n.trim() : `Játékos ${i + 1}`));

      // Initialize players first so auto-reshuffle during start-card dealing knows already-dealt cards
      this.players = cleanNames.map((name, idx) => {
        const baseTheme = PLAYER_THEMES[idx % PLAYER_THEMES.length];
        const rawAvatar =
          Array.isArray(playerEmojis) && typeof playerEmojis[idx] === 'string' && playerEmojis[idx].trim()
            ? playerEmojis[idx].trim()
            : baseTheme.avatar;
        const customAvatar = PLAYER_AVATAR_MAP.has(rawAvatar) ? rawAvatar : baseTheme.avatar;
        const theme = { ...baseTheme, emoji: customAvatar, avatar: customAvatar };
        return {
          id: `p${idx + 1}`,
          index: idx,
          name,
          theme,
          score: 0,
          tokens: STARTING_TOKENS,
          timeline: [],
          stats: {
            correct: 0,
            wrong: 0,
            stealsWon: 0,
            bonusTokens: 0,
            cardsBought: 0,
            exactDateHits: 0,
            closeDateHits: 0,
            yearDateHits: 0,
            datePoints: 0,
            artistHits: 0,
            titleHits: 0,
            albumHits: 0,
            artistScores: {}
          }
        };
      });

      this.isSoloMode = this.players.length === 1;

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
      this.selectedTarget = null;
      this.steals = [];
      this.lastResolution = null;
      this.bonusAwardedThisTurn = false;
      this.buyCardNotice = null;

      if (!next && this.players.length > 0) {
        const maxCards = Math.max(...this.players.map((p) => p.timeline.length));
        const topPlayers = this.players.filter((p) => p.timeline.length === maxCards);
        this.winners = topPlayers;
        this.winner = this.winners[0] || null;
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
      this.selectedTarget = null;
      this.currentSong = next;
      this.currentTrackMeta = null;
      return this.currentSong;
    }

    selectSlot(target) {
      if (this.phase !== 'listen') return false;
      const active = this.getActivePlayer();
      if (!active) return false;
      const norm = normalizeTarget(target);
      if (!norm || !isTargetSelectable(active.timeline, norm)) return false;
      this.selectedTarget = norm;
      return true;
    }

    spendTokenToSkip() {
      if (this.phase !== 'listen') return { ok: false, reason: 'Csak hallgatás közben cserélhetsz dalt.' };
      const active = this.getActivePlayer();
      if (!active || active.tokens < 1) return { ok: false, reason: 'Nincs elég zsetonod!' };
      if (!this.currentSong) return { ok: false, reason: 'Nincs aktív dal a cseréhez!' };

      if (this.deck.length === 0) {
        const inPlay = this._getInPlaySongIds();
        const hasAnyOther = this._getEligibleSongs().some((s) => !inPlay.has(s.id));
        if (!hasAnyOther) {
          return { ok: false, reason: 'Nincs több szabad dal a pakliban a cseréhez!' };
        }
      }

      const skippedSong = this.currentSong;
      active.tokens -= 1;

      // Draw next song FIRST while skippedSong is still in inPlay / sessionUsedIds so it is never immediately redrawn
      this.drawNextSong();

      if (skippedSong) {
        const minIdx = this.deck.length > 0 ? 1 : 0;
        const insertAt = minIdx + Math.floor(Math.random() * (this.deck.length - minIdx + 1));
        this.deck.splice(insertAt, 0, skippedSong);
        this.sessionUsedIds.delete(skippedSong.id);
        this._notifySessionChange();
      }

      return { ok: true, song: this.currentSong, skippedSong };
    }

    spendTokensToBuyCard() {
      if (this.phase !== 'listen') return { ok: false, reason: 'Csak a köröd elején vehetsz kártyát.' };
      const active = this.getActivePlayer();
      if (!active || active.tokens < 3) return { ok: false, reason: '3 zseton szükséges egy kártya megvásárlásához!' };
      if (!this.currentSong) return { ok: false, reason: 'Nincs aktív dal a megvásárláshoz!' };

      active.tokens -= 3;
      const boughtSong = this.currentSong;
      const { timeline, insertedIndex } = insertChronologically(active.timeline, boughtSong);
      active.timeline = timeline;
      active.stats.cardsBought += 1;
      this.selectedTarget = null; // reset any pending target since timeline changed

      const notice = {
        playerName: active.name,
        song: boughtSong,
        insertedIndex
      };

      // Equal-turns final round check
      if (active.timeline.length >= this.targetCards) {
        this.finalRoundTriggered = true;
        if (this.activePlayerIndex === this.players.length - 1) {
          this.currentSong = null;
          this._resolveFinalWinners();
          this.phase = 'gameover';
          this.buyCardNotice = notice;
          return {
            ok: true,
            song: boughtSong,
            winner: this.winner,
            winners: this.winners,
            finalRoundAdvanced: false,
            needsNewSong: false
          };
        }

        this.pendingFinalRoundNotice = {
          names: [active.name],
          isLastPlayerInRound: false,
          boughtFinalCard: true
        };
        this.activePlayerIndex += 1;
        this.phase = 'listen';
        this.drawNextSong();
        this.buyCardNotice = notice;
        return {
          ok: true,
          song: boughtSong,
          winner: this.winner,
          winners: this.winners,
          finalRoundAdvanced: this.phase !== 'gameover',
          needsNewSong: this.phase === 'listen'
        };
      }

      // Draw a fresh mystery song for the player's continuing turn and preserve buyCardNotice
      this.drawNextSong();
      this.buyCardNotice = notice;
      return {
        ok: true,
        song: boughtSong,
        winner: this.winner,
        winners: this.winners,
        finalRoundAdvanced: false,
        needsNewSong: this.phase === 'listen'
      };
    }

    lockPlacement() {
      if (this.phase !== 'listen' || this.selectedTarget === null) {
        return { ok: false, reason: 'Előbb válassz egy helyet az idővonalon!' };
      }
      const active = this.getActivePlayer();
      if (!active || !isTargetSelectable(active.timeline, this.selectedTarget)) {
        this.selectedTarget = null;
        return { ok: false, reason: 'Ez a hely jelenleg nem választható az idővonalon!' };
      }

      if (this.isSoloMode) {
        this.phase = 'solo_guess';
        return { ok: true, phase: 'solo_guess' };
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
      if (this.phase !== 'steal' && this.phase !== 'solo_guess') return false;
      if (this.phase === 'steal') {
        // Refund any steals placed during this window
        for (const s of this.steals) {
          const p = this.players.find((pl) => pl.id === s.playerId);
          if (p) p.tokens = Math.min(MAX_TOKENS, p.tokens + 1);
        }
        this.steals = [];
      }
      this.phase = 'listen';
      return true;
    }

    submitSoloGuessAndReveal(
      { dateGuess = '', artistGuess = '', titleGuess = '', albumGuess = '' } = {},
      trackMeta = null
    ) {
      if (!this.isSoloMode || (this.phase !== 'solo_guess' && this.phase !== 'listen')) {
        return { ok: false, reason: 'Szóló értékelés csak szóló módban érhető el.' };
      }
      const active = this.getActivePlayer();
      const song = this.currentSong;
      if (!active || !song || this.selectedTarget === null) {
        return { ok: false, reason: 'Előbb válassz egy helyet az idővonalon!' };
      }

      const meta = trackMeta || this.currentTrackMeta || null;
      const activeCorrect = isValidPlacement(active.timeline, song.year, this.selectedTarget);

      let outcome = 'missed';
      let cardRecipient = null;
      let insertedIndex = -1;
      let timelinePts = 0;

      if (activeCorrect) {
        outcome = 'active_won';
        const res = insertChronologically(active.timeline, song);
        active.timeline = res.timeline;
        insertedIndex = res.insertedIndex;
        active.stats.correct += 1;
        cardRecipient = active;
        timelinePts = 2;
      } else {
        active.stats.wrong += 1;
        this.discard.push(song);
        timelinePts = 0;
      }

      const dateGuessStr = typeof dateGuess === 'string' ? dateGuess.trim() : '';
      const artistGuessStr = typeof artistGuess === 'string' ? artistGuess.trim() : '';
      const titleGuessStr = typeof titleGuess === 'string' ? titleGuess.trim() : '';
      const albumGuessStr = typeof albumGuess === 'string' ? albumGuess.trim() : '';

      const dateResult = scoreReleaseDateGuess(
        dateGuessStr,
        meta && meta.releaseDate ? meta.releaseDate : '',
        song.year
      );
      const artistMatched = matchSongField(artistGuessStr, song.artist);
      const titleMatched = matchSongField(titleGuessStr, song.title);
      const actualAlbum = (meta && typeof meta.albumName === 'string' ? meta.albumName : '').trim();
      const albumMatched = actualAlbum ? matchSongField(albumGuessStr, actualAlbum) : false;

      const turnTotal =
        timelinePts +
        dateResult.points +
        (artistMatched ? 1 : 0) +
        (titleMatched ? 1 : 0) +
        (albumMatched ? 1 : 0);

      active.score += turnTotal;
      active.stats.datePoints += dateResult.points;
      if (song && song.artist) {
        if (!active.stats.artistScores) active.stats.artistScores = {};
        if (!active.stats.artistScores[song.artist]) {
          active.stats.artistScores[song.artist] = { points: 0, songs: 0 };
        }
        active.stats.artistScores[song.artist].points += turnTotal;
        active.stats.artistScores[song.artist].songs += 1;
      }
      if (dateResult.tier === 'exact') active.stats.exactDateHits += 1;
      else if (dateResult.tier === 'month') active.stats.closeDateHits += 1;
      else if (dateResult.tier === 'year') active.stats.yearDateHits += 1;

      if (artistMatched) active.stats.artistHits += 1;
      if (titleMatched) active.stats.titleHits += 1;
      if (albumMatched) active.stats.albumHits += 1;

      this.bonusAwardedThisTurn = false;
      if (artistMatched && titleMatched && active.tokens < MAX_TOKENS) {
        active.tokens += 1;
        active.stats.bonusTokens += 1;
        this.bonusAwardedThisTurn = true;
      }

      const soloScoring = {
        timelinePts,
        dateGuess: dateGuessStr,
        dateResult,
        artist: { guess: artistGuessStr, actual: song.artist, awarded: artistMatched },
        title: { guess: titleGuessStr, actual: song.title, awarded: titleMatched },
        album: { guess: albumGuessStr, actual: actualAlbum, awarded: albumMatched },
        turnTotal
      };

      this.lastResolution = {
        outcome,
        activePlayerId: active.id,
        activePlayerName: active.name,
        cardRecipientId: cardRecipient ? cardRecipient.id : null,
        cardRecipientName: cardRecipient ? cardRecipient.name : null,
        insertedIndex,
        song,
        activeTarget: this.selectedTarget,
        stealsCount: 0,
        soloScoring
      };

      this.phase = 'reveal';

      if (active.timeline.length >= this.targetCards && !this.finalRoundTriggered) {
        this.finalRoundTriggered = true;
        this.pendingFinalRoundNotice = {
          names: [active.name],
          isLastPlayerInRound: true,
          boughtFinalCard: false
        };
      }

      return {
        ok: true,
        resolution: this.lastResolution,
        winner: this.winner,
        winners: this.winners,
        finalRoundTriggered: this.finalRoundTriggered
      };
    }

    toggleSoloFieldAward(field) {
      if (
        this.phase !== 'reveal' ||
        !this.isSoloMode ||
        !this.lastResolution ||
        !this.lastResolution.soloScoring
      ) {
        return { ok: false };
      }
      if (field !== 'artist' && field !== 'title' && field !== 'album') {
        return { ok: false };
      }
      const active = this.getActivePlayer();
      if (!active) return { ok: false };

      const soloScoring = this.lastResolution.soloScoring;
      const entry = soloScoring[field];
      if (!entry) return { ok: false };

      const nextAwarded = !entry.awarded;
      const delta = nextAwarded ? 1 : -1;
      entry.awarded = nextAwarded;
      soloScoring.turnTotal = Math.max(0, soloScoring.turnTotal + delta);
      active.score = Math.max(0, active.score + delta);
      const resArtist = this.lastResolution.song && this.lastResolution.song.artist;
      if (resArtist && active.stats.artistScores && active.stats.artistScores[resArtist]) {
        active.stats.artistScores[resArtist].points = Math.max(
          0,
          active.stats.artistScores[resArtist].points + delta
        );
      }

      const statKey = `${field}Hits`;
      if (typeof active.stats[statKey] === 'number') {
        active.stats[statKey] = Math.max(0, active.stats[statKey] + delta);
      }

      if (field === 'artist' || field === 'title') {
        const bothAwarded = Boolean(soloScoring.artist.awarded && soloScoring.title.awarded);
        if (bothAwarded && !this.bonusAwardedThisTurn) {
          if (active.tokens < MAX_TOKENS) {
            active.tokens += 1;
            active.stats.bonusTokens += 1;
            this.bonusAwardedThisTurn = true;
          }
        } else if (!bothAwarded && this.bonusAwardedThisTurn) {
          active.tokens = Math.max(0, active.tokens - 1);
          active.stats.bonusTokens = Math.max(0, active.stats.bonusTokens - 1);
          this.bonusAwardedThisTurn = false;
        }
      }

      return {
        ok: true,
        soloScoring,
        score: active.score
      };
    }

    placeSteal(playerId, target) {
      if (this.phase !== 'steal') return { ok: false, reason: 'Most nem lehet rabolni.' };
      const active = this.getActivePlayer();
      const thief = this.players.find((p) => p.id === playerId);

      if (!thief || !active || thief.id === active.id) {
        return { ok: false, reason: 'Saját körödben nem rabolhatsz.' };
      }

      const norm = normalizeTarget(target);
      if (!norm || !isTargetSelectable(active.timeline, norm)) {
        return { ok: false, reason: 'Érvénytelen vagy lezárt hely az idővonalon.' };
      }
      if (placementEquals(norm, this.selectedTarget)) {
        return { ok: false, reason: 'Az aktív játékos helyére nem tehetsz rablás-zsetont!' };
      }
      if (this.steals.some((s) => s.playerId !== playerId && placementEquals(s.target, norm))) {
        return { ok: false, reason: 'Ezt a helyet már lefoglalta valaki más!' };
      }

      const existing = this.steals.find((s) => s.playerId === playerId);
      if (existing) {
        if (placementEquals(existing.target, norm)) {
          return { ok: true, moved: false };
        }
        // Move existing steal token to a new target without charging another token
        existing.target = norm;
        return { ok: true, moved: true };
      }

      if (thief.tokens < 1) return { ok: false, reason: 'Nincs elég zsetonod a rabláshoz!' };
      thief.tokens -= 1;
      this.steals.push({ playerId, target: norm });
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
      const activeCorrect = isValidPlacement(active.timeline, song.year, this.selectedTarget);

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
          isValidPlacement(active.timeline, song.year, s.target)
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
        activeTarget: this.selectedTarget,
        stealsCount: this.steals.length
      };

      this.phase = 'reveal';
      this.bonusAwardedThisTurn = false;

      // Trigger equal-turns final round if any player reached targetCards; wait for nextTurn() to end
      const qualifiers = this.players.filter((p) => p.timeline.length >= this.targetCards);
      if (qualifiers.length > 0 && !this.finalRoundTriggered) {
        this.finalRoundTriggered = true;
        this.pendingFinalRoundNotice = {
          names: qualifiers.map((p) => p.name),
          isLastPlayerInRound: this.activePlayerIndex === this.players.length - 1,
          boughtFinalCard: false
        };
      }

      return {
        ok: true,
        resolution: this.lastResolution,
        winner: this.winner,
        winners: this.winners,
        finalRoundTriggered: this.finalRoundTriggered
      };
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

      if (this.finalRoundTriggered && this.activePlayerIndex === this.players.length - 1) {
        this._resolveFinalWinners();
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
        isSoloMode: this.isSoloMode,
        targetCards: this.targetCards,
        mixMode: this.mixMode,
        players: this.players,
        activePlayer: this.getActivePlayer(),
        activePlayerIndex: this.activePlayerIndex,
        roundNumber: this.roundNumber,
        currentSong: this.currentSong,
        selectedTarget: this.selectedTarget,
        steals: this.steals,
        lastResolution: this.lastResolution,
        bonusAwardedThisTurn: this.bonusAwardedThisTurn,
        winner: this.winner,
        winners: this.winners,
        finalRoundTriggered: this.finalRoundTriggered,
        isFinalTurnOfRound:
          this.finalRoundTriggered &&
          this.players.length > 0 &&
          this.activePlayerIndex === this.players.length - 1,
        deckRemaining: this.deck.length,
        deckTotalEligible: sessionStats.total,
        sessionUsedCount: sessionStats.used,
        sessionRemainingCount: sessionStats.remaining,
        restorableCount: this.getRestorableCardCount(),
        excludedArtists: Array.from(this.excludedArtists),
        excludedGenerations: Array.from(this.excludedGenerations),
        exhaustedGameEnd: this.exhaustedGameEnd,
        buyCardNotice: this.buyCardNotice
      };
    }
  }

  window.KpopBeatline.MAX_TOKENS = MAX_TOKENS;
  window.KpopBeatline.PLAYER_THEMES = PLAYER_THEMES;
  window.KpopBeatline.PLAYER_EMOJIS = PLAYER_EMOJIS;
  window.KpopBeatline.PLAYER_AVATARS = PLAYER_AVATARS;
  window.KpopBeatline.GENERATIONS = GENERATIONS;
  window.KpopBeatline.ZOE_ARTISTS = ZOE_ARTISTS;
  window.KpopBeatline.ZOE_FANDOM_NAMES = ZOE_FANDOM_NAMES;
  window.KpopBeatline.getSoloTopFandom = getSoloTopFandom;
  window.KpopBeatline.isGapSlotSelectable = isGapSlotSelectable;
  window.KpopBeatline.getSandwichedYears = getSandwichedYears;
  window.KpopBeatline.normalizeTarget = normalizeTarget;
  window.KpopBeatline.placementEquals = placementEquals;
  window.KpopBeatline.isTargetSelectable = isTargetSelectable;
  window.KpopBeatline.isValidPlacement = isValidPlacement;
  window.KpopBeatline.normalizeGuessText = normalizeGuessText;
  window.KpopBeatline.matchSongField = matchSongField;
  window.KpopBeatline.scoreReleaseDateGuess = scoreReleaseDateGuess;
  window.KpopBeatline.getEligibleSongs = getEligibleSongs;
  window.KpopBeatline.buildDeck = buildDeck;
  window.KpopBeatline.BeatlineGame = BeatlineGame;
})();
