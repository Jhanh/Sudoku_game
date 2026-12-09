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
      softDark: '#1A1013',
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
      accent: '#2E8B57',
      accentDark: '#34D399',
      softLight: '#F2FAF5',
      softDark: '#0D1914',
      cardGrad: 'linear-gradient(135deg, #14532D 0%, #15803D 52%, #10B981 100%)',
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
      softDark: '#19150A',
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
      accentDark: '#60A5FA',
      softLight: '#F2F7FC',
      softDark: '#0C1522',
      cardGrad: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 52%, #38BDF8 100%)',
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
      softDark: '#1B120A',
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
      accent: '#1F9D85',
      accentDark: '#2DD4BF',
      softLight: '#F1FBF8',
      softDark: '#0A1918',
      cardGrad: 'linear-gradient(135deg, #115E59 0%, #0D9488 52%, #2DD4BF 100%)',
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
      softDark: '#1A0F17',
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
      accent: '#B23A5A',
      accentDark: '#FB7185',
      softLight: '#FCF3F5',
      softDark: '#190D13',
      cardGrad: 'linear-gradient(135deg, #4C0519 0%, #9F1239 50%, #BE185D 100%)',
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
      softDark: '#130F23',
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
      accent: '#4B6B8A',
      accentDark: '#94A3B8',
      softLight: '#F3F6FA',
      softDark: '#0F161F',
      cardGrad: 'linear-gradient(135deg, #0F172A 0%, #334155 52%, #64748B 100%)',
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
      softDark: '#091820',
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
      accent: '#4F63D2',
      accentDark: '#818CF8',
      softLight: '#F3F5FD',
      softDark: '#0D1226',
      cardGrad: 'linear-gradient(135deg, #1E1B4B 0%, #3730A3 52%, #6366F1 100%)',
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
    aries: 12,
    taurus: 24,
    gemini: 24,
    cancer: 12,
    leo: 12,
    virgo: 12,
    libra: 24,
    scorpio: 5,
    sagittarius: 12,
    capricorn: 12,
    aquarius: 12,
    pisces: 12
  };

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
      ariesDaily: { date: null, streak: 0 },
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
    return typeof id === 'string' && VALID_IDS.includes(id);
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
    if (!SIGN_MAP[id]) return false;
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
    if (id && SIGN_MAP[id]) {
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

  function applyTheme(idOverride) {
    let id;
    if (idOverride !== undefined && idOverride !== null && idOverride !== '') {
      id = (isValid(idOverride) && isUnlocked(idOverride)) ? idOverride : 'default';
    } else {
      id = getActiveId();
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-zodiac', id);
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
    const target = SIGN_TARGETS[signId] || 12;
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
      const easy = Math.min(8, Math.max(0, Number(season.easy) || 0));
      const medium = Math.min(8, Math.max(0, Number(season.medium) || 0));
      const hard = Math.min(8, Math.max(0, Number(season.hard) || 0));
      current = easy + medium + hard;
      breakdown = { easy, medium, hard, eachTarget: 8 };
    } else if (signId === 'capricorn') {
      current = Math.max(0, Number(season.hardWins) || 0);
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
        return {
          signId,
          alreadyUnlocked: isUnlocked(signId),
          progressed: false,
          unlockedNow: false,
          unlockedSign: null,
          progress: _getSignProgress(data, signId, now)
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
      return {
        signId,
        alreadyUnlocked: true,
        progressed: false,
        unlockedNow: false,
        unlockedSign: null,
        progress: _getSignProgress(data, signId, now)
      };
    }

    const seasonKey = getSeasonKey(signId, now);
    let progressed = false;
    let targetMet = false;

    if (signId === 'aries') {
      if (!data.ariesDaily || data.ariesDaily.date !== todayStr) {
        data.ariesDaily = { date: todayStr, streak: 0 };
      }
      data.ariesDaily.streak = (Number(data.ariesDaily.streak) || 0) + 1;
      data.ariesDaily.date = todayStr;
      progressed = true;
      targetMet = data.ariesDaily.streak >= SIGN_TARGETS.aries;
    } else if (signId === 'taurus') {
      const newCount = _countTaurusDays(data.dailyActivity, year);
      data.seasonState[seasonKey] = { days: newCount };
      progressed = newCount > prevTaurusCount;
      targetMet = newCount >= SIGN_TARGETS.taurus;
    } else if (signId === 'gemini') {
      const rawSeason = data.seasonState[seasonKey] || {};
      const season = {
        easy: Math.max(0, Number(rawSeason.easy) || 0),
        medium: Math.max(0, Number(rawSeason.medium) || 0),
        hard: Math.max(0, Number(rawSeason.hard) || 0)
      };
      const diff = match.difficulty;
      if ((match.hintsUsed || 0) === 0 && (diff === 'easy' || diff === 'medium' || diff === 'hard') && season[diff] < 8) {
        season[diff] += 1;
        data.seasonState[seasonKey] = season;
        progressed = true;
      }
      targetMet = season.easy >= 8 && season.medium >= 8 && season.hard >= 8;
    } else if (signId === 'capricorn') {
      const rawSeason = data.seasonState[seasonKey] || {};
      let hardWins = Math.max(0, Number(rawSeason.hardWins) || 0);
      if (match.difficulty === 'hard') {
        hardWins += 1;
        data.seasonState[seasonKey] = { hardWins };
        progressed = true;
      }
      targetMet = hardWins >= SIGN_TARGETS.capricorn;
    } else {
      const rawSeason = data.seasonState[seasonKey] || {};
      let wins = Math.max(0, Number(rawSeason.wins) || 0);
      let qualifies = false;

      if (signId === 'cancer') {
        qualifies = (hour >= 22 || hour < 4 || (hour === 4 && minute === 0)) && (match.mistakes || 0) === 0;
      } else if (signId === 'leo') {
        qualifies = Number(match.timeMultiplier) >= 2.0;
      } else if (signId === 'virgo') {
        qualifies = (match.mistakes || 0) === 0 && (match.hintsUsed || 0) === 0 && !match.autoNotesUsed;
      } else if (signId === 'libra') {
        qualifies = (match.hintsUsed || 0) === 0 && !match.autoNotesUsed;
      } else if (signId === 'scorpio') {
        qualifies = (match.reviveCount || 0) > 0;
      } else if (signId === 'sagittarius') {
        qualifies = (match.difficulty === 'medium' || match.difficulty === 'hard') && (match.maxStreak || 0) >= 45;
      } else if (signId === 'aquarius') {
        qualifies = match.fastFillAlwaysOn === true && match.firstMoveMade === true && (match.hintsUsed || 0) === 0 && !match.undoUsed;
      } else if (signId === 'pisces') {
        qualifies = !match.notesPlaced && !match.autoNotesUsed && (match.hintsUsed || 0) === 0;
      }

      if (qualifies) {
        wins += 1;
        data.seasonState[seasonKey] = { wins };
        progressed = true;
      }
      targetMet = wins >= (SIGN_TARGETS[signId] || 12);
    }

    if (targetMet && !data.unlocked.includes(signId)) {
      data.unlocked.push(signId);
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
        progress
      };
    }

    return {
      signId,
      alreadyUnlocked: false,
      progressed,
      unlockedNow: false,
      unlockedSign: null,
      progress
    };
  }

  function recordLossOrAbandon() {
    const now = getNow();
    const todayStr = _formatLocalDate(now);
    const signId = getZodiacForDate(now);
    if (signId !== 'aries' || isUnlocked('aries')) {
      return { reset: false };
    }

    const data = _getStorageEaster();
    const aries = data.ariesDaily || { date: null, streak: 0 };
    const prevStreak = Number(aries.streak) || 0;
    const hadStreak = aries.date === todayStr && prevStreak >= 1;

    data.ariesDaily = { date: todayStr, streak: 0 };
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
    if (signId === 'aries' && data.ariesDaily && data.ariesDaily.date !== todayStr) {
      const hadStale = (Number(data.ariesDaily.streak) || 0) > 0;
      data.ariesDaily = { date: todayStr, streak: 0 };
      if (hadStale) {
        data = _saveStorageEaster(data);
      }
    }

    const sign = getById(signId);
    const progress = _getSignProgress(data, signId, d);

    return {
      visible: true,
      signId,
      whisperKey: 'zodiac_whisper_' + signId,
      accent: sign.accent,
      accentDark: sign.accentDark,
      current: progress.current,
      target: progress.target,
      pct: progress.pct,
      showProgress: progress.current >= 1,
      breakdown: progress.breakdown
    };
  }

  function renderConstellationSVG(id) {
    const sign = (id && SIGN_MAP[id]) ? SIGN_MAP[id] : null;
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

  function renderAvatarSVG(id, size = 32) {
    const sz = Number(size) > 0 ? Number(size) : 32;
    const sign = (id && SIGN_MAP[id]) ? SIGN_MAP[id] : null;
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
    recordWin,
    recordLossOrAbandon,
    getWhisperData,
    renderConstellationSVG,
    renderAvatarSVG
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Zodiac;
}
