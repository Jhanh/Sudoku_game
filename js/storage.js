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
  const VALID_DIFFS = ['easy', 'medium', 'hard'];
  const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  function _isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function _nonNegInt(val) {
    const num = Number(val);
    return (Number.isFinite(num) && num > 0) ? Math.floor(num) : 0;
  }

  function _isValidGameState(g) {
    if (!_isPlainObject(g)) return false;
    if (!Array.isArray(g.puzzle) || g.puzzle.length !== 81) return false;
    if (!Array.isArray(g.current) || g.current.length !== 81) return false;
    if (!Array.isArray(g.solution) || g.solution.length !== 81) return false;
    const validCell = v => Number.isInteger(v) && v >= 0 && v <= 9;
    const validSol = v => Number.isInteger(v) && v >= 1 && v <= 9;
    return g.puzzle.every(validCell) && g.current.every(validCell) && g.solution.every(validSol);
  }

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
      return _isPlainObject(g) && !g.isFinished;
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

  function _sanitizeProfile(raw) {
    const src = _isPlainObject(raw) ? raw : {};
    return {
      name: typeof src.name === 'string' && src.name.trim()
        ? src.name.trim().slice(0, 30)
        : DEFAULT_PROFILE.name,
      totalPlayTime: _nonNegInt(src.totalPlayTime),
      zodiac: typeof src.zodiac === 'string' && VALID_ZODIACS.includes(src.zodiac)
        ? src.zodiac
        : 'default',
      zodiacAuto: Boolean(src.zodiacAuto)
    };
  }

  function getProfile() {
    const raw = _get(KEYS.PROFILE);
    return { ...DEFAULT_PROFILE, ...(_isPlainObject(raw) ? raw : {}) };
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

  function _sanitizeStats(raw) {
    const src = _isPlainObject(raw) ? raw : {};
    const out = {};
    VALID_DIFFS.forEach(diff => {
      const def = _defaultDiff();
      const dSrc = _isPlainObject(src[diff]) ? src[diff] : {};
      Object.keys(def).forEach(k => {
        def[k] = _nonNegInt(dSrc[k]);
      });
      out[diff] = def;
    });
    return out;
  }

  function getStats() {
    const s = _get(KEYS.STATS);
    if (!_isPlainObject(s)) {
      return { easy: _defaultDiff(), medium: _defaultDiff(), hard: _defaultDiff() };
    }
    return _sanitizeStats(s);
  }

  function saveStats(s) { _set(KEYS.STATS, _sanitizeStats(s)); }

  function recordGameResult(difficulty, won, time, mistakes, score = 0) {
    try {
      if (!VALID_DIFFS.includes(difficulty)) return;
      const safeTime = _nonNegInt(time);
      const safeScore = _nonNegInt(score);
      const stats = getStats();
      const s = stats[difficulty] || _defaultDiff();
      s.played++;
      if (won) {
        s.won++;
        if (mistakes === 0) s.perfectWins++;
        s.currentStreak++;
        if (s.currentStreak > s.bestStreak) s.bestStreak = s.currentStreak;
        if (s.bestTime === 0 || safeTime < s.bestTime) s.bestTime = safeTime;
        s.totalWinTime += safeTime;
        if (!s.bestScore || safeScore > s.bestScore) s.bestScore = safeScore;
        s.totalScore = (s.totalScore || 0) + safeScore;
      } else {
        s.currentStreak = 0;
      }
      stats[difficulty] = s;
      saveStats(stats);

      // Update total play time in profile
      const p = getProfile();
      p.totalPlayTime = _nonNegInt(p.totalPlayTime) + safeTime;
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
    const amount = Number(points);
    if (!Number.isFinite(amount) || amount < 0) return false;
    if (amount === 0) return true;
    const stats = getStats();
    const total = (stats.easy.totalScore || 0) + (stats.medium.totalScore || 0) + (stats.hard.totalScore || 0);
    if (total < amount) return false;

    let left = amount;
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
    return { ...DEFAULT_SETTINGS, ...(_isPlainObject(s) ? s : {}) };
  }

  function saveSettings(s) {
    const src = _isPlainObject(s) ? s : {};
    _set(KEYS.SETTINGS, {
      autoClearNotes: src.autoClearNotes !== false,
      highlightSame: src.highlightSame !== false,
      highlightMistakes: src.highlightMistakes !== false,
      fastFillDefault: src.fastFillDefault === true
    });
  }

  function updateSetting(key, val) {
    const s = getSettings();
    s[key] = val;
    saveSettings(s);
  }

  /* ---------- Reset All Data ---------- */
  /* ---------- Daily Puzzle Persistent Layer (Lifetime Storage) ---------- */
  function _getDailyMap() {
    const raw = _get(KEYS.DAILY);
    return _isPlainObject(raw) ? raw : {};
  }

  function _mergeDailyEntry(existing, dateStr, result) {
    const existingStatus = existing ? (existing.result || existing.status) : null;
    const incomingStatus = result.result || result.status || null;

    // Never overwrite an existing 'win' entry with 'lose'
    if (existingStatus === 'win' && incomingStatus !== 'win') {
      return existing;
    }

    if (existingStatus === 'win' && incomingStatus === 'win') {
      const bestScore = Math.max(_nonNegInt(existing.score), _nonNegInt(result.score));
      const exTime = _nonNegInt(existing.time);
      const inTime = _nonNegInt(result.time);
      const bestTime = (exTime > 0 && inTime > 0)
        ? Math.min(exTime, inTime)
        : (inTime || exTime || 0);
      const bestMistakes = (typeof existing.mistakes === 'number' && typeof result.mistakes === 'number')
        ? Math.min(_nonNegInt(existing.mistakes), _nonNegInt(result.mistakes))
        : _nonNegInt(result.mistakes ?? existing.mistakes ?? 0);

      return {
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
    }

    const finalStatus = incomingStatus || existingStatus || 'lose';
    return {
      ...(existing || {}),
      ...result,
      result: finalStatus,
      status: finalStatus,
      score: _nonNegInt(result.score ?? existing?.score ?? 0),
      time: _nonNegInt(result.time ?? existing?.time ?? 0),
      mistakes: _nonNegInt(result.mistakes ?? existing?.mistakes ?? 0),
      dateStr,
      savedAt: Date.now()
    };
  }

  function getDailyResult(dateStr) {
    if (typeof dateStr !== 'string' || FORBIDDEN_KEYS.has(dateStr)) return null;
    const daily = _getDailyMap();
    return Object.prototype.hasOwnProperty.call(daily, dateStr) ? daily[dateStr] : null;
  }

  function saveDailyResult(dateStr, result) {
    if (typeof dateStr !== 'string' || !dateStr || FORBIDDEN_KEYS.has(dateStr) || !_isPlainObject(result)) {
      return null;
    }
    const daily = _getDailyMap();
    const existing = Object.prototype.hasOwnProperty.call(daily, dateStr) ? daily[dateStr] : null;
    const merged = _mergeDailyEntry(existing, dateStr, result);
    if (merged === existing) return existing;
    daily[dateStr] = merged;
    _set(KEYS.DAILY, daily);
    return daily[dateStr];
  }

  function _mergeImportedDaily(incoming) {
    if (!_isPlainObject(incoming)) return;
    const daily = _getDailyMap();
    Object.keys(incoming).forEach(dateKey => {
      if (!DATE_KEY_RE.test(dateKey) || FORBIDDEN_KEYS.has(dateKey)) return;
      const entry = incoming[dateKey];
      if (!_isPlainObject(entry)) return;
      const st = entry.result || entry.status;
      if (st !== 'win' && st !== 'lose') return;
      const existing = Object.prototype.hasOwnProperty.call(daily, dateKey) ? daily[dateKey] : null;
      daily[dateKey] = _mergeDailyEntry(existing, dateKey, {
        ...entry,
        result: st,
        status: st
      });
    });
    _set(KEYS.DAILY, daily);
  }

  function getAllDailyResults() {
    return _getDailyMap();
  }

  /**
   * Get summary for a specific calendar month.
   * Milestones: 7 days (Bronze), 14 days (Silver), 21 days (Gold), full month (Platinum).
   * @param {number} year - e.g. 2026
   * @param {number} month - 1..12
   */
  function getDailyMonthSummary(year, month) {
    const daily = _getDailyMap();
    const y = Number(year);
    const m = Number(month);
    const daysInMonth = new Date(y, m, 0).getDate();
    const prefix = `${y}-${String(m).padStart(2, '0')}-`;
    const results = {};
    let wonCount = 0;
    let playedCount = 0;

    Object.keys(daily).forEach(d => {
      if (DATE_KEY_RE.test(d) && d.startsWith(prefix)) {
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
    if (_isPlainObject(raw.seasonState)) {
      Object.keys(raw.seasonState).forEach(k => {
        if (FORBIDDEN_KEYS.has(k)) return;
        const entry = raw.seasonState[k];
        if (_isPlainObject(entry)) {
          const cleanEntry = {};
          Object.keys(entry).forEach(fk => {
            if (FORBIDDEN_KEYS.has(fk)) return;
            const v = entry[fk];
            if (typeof v === 'number' || typeof v === 'string') {
              cleanEntry[fk] = _nonNegInt(v);
            }
          });
          seasonState[k] = cleanEntry;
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

      // Handle raw localStorage dump if applicable (parse all fields BEFORE writing)
      if (payload.sudoku_stats || payload.sudoku_profile || payload.sudoku_zodiac_easter) {
        const _parseMaybe = (val) => (typeof val === 'string' ? JSON.parse(val) : val);
        const parsedDump = {};
        if (payload.sudoku_profile !== undefined) parsedDump.profile = _parseMaybe(payload.sudoku_profile);
        if (payload.sudoku_stats !== undefined) parsedDump.stats = _parseMaybe(payload.sudoku_stats);
        if (payload.sudoku_gameplay_settings !== undefined) parsedDump.settings = _parseMaybe(payload.sudoku_gameplay_settings);
        if (payload.sudoku_current_game !== undefined) parsedDump.game = _parseMaybe(payload.sudoku_current_game);
        if (payload.sudoku_daily !== undefined) parsedDump.daily = _parseMaybe(payload.sudoku_daily);
        if (payload.sudoku_zodiac_easter !== undefined) parsedDump.zodiacEaster = _parseMaybe(payload.sudoku_zodiac_easter);

        if (_isPlainObject(parsedDump.profile)) {
          saveProfile(_sanitizeProfile(parsedDump.profile));
        }
        if (_isPlainObject(parsedDump.stats)) {
          saveStats(_sanitizeStats(parsedDump.stats));
        }
        if (_isPlainObject(parsedDump.settings)) {
          saveSettings(parsedDump.settings);
        }
        if (_isValidGameState(parsedDump.game)) {
          saveGame(parsedDump.game);
        } else if (parsedDump.game === null) {
          clearGame();
        }
        if (payload.sudoku_sound_enabled !== undefined) {
          setSoundEnabled(payload.sudoku_sound_enabled === true || payload.sudoku_sound_enabled === 'true');
        }
        if (typeof payload.sudoku_language === 'string') {
          const langVal = payload.sudoku_language.replace(/^"|"$/g, '');
          setLanguage(langVal);
        }
        if (typeof payload.sudoku_theme === 'string') {
          const themeVal = payload.sudoku_theme.replace(/^"|"$/g, '');
          setTheme(themeVal);
        }
        if (_isPlainObject(parsedDump.daily)) {
          _mergeImportedDaily(parsedDump.daily);
        }
        if (_isPlainObject(parsedDump.zodiacEaster)) {
          saveZodiacEaster(parsedDump.zodiacEaster);
        }
        return { success: true };
      }

      // Check standard keys (require at least one structurally valid section)
      const hasValidGame = payload.game === null || _isValidGameState(payload.game);
      const hasAnyValidKey =
        _isPlainObject(payload.stats) ||
        _isPlainObject(payload.profile) ||
        hasValidGame ||
        _isPlainObject(payload.settings) ||
        _isPlainObject(payload.daily) ||
        _isPlainObject(payload.zodiacEaster);
      if (!hasAnyValidKey) {
        throw new Error('Không tìm thấy dữ liệu game hợp lệ trong tệp');
      }

      // 1. Profile
      if (_isPlainObject(payload.profile)) {
        saveProfile(_sanitizeProfile(payload.profile));
      }

      // 2. Stats
      if (_isPlainObject(payload.stats)) {
        saveStats(_sanitizeStats(payload.stats));
      }

      // 3. Gameplay settings
      if (_isPlainObject(payload.settings)) {
        saveSettings(payload.settings);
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
      if (_isValidGameState(payload.game)) {
        saveGame(payload.game);
      } else if (payload.game === null) {
        clearGame();
      }

      // 8. Daily Challenge records (Lifetime storage - preserves existing wins)
      if (_isPlainObject(payload.daily)) {
        _mergeImportedDaily(payload.daily);
      }

      // 9. Zodiac Easter Egg progress
      if (_isPlainObject(payload.zodiacEaster)) {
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
