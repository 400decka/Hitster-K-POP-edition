// K-Pop Beatline — 10-Theme Manager & Switcher UI
// Self-contained module exporting window.KpopBeatline.ThemeManager

window.KpopBeatline = window.KpopBeatline || {};

(function () {
  const STORAGE_KEY = 'kpop_beatline_theme_v1';
  const DEFAULT_THEME = 'neon-seoul';

  const THEMES = [
    {
      id: 'neon-seoul',
      name: 'Neon Seoul',
      desc: 'Alapértelmezett · Neon éjszaka',
      mode: 'dark',
      swatches: ['#ff3d9a', '#a855f7', '#00e5ff'],
      previewBg: '#090814',
      themeColor: '#090814',
      isLight: false
    },
    {
      id: 'borahae',
      name: 'Borahae Purple',
      desc: 'Királylila · Arany fények',
      mode: 'dark',
      swatches: ['#9333ea', '#e879f9', '#fbbf24'],
      previewBg: '#0d071b',
      themeColor: '#0d071b',
      isLight: false
    },
    {
      id: 'sakura-mint',
      name: 'Sakura & Mint',
      desc: 'Cseresznyevirág · Menta',
      mode: 'dark',
      swatches: ['#ff6b9d', '#2dd4bf', '#172844'],
      previewBg: '#0b1322',
      themeColor: '#0b1322',
      isLight: false
    },
    {
      id: 'golden-stage',
      name: 'Golden Stage',
      desc: 'Díjátadó · Arany & bíbor',
      mode: 'dark',
      swatches: ['#f5c542', '#f43f5e', '#26212c'],
      previewBg: '#0b0a0e',
      themeColor: '#0b0a0e',
      isLight: false
    },
    {
      id: 'cyber-kwangya',
      name: 'Cyber Kwangya',
      desc: 'Smaragd · Cyber neon',
      mode: 'dark',
      swatches: ['#10b981', '#06b6d4', '#a3e635'],
      previewBg: '#040d0c',
      themeColor: '#040d0c',
      isLight: false
    },
    {
      id: 'crimson-velvet',
      name: 'Crimson Velvet',
      desc: 'Rubin · Színpadi bíbor',
      mode: 'dark',
      swatches: ['#f43f5e', '#c084fc', '#fde68a'],
      previewBg: '#12060b',
      themeColor: '#12060b',
      isLight: false
    },
    {
      id: 'seoul-ocean',
      name: 'Seoul Ocean',
      desc: 'Éjféli zafír · Akvamarin',
      mode: 'dark',
      swatches: ['#38bdf8', '#818cf8', '#fb7185'],
      previewBg: '#061024',
      themeColor: '#061024',
      isLight: false
    },
    {
      id: 'pastel-daylight',
      name: 'Pastel Daylight',
      desc: 'Világos mód · Pasztell lila',
      mode: 'light',
      swatches: ['#f5f2ff', '#e11d74', '#0284c7'],
      previewBg: '#e9e4ff',
      themeColor: '#f5f2ff',
      isLight: true
    },
    {
      id: 'y2k-bubblegum',
      name: 'Y2K Bubblegum',
      desc: 'Világos mód · Retro pink & ég',
      mode: 'light',
      swatches: ['#fff5fa', '#e11d82', '#0284c7'],
      previewBg: '#ffe2f0',
      themeColor: '#fff5fa',
      isLight: true
    },
    {
      id: 'matcha-latte',
      name: 'Matcha Latte',
      desc: 'Világos mód · Szöuli kávézó',
      mode: 'light',
      swatches: ['#f4f7f2', '#15803d', '#d97706'],
      previewBg: '#e2ede0',
      themeColor: '#f4f7f2',
      isLight: true
    }
  ];

  const THEME_MAP = {};
  for (let i = 0; i < THEMES.length; i++) {
    THEME_MAP[THEMES[i].id] = THEMES[i];
  }

  let currentThemeId = DEFAULT_THEME;
  let popoverOpen = false;
  let listenersBound = false;

  function isValidTheme(id) {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(THEME_MAP, id);
  }

  function cloneThemeMeta(t) {
    return {
      id: t.id,
      name: t.name,
      desc: t.desc,
      mode: t.mode,
      swatches: t.swatches.slice(),
      previewBg: t.previewBg,
      themeColor: t.themeColor,
      isLight: t.mode === 'light'
    };
  }

  function getModeIcon(theme) {
    return theme.mode === 'light' ? '☀️' : '🌙';
  }

  function readStoredTheme() {
    try {
      const saved = window.localStorage && window.localStorage.getItem(STORAGE_KEY);
      if (isValidTheme(saved)) return saved;
    } catch {
      // Ignore storage access restrictions (e.g. private browsing / file://)
    }
    return DEFAULT_THEME;
  }

  function writeStoredTheme(id) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, id);
      }
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  function playClickSfx() {
    try {
      if (window.KpopBeatline && window.KpopBeatline.SFX && typeof window.KpopBeatline.SFX.click === 'function') {
        window.KpopBeatline.SFX.click();
      }
    } catch {
      // Ignore audio errors
    }
  }

  function updateMetaThemeColor(color) {
    if (typeof document === 'undefined' || !document.head) return;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
  }

  function buildDotsHtml(theme) {
    const borderCol = theme.mode === 'light' ? 'rgba(26, 22, 56, 0.22)' : 'rgba(255, 255, 255, 0.42)';
    const dots = theme.swatches
      .map(
        (hex) =>
          `<span class="theme-dot" style="background:${hex};border-color:${borderCol};"></span>`
      )
      .join('');
    return `<span class="theme-swatch-dots" style="background:${theme.previewBg};">${dots}</span>`;
  }

  function syncUI() {
    if (typeof document === 'undefined') return;
    const active = THEME_MAP[currentThemeId] || THEME_MAP[DEFAULT_THEME];

    // Sync topbar toggle button preview dots & accessible label
    const toggleBtn = document.getElementById('btnThemeToggle');
    if (toggleBtn) {
      toggleBtn.setAttribute('title', `Téma váltása (aktív: ${active.name})`);
      const preview = toggleBtn.querySelector('.theme-toggle-preview');
      if (preview) {
        const primaryDot = active.mode === 'light' ? active.swatches[1] : active.swatches[0];
        const secondaryDot = active.mode === 'light' ? active.swatches[2] : active.swatches[1];
        preview.innerHTML =
          `<span class="theme-toggle-dot" style="background:${primaryDot};"></span>` +
          `<span class="theme-toggle-dot" style="background:${secondaryDot};"></span>`;
      }
    }

    // Sync topbar popover options
    const popover = document.getElementById('themePopover');
    if (popover) {
      const options = popover.querySelectorAll('.theme-option');
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const isActive = opt.dataset.themeId === active.id;
        opt.classList.toggle('active', isActive);
        opt.setAttribute('aria-checked', isActive ? 'true' : 'false');
      }
    }

    // Sync setup screen quick theme strip
    const strip = document.getElementById('themeSetupStrip');
    if (strip) {
      const activePill = document.getElementById('themeStripActivePill');
      if (activePill) {
        activePill.textContent = `${getModeIcon(active)} ${active.name}`;
      }
      const buttons = strip.querySelectorAll('.theme-swatch-btn');
      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        const isActive = btn.dataset.themeId === active.id;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      }
    }
  }

  function setPopoverOpen(open, restoreFocus) {
    popoverOpen = Boolean(open);
    const popover = document.getElementById('themePopover');
    const toggleBtn = document.getElementById('btnThemeToggle');
    if (popover) {
      popover.classList.toggle('hidden', !popoverOpen);
    }
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', popoverOpen ? 'true' : 'false');
      if (!popoverOpen && restoreFocus) {
        toggleBtn.focus();
      }
    }
  }

  function applyTheme(id, options) {
    const opts = options || {};
    const resolvedId = isValidTheme(id) ? id : DEFAULT_THEME;
    const theme = THEME_MAP[resolvedId];
    const changed = resolvedId !== currentThemeId;

    currentThemeId = resolvedId;

    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.theme = resolvedId;
      document.documentElement.dataset.themeMode = theme.mode;
    }
    updateMetaThemeColor(theme.themeColor);

    if (opts.persist !== false) {
      writeStoredTheme(resolvedId);
    }

    syncUI();

    if (opts.playSfx) {
      playClickSfx();
    }

    if (changed && typeof document !== 'undefined' && typeof CustomEvent === 'function') {
      try {
        document.dispatchEvent(
          new CustomEvent('kpop-beatline:themechange', {
            detail: { themeId: resolvedId, themeMode: theme.mode, theme: cloneThemeMeta(theme) }
          })
        );
      } catch {
        // Ignore custom event errors in restricted environments
      }
    }

    return resolvedId;
  }

  function injectTopbarSwitcher() {
    if (document.getElementById('themePickerWrap')) return;
    const actions = document.querySelector('.topbar-actions');
    if (!actions) return;

    const wrap = document.createElement('div');
    wrap.className = 'theme-picker-wrap';
    wrap.id = 'themePickerWrap';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn-theme-toggle';
    toggleBtn.id = 'btnThemeToggle';
    toggleBtn.setAttribute('aria-haspopup', 'menu');
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.setAttribute('aria-controls', 'themePopover');
    toggleBtn.setAttribute('aria-label', 'Téma választása');
    toggleBtn.innerHTML =
      '<span class="theme-toggle-preview" aria-hidden="true"></span>' +
      '<span class="theme-toggle-label">Téma</span>' +
      '<span class="theme-toggle-chevron" aria-hidden="true">▾</span>';

    const popover = document.createElement('div');
    popover.className = 'theme-popover hidden';
    popover.id = 'themePopover';
    popover.setAttribute('role', 'menu');
    popover.setAttribute('aria-label', 'K-Pop témák');

    const darkThemes = THEMES.filter((t) => t.mode === 'dark');
    const lightThemes = THEMES.filter((t) => t.mode === 'light');

    const header = document.createElement('div');
    header.className = 'theme-popover-header';
    header.innerHTML = `<span>🎨 K-Pop Téma</span><span>${THEMES.length} stílus</span>`;

    const list = document.createElement('div');
    list.className = 'theme-popover-list';

    function appendGroup(labelText, groupThemes) {
      const groupLabel = document.createElement('div');
      groupLabel.className = 'theme-group-label';
      groupLabel.setAttribute('role', 'presentation');
      groupLabel.textContent = labelText;
      list.appendChild(groupLabel);

      groupThemes.forEach((theme) => {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'theme-option';
        opt.dataset.themeId = theme.id;
        opt.dataset.themeMode = theme.mode;
        opt.setAttribute('role', 'menuitemradio');
        opt.setAttribute('aria-checked', 'false');
        const modeIcon = getModeIcon(theme);
        const modeLabel = theme.mode === 'light' ? 'Világos mód' : 'Sötét mód';
        opt.innerHTML =
          buildDotsHtml(theme) +
          '<span class="theme-option-text">' +
            '<span class="theme-option-name-row">' +
              `<span class="theme-option-name">${theme.name}</span>` +
              `<span class="theme-mode-badge" title="${modeLabel}" aria-hidden="true">${modeIcon}</span>` +
            '</span>' +
            `<span class="theme-option-desc">${theme.desc}</span>` +
          '</span>' +
          '<span class="theme-option-check" aria-hidden="true">✓</span>';

        opt.addEventListener('click', () => {
          applyTheme(theme.id, { playSfx: true, persist: true });
          setPopoverOpen(false, false);
        });

        list.appendChild(opt);
      });
    }

    appendGroup(`🌙 Sötét témák (${darkThemes.length})`, darkThemes);
    appendGroup(`☀️ Világos témák (${lightThemes.length})`, lightThemes);

    popover.appendChild(header);
    popover.appendChild(list);
    wrap.appendChild(toggleBtn);
    wrap.appendChild(popover);

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playClickSfx();
      setPopoverOpen(!popoverOpen, false);
    });

    const sfxBtn = document.getElementById('btnToggleSfx');
    if (sfxBtn && sfxBtn.parentNode === actions) {
      actions.insertBefore(wrap, sfxBtn);
    } else {
      actions.insertBefore(wrap, actions.firstChild);
    }
  }

  function injectSetupThemeStrip() {
    if (document.getElementById('themeSetupStrip')) return;
    const heroCard = document.querySelector('#screenSetup .hero-card');
    if (!heroCard) return;

    const strip = document.createElement('div');
    strip.className = 'theme-setup-strip';
    strip.id = 'themeSetupStrip';

    const header = document.createElement('div');
    header.className = 'theme-strip-header';
    header.innerHTML =
      `<span class="setup-label mb-0">🎨 Téma megjelenés (${THEMES.length} stílus)</span>` +
      '<span class="theme-strip-active-pill" id="themeStripActivePill"></span>';

    const row = document.createElement('div');
    row.className = 'theme-swatch-row';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Gyors témaválasztó');

    THEMES.forEach((theme) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-swatch-btn';
      btn.dataset.themeId = theme.id;
      btn.dataset.themeMode = theme.mode;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('title', `${theme.name} — ${theme.desc}`);
      btn.innerHTML =
        buildDotsHtml(theme) +
        `<span class="theme-swatch-name">${theme.name}</span>` +
        '<span class="theme-swatch-check" aria-hidden="true">✓</span>';

      btn.addEventListener('click', () => {
        applyTheme(theme.id, { playSfx: true, persist: true });
      });

      row.appendChild(btn);
    });

    strip.appendChild(header);
    strip.appendChild(row);

    const setupWarning = document.getElementById('setupWarning');
    const setupFooter = heroCard.querySelector('.setup-footer');
    if (setupWarning && setupWarning.parentNode === heroCard) {
      heroCard.insertBefore(strip, setupWarning);
    } else if (setupFooter && setupFooter.parentNode === heroCard) {
      heroCard.insertBefore(strip, setupFooter);
    } else {
      heroCard.appendChild(strip);
    }
  }

  function bindGlobalListeners() {
    if (listenersBound || typeof document === 'undefined') return;
    listenersBound = true;

    // Close popover when clicking outside
    document.addEventListener('click', (e) => {
      if (!popoverOpen) return;
      const wrap = document.getElementById('themePickerWrap');
      if (wrap && !wrap.contains(e.target)) {
        setPopoverOpen(false, false);
      }
    });

    // Close popover on Escape and support arrow navigation when open
    document.addEventListener('keydown', (e) => {
      if (!popoverOpen) return;
      if (e.key === 'Escape' || e.code === 'Escape') {
        e.stopPropagation();
        setPopoverOpen(false, true);
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
        const popover = document.getElementById('themePopover');
        if (!popover) return;
        const items = Array.prototype.slice.call(popover.querySelectorAll('.theme-option'));
        if (!items.length) return;
        e.preventDefault();
        const idx = items.indexOf(document.activeElement);
        let nextIdx = 0;
        if (e.key === 'ArrowDown') nextIdx = idx < 0 ? 0 : (idx + 1) % items.length;
        else if (e.key === 'ArrowUp') nextIdx = idx <= 0 ? items.length - 1 : idx - 1;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = items.length - 1;
        items[nextIdx].focus();
        if (typeof items[nextIdx].scrollIntoView === 'function') {
          items[nextIdx].scrollIntoView({ block: 'nearest' });
        }
      }
    });
  }

  function mount() {
    injectTopbarSwitcher();
    injectSetupThemeStrip();
    bindGlobalListeners();
    // Ensure meta theme-color is set once <head> is definitely available
    const active = THEME_MAP[currentThemeId] || THEME_MAP[DEFAULT_THEME];
    updateMetaThemeColor(active.themeColor);
    syncUI();
  }

  // Apply persisted theme immediately upon script execution to prevent flash
  const initialTheme = readStoredTheme();
  applyTheme(initialTheme, { persist: false, playSfx: false });

  // Mount UI controls once DOM is ready (works whether loaded sync, defer, or post-load)
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mount, { once: true });
    } else {
      mount();
    }
  }

  // Export public ThemeManager API
  window.KpopBeatline.ThemeManager = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_THEME: DEFAULT_THEME,
    THEMES: THEMES.map(cloneThemeMeta),
    getTheme: function () {
      return currentThemeId;
    },
    getThemeMode: function () {
      const t = THEME_MAP[currentThemeId] || THEME_MAP[DEFAULT_THEME];
      return t.mode;
    },
    getThemeMeta: function (id) {
      const target = isValidTheme(id) ? id : currentThemeId;
      const t = THEME_MAP[target] || THEME_MAP[DEFAULT_THEME];
      return cloneThemeMeta(t);
    },
    setTheme: function (id, options) {
      return applyTheme(id, options);
    },
    cycleTheme: function (options) {
      const idx = THEMES.findIndex((t) => t.id === currentThemeId);
      const next = THEMES[(idx + 1) % THEMES.length];
      return applyTheme(next.id, options);
    },
    openPopover: function () {
      setPopoverOpen(true, false);
    },
    closePopover: function () {
      setPopoverOpen(false, false);
    },
    togglePopover: function () {
      setPopoverOpen(!popoverOpen, false);
    },
    mount: mount
  };
})();
