/* =========================================================
   zodiac.js - 12-Zodiac Profile Card & Global Theme Engine
   Pure Vanilla JS, Zero Dependencies, Crisp Lucide-style SVG
   ========================================================= */
const Zodiac = (() => {
  const UNLOCK_ALL = false;

  const VALID_IDS = [
    'default',
    'aries',
    'taurus',
    'gemini',
    'cancer',
    'leo',
    'virgo',
    'libra',
    'scorpio',
    'sagittarius',
    'capricorn',
    'aquarius',
    'pisces'
  ];

  const DEFAULT_THEME = {
    id: 'default',
    nameKey: 'zodiac_default_name',
    shortKey: 'zodiac_default_short',
    motifKey: 'zodiac_default_motif',
    accent: '#3B82F6',
    accentDark: '#60A5FA',
    cardGrad: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 52%, #7c3aed 100%)'
  };

  function _glyph(paths) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  const SIGNS = [
    {
      id: 'aries',
      nameKey: 'zodiac_aries',
      motifKey: 'zodiac_motif_aries',
      dates: '21/03 - 19/04',
      start: [3, 21],
      end: [4, 19],
      element: 'fire',
      elementKey: 'zodiac_el_fire',
      accent: '#E05246',
      accentDark: '#F87171',
      softLight: '#FFF7F5',
      softDark: '#1D181B',
      cardGrad: 'linear-gradient(135deg, #991B1B 0%, #DC2626 48%, #F97316 100%)',
      glyphSvg: _glyph(
        '<path d="M12 20V8.5C12 5.5 9.6 3.5 7 3.5C4.8 3.5 3.5 5 3.5 7C3.5 8.5 4.6 9.5 5.8 9.8"/>' +
        '<path d="M12 8.5C12 5.5 14.4 3.5 17 3.5C19.2 3.5 20.5 5 20.5 7C20.5 8.5 19.4 9.5 18.2 9.8"/>'
      ),
      stars: [
        [98, 42], [156, 32], [218, 48], [268, 76], [284, 102], [186, 86]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 4], [2, 5]
      ]
    },
    {
      id: 'taurus',
      nameKey: 'zodiac_taurus',
      motifKey: 'zodiac_motif_taurus',
      dates: '20/04 - 20/05',
      start: [4, 20],
      end: [5, 20],
      element: 'earth',
      elementKey: 'zodiac_el_earth',
      accent: '#4D7C0F',
      accentDark: '#A3E635',
      softLight: '#F5F9EE',
      softDark: '#161C15',
      cardGrad: 'linear-gradient(135deg, #2B450B 0%, #4D7C0F 52%, #84CC16 100%)',
      glyphSvg: _glyph(
        '<circle cx="12" cy="14.5" r="5.5"/>' +
        '<path d="M5 4C5 7.5 8 9 12 9C16 9 19 7.5 19 4"/>'
      ),
      stars: [
        [96, 26], [148, 52], [194, 72], [166, 92], [108, 106], [244, 54], [284, 34], [272, 92]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [2, 7]
      ]
    },
    {
      id: 'gemini',
      nameKey: 'zodiac_gemini',
      motifKey: 'zodiac_motif_gemini',
      dates: '21/05 - 20/06',
      start: [5, 21],
      end: [6, 20],
      element: 'air',
      elementKey: 'zodiac_el_air',
      accent: '#D99316',
      accentDark: '#FBBF24',
      softLight: '#FFFBF0',
      softDark: '#1D1B15',
      cardGrad: 'linear-gradient(135deg, #92400E 0%, #D97706 50%, #F59E0B 100%)',
      glyphSvg: _glyph(
        '<path d="M4.5 4.5Q12 7.5 19.5 4.5"/>' +
        '<path d="M4.5 19.5Q12 16.5 19.5 19.5"/>' +
        '<path d="M9 5.8V18.2"/>' +
        '<path d="M15 5.8V18.2"/>'
      ),
      stars: [
        [136, 24], [198, 28], [128, 60], [190, 64], [116, 102], [178, 106], [242, 86], [268, 48]
      ],
      lines: [
        [0, 1], [0, 2], [2, 4], [1, 3], [3, 5], [2, 3], [3, 6], [1, 7]
      ]
    },
    {
      id: 'cancer',
      nameKey: 'zodiac_cancer',
      motifKey: 'zodiac_motif_cancer',
      dates: '21/06 - 22/07',
      start: [6, 21],
      end: [7, 22],
      element: 'water',
      elementKey: 'zodiac_el_water',
      accent: '#3B82C4',
      accentDark: '#7DD3FC',
      softLight: '#F1F6FC',
      softDark: '#141B25',
      cardGrad: 'linear-gradient(135deg, #17345E 0%, #3B82C4 52%, #93C5FD 100%)',
      glyphSvg: _glyph(
        '<circle cx="7.5" cy="9.5" r="3"/>' +
        '<path d="M7.5 6.5C11.5 4.2 16.5 5 19.5 9"/>' +
        '<circle cx="16.5" cy="14.5" r="3"/>' +
        '<path d="M16.5 17.5C12.5 19.8 7.5 19 4.5 15"/>'
      ),
      stars: [
        [182, 22], [190, 56], [196, 78], [134, 102], [254, 104], [246, 46]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [2, 4], [1, 5]
      ]
    },
    {
      id: 'leo',
      nameKey: 'zodiac_leo',
      motifKey: 'zodiac_motif_leo',
      dates: '23/07 - 22/08',
      start: [7, 23],
      end: [8, 22],
      element: 'fire',
      elementKey: 'zodiac_el_fire',
      accent: '#D96B27',
      accentDark: '#FB923C',
      softLight: '#FFF7F0',
      softDark: '#1E1915',
      cardGrad: 'linear-gradient(135deg, #7C2D12 0%, #EA580C 52%, #F59E0B 100%)',
      glyphSvg: _glyph(
        '<circle cx="7" cy="15.5" r="3"/>' +
        '<path d="M9.1 13.4C10.2 10.2 9.4 6.2 12 4.6C14.5 3.1 17.8 4.8 17.8 8C17.8 11.4 14 14.6 14.6 17.8C15.1 19.8 17.8 20.2 19.4 18.6"/>'
      ),
      stars: [
        [108, 42], [126, 24], [156, 30], [148, 56], [166, 74], [162, 104], [228, 76], [238, 100], [286, 86]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [5, 7], [6, 7], [6, 8], [7, 8]
      ]
    },
    {
      id: 'virgo',
      nameKey: 'zodiac_virgo',
      motifKey: 'zodiac_motif_virgo',
      dates: '23/08 - 22/09',
      start: [8, 23],
      end: [9, 22],
      element: 'earth',
      elementKey: 'zodiac_el_earth',
      accent: '#0F8B8D',
      accentDark: '#2DD4BF',
      softLight: '#EFFBF9',
      softDark: '#131E1E',
      cardGrad: 'linear-gradient(135deg, #0D595C 0%, #0F8B8D 52%, #2DD4BF 100%)',
      glyphSvg: _glyph(
        '<path d="M4 5.5V16"/>' +
        '<path d="M4 9C4 6.5 5.4 5.5 6.75 5.5C8.1 5.5 9.5 6.5 9.5 9V16"/>' +
        '<path d="M9.5 9C9.5 6.5 10.9 5.5 12.25 5.5C13.6 5.5 15 6.5 15 9V15.5C15 17.5 16.2 19 18 19.5"/>' +
        '<path d="M15 9.5C16.8 8 19.8 8.8 19.8 11.5C19.8 14.5 16.5 17.5 12.5 19.8"/>'
      ),
      stars: [
        [96, 36], [142, 54], [184, 34], [226, 56], [196, 88], [148, 86], [268, 72], [286, 102]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [3, 6], [6, 7], [4, 7]
      ]
    },
    {
      id: 'libra',
      nameKey: 'zodiac_libra',
      motifKey: 'zodiac_motif_libra',
      dates: '23/09 - 22/10',
      start: [9, 23],
      end: [10, 22],
      element: 'air',
      elementKey: 'zodiac_el_air',
      accent: '#D15688',
      accentDark: '#F472B6',
      softLight: '#FDF4F8',
      softDark: '#1D171E',
      cardGrad: 'linear-gradient(135deg, #831843 0%, #DB2777 52%, #F472B6 100%)',
      glyphSvg: _glyph(
        '<path d="M4 18.5H20"/>' +
        '<path d="M4 14H8.2A4.5 4.5 0 1 1 15.8 14H20"/>'
      ),
      stars: [
        [192, 22], [134, 56], [250, 56], [164, 98], [222, 98], [116, 108], [272, 104]
      ],
      lines: [
        [0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [1, 5], [2, 6]
      ]
    },
    {
      id: 'scorpio',
      nameKey: 'zodiac_scorpio',
      motifKey: 'zodiac_motif_scorpio',
      dates: '23/10 - 21/11',
      start: [10, 23],
      end: [11, 21],
      element: 'water',
      elementKey: 'zodiac_el_water',
      accent: '#9D2A5E',
      accentDark: '#F472B6',
      softLight: '#FCF2F7',
      softDark: '#1D151B',
      cardGrad: 'linear-gradient(135deg, #4A0D2B 0%, #831B4B 50%, #B83372 100%)',
      glyphSvg: _glyph(
        '<path d="M3.5 6V16"/>' +
        '<path d="M3.5 9C3.5 6.8 5 5.5 6.5 5.5C8 5.5 9.5 6.8 9.5 9V16"/>' +
        '<path d="M9.5 9C9.5 6.8 11 5.5 12.5 5.5C14 5.5 15.5 6.8 15.5 9V15.5C15.5 17.5 17 18.8 18.5 18.5L20.5 16.5"/>' +
        '<path d="M17.5 16.5H20.5V19.5"/>'
      ),
      stars: [
        [114, 24], [102, 50], [118, 76], [150, 54], [186, 62], [218, 86], [244, 106], [274, 102], [286, 78]
      ],
      lines: [
        [0, 3], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]
      ]
    },
    {
      id: 'sagittarius',
      nameKey: 'zodiac_sagittarius',
      motifKey: 'zodiac_motif_sagittarius',
      dates: '22/11 - 21/12',
      start: [11, 22],
      end: [12, 21],
      element: 'fire',
      elementKey: 'zodiac_el_fire',
      accent: '#7C52D9',
      accentDark: '#A78BFA',
      softLight: '#F7F4FE',
      softDark: '#181625',
      cardGrad: 'linear-gradient(135deg, #3B0764 0%, #6D28D9 52%, #8B5CF6 100%)',
      glyphSvg: _glyph(
        '<path d="M5 19L19 5"/>' +
        '<path d="M12 5H19V12"/>' +
        '<path d="M6.5 11.5L12.5 17.5"/>'
      ),
      stars: [
        [124, 62], [164, 48], [198, 26], [228, 52], [272, 46], [262, 86], [218, 96], [162, 96]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [1, 7], [3, 6]
      ]
    },
    {
      id: 'capricorn',
      nameKey: 'zodiac_capricorn',
      motifKey: 'zodiac_motif_capricorn',
      dates: '22/12 - 19/01',
      start: [12, 22],
      end: [1, 19],
      element: 'earth',
      elementKey: 'zodiac_el_earth',
      accent: '#5C6F82',
      accentDark: '#94A3B8',
      softLight: '#F4F5F7',
      softDark: '#161A20',
      cardGrad: 'linear-gradient(135deg, #1E293B 0%, #475569 54%, #B48A3E 100%)',
      glyphSvg: _glyph(
        '<path d="M4 5.5L8.5 16L12 8C12.8 6.2 14.8 6.5 14.8 9V16.5C14.8 18.8 13.2 20 11 20"/>' +
        '<circle cx="17.5" cy="15.2" r="2.7"/>'
      ),
      stars: [
        [104, 34], [156, 48], [218, 46], [282, 32], [254, 78], [202, 104], [144, 82]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]
      ]
    },
    {
      id: 'aquarius',
      nameKey: 'zodiac_aquarius',
      motifKey: 'zodiac_motif_aquarius',
      dates: '20/01 - 18/02',
      start: [1, 20],
      end: [2, 18],
      element: 'air',
      elementKey: 'zodiac_el_air',
      accent: '#0E94B4',
      accentDark: '#38BDF8',
      softLight: '#F0FAFC',
      softDark: '#121D23',
      cardGrad: 'linear-gradient(135deg, #164E63 0%, #0284C7 52%, #06B6D4 100%)',
      glyphSvg: _glyph(
        '<path d="M3.5 10L6.9 7L10.3 10L13.7 7L17.1 10L20.5 7"/>' +
        '<path d="M3.5 17L6.9 14L10.3 17L13.7 14L17.1 17L20.5 14"/>'
      ),
      stars: [
        [102, 44], [142, 26], [184, 48], [224, 30], [268, 52], [152, 82], [198, 96], [250, 106]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7]
      ]
    },
    {
      id: 'pisces',
      nameKey: 'zodiac_pisces',
      motifKey: 'zodiac_motif_pisces',
      dates: '19/02 - 20/03',
      start: [2, 19],
      end: [3, 20],
      element: 'water',
      elementKey: 'zodiac_el_water',
      accent: '#5B4FD6',
      accentDark: '#A5B4FC',
      softLight: '#F3F2FE',
      softDark: '#161626',
      cardGrad: 'linear-gradient(135deg, #241A66 0%, #4C3FB8 52%, #7C6FF0 100%)',
      glyphSvg: _glyph(
        '<path d="M6 4.5C9.5 8 9.5 16 6 19.5"/>' +
        '<path d="M18 4.5C14.5 8 14.5 16 18 19.5"/>' +
        '<path d="M5 12H19"/>'
      ),
      stars: [
        [102, 46], [122, 30], [146, 44], [134, 68], [186, 86], [234, 102], [266, 68], [286, 30]
      ],
      lines: [
        [0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [6, 7]
      ]
    }
  ];

  const SIGN_MAP = {};
  const SIGN_IDS = [];
  SIGNS.forEach(sign => {
    SIGN_MAP[sign.id] = sign;
    SIGN_IDS.push(sign.id);
  });

  const SIGN_TARGETS = {
    aries: 9,
    taurus: 12,
    gemini: 10,
    cancer: 9,
    leo: 9,
    virgo: 9,
    libra: 9,
    scorpio: 3,
    sagittarius: 9,
    capricorn: 9,
    aquarius: 9,
    pisces: 9
  };

  const GEMINI_QUOTAS = {
    easy: 3,
    medium: 3,
    hard: 2,
    expert: 1,
    legend: 1
  };

  function _computeStage(current, target) {
    if (current <= 0) return 0;
    if (current >= target) return 3;
    if (current < Math.ceil(target / 2)) return 1;
    return 2;
  }

  let _nowProvider = null;
  let _unlockOverride = null;
  const _processedMatchIds = new Set();
  const MAX_PROCESSED_MATCH_IDS = 50;

  function getNow() {
    if (typeof _nowProvider === 'function') {
      const provided = _nowProvider();
      if (provided instanceof Date && !isNaN(provided.getTime())) {
        return new Date(provided.getTime());
      }
    }
    return new Date();
  }

  function setNowProvider(fn) {
    _nowProvider = typeof fn === 'function' ? fn : null;
  }

  function resetNowProvider() {
    _nowProvider = null;
  }

  function setUnlockOverride(val) {
    _unlockOverride = typeof val === 'boolean' ? val : null;
  }

  function _formatLocalDate(date) {
    const d = (date instanceof Date && !isNaN(date.getTime())) ? date : getNow();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function _getStorageEaster() {
    if (typeof Storage !== 'undefined' && typeof Storage.getZodiacEaster === 'function') {
      return Storage.getZodiacEaster();
    }
    return {
      unlocked: [],
      ariesDaily: { date: null, streak: 0, lastToastStage: 0, pendingMidnightReset: false },
      seasonState: {},
      dailyActivity: {}
    };
  }

  function _saveStorageEaster(data) {
    if (typeof Storage !== 'undefined' && typeof Storage.saveZodiacEaster === 'function') {
      return Storage.saveZodiacEaster(data);
    }
    return data;
  }

  function isValid(id) {
    return id === 'default' || (typeof id === 'string' && Object.prototype.hasOwnProperty.call(SIGN_MAP, id));
  }

  function getSeasonKey(signId, date = getNow()) {
    const d = (date instanceof Date && !isNaN(date.getTime())) ? date : getNow();
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    if (signId === 'capricorn') {
      const startYear = month === 1 ? year - 1 : year;
      return `capricorn_${startYear}`;
    }
    return `${signId}_${year}`;
  }

  function getUnlockedIds() {
    if (_unlockOverride === true || UNLOCK_ALL === true) {
      return [...SIGN_IDS];
    }
    if (_unlockOverride === false) {
      return [];
    }
    const data = _getStorageEaster();
    return Array.isArray(data.unlocked) ? [...data.unlocked] : [];
  }

  function isUnlocked(id) {
    if (id === 'default') return true;
    return isValid(id) && getUnlockedIds().includes(id);
  }

  function hasAnyUnlocked() {
    return getUnlockedIds().length > 0;
  }

  function getUnlockedCount() {
    return getUnlockedIds().length;
  }

  function unlockSign(id) {
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(SIGN_MAP, id)) return false;
    const data = _getStorageEaster();
    if (!data.unlocked.includes(id)) {
      data.unlocked.push(id);
      _saveStorageEaster(data);
    }
    return true;
  }

  function unlockAllSigns() {
    const data = _getStorageEaster();
    data.unlocked = [...SIGN_IDS];
    _saveStorageEaster(data);
    return true;
  }

  function lockAllSigns() {
    const data = _getStorageEaster();
    data.unlocked = [];
    _saveStorageEaster(data);
    if (typeof Storage !== 'undefined') {
      if (typeof Storage.setZodiac === 'function') Storage.setZodiac('default');
      if (typeof Storage.setZodiacAuto === 'function') Storage.setZodiacAuto(false);
    }
    return true;
  }

  function resetEasterProgress() {
    _processedMatchIds.clear();
    if (typeof Storage !== 'undefined') {
      if (typeof Storage.resetZodiacEaster === 'function') Storage.resetZodiacEaster();
      if (typeof Storage.setZodiac === 'function') Storage.setZodiac('default');
      if (typeof Storage.setZodiacAuto === 'function') Storage.setZodiacAuto(false);
    }
    return true;
  }

  function getDefault() {
    return { ...DEFAULT_THEME };
  }

  function getAll() {
    return SIGNS.map(sign => ({ ...sign }));
  }

  function getById(id) {
    if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(SIGN_MAP, id)) {
      return { ...SIGN_MAP[id] };
    }
    return getDefault();
  }

  function getZodiacForDate(date = getNow()) {
    const d = (date instanceof Date && !isNaN(date.getTime())) ? date : getNow();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const md = month * 100 + day;

    for (let i = 0; i < SIGNS.length; i++) {
      const sign = SIGNS[i];
      const startMd = sign.start[0] * 100 + sign.start[1];
      const endMd = sign.end[0] * 100 + sign.end[1];
      if (startMd <= endMd) {
        if (md >= startMd && md <= endMd) return sign.id;
      } else {
        // Year-wrapping range (Capricorn: Dec 22 - Jan 19)
        if (md >= startMd || md <= endMd) return sign.id;
      }
    }
    return 'capricorn';
  }

  function getActiveId() {
    if (typeof Storage !== 'undefined' && typeof Storage.getProfile === 'function') {
      const profile = Storage.getProfile();
      if (profile && profile.zodiacAuto === true) {
        const cur = getZodiacForDate(getNow());
        return isUnlocked(cur) ? cur : 'default';
      }
      if (profile && isValid(profile.zodiac) && isUnlocked(profile.zodiac)) {
        return profile.zodiac;
      }
    }
    return 'default';
  }

  function syncThemeColor(idHint) {
    if (typeof document === 'undefined' || !document.documentElement || typeof document.querySelector !== 'function') {
      return null;
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || typeof meta.setAttribute !== 'function') return null;

    const root = document.documentElement;
    const isDark = typeof root.getAttribute === 'function' && root.getAttribute('data-theme') === 'dark';
    let color = '';

    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const computedBg = window.getComputedStyle(root).getPropertyValue('--bg');
      if (computedBg && computedBg.trim()) {
        color = computedBg.trim();
      }
    }

    if (!color) {
      const activeId = (typeof idHint === 'string' && idHint)
        ? idHint
        : ((typeof root.getAttribute === 'function' && root.getAttribute('data-zodiac')) || getActiveId());
      const sign = (typeof activeId === 'string' && Object.prototype.hasOwnProperty.call(SIGN_MAP, activeId))
        ? SIGN_MAP[activeId]
        : null;
      if (sign) {
        color = isDark ? sign.softDark : sign.softLight;
      } else {
        color = isDark ? '#0B1324' : '#F2F6FC';
      }
    }

    meta.setAttribute('content', color);
    return color;
  }

  let _themeObserverAttached = false;
  function _ensureThemeObserver() {
    if (_themeObserverAttached) return;
    if (typeof document === 'undefined' || !document.documentElement || typeof MutationObserver !== 'function') return;
    _themeObserverAttached = true;
    const observer = new MutationObserver(() => {
      syncThemeColor();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  function applyTheme(idOverride) {
    let id;
    if (idOverride !== undefined && idOverride !== null && idOverride !== '') {
      id = (isValid(idOverride) && isUnlocked(idOverride)) ? idOverride : 'default';
    } else {
      id = getActiveId();
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-zodiac', id);
      const backdropEl = document.getElementById('zodiac-ambient-constellation');
      if (backdropEl) {
        backdropEl.innerHTML = renderBackdropSVG(id);
        backdropEl.classList.toggle('is-active', id !== 'default');
      }
      const auraEl = document.getElementById('home-iso-element-aura');
      if (auraEl) {
        auraEl.innerHTML = renderElementAuraSVG(id);
        auraEl.classList.toggle('is-active', id !== 'default');
      }
      _ensureThemeObserver();
      syncThemeColor(id);
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('zodiacchange', { detail: { id } }));
    }
    return id;
  }

  function _countTaurusDays(dailyActivity, year) {
    if (!dailyActivity || typeof dailyActivity !== 'object') return 0;
    const start = `${year}-04-20`;
    const end = `${year}-05-20`;
    let count = 0;
    Object.keys(dailyActivity).forEach(dateKey => {
      if (dateKey >= start && dateKey <= end) {
        const entry = dailyActivity[dateKey];
        if (entry && (Number(entry.wins) || 0) >= 1) {
          count++;
        }
      }
    });
    return count;
  }

  function _getSignProgress(data, signId, date) {
    const d = (date instanceof Date && !isNaN(date.getTime())) ? date : getNow();
    const target = SIGN_TARGETS[signId] || 9;
    const seasonKey = getSeasonKey(signId, d);
    const season = (data.seasonState && data.seasonState[seasonKey]) || {};
    let current = 0;
    let breakdown = null;

    if (signId === 'aries') {
      const todayStr = _formatLocalDate(d);
      current = (data.ariesDaily && data.ariesDaily.date === todayStr)
        ? (Number(data.ariesDaily.streak) || 0)
        : 0;
    } else if (signId === 'taurus') {
      current = _countTaurusDays(data.dailyActivity, d.getFullYear());
    } else if (signId === 'gemini') {
      const easy = Math.min(GEMINI_QUOTAS.easy, Math.max(0, Number(season.easy) || 0));
      const medium = Math.min(GEMINI_QUOTAS.medium, Math.max(0, Number(season.medium) || 0));
      const hard = Math.min(GEMINI_QUOTAS.hard, Math.max(0, Number(season.hard) || 0));
      const expert = Math.min(GEMINI_QUOTAS.expert, Math.max(0, Number(season.expert) || 0));
      const legend = Math.min(GEMINI_QUOTAS.legend, Math.max(0, Number(season.legend) || 0));
      current = easy + medium + hard + expert + legend;
      breakdown = { easy, medium, hard, expert, legend, quotas: { ...GEMINI_QUOTAS } };
    } else {
      current = Math.max(0, Number(season.wins) || 0);
    }

    const capped = Math.min(target, current);
    return {
      current: capped,
      target,
      pct: Math.min(100, Math.round((capped / target) * 100)),
      breakdown
    };
  }

  function recordWin(matchSummary) {
    const match = (matchSummary && typeof matchSummary === 'object') ? matchSummary : {};
    const now = getNow();
    const todayStr = _formatLocalDate(now);
    const year = now.getFullYear();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const signId = getZodiacForDate(now);

    let data = _getStorageEaster();

    if (match.matchId) {
      if (_processedMatchIds.has(match.matchId)) {
        const dupProgress = _getSignProgress(data, signId, now);
        return {
          signId,
          alreadyUnlocked: isUnlocked(signId),
          progressed: false,
          unlockedNow: false,
          unlockedSign: null,
          stage: _computeStage(dupProgress.current, dupProgress.target),
          stageTransition: 0,
          progress: dupProgress
        };
      }
      _processedMatchIds.add(match.matchId);
      if (_processedMatchIds.size > MAX_PROCESSED_MATCH_IDS) {
        const oldest = _processedMatchIds.values().next().value;
        _processedMatchIds.delete(oldest);
      }
    }

    const prevTaurusCount = signId === 'taurus' ? _countTaurusDays(data.dailyActivity, year) : 0;

    if (!data.dailyActivity || typeof data.dailyActivity !== 'object') {
      data.dailyActivity = {};
    }
    const dayEntry = data.dailyActivity[todayStr] || { wins: 0, diffs: [] };
    const nextDiffs = Array.isArray(dayEntry.diffs) ? [...dayEntry.diffs] : [];
    if (typeof match.difficulty === 'string' && match.difficulty && !nextDiffs.includes(match.difficulty)) {
      nextDiffs.push(match.difficulty);
    }
    data.dailyActivity[todayStr] = {
      wins: (Number(dayEntry.wins) || 0) + 1,
      diffs: nextDiffs
    };

    if (isUnlocked(signId)) {
      data = _saveStorageEaster(data);
      const doneProgress = _getSignProgress(data, signId, now);
      return {
        signId,
        alreadyUnlocked: true,
        progressed: false,
        unlockedNow: false,
        unlockedSign: null,
        stage: 3,
        stageTransition: 0,
        progress: doneProgress
      };
    }

    const seasonKey = getSeasonKey(signId, now);
    const rawSeason = (data.seasonState && data.seasonState[seasonKey]) ? { ...data.seasonState[seasonKey] } : {};
    let prevToastStage = signId === 'aries'
      ? ((data.ariesDaily && data.ariesDaily.date === todayStr) ? (Number(data.ariesDaily.lastToastStage) || 0) : 0)
      : (Number(rawSeason.lastToastStage) || 0);
    let progressed = false;
    let targetMet = false;

    if (signId === 'aries') {
      if (!data.ariesDaily || data.ariesDaily.date !== todayStr) {
        data.ariesDaily = { date: todayStr, streak: 0, lastToastStage: 0, pendingMidnightReset: false };
        prevToastStage = 0;
      }
      data.ariesDaily.streak = (Number(data.ariesDaily.streak) || 0) + 1;
      data.ariesDaily.date = todayStr;
      data.ariesDaily.lastToastStage = prevToastStage;
      data.ariesDaily.pendingMidnightReset = false;
      progressed = true;
      targetMet = data.ariesDaily.streak >= SIGN_TARGETS.aries;
    } else if (signId === 'taurus') {
      const newCount = _countTaurusDays(data.dailyActivity, year);
      data.seasonState[seasonKey] = {
        ...rawSeason,
        days: newCount,
        lastToastStage: prevToastStage
      };
      progressed = newCount > prevTaurusCount;
      targetMet = newCount >= SIGN_TARGETS.taurus;
    } else if (signId === 'gemini') {
      const season = {
        easy: Math.max(0, Number(rawSeason.easy) || 0),
        medium: Math.max(0, Number(rawSeason.medium) || 0),
        hard: Math.max(0, Number(rawSeason.hard) || 0),
        expert: Math.max(0, Number(rawSeason.expert) || 0),
        legend: Math.max(0, Number(rawSeason.legend) || 0),
        lastToastStage: prevToastStage
      };
      const diff = match.difficulty;
      if (Object.prototype.hasOwnProperty.call(GEMINI_QUOTAS, diff) && season[diff] < GEMINI_QUOTAS[diff]) {
        season[diff] += 1;
        data.seasonState[seasonKey] = season;
        progressed = true;
      }
      targetMet = (
        season.easy >= GEMINI_QUOTAS.easy &&
        season.medium >= GEMINI_QUOTAS.medium &&
        season.hard >= GEMINI_QUOTAS.hard &&
        season.expert >= GEMINI_QUOTAS.expert &&
        season.legend >= GEMINI_QUOTAS.legend
      );
    } else {
      let wins = Math.max(0, Number(rawSeason.wins) || 0);
      let qualifies = false;

      if (signId === 'cancer') {
        qualifies = (hour >= 22 || hour < 4) && (match.mistakes || 0) === 0;
      } else if (signId === 'leo') {
        qualifies = Number(match.timeMultiplier) >= 2.0;
      } else if (signId === 'virgo') {
        qualifies = (match.mistakes || 0) === 0 && (match.hintsUsed || 0) === 0;
      } else if (signId === 'libra') {
        qualifies = (hour === 5 || hour === 6 || (hour === 7 && minute < 30)) && (match.hintsUsed || 0) === 0;
      } else if (signId === 'scorpio') {
        qualifies = (match.reviveCount || 0) > 0;
      } else if (signId === 'sagittarius') {
        qualifies = !match.undoUsed && (match.mistakes || 0) === 0;
      } else if (signId === 'capricorn') {
        const tm = (match.timeMultiplier !== null && match.timeMultiplier !== '' && typeof match.timeMultiplier !== 'boolean')
          ? Number(match.timeMultiplier)
          : NaN;
        if (Number.isFinite(tm) && tm > 0 && tm <= 1.0) {
          qualifies = true;
        }
      } else if (signId === 'aquarius') {
        qualifies = match.fastFillAlwaysOn === true && match.firstMoveMade === true;
      } else if (signId === 'pisces') {
        qualifies = !match.notesPlaced && !match.autoNotesUsed;
      }

      if (qualifies) {
        wins += 1;
        data.seasonState[seasonKey] = {
          ...rawSeason,
          wins,
          lastToastStage: prevToastStage
        };
        progressed = true;
      }
      targetMet = wins >= (SIGN_TARGETS[signId] || 9);
    }

    if (targetMet && !data.unlocked.includes(signId)) {
      data.unlocked.push(signId);
    }

    const tempProgress = _getSignProgress(data, signId, now);
    const stageAfter = targetMet ? 3 : _computeStage(tempProgress.current, tempProgress.target);
    let stageTransition = 0;

    if (!targetMet && progressed && (stageAfter === 1 || stageAfter === 2) && prevToastStage < stageAfter) {
      stageTransition = stageAfter;
      if (signId === 'aries') {
        data.ariesDaily.lastToastStage = stageAfter;
      } else {
        const curSeason = data.seasonState[seasonKey] || {};
        data.seasonState[seasonKey] = {
          ...curSeason,
          lastToastStage: stageAfter
        };
      }
    }

    data = _saveStorageEaster(data);
    const progress = _getSignProgress(data, signId, now);

    if (targetMet) {
      return {
        signId,
        alreadyUnlocked: false,
        progressed: true,
        unlockedNow: true,
        unlockedSign: getById(signId),
        stage: 3,
        stageTransition: 0,
        progress
      };
    }

    return {
      signId,
      alreadyUnlocked: false,
      progressed,
      unlockedNow: false,
      unlockedSign: null,
      stage: stageAfter,
      stageTransition,
      progress
    };
  }

  function consumeAriesMidnightReset(date = getNow()) {
    const d = (date instanceof Date && !isNaN(date.getTime())) ? date : getNow();
    const todayStr = _formatLocalDate(d);
    const signId = getZodiacForDate(d);
    const data = _getStorageEaster();
    const aries = data.ariesDaily || { date: null, streak: 0, lastToastStage: 0, pendingMidnightReset: false };
    const streak = Number(aries.streak) || 0;

    if (signId === 'aries' && !isUnlocked('aries')) {
      const staleWithStreak = Boolean(aries.date && aries.date !== todayStr && streak >= 1);
      if (aries.pendingMidnightReset === true || staleWithStreak) {
        data.ariesDaily = {
          date: todayStr,
          streak: 0,
          lastToastStage: 0,
          pendingMidnightReset: false
        };
        _saveStorageEaster(data);
        return { reset: true, reason: 'midnight', signId: 'aries' };
      }
      return { reset: false };
    }

    // Rolled into another season (e.g. Taurus 04-20) or already unlocked: clear silently
    if (aries.pendingMidnightReset === true || (aries.date && aries.date !== todayStr && streak >= 1) || (isUnlocked('aries') && streak >= 1)) {
      data.ariesDaily = {
        date: todayStr,
        streak: 0,
        lastToastStage: 0,
        pendingMidnightReset: false
      };
      _saveStorageEaster(data);
    }
    return { reset: false };
  }

  function recordLossOrAbandon() {
    const now = getNow();
    const todayStr = _formatLocalDate(now);
    const signId = getZodiacForDate(now);
    if (signId !== 'aries' || isUnlocked('aries')) {
      return { reset: false };
    }

    const data = _getStorageEaster();
    const aries = data.ariesDaily || { date: null, streak: 0, lastToastStage: 0, pendingMidnightReset: false };
    const prevStreak = Number(aries.streak) || 0;
    const hadStreak = aries.date === todayStr && prevStreak >= 1;

    data.ariesDaily = { date: todayStr, streak: 0, lastToastStage: 0, pendingMidnightReset: false };
    _saveStorageEaster(data);

    return {
      reset: hadStreak,
      signId: 'aries',
      prevStreak: hadStreak ? prevStreak : 0
    };
  }

  function getWhisperData(date = getNow()) {
    const d = (date instanceof Date && !isNaN(date.getTime())) ? date : getNow();
    const signId = getZodiacForDate(d);
    if (isUnlocked(signId)) {
      return { visible: false, signId };
    }

    let data = _getStorageEaster();
    const todayStr = _formatLocalDate(d);
    if (
      signId === 'aries' &&
      data.ariesDaily &&
      data.ariesDaily.date &&
      data.ariesDaily.date !== todayStr &&
      (Number(data.ariesDaily.streak) || 0) >= 1
    ) {
      data.ariesDaily = {
        date: todayStr,
        streak: 0,
        lastToastStage: 0,
        pendingMidnightReset: true
      };
      data = _saveStorageEaster(data);
    }

    const sign = getById(signId);
    const progress = _getSignProgress(data, signId, d);
    const ratio = progress.target > 0
      ? Math.max(0, Math.min(1, progress.current / progress.target))
      : 0;
    const infusion = progress.current > 0
      ? Math.min(1, 0.16 + 0.84 * ratio)
      : 0;

    return {
      visible: true,
      signId,
      whisperKey: 'zodiac_whisper_' + signId,
      accent: sign.accent,
      accentDark: sign.accentDark,
      progressRatio: ratio,
      infusion,
      hasProgress: progress.current > 0,
      _qaCurrent: progress.current,
      _qaTarget: progress.target,
      _qaBreakdown: progress.breakdown
    };
  }

  function renderConstellationSVG(id) {
    const sign = (typeof id === 'string' && Object.prototype.hasOwnProperty.call(SIGN_MAP, id)) ? SIGN_MAP[id] : null;
    if (!sign) {
      return (
        '<svg class="constellation-svg" viewBox="0 0 320 130" aria-hidden="true">' +
          '<path d="M58 118C124 38 224 20 310 56" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1" stroke-dasharray="3 4"/>' +
          '<path d="M112 126C174 68 248 54 316 88" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1" stroke-dasharray="2.5 4"/>' +
          '<circle cx="152" cy="52" r="4.2" fill="rgba(255,255,255,0.14)"/>' +
          '<circle cx="152" cy="52" r="1.9" fill="rgba(255,255,255,0.78)"/>' +
          '<circle cx="236" cy="38" r="3.6" fill="rgba(255,255,255,0.12)"/>' +
          '<circle cx="236" cy="38" r="1.6" fill="rgba(255,255,255,0.72)"/>' +
          '<circle cx="272" cy="76" r="3.8" fill="rgba(255,255,255,0.12)"/>' +
          '<circle cx="272" cy="76" r="1.7" fill="rgba(255,255,255,0.72)"/>' +
        '</svg>'
      );
    }

    const linesSvg = sign.lines.map(([a, b]) => {
      const p1 = sign.stars[a];
      const p2 = sign.stars[b];
      if (!p1 || !p2) return '';
      return `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="rgba(255,255,255,0.34)" stroke-width="1" stroke-dasharray="2.5 3.5" stroke-linecap="round"/>`;
    }).join('');

    const starsSvg = sign.stars.map(([x, y], idx) => {
      const isMajor = idx % 2 === 0;
      const halo = isMajor ? `<circle cx="${x}" cy="${y}" r="4.5" fill="rgba(255,255,255,0.16)"/>` : '';
      const coreR = isMajor ? '2.1' : '1.5';
      const opacity = isMajor ? '0.88' : '0.7';
      return `${halo}<circle cx="${x}" cy="${y}" r="${coreR}" fill="rgba(255,255,255,${opacity})"/>`;
    }).join('');

    return `<svg class="constellation-svg" viewBox="0 0 320 130" aria-hidden="true">${linesSvg}${starsSvg}</svg>`;
  }

  function _starFlarePath(cx, cy, radius) {
    const top = +(cy - radius).toFixed(1);
    const right = +(cx + radius).toFixed(1);
    const bot = +(cy + radius).toFixed(1);
    const left = +(cx - radius).toFixed(1);
    return `M${cx} ${top}Q${cx} ${cy} ${right} ${cy}Q${cx} ${cy} ${cx} ${bot}Q${cx} ${cy} ${left} ${cy}Q${cx} ${cy} ${cx} ${top}Z`;
  }

  function renderElementAuraSVG(id) {
    const sign = (typeof id === 'string' && id !== 'default' && Object.prototype.hasOwnProperty.call(SIGN_MAP, id)) ? SIGN_MAP[id] : null;
    if (!sign) return '';

    let body = '';
    if (sign.element === 'fire') {
      body =
        '<path d="M46 112 A 108 72 0 0 1 254 112" fill="none" stroke="var(--primary)" stroke-width="1.25" stroke-opacity="0.34" stroke-dasharray="6 8" stroke-linecap="round"/>' +
        '<path d="M68 122 A 86 54 0 0 1 232 122" fill="none" stroke="var(--accent)" stroke-width="1.15" stroke-opacity="0.28" stroke-linecap="round"/>' +
        '<path d="M36 96 L48 92 M44 64 L56 68 M264 96 L252 92 M256 64 L244 68" fill="none" stroke="var(--primary)" stroke-width="1.2" stroke-opacity="0.32" stroke-linecap="round"/>' +
        '<circle class="iso-ember" cx="38" cy="116" r="2.2" fill="var(--primary)" style="animation-delay:0s"/>' +
        '<polygon class="iso-ember" points="54,84 57.2,88 54,92 50.8,88" fill="var(--accent)" style="animation-delay:0.85s"/>' +
        '<circle class="iso-ember" cx="28" cy="72" r="1.7" fill="var(--accent)" style="animation-delay:1.65s"/>' +
        '<circle class="iso-ember" cx="262" cy="114" r="2.2" fill="var(--primary)" style="animation-delay:0.45s"/>' +
        '<polygon class="iso-ember" points="246,82 249.2,86 246,90 242.8,86" fill="var(--accent)" style="animation-delay:1.25s"/>' +
        '<circle class="iso-ember" cx="272" cy="70" r="1.7" fill="var(--primary)" style="animation-delay:2.05s"/>';
    } else if (sign.element === 'earth') {
      body =
        '<ellipse cx="150" cy="78" rx="116" ry="64" fill="none" stroke="var(--primary)" stroke-width="1" stroke-opacity="0.22"/>' +
        '<g class="iso-astrolabe-ring" style="transform-origin:150px 78px">' +
          '<circle cx="150" cy="78" r="68" fill="none" stroke="var(--primary)" stroke-width="1.15" stroke-opacity="0.32" stroke-dasharray="3 7"/>' +
          '<circle cx="150" cy="78" r="56" fill="none" stroke="var(--accent)" stroke-width="0.9" stroke-opacity="0.22" stroke-dasharray="10 8"/>' +
          '<path d="M150 6 V15 M150 141 V150 M78 78 H87 M213 78 H222" fill="none" stroke="var(--primary)" stroke-width="1.25" stroke-opacity="0.38" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="iso-crystal" style="animation-delay:0s">' +
          '<polygon points="44,64 51,78 44,92 37,78" fill="var(--primary)" fill-opacity="0.18" stroke="var(--primary)" stroke-width="1.2" stroke-opacity="0.58"/>' +
          '<polyline points="44,64 44,92" fill="none" stroke="var(--accent)" stroke-width="0.9" stroke-opacity="0.45"/>' +
          '<circle cx="44" cy="78" r="1.8" fill="var(--accent)" fill-opacity="0.72"/>' +
        '</g>' +
        '<g class="iso-crystal" style="animation-delay:1.4s">' +
          '<polygon points="256,64 263,78 256,92 249,78" fill="var(--primary)" fill-opacity="0.18" stroke="var(--primary)" stroke-width="1.2" stroke-opacity="0.58"/>' +
          '<polyline points="256,64 256,92" fill="none" stroke="var(--accent)" stroke-width="0.9" stroke-opacity="0.45"/>' +
          '<circle cx="256" cy="78" r="1.8" fill="var(--accent)" fill-opacity="0.72"/>' +
        '</g>';
    } else if (sign.element === 'air') {
      body =
        '<path class="iso-wind-ribbon" d="M16 56 C 58 24, 96 20, 128 32 M176 26 C 218 18, 254 34, 286 58" fill="none" stroke="var(--primary)" stroke-width="1.25" stroke-opacity="0.36" stroke-linecap="round" style="animation-delay:0s"/>' +
        '<path class="iso-wind-ribbon" d="M12 82 C 44 64, 68 88, 92 108 M210 108 C 236 86, 260 66, 290 84" fill="none" stroke="var(--accent)" stroke-width="1.1" stroke-opacity="0.32" stroke-dasharray="8 6" stroke-linecap="round" style="animation-delay:0.9s"/>' +
        '<path class="iso-wind-ribbon" d="M24 114 C 66 134, 114 142, 154 138 C 198 134, 242 138, 278 112" fill="none" stroke="var(--primary)" stroke-width="1.15" stroke-opacity="0.28" stroke-linecap="round" style="animation-delay:1.7s"/>' +
        '<circle class="iso-wind-mote" cx="34" cy="48" r="2.1" fill="var(--primary)" fill-opacity="0.65" style="animation-delay:0s"/>' +
        '<circle class="iso-wind-mote" cx="56" cy="102" r="1.7" fill="var(--accent)" fill-opacity="0.6" style="animation-delay:0.8s"/>' +
        '<circle class="iso-wind-mote" cx="266" cy="46" r="2.0" fill="var(--accent)" fill-opacity="0.65" style="animation-delay:1.4s"/>' +
        '<circle class="iso-wind-mote" cx="246" cy="108" r="1.8" fill="var(--primary)" fill-opacity="0.58" style="animation-delay:2.1s"/>' +
        '<circle class="iso-wind-mote" cx="280" cy="76" r="1.5" fill="var(--primary)" fill-opacity="0.52" style="animation-delay:2.7s"/>';
    } else if (sign.element === 'water') {
      body =
        '<ellipse class="iso-ripple" cx="150" cy="112" rx="74" ry="20" fill="none" stroke="var(--primary)" stroke-width="1.2" stroke-opacity="0.34" style="animation-delay:0s"/>' +
        '<ellipse class="iso-ripple" cx="150" cy="112" rx="98" ry="27" fill="none" stroke="var(--accent)" stroke-width="1.05" stroke-opacity="0.26" stroke-dasharray="6 6" style="animation-delay:1.1s"/>' +
        '<ellipse class="iso-ripple" cx="150" cy="112" rx="122" ry="33" fill="none" stroke="var(--primary)" stroke-width="0.95" stroke-opacity="0.2" style="animation-delay:2.2s"/>' +
        '<path class="iso-crescent" d="M48 40 A 16 16 0 1 0 48 70 A 12 12 0 1 1 48 40 Z" fill="var(--primary)" fill-opacity="0.22" stroke="var(--primary)" stroke-width="1.2" stroke-opacity="0.58"/>' +
        '<path class="iso-crescent" d="M258 46 C 263 54, 265 59, 258 63 C 251 59, 253 54, 258 46 Z" fill="var(--accent)" fill-opacity="0.24" stroke="var(--accent)" stroke-width="1.1" stroke-opacity="0.56" style="animation-delay:0.9s"/>' +
        '<path class="iso-crescent" d="M242 84 C 245.5 90, 247 93.5, 242 96.5 C 237 93.5, 238.5 90, 242 84 Z" fill="var(--primary)" fill-opacity="0.2" stroke="var(--primary)" stroke-width="1" stroke-opacity="0.48" style="animation-delay:1.6s"/>';
    }

    return `<svg class="iso-element-svg iso-el-${sign.element}" viewBox="0 0 300 156" aria-hidden="true">${body}</svg>`;
  }

  function renderBackdropSVG(id) {
    const sign = (typeof id === 'string' && id !== 'default' && Object.prototype.hasOwnProperty.call(SIGN_MAP, id)) ? SIGN_MAP[id] : null;
    if (!sign) return '';

    const signIndex = SIGN_IDS.indexOf(sign.id);
    const primaryPts = sign.stars.map(([x, y]) => {
      const nx = (x - 90) / 200;
      const ny = (y - 18) / 94;
      return [
        +(985 + nx * 395).toFixed(1),
        +(48 + ny * 215).toFixed(1)
      ];
    });

    const secondaryPts = sign.stars.map(([x, y]) => {
      const nx = (x - 90) / 200;
      const ny = (y - 18) / 94;
      return [
        +(52 + (1 - nx) * 345).toFixed(1),
        +(612 + (1 - ny) * 204).toFixed(1)
      ];
    });

    const primaryLines = sign.lines.map(([a, b]) => {
      const p1 = primaryPts[a];
      const p2 = primaryPts[b];
      if (!p1 || !p2) return '';
      return `<line class="zodiac-bg-line" x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="var(--primary)" stroke-width="1.25" stroke-dasharray="5 6" stroke-linecap="round"/>`;
    }).join('');

    const secondaryLines = sign.lines.map(([a, b]) => {
      const p1 = secondaryPts[a];
      const p2 = secondaryPts[b];
      if (!p1 || !p2) return '';
      return `<line class="zodiac-bg-line zodiac-bg-line-secondary" x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="4 7" stroke-linecap="round"/>`;
    }).join('');

    const primaryStars = primaryPts.map(([cx, cy], idx) => {
      const isMajor = idx % 2 === 0;
      if (isMajor) {
        const delay = ((idx * 1.15 + signIndex * 0.35) % 4.4).toFixed(2);
        const dur = (4.6 + ((idx + signIndex) % 5) * 0.6).toFixed(1);
        return (
          `<circle class="zodiac-bg-star-halo" cx="${cx}" cy="${cy}" r="9" fill="var(--primary)"/>` +
          `<path class="zodiac-bg-star-flare" d="${_starFlarePath(cx, cy, 7.5)}" fill="#FFFFFF" style="animation-delay:${delay}s;animation-duration:${dur}s"/>` +
          `<circle class="zodiac-bg-star-major" cx="${cx}" cy="${cy}" r="2.5" fill="#FFFFFF" style="animation-delay:${delay}s;animation-duration:${dur}s"/>`
        );
      }
      return `<circle class="zodiac-bg-star-minor" cx="${cx}" cy="${cy}" r="1.6" fill="#F8FAFC"/>`;
    }).join('');

    const secondaryStars = secondaryPts.map(([cx, cy], idx) => {
      const isMajor = idx % 2 === 0;
      if (isMajor) {
        const delay = ((idx * 1.35 + signIndex * 0.45 + 1.6) % 4.8).toFixed(2);
        const dur = (4.8 + ((idx + signIndex + 1) % 5) * 0.6).toFixed(1);
        return (
          `<circle class="zodiac-bg-star-halo" cx="${cx}" cy="${cy}" r="6.5" fill="var(--accent)"/>` +
          `<path class="zodiac-bg-star-flare" d="${_starFlarePath(cx, cy, 5.5)}" fill="#FFFFFF" style="animation-delay:${delay}s;animation-duration:${dur}s"/>` +
          `<circle class="zodiac-bg-star-major" cx="${cx}" cy="${cy}" r="2.0" fill="#FFFFFF" style="animation-delay:${delay}s;animation-duration:${dur}s"/>`
        );
      }
      return `<circle class="zodiac-bg-star-minor" cx="${cx}" cy="${cy}" r="1.35" fill="#F1F5F9"/>`;
    }).join('');

    const ambientCoords = [
      [78, 128, 1.5], [164, 72, 1.2], [238, 186, 1.6], [112, 318, 1.3], [198, 468, 1.4],
      [1238, 392, 1.5], [1348, 496, 1.3], [1268, 636, 1.6], [1368, 742, 1.4], [1192, 814, 1.2]
    ];
    const ambientStars = ambientCoords.map(([bx, by, r], idx) => {
      const ox = ((signIndex * 13 + idx * 17) % 24) - 12;
      const oy = ((signIndex * 11 + idx * 19) % 24) - 12;
      const cx = +(bx + ox).toFixed(1);
      const cy = +(by + oy).toFixed(1);
      const fill = idx % 2 === 0 ? '#FFFFFF' : 'var(--primary-light)';
      if (idx % 2 === 0) {
        const delay = ((idx * 0.9 + signIndex * 0.4) % 4.5).toFixed(2);
        const dur = (5.2 + ((idx + signIndex) % 4) * 0.6).toFixed(1);
        return `<circle class="zodiac-bg-star-ambient zodiac-bg-star-ambient-twinkle" cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" style="animation-delay:${delay}s;animation-duration:${dur}s"/>`;
      }
      return `<circle class="zodiac-bg-star-ambient" cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
    }).join('');

    return (
      '<svg class="zodiac-backdrop-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        `<g class="zodiac-bg-cluster zodiac-bg-cluster-primary">${primaryLines}${primaryStars}</g>` +
        `<g class="zodiac-bg-cluster zodiac-bg-cluster-secondary">${secondaryLines}${secondaryStars}</g>` +
        `<g class="zodiac-bg-field">${ambientStars}</g>` +
      '</svg>'
    );
  }

  function renderAvatarSVG(id, size = 32) {
    const sz = Number(size) > 0 ? Number(size) : 32;
    const sign = (typeof id === 'string' && Object.prototype.hasOwnProperty.call(SIGN_MAP, id)) ? SIGN_MAP[id] : null;
    if (sign) {
      return sign.glyphSvg.replace(
        '<svg ',
        `<svg class="zodiac-glyph-svg" width="${sz}" height="${sz}" `
      );
    }

    return (
      `<svg class="zodiac-avatar-default-svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
        '<circle cx="11.5" cy="8.5" r="3.8" fill="rgba(59,130,246,0.16)" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M5 20a6.5 6.5 0 0 1 13 0" fill="rgba(139,92,246,0.14)" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M18.5 3.5L19.1 5.1L20.7 5.7L19.1 6.3L18.5 7.9L17.9 6.3L16.3 5.7L17.9 5.1Z" fill="#8B5CF6"/>' +
      '</svg>'
    );
  }

  return {
    VALID_IDS,
    UNLOCK_ALL,
    getNow,
    setNowProvider,
    resetNowProvider,
    setUnlockOverride,
    getAll,
    getDefault,
    getById,
    isValid,
    getSeasonKey,
    getUnlockedIds,
    isUnlocked,
    hasAnyUnlocked,
    getUnlockedCount,
    unlockSign,
    unlockAllSigns,
    lockAllSigns,
    resetEasterProgress,
    getZodiacForDate,
    getActiveId,
    applyTheme,
    syncThemeColor,
    recordWin,
    recordLossOrAbandon,
    consumeAriesMidnightReset,
    getWhisperData,
    renderConstellationSVG,
    renderElementAuraSVG,
    renderBackdropSVG,
    renderAvatarSVG
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Zodiac;
}
