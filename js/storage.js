/* =========================================================
   storage.js - Persistent data layer (LocalStorage with Memory Fallback)
   ========================================================= */
const Storage = (() => {
  const KEYS = {
    GAME: 'sudoku_current_game',
    PROFILE: 'sudoku_profile',
    STATS: 'sudoku_stats',
    SOUND: 'sudoku_sound_enabled',
    LANG: 'sudoku_language',
    THEME: 'sudoku_theme',
    SETTINGS: 'sudoku_gameplay_settings',
    DAILY: 'sudoku_daily',
    ZODIAC_EASTER: 'sudoku_zodiac_easter'
  };

  // In-memory fallback if localStorage is blocked by browser security
  const memoryStore = {};
  let isLocalStorageAvailable = false;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = '__storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      isLocalStorageAvailable = true;
    }
  } catch (e) {
    isLocalStorageAvailable = false;
  }

  /* ---------- helpers ---------- */
  function _get(key) {
    try {
      if (isLocalStorageAvailable) {
        const val = window.localStorage.getItem(key);
        return val ? JSON.parse(val) : null;
      }
      return memoryStore[key] ? JSON.parse(memoryStore[key]) : null;
    } catch (e) {
      return null;
    }
  }

  function _set(key, val) {
    try {
      const str = JSON.stringify(val);
      if (isLocalStorageAvailable) {
        window.localStorage.setItem(key, str);
      }
      memoryStore[key] = str;
    } catch (e) {
      try { memoryStore[key] = JSON.stringify(val); } catch (_) {}
    }
  }

  function _remove(key) {
    try {
      if (isLocalStorageAvailable) {
        window.localStorage.removeItem(key);
      }
      delete memoryStore[key];
    } catch (e) {
      delete memoryStore[key];
    }
  }

  /* ---------- Game state ---------- */
  function saveGame(state) { _set(KEYS.GAME, state); }

  function loadGame() { return _get(KEYS.GAME); }

  function clearGame() { _remove(KEYS.GAME); }

  function hasActiveGame() {
    try {
      const g = loadGame();
      return g !== null && !g.isFinished;
    } catch (e) {
      return false;
    }
  }

  /* ---------- Profile ---------- */
  const VALID_ZODIACS = [
    'default', 'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
    'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'
  ];

  const DEFAULT_PROFILE = {
    name: 'Kỳ thủ Sudoku',
    totalPlayTime: 0,
    zodiac: 'default',
    zodiacAuto: false
  };

  function getProfile() {
    return { ...DEFAULT_PROFILE, ...(_get(KEYS.PROFILE) || {}) };
  }
  function saveProfile(p) { _set(KEYS.PROFILE, p); }

  function getZodiac() {
    const p = getProfile();
    return VALID_ZODIACS.includes(p.zodiac) ? p.zodiac : 'default';
  }

  function setZodiac(id) {
    const validId = VALID_ZODIACS.includes(id) ? id : 'default';
    const p = getProfile();
    p.zodiac = validId;
    saveProfile(p);
  }

  function isZodiacAuto() {
    const p = getProfile();
    return Boolean(p.zodiacAuto);
  }

  function setZodiacAuto(enabled) {
    const p = getProfile();
    p.zodiacAuto = Boolean(enabled);
    saveProfile(p);
  }

  /* ---------- Stats ---------- */
  function _defaultDiff() {
    return {
      played: 0,
      won: 0,
      perfectWins: 0,
      currentStreak: 0,
      bestStreak: 0,
      bestTime: 0,
      totalWinTime: 0,
      bestScore: 0,
      totalScore: 0
    };
  }

  function getStats() {
    const s = _get(KEYS.STATS);
    const def = { easy: _defaultDiff(), medium: _defaultDiff(), hard: _defaultDiff() };
    if (!s) return def;
    ['easy', 'medium', 'hard'].forEach(diff => {
      s[diff] = { ..._defaultDiff(), ...(s[diff] || {}) };
    });
    return s;
  }

  function saveStats(s) { _set(KEYS.STATS, s); }

  function recordGameResult(difficulty, won, time, mistakes, score = 0) {
    try {
      const stats = getStats();
      const s = stats[difficulty] || _defaultDiff();
      s.played++;
      if (won) {
        s.won++;
        if (mistakes === 0) s.perfectWins++;
        s.currentStreak++;
        if (s.currentStreak > s.bestStreak) s.bestStreak = s.currentStreak;
        if (s.bestTime === 0 || time < s.bestTime) s.bestTime = time;
        s.totalWinTime += time;
        if (!s.bestScore || score > s.bestScore) s.bestScore = score;
        s.totalScore = (s.totalScore || 0) + (score > 0 ? score : 0);
      } else {
        s.currentStreak = 0;
      }
      stats[difficulty] = s;
      saveStats(stats);

      // Update total play time in profile
      const p = getProfile();
      p.totalPlayTime = (p.totalPlayTime || 0) + time;
      saveProfile(p);
    } catch (e) {
      console.warn('Could not record game result:', e);
    }
  }

  /* ---------- Permanent Mastery Points (Hints & Ranks) ---------- */
  function getTotalPermanentScore() {
    const stats = getStats();
    return (stats.easy?.totalScore || 0) + (stats.medium?.totalScore || 0) + (stats.hard?.totalScore || 0);
  }

  function deductPermanentScore(points) {
    if (points <= 0) return true;
    const stats = getStats();
    const total = getTotalPermanentScore();
    if (total < points) return false;

    let left = points;
    const diffs = ['hard', 'medium', 'easy'];
    for (const d of diffs) {
      if (stats[d] && stats[d].totalScore > 0) {
        const can = Math.min(stats[d].totalScore, left);
        stats[d].totalScore -= can;
        left -= can;
        if (left <= 0) break;
      }
    }
    saveStats(stats);
    return true;
  }

  /* ---------- Sound Settings ---------- */
  function isSoundEnabled() {
    const val = _get(KEYS.SOUND);
    return val === null ? true : Boolean(val);
  }

  function setSoundEnabled(enabled) {
    _set(KEYS.SOUND, Boolean(enabled));
  }

  /* ---------- Language Settings ---------- */
  function getLanguage() {
    const lang = _get(KEYS.LANG);
    return (lang === 'en' || lang === 'vi') ? lang : 'vi';
  }

  function setLanguage(lang) {
    if (lang === 'en' || lang === 'vi') {
      _set(KEYS.LANG, lang);
    }
  }

  /* ---------- Theme Settings ---------- */
  function getTheme() {
    const theme = _get(KEYS.THEME);
    return (theme === 'dark' || theme === 'light') ? theme : 'light';
  }

  function setTheme(theme) {
    if (theme === 'dark' || theme === 'light') {
      _set(KEYS.THEME, theme);
    }
  }

  /* ---------- Gameplay Helper Settings ---------- */
  const DEFAULT_SETTINGS = {
    autoClearNotes: true,
    highlightSame: true,
    highlightMistakes: true,
    fastFillDefault: false
  };

  function getSettings() {
    const s = _get(KEYS.SETTINGS);
    return { ...DEFAULT_SETTINGS, ...(s || {}) };
  }

  function saveSettings(s) {
    _set(KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...(s || {}) });
  }

  function updateSetting(key, val) {
    const s = getSettings();
    s[key] = val;
    saveSettings(s);
  }

  /* ---------- Reset All Data ---------- */
  /* ---------- Daily Puzzle Persistent Layer (Lifetime Storage) ---------- */
  function getDailyResult(dateStr) {
    const daily = _get(KEYS.DAILY) || {};
    return daily[dateStr] || null;
  }

  function saveDailyResult(dateStr, result) {
    if (!dateStr || !result || typeof result !== 'object') return null;
    const daily = _get(KEYS.DAILY) || {};
    const existing = daily[dateStr] || null;

    const existingStatus = existing ? (existing.result || existing.status) : null;
    const incomingStatus = result.result || result.status || null;

    // Never overwrite an existing 'win' entry with 'lose'
    if (existingStatus === 'win' && incomingStatus !== 'win') {
      return existing;
    }

    if (existingStatus === 'win' && incomingStatus === 'win') {
      const bestScore = Math.max(existing.score || 0, result.score || 0);
      const bestTime = (existing.time > 0 && result.time > 0)
        ? Math.min(existing.time, result.time)
        : (result.time || existing.time || 0);
      const bestMistakes = (typeof existing.mistakes === 'number' && typeof result.mistakes === 'number')
        ? Math.min(existing.mistakes, result.mistakes)
        : (result.mistakes ?? existing.mistakes ?? 0);

      daily[dateStr] = {
        ...existing,
        ...result,
        result: 'win',
        status: 'win',
        score: bestScore,
        time: bestTime,
        mistakes: bestMistakes,
        dateStr,
        savedAt: Date.now()
      };
      _set(KEYS.DAILY, daily);
      return daily[dateStr];
    }

    const finalStatus = incomingStatus || existingStatus || 'lose';
    daily[dateStr] = {
      ...(existing || {}),
      ...result,
      result: finalStatus,
      status: finalStatus,
      dateStr,
      savedAt: Date.now()
    };
    _set(KEYS.DAILY, daily);
    return daily[dateStr];
  }

  function getAllDailyResults() {
    return _get(KEYS.DAILY) || {};
  }

  /**
   * Get summary for a specific calendar month.
   * Milestones: 7 days (Bronze), 14 days (Silver), 21 days (Gold), full month (Platinum).
   * @param {number} year - e.g. 2026
   * @param {number} month - 1..12
   */
  function getDailyMonthSummary(year, month) {
    const daily = _get(KEYS.DAILY) || {};
    const y = Number(year);
    const m = Number(month);
    const daysInMonth = new Date(y, m, 0).getDate();
    const prefix = `${y}-${String(m).padStart(2, '0')}`;
    const results = {};
    let wonCount = 0;
    let playedCount = 0;

    Object.keys(daily).forEach(d => {
      if (d.startsWith(prefix)) {
        const item = daily[d];
        if (item && typeof item === 'object') {
          results[d] = item;
          playedCount++;
          if (item.result === 'win' || item.status === 'win') wonCount++;
        }
      }
    });

    const bronze = wonCount >= 7;
    const silver = wonCount >= 14;
    const gold = wonCount >= 21;
    const platinum = wonCount >= daysInMonth;

    let highestTier = 'none';
    if (platinum) highestTier = 'platinum';
    else if (gold) highestTier = 'gold';
    else if (silver) highestTier = 'silver';
    else if (bronze) highestTier = 'bronze';

    return {
      year: y,
      month: m,
      daysInMonth,
      results,
      wonCount,
      playedCount,
      bronze,
      silver,
      gold,
      platinum,
      highestTier,
      milestones: {
        bronze,
        silver,
        gold,
        platinum
      }
    };
  }

  /* ---------- Zodiac Easter Egg Persistent Layer ---------- */
  const ZODIAC_SIGN_IDS = VALID_ZODIACS.filter(id => id !== 'default');
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MAX_ACTIVITY_DAYS = 400;

  function _defaultZodiacEaster() {
    return {
      unlocked: [],
      ariesDaily: { date: null, streak: 0 },
      seasonState: {},
      dailyActivity: {}
    };
  }

  function _sanitizeZodiacEaster(raw) {
    const def = _defaultZodiacEaster();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;

    const unlockedSet = new Set();
    if (Array.isArray(raw.unlocked)) {
      raw.unlocked.forEach(id => {
        if (typeof id === 'string' && ZODIAC_SIGN_IDS.includes(id)) {
          unlockedSet.add(id);
        }
      });
    }

    const rawAries = (raw.ariesDaily && typeof raw.ariesDaily === 'object' && !Array.isArray(raw.ariesDaily))
      ? raw.ariesDaily
      : {};
    const ariesDate = (typeof rawAries.date === 'string' && DATE_KEY_RE.test(rawAries.date))
      ? rawAries.date
      : null;
    const ariesStreak = Math.max(0, Math.floor(Number(rawAries.streak) || 0));

    const seasonState = {};
    if (raw.seasonState && typeof raw.seasonState === 'object' && !Array.isArray(raw.seasonState)) {
      Object.keys(raw.seasonState).forEach(k => {
        const entry = raw.seasonState[k];
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          seasonState[k] = { ...entry };
        }
      });
    }

    const validDates = [];
    const activityMap = {};
    if (raw.dailyActivity && typeof raw.dailyActivity === 'object' && !Array.isArray(raw.dailyActivity)) {
      Object.keys(raw.dailyActivity).forEach(dateKey => {
        if (!DATE_KEY_RE.test(dateKey)) return;
        const entry = raw.dailyActivity[dateKey];
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
        const wins = Math.max(0, Math.floor(Number(entry.wins) || 0));
        const diffs = Array.isArray(entry.diffs)
          ? [...new Set(entry.diffs.filter(d => typeof d === 'string' && d.length > 0))]
          : [];
        validDates.push(dateKey);
        activityMap[dateKey] = { wins, diffs };
      });
    }

    validDates.sort();
    const keptDates = validDates.length > MAX_ACTIVITY_DAYS
      ? validDates.slice(-MAX_ACTIVITY_DAYS)
      : validDates;
    const dailyActivity = {};
    keptDates.forEach(d => {
      dailyActivity[d] = activityMap[d];
    });

    return {
      unlocked: [...unlockedSet],
      ariesDaily: { date: ariesDate, streak: ariesStreak },
      seasonState,
      dailyActivity
    };
  }

  function getZodiacEaster() {
    return _sanitizeZodiacEaster(_get(KEYS.ZODIAC_EASTER));
  }

  function saveZodiacEaster(data) {
    const clean = _sanitizeZodiacEaster(data);
    _set(KEYS.ZODIAC_EASTER, clean);
    return clean;
  }

  function resetZodiacEaster() {
    _remove(KEYS.ZODIAC_EASTER);
    return _defaultZodiacEaster();
  }

  function resetAllData() {
    clearGame();
    _remove(KEYS.PROFILE);
    _remove(KEYS.STATS);
    _remove(KEYS.DAILY);
    _remove(KEYS.ZODIAC_EASTER);
    try {
      if (isLocalStorageAvailable) {
        window.localStorage.removeItem(KEYS.GAME);
        window.localStorage.removeItem(KEYS.PROFILE);
        window.localStorage.removeItem(KEYS.STATS);
        window.localStorage.removeItem(KEYS.DAILY);
        window.localStorage.removeItem(KEYS.ZODIAC_EASTER);
      }
    } catch (_) {}
  }

  /* ---------- Export & Import Data (Transfer & Backup) ---------- */
  async function exportData() {
    try {
      const payload = {
        app: 'Sudoku_Web_PC',
        version: '2.0',
        exportedAt: new Date().toISOString(),
        data: {
          game: loadGame(),
          profile: getProfile(),
          stats: getStats(),
          daily: getAllDailyResults(),
          zodiacEaster: getZodiacEaster(),
          settings: getSettings(),
          sound: isSoundEnabled(),
          language: getLanguage(),
          theme: getTheme()
        }
      };

      const jsonStr = JSON.stringify(payload, null, 2);
      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const fileName = `sudoku_backup_${dateStr}.json`;

      // 1. Modern File System Access API (Opens native Save As dialog allowing user to choose save folder)
      if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: fileName,
            id: 'sudoku-backup-file',
            types: [{
              description: 'Sudoku Backup File (*.json)',
              accept: { 'application/json': ['.json'] }
            }]
          });
          const writable = await handle.createWritable();
          await writable.write(jsonStr);
          await writable.close();
          return { success: true, method: 'picker' };
        } catch (pickerErr) {
          // If the user cancelled the Save As dialog, don't download or show error
          if (pickerErr && pickerErr.name === 'AbortError') {
            return { success: false, aborted: true };
          }
          // If security or other error, fallback to <a> download below
        }
      }

      // 2. Standard fallback: <a download>
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { success: true, method: 'download' };
    } catch (e) {
      console.error('Export failed:', e);
      return { success: false, error: e.message };
    }
  }

  function importData(rawContent) {
    try {
      if (typeof rawContent !== 'string' || !rawContent.trim()) {
        throw new Error('Tệp trống hoặc không đúng định dạng');
      }

      const parsed = JSON.parse(rawContent);

      // Support either { app: 'Sudoku_Web_PC', data: { ... } } or raw data object { profile, stats, ... }
      let payload = (parsed && (parsed.app === 'Sudoku_Web_PC' || parsed.exportedAt) && parsed.data)
        ? parsed.data
        : parsed;

      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('Cấu trúc tệp sao lưu không hợp lệ');
      }

      // Handle raw localStorage dump if applicable
      if (payload.sudoku_stats || payload.sudoku_profile || payload.sudoku_zodiac_easter) {
        if (payload.sudoku_profile) {
          const rawP = typeof payload.sudoku_profile === 'string' ? JSON.parse(payload.sudoku_profile) : payload.sudoku_profile;
          if (rawP && typeof rawP === 'object') {
            saveProfile({
              ...DEFAULT_PROFILE,
              ...rawP,
              zodiac: typeof rawP.zodiac === 'string' && VALID_ZODIACS.includes(rawP.zodiac)
                ? rawP.zodiac
                : 'default',
              zodiacAuto: Boolean(rawP.zodiacAuto)
            });
          }
        }
        if (payload.sudoku_stats) {
          const s = typeof payload.sudoku_stats === 'string' ? JSON.parse(payload.sudoku_stats) : payload.sudoku_stats;
          saveStats(s);
        }
        if (payload.sudoku_gameplay_settings) {
          const gs = typeof payload.sudoku_gameplay_settings === 'string' ? JSON.parse(payload.sudoku_gameplay_settings) : payload.sudoku_gameplay_settings;
          saveSettings(gs);
        }
        if (payload.sudoku_current_game) {
          const cg = typeof payload.sudoku_current_game === 'string' ? JSON.parse(payload.sudoku_current_game) : payload.sudoku_current_game;
          saveGame(cg);
        }
        if (payload.sudoku_sound_enabled !== undefined) {
          setSoundEnabled(payload.sudoku_sound_enabled === true || payload.sudoku_sound_enabled === 'true');
        }
        if (payload.sudoku_language) {
          setLanguage(payload.sudoku_language);
        }
        if (payload.sudoku_theme) {
          setTheme(payload.sudoku_theme);
        }
        if (payload.sudoku_daily) {
          const d = typeof payload.sudoku_daily === 'string' ? JSON.parse(payload.sudoku_daily) : payload.sudoku_daily;
          _set(KEYS.DAILY, d);
        }
        if (payload.sudoku_zodiac_easter) {
          const ze = typeof payload.sudoku_zodiac_easter === 'string'
            ? JSON.parse(payload.sudoku_zodiac_easter)
            : payload.sudoku_zodiac_easter;
          saveZodiacEaster(ze);
        }
        return { success: true };
      }

      // Check standard keys
      const hasAnyValidKey = payload.stats || payload.profile || payload.game !== undefined || payload.settings || payload.daily || payload.zodiacEaster;
      if (!hasAnyValidKey) {
        throw new Error('Không tìm thấy dữ liệu game hợp lệ trong tệp');
      }

      // 1. Profile
      if (payload.profile && typeof payload.profile === 'object') {
        const p = {
          name: typeof payload.profile.name === 'string' && payload.profile.name.trim()
            ? payload.profile.name.trim().slice(0, 30)
            : DEFAULT_PROFILE.name,
          totalPlayTime: Math.max(0, Number(payload.profile.totalPlayTime) || 0),
          zodiac: typeof payload.profile.zodiac === 'string' && VALID_ZODIACS.includes(payload.profile.zodiac)
            ? payload.profile.zodiac
            : 'default',
          zodiacAuto: Boolean(payload.profile.zodiacAuto)
        };
        saveProfile(p);
      }

      // 2. Stats
      if (payload.stats && typeof payload.stats === 'object') {
        const stats = {
          easy: { ..._defaultDiff(), ...(payload.stats.easy || {}) },
          medium: { ..._defaultDiff(), ...(payload.stats.medium || {}) },
          hard: { ..._defaultDiff(), ...(payload.stats.hard || {}) }
        };
        ['easy', 'medium', 'hard'].forEach(diff => {
          Object.keys(stats[diff]).forEach(k => {
            stats[diff][k] = Math.max(0, Number(stats[diff][k]) || 0);
          });
        });
        saveStats(stats);
      }

      // 3. Gameplay settings
      if (payload.settings && typeof payload.settings === 'object') {
        saveSettings({
          autoClearNotes: payload.settings.autoClearNotes !== false,
          highlightSame: payload.settings.highlightSame !== false,
          highlightMistakes: payload.settings.highlightMistakes !== false,
          fastFillDefault: payload.settings.fastFillDefault === true
        });
      }

      // 4. Sound
      if (payload.sound !== undefined) {
        setSoundEnabled(Boolean(payload.sound));
      }

      // 5. Language
      if (payload.language === 'en' || payload.language === 'vi') {
        setLanguage(payload.language);
      }

      // 6. Theme
      if (payload.theme === 'dark' || payload.theme === 'light') {
        setTheme(payload.theme);
      }

      // 7. Active game state
      if (
        payload.game &&
        typeof payload.game === 'object' &&
        Array.isArray(payload.game.current) &&
        Array.isArray(payload.game.solution)
      ) {
        saveGame(payload.game);
      } else if (payload.game === null) {
        clearGame();
      }

      // 8. Daily Challenge records (Lifetime storage)
      if (payload.daily && typeof payload.daily === 'object') {
        const existing = getAllDailyResults();
        _set(KEYS.DAILY, { ...existing, ...payload.daily });
      }

      // 9. Zodiac Easter Egg progress
      if (payload.zodiacEaster && typeof payload.zodiacEaster === 'object') {
        saveZodiacEaster(payload.zodiacEaster);
      }

      return { success: true };
    } catch (e) {
      console.warn('Import failed:', e);
      return { success: false, error: e.message };
    }
  }

  /* ---------- public API ---------- */
  return {
    saveGame, loadGame, clearGame, hasActiveGame,
    getProfile, saveProfile,
    getZodiac, setZodiac, isZodiacAuto, setZodiacAuto,
    getZodiacEaster, saveZodiacEaster, resetZodiacEaster,
    getStats, saveStats, recordGameResult,
    getTotalPermanentScore, deductPermanentScore,
    getDailyResult, saveDailyResult, getAllDailyResults, getDailyMonthSummary,
    isSoundEnabled, setSoundEnabled,
    getLanguage, setLanguage,
    getTheme, setTheme,
    getSettings, saveSettings, updateSetting,
    resetAllData,
    exportData, importData
  };
})();
