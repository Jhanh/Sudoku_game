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
    ZODIAC_EASTER: 'sudoku_zodiac_easter',
    ACHIEVEMENTS: 'sudoku_achievements'
  };

  // In-memory fallback if localStorage is blocked by browser security
  const memoryStore = {};
  let settingsCache = null;
  let isLocalStorageAvailable = false;
  let storageWriteFailed = false;
  let fallbackEventFired = false;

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

  function _notifyStorageFallback(reason) {
    if (fallbackEventFired) return;
    fallbackEventFired = true;
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        if (typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent('storagefallback', { detail: { reason } }));
        } else {
          window.dispatchEvent({ type: 'storagefallback', detail: { reason } });
        }
      }
    } catch (_) {}
  }

  function getStorageStatus() {
    return {
      available: isLocalStorageAvailable,
      writeFailed: storageWriteFailed
    };
  }

  /* ---------- helpers ---------- */
  const VALID_DIFFS = ['easy', 'medium', 'hard', 'expert', 'legend'];
  const DIFF_UNLOCK_THRESHOLDS = {
    easy: 0,
    medium: 0,
    hard: 5000,
    expert: 15000,
    legend: 40000
  };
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
    if (g.rawScore !== undefined && (typeof g.rawScore !== 'number' || !Number.isFinite(g.rawScore))) {
      return false;
    }
    return g.puzzle.every(validCell) && g.current.every(validCell) && g.solution.every(validSol);
  }

  function _get(key) {
    try {
      if (
        Object.prototype.hasOwnProperty.call(memoryStore, key) &&
        (storageWriteFailed || !isLocalStorageAvailable || memoryStore[key] === null)
      ) {
        return memoryStore[key] === null ? null : JSON.parse(memoryStore[key]);
      }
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
    let str;
    try {
      str = JSON.stringify(val);
    } catch (_) {
      return;
    }
    memoryStore[key] = str;
    if (isLocalStorageAvailable) {
      try {
        window.localStorage.setItem(key, str);
      } catch (e) {
        storageWriteFailed = true;
        _notifyStorageFallback('quota_or_blocked');
      }
    }
  }

  function _remove(key) {
    if (key === KEYS.SETTINGS) {
      settingsCache = null;
    }
    let removedFromLS = false;
    if (isLocalStorageAvailable) {
      try {
        window.localStorage.removeItem(key);
        removedFromLS = true;
      } catch (e) {
        removedFromLS = false;
      }
    }
    if (removedFromLS && !storageWriteFailed) {
      delete memoryStore[key];
    } else {
      memoryStore[key] = null;
    }
  }

  /* ---------- Game state ---------- */
  function saveGame(state) { _set(KEYS.GAME, state); }

  function loadGame() { return _get(KEYS.GAME); }

  function clearGame() { _remove(KEYS.GAME); }

  function hasActiveGame() {
    try {
      const g = loadGame();
      return _isValidGameState(g) && !g.isFinished;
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
    zodiacAuto: false,
    unlockedDifficulties: ['easy', 'medium'],
    onboardingCompleted: false
  };

  function _hasPlayedAnyMatch(statsObj) {
    const stats = statsObj || getStats();
    for (const diff of VALID_DIFFS) {
      if (stats[diff] && stats[diff].played > 0) return true;
    }
    return false;
  }

  function _sanitizeUnlockedDifficulties(raw) {
    const set = new Set(['easy', 'medium']);
    if (Array.isArray(raw)) {
      raw.forEach(d => {
        if (typeof d === 'string' && VALID_DIFFS.includes(d)) {
          set.add(d);
        }
      });
    }
    return VALID_DIFFS.filter(d => set.has(d));
  }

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
      zodiacAuto: Boolean(src.zodiacAuto),
      unlockedDifficulties: _sanitizeUnlockedDifficulties(src.unlockedDifficulties),
      onboardingCompleted: typeof src.onboardingCompleted === 'boolean'
        ? src.onboardingCompleted
        : DEFAULT_PROFILE.onboardingCompleted
    };
  }

  function getProfile() {
    const raw = _get(KEYS.PROFILE);
    const profile = _sanitizeProfile(raw);
    if ((!_isPlainObject(raw) || typeof raw.onboardingCompleted !== 'boolean') && _hasPlayedAnyMatch()) {
      profile.onboardingCompleted = true;
    }
    return profile;
  }
  function saveProfile(p) { _set(KEYS.PROFILE, _sanitizeProfile(p)); }

  function isOnboardingCompleted() {
    const raw = _get(KEYS.PROFILE);
    if (_isPlainObject(raw) && typeof raw.onboardingCompleted === 'boolean') {
      return raw.onboardingCompleted;
    }
    return _hasPlayedAnyMatch();
  }

  function setOnboardingCompleted(val) {
    const p = getProfile();
    p.onboardingCompleted = Boolean(val);
    saveProfile(p);
  }

  function getUnlockedDifficulties() {
    return [...getProfile().unlockedDifficulties];
  }

  function isDifficultyUnlocked(diff) {
    return typeof diff === 'string' && VALID_DIFFS.includes(diff) && getUnlockedDifficulties().includes(diff);
  }

  function syncDifficultyUnlocks() {
    const total = getTotalPermanentScore();
    const profile = getProfile();
    const set = new Set(_sanitizeUnlockedDifficulties(profile.unlockedDifficulties));
    const newlyUnlocked = [];

    VALID_DIFFS.forEach(d => {
      if (!set.has(d) && total >= (DIFF_UNLOCK_THRESHOLDS[d] || 0)) {
        set.add(d);
        newlyUnlocked.push(d);
      }
    });

    if (newlyUnlocked.length > 0) {
      profile.unlockedDifficulties = VALID_DIFFS.filter(d => set.has(d));
      saveProfile(profile);
    }
    return newlyUnlocked;
  }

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
    return _sanitizeStats(s);
  }

  function saveStats(s) { _set(KEYS.STATS, _sanitizeStats(s)); }

  function recordGameResult(difficulty, won, time, mistakes, score = 0) {
    try {
      if (!VALID_DIFFS.includes(difficulty)) return { newlyUnlocked: [] };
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

      const newlyUnlocked = syncDifficultyUnlocks();
      return { newlyUnlocked };
    } catch (e) {
      console.warn('Could not record game result:', e);
      return { newlyUnlocked: [] };
    }
  }

  /* ---------- Achievements Persistent Layer ---------- */
  function _defaultAchievements() {
    return {
      unlocked: {},
      counters: {},
      bonusScore: 0,
      spentBonusScore: 0
    };
  }

  function _sanitizeAchievements(raw) {
    const def = _defaultAchievements();
    if (!_isPlainObject(raw)) return def;

    const unlocked = {};
    if (_isPlainObject(raw.unlocked)) {
      Object.keys(raw.unlocked).forEach(k => {
        if (FORBIDDEN_KEYS.has(k)) return;
        const v = raw.unlocked[k];
        if (v === true) {
          unlocked[k] = true;
        } else if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          unlocked[k] = _nonNegInt(v);
        }
      });
    }

    const counters = {};
    if (_isPlainObject(raw.counters)) {
      Object.keys(raw.counters).forEach(k => {
        if (FORBIDDEN_KEYS.has(k)) return;
        const v = raw.counters[k];
        if (_isPlainObject(v)) {
          const nested = {};
          Object.keys(v).forEach(nk => {
            if (FORBIDDEN_KEYS.has(nk)) return;
            nested[nk] = _nonNegInt(v[nk]);
          });
          counters[k] = nested;
        } else {
          counters[k] = _nonNegInt(v);
        }
      });
    }

    return {
      unlocked,
      counters,
      bonusScore: _nonNegInt(raw.bonusScore),
      spentBonusScore: _nonNegInt(raw.spentBonusScore)
    };
  }

  function getAchievements() {
    return _sanitizeAchievements(_get(KEYS.ACHIEVEMENTS));
  }

  function saveAchievements(data) {
    const clean = _sanitizeAchievements(data);
    _set(KEYS.ACHIEVEMENTS, clean);
    return clean;
  }

  function resetAchievements() {
    _remove(KEYS.ACHIEVEMENTS);
    return _defaultAchievements();
  }

  /* ---------- Permanent Mastery Points (Hints & Ranks) ---------- */
  function getTotalPermanentScore() {
    const stats = getStats();
    let total = 0;
    VALID_DIFFS.forEach(d => {
      total += (stats[d] && stats[d].totalScore) ? stats[d].totalScore : 0;
    });
    const ach = getAchievements();
    total += Math.max(0, (ach.bonusScore || 0) - (ach.spentBonusScore || 0));
    return total;
  }

  function deductPermanentScore(points) {
    const amount = Number(points);
    if (!Number.isFinite(amount) || amount < 0) return false;
    if (amount === 0) return true;
    const stats = getStats();
    const ach = getAchievements();
    let total = 0;
    VALID_DIFFS.forEach(d => {
      total += (stats[d] && stats[d].totalScore) ? stats[d].totalScore : 0;
    });
    total += Math.max(0, (ach.bonusScore || 0) - (ach.spentBonusScore || 0));
    if (total < amount) return false;

    let left = amount;
    const diffs = ['legend', 'expert', 'hard', 'medium', 'easy'];
    let statsChanged = false;
    for (const d of diffs) {
      if (stats[d] && stats[d].totalScore > 0) {
        const can = Math.min(stats[d].totalScore, left);
        stats[d].totalScore -= can;
        left -= can;
        statsChanged = true;
        if (left <= 0) break;
      }
    }
    if (statsChanged) saveStats(stats);

    if (left > 0) {
      ach.spentBonusScore = _nonNegInt(ach.spentBonusScore) + left;
      saveAchievements(ach);
    }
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

  /* ---------- Gameplay Helper Settings & Keybindings ---------- */
  const DEFAULT_KEYBINDINGS = Object.freeze({
    moveUp: 'ArrowUp',
    moveDown: 'ArrowDown',
    moveLeft: 'ArrowLeft',
    moveRight: 'ArrowRight',
    notes: 'n',
    autoNotes: 'a',
    fastFill: 'f',
    hint: 'h',
    erase: 'Backspace',
    undo: 'Ctrl+z',
    pause: 'Space',
    hintPrev: '[',
    hintNext: ']'
  });

  const KEYBINDING_ACTIONS = Object.keys(DEFAULT_KEYBINDINGS);

  const NAMED_KEY_MAP = {
    arrowup: 'ArrowUp',
    arrowdown: 'ArrowDown',
    arrowleft: 'ArrowLeft',
    arrowright: 'ArrowRight',
    backspace: 'Backspace',
    delete: 'Delete',
    space: 'Space',
    spacebar: 'Space',
    home: 'Home',
    end: 'End',
    pageup: 'PageUp',
    pagedown: 'PageDown',
    f1: 'F1',
    f2: 'F2',
    f3: 'F3',
    f4: 'F4',
    f5: 'F5',
    f6: 'F6',
    f7: 'F7',
    f8: 'F8',
    f9: 'F9',
    f10: 'F10',
    f11: 'F11',
    f12: 'F12'
  };

  const FORBIDDEN_KEY_NAMES = new Set([
    'escape', 'esc', 'tab', 'enter', 'return',
    'shift', 'control', 'ctrl', 'alt', 'meta', 'cmd', 'command', 'os',
    'capslock', 'numlock', 'scrolllock', 'dead', 'process', 'unidentified'
  ]);

  const KEYBINDING_FALLBACK_POOL = [
    ...KEYBINDING_ACTIONS.map(a => DEFAULT_KEYBINDINGS[a]),
    'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p',
    'g', 'j', 'k', 'l', 'z', 'x', 'c', 'v', 'b', 'm'
  ];

  function _normalizeSingleKey(raw) {
    if (typeof raw !== 'string') return null;
    if (raw === ' ') return 'Space';
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    if (FORBIDDEN_KEY_NAMES.has(lower)) return null;
    if (Object.prototype.hasOwnProperty.call(NAMED_KEY_MAP, lower)) {
      return NAMED_KEY_MAP[lower];
    }
    if (trimmed.length === 1) {
      if (/^[0-9]$/.test(trimmed)) return null;
      const code = trimmed.charCodeAt(0);
      if (/\s/.test(trimmed) || code < 32 || code === 127) return null;
      return trimmed.toLowerCase();
    }
    return null;
  }

  function _normalizeKeyToken(raw, allowCtrl = false) {
    if (typeof raw !== 'string') return null;
    if (raw === ' ') return 'Space';
    const ctrlMatch = raw.match(/^\s*(?:ctrl|cmd|meta)\+(.+)$/i);
    if (ctrlMatch) {
      if (!allowCtrl) return null;
      const base = _normalizeSingleKey(ctrlMatch[1]);
      return base ? `Ctrl+${base}` : null;
    }
    return _normalizeSingleKey(raw);
  }

  function _sanitizeKeybindings(raw) {
    const src = _isPlainObject(raw) ? raw : {};
    const out = {};
    const used = new Set();

    // Pass 1: apply valid normalized bindings from raw (first wins on duplicate)
    KEYBINDING_ACTIONS.forEach(action => {
      if (!Object.prototype.hasOwnProperty.call(src, action)) return;
      const token = _normalizeKeyToken(src[action], action === 'undo');
      if (token && !used.has(token)) {
        out[action] = token;
        used.add(token);
      }
    });

    // Pass 2: assign each remaining action its own default if unused
    KEYBINDING_ACTIONS.forEach(action => {
      if (out[action]) return;
      const defToken = DEFAULT_KEYBINDINGS[action];
      if (!used.has(defToken)) {
        out[action] = defToken;
        used.add(defToken);
      }
    });

    // Pass 3: guarantee every remaining action gets a distinct valid fallback token
    KEYBINDING_ACTIONS.forEach(action => {
      if (out[action]) return;
      const allowCtrl = action === 'undo';
      for (let i = 0; i < KEYBINDING_FALLBACK_POOL.length; i++) {
        const token = _normalizeKeyToken(KEYBINDING_FALLBACK_POOL[i], allowCtrl);
        if (token && !used.has(token)) {
          out[action] = token;
          used.add(token);
          break;
        }
      }
    });

    return out;
  }

  const VALID_MOBILE_VOLUMES = ['low', 'medium', 'high'];

  const DEFAULT_SETTINGS = {
    autoClearNotes: true,
    highlightSame: true,
    highlightMistakes: true,
    fastFillDefault: false,
    mobileVolume: 'medium',
    hapticEnabled: true
  };

  function _normalizeMobileVolume(val) {
    return (typeof val === 'string' && VALID_MOBILE_VOLUMES.includes(val)) ? val : 'medium';
  }

  function _sanitizeSettings(raw, fallbackExisting) {
    const src = _isPlainObject(raw) ? raw : {};
    const existing = _isPlainObject(fallbackExisting) ? fallbackExisting : null;
    const kbSource = Object.prototype.hasOwnProperty.call(src, 'keybindings')
      ? src.keybindings
      : (existing ? existing.keybindings : undefined);
    const volSource = Object.prototype.hasOwnProperty.call(src, 'mobileVolume')
      ? src.mobileVolume
      : (existing ? existing.mobileVolume : undefined);
    const hapticSource = Object.prototype.hasOwnProperty.call(src, 'hapticEnabled')
      ? src.hapticEnabled
      : (existing ? existing.hapticEnabled : undefined);
    return {
      autoClearNotes: src.autoClearNotes !== false,
      highlightSame: src.highlightSame !== false,
      highlightMistakes: src.highlightMistakes !== false,
      fastFillDefault: src.fastFillDefault === true,
      mobileVolume: _normalizeMobileVolume(volSource),
      hapticEnabled: hapticSource !== false,
      keybindings: _sanitizeKeybindings(kbSource)
    };
  }

  function _cloneSettings(s) {
    return {
      autoClearNotes: s.autoClearNotes,
      highlightSame: s.highlightSame,
      highlightMistakes: s.highlightMistakes,
      fastFillDefault: s.fastFillDefault,
      mobileVolume: s.mobileVolume,
      hapticEnabled: s.hapticEnabled,
      keybindings: { ...s.keybindings }
    };
  }

  function getSettings() {
    if (!settingsCache) {
      const s = _get(KEYS.SETTINGS);
      settingsCache = _sanitizeSettings(s);
    }
    return _cloneSettings(settingsCache);
  }

  function saveSettings(s) {
    const src = _isPlainObject(s) ? s : {};
    const existing = settingsCache || _get(KEYS.SETTINGS);
    const clean = _sanitizeSettings(src, existing);
    _set(KEYS.SETTINGS, clean);
    settingsCache = clean;
  }

  function updateSetting(key, val) {
    const s = getSettings();
    s[key] = val;
    saveSettings(s);
  }

  function getKeybindings() {
    return getSettings().keybindings;
  }

  function saveKeybindings(map) {
    const clean = _sanitizeKeybindings(map);
    const s = getSettings();
    s.keybindings = clean;
    saveSettings(s);
    return { ...clean };
  }

  function resetKeybindings() {
    return saveKeybindings(DEFAULT_KEYBINDINGS);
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
      ariesDaily: { date: null, streak: 0, lastToastStage: 0, pendingMidnightReset: false },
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
    const ariesLastToastStage = _nonNegInt(rawAries.lastToastStage);
    const ariesPendingMidnightReset = Boolean(rawAries.pendingMidnightReset);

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
      ariesDaily: {
        date: ariesDate,
        streak: ariesStreak,
        lastToastStage: ariesLastToastStage,
        pendingMidnightReset: ariesPendingMidnightReset
      },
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
    settingsCache = null;
    clearGame();
    _remove(KEYS.PROFILE);
    _remove(KEYS.STATS);
    _remove(KEYS.DAILY);
    _remove(KEYS.ZODIAC_EASTER);
    _remove(KEYS.ACHIEVEMENTS);
    try {
      if (isLocalStorageAvailable) {
        window.localStorage.removeItem(KEYS.GAME);
        window.localStorage.removeItem(KEYS.PROFILE);
        window.localStorage.removeItem(KEYS.STATS);
        window.localStorage.removeItem(KEYS.DAILY);
        window.localStorage.removeItem(KEYS.ZODIAC_EASTER);
        window.localStorage.removeItem(KEYS.ACHIEVEMENTS);
      }
    } catch (_) {}
  }

  /* ---------- Export & Import Data (Method B2 Compact Signed Backup v3.0) ---------- */
  const BACKUP_VERSION = '3.0';
  const BACKUP_STREAM_KEY = 'SW_PC_B2_V3#Porcelain!9x9';
  const BACKUP_CHECKSUM_SALT = 'SudokuWebPC::B2::v3.0::IntegritySalt';
  const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function _utf8ToBytes(str) {
    if (typeof TextEncoder === 'function') {
      return new TextEncoder().encode(str);
    }
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(str, 'utf8');
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let cp = str.charCodeAt(i);
      if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < str.length) {
        const lo = str.charCodeAt(i + 1);
        if (lo >= 0xdc00 && lo <= 0xdfff) {
          cp = ((cp - 0xd800) << 10) + (lo - 0xdc00) + 0x10000;
          i++;
        }
      }
      if (cp <= 0x7f) {
        out.push(cp);
      } else if (cp <= 0x7ff) {
        out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
      } else if (cp <= 0xffff) {
        out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        out.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      }
    }
    return new Uint8Array(out);
  }

  function _bytesToUtf8(bytes) {
    if (typeof TextDecoder === 'function') {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(bytes).toString('utf8');
    }
    let str = '';
    let i = 0;
    while (i < bytes.length) {
      const b0 = bytes[i++];
      if (b0 <= 0x7f) {
        str += String.fromCharCode(b0);
      } else if ((b0 & 0xe0) === 0xc0) {
        if (i >= bytes.length) throw new Error('Invalid UTF-8');
        const b1 = bytes[i++];
        if ((b1 & 0xc0) !== 0x80) throw new Error('Invalid UTF-8');
        const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
        if (cp < 0x80) throw new Error('Invalid UTF-8');
        str += String.fromCharCode(cp);
      } else if ((b0 & 0xf0) === 0xe0) {
        if (i + 1 >= bytes.length) throw new Error('Invalid UTF-8');
        const b1 = bytes[i++];
        const b2 = bytes[i++];
        if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) throw new Error('Invalid UTF-8');
        const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
        if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) throw new Error('Invalid UTF-8');
        str += String.fromCharCode(cp);
      } else if ((b0 & 0xf8) === 0xf0) {
        if (i + 2 >= bytes.length) throw new Error('Invalid UTF-8');
        const b1 = bytes[i++];
        const b2 = bytes[i++];
        const b3 = bytes[i++];
        if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) {
          throw new Error('Invalid UTF-8');
        }
        let cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
        if (cp < 0x10000 || cp > 0x10ffff) throw new Error('Invalid UTF-8');
        cp -= 0x10000;
        str += String.fromCharCode(0xd800 | (cp >> 10), 0xdc00 | (cp & 0x3ff));
      } else {
        throw new Error('Invalid UTF-8');
      }
    }
    return str;
  }

  function _bytesToBase64(bytes) {
    if (typeof btoa === 'function') {
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
        binary += String.fromCharCode.apply(null, chunk);
      }
      return btoa(binary);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(bytes).toString('base64');
    }
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const has1 = i + 1 < bytes.length;
      const has2 = i + 2 < bytes.length;
      const b1 = has1 ? bytes[i + 1] : 0;
      const b2 = has2 ? bytes[i + 2] : 0;
      const triple = (b0 << 16) | (b1 << 8) | b2;
      out += B64_ALPHABET[(triple >> 18) & 0x3f];
      out += B64_ALPHABET[(triple >> 12) & 0x3f];
      out += has1 ? B64_ALPHABET[(triple >> 6) & 0x3f] : '=';
      out += has2 ? B64_ALPHABET[triple & 0x3f] : '=';
    }
    return out;
  }

  function _base64ToBytes(b64Str) {
    if (typeof b64Str !== 'string' || !b64Str || b64Str.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(b64Str)) {
      throw new Error('Invalid Base64 payload');
    }
    if (typeof atob === 'function') {
      const binary = atob(b64Str);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(b64Str, 'base64');
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const pad = b64Str.endsWith('==') ? 2 : (b64Str.endsWith('=') ? 1 : 0);
    const outLen = (b64Str.length / 4) * 3 - pad;
    const out = new Uint8Array(outLen);
    let o = 0;
    for (let i = 0; i < b64Str.length; i += 4) {
      const c0 = B64_ALPHABET.indexOf(b64Str[i]);
      const c1 = B64_ALPHABET.indexOf(b64Str[i + 1]);
      const c2 = b64Str[i + 2] === '=' ? 0 : B64_ALPHABET.indexOf(b64Str[i + 2]);
      const c3 = b64Str[i + 3] === '=' ? 0 : B64_ALPHABET.indexOf(b64Str[i + 3]);
      if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) throw new Error('Invalid Base64 payload');
      const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
      if (o < outLen) out[o++] = (triple >> 16) & 0xff;
      if (o < outLen) out[o++] = (triple >> 8) & 0xff;
      if (o < outLen) out[o++] = triple & 0xff;
    }
    return out;
  }

  function _xorTransform(bytes) {
    const out = new Uint8Array(bytes.length);
    let state = 0x9e3779b9;
    for (let i = 0; i < BACKUP_STREAM_KEY.length; i++) {
      state = Math.imul(state ^ BACKUP_STREAM_KEY.charCodeAt(i), 0x01000193) >>> 0;
    }
    for (let i = 0; i < bytes.length; i++) {
      state ^= (state << 13) >>> 0;
      state ^= (state >>> 17);
      state ^= (state << 5) >>> 0;
      state = (state + BACKUP_STREAM_KEY.charCodeAt(i % BACKUP_STREAM_KEY.length) + (i & 0xff)) >>> 0;
      out[i] = bytes[i] ^ (state & 0xff);
    }
    return out;
  }

  function _encodePayload(jsonStr) {
    const bytes = _utf8ToBytes(jsonStr);
    const ciphered = _xorTransform(bytes);
    return _bytesToBase64(ciphered);
  }

  function _decodePayload(b64Str) {
    const ciphered = _base64ToBytes(b64Str);
    const plainBytes = _xorTransform(ciphered);
    return _bytesToUtf8(plainBytes);
  }

  function _computeChecksum(payloadStr) {
    if (typeof payloadStr !== 'string') return '';
    const input = `${BACKUP_CHECKSUM_SALT}|${payloadStr.length}|${payloadStr}|${BACKUP_CHECKSUM_SALT}`;
    let h1 = 0x811c9dc5;
    let h2 = (0xdeadbeef ^ payloadStr.length) >>> 0;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ ch, 0x85ebca6b) >>> 0;
      h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
      h2 = (h2 + 0xe6546b64) >>> 0;
    }
    h1 ^= h1 >>> 16;
    h1 = Math.imul(h1, 0x85ebca6b) >>> 0;
    h1 ^= h1 >>> 13;
    h1 = Math.imul(h1, 0xc2b2ae35) >>> 0;
    h1 ^= h1 >>> 16;
    h1 = h1 >>> 0;

    h2 ^= h2 >>> 16;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    h2 ^= h2 >>> 13;
    h2 = Math.imul(h2, 0xc2b2ae35) >>> 0;
    h2 ^= h2 >>> 16;
    h2 = h2 >>> 0;

    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  function _isNonNegIntField(val) {
    return typeof val === 'number' && Number.isFinite(val) && val >= 0 && Math.floor(val) === val;
  }

  function _validateImportedData(data) {
    if (!_isPlainObject(data)) {
      return { valid: false, error: 'Invalid backup data structure' };
    }

    // Validate game state if present
    if (data.game !== undefined && data.game !== null && !_isValidGameState(data.game)) {
      return { valid: false, error: 'Invalid game state in backup' };
    }

    // Require at least one valid section
    const hasValidGame = data.game === null || _isValidGameState(data.game);
    const hasAnyValidKey =
      _isPlainObject(data.stats) ||
      _isPlainObject(data.profile) ||
      hasValidGame ||
      _isPlainObject(data.settings) ||
      _isPlainObject(data.daily) ||
      _isPlainObject(data.zodiacEaster) ||
      _isPlainObject(data.achievements);
    if (!hasAnyValidKey) {
      return { valid: false, error: 'No valid game data found in backup' };
    }

    // Consistency validation for stats
    if (data.stats !== undefined) {
      if (!_isPlainObject(data.stats)) {
        return { valid: false, error: 'Invalid stats section in backup' };
      }
      const statFields = [
        'played', 'won', 'perfectWins', 'currentStreak', 'bestStreak',
        'bestTime', 'totalWinTime', 'bestScore', 'totalScore'
      ];
      for (let i = 0; i < VALID_DIFFS.length; i++) {
        const diff = VALID_DIFFS[i];
        if (data.stats[diff] === undefined) continue;
        const d = data.stats[diff];
        if (!_isPlainObject(d)) {
          return { valid: false, error: `Invalid stats entry for ${diff}` };
        }
        for (let j = 0; j < statFields.length; j++) {
          const fk = statFields[j];
          if (d[fk] !== undefined && !_isNonNegIntField(d[fk])) {
            return { valid: false, error: `Invalid stat value ${diff}.${fk}` };
          }
        }
        const played = d.played || 0;
        const won = d.won || 0;
        const perfectWins = d.perfectWins || 0;
        const currentStreak = d.currentStreak || 0;
        const bestStreak = d.bestStreak || 0;
        const bestTime = d.bestTime || 0;
        const totalWinTime = d.totalWinTime || 0;
        const bestScore = d.bestScore || 0;
        const totalScore = d.totalScore || 0;

        if (won > played) {
          return { valid: false, error: `Inconsistent stats for ${diff}: won exceeds played` };
        }
        if (perfectWins > won) {
          return { valid: false, error: `Inconsistent stats for ${diff}: perfectWins exceeds won` };
        }
        if (currentStreak > bestStreak) {
          return { valid: false, error: `Inconsistent stats for ${diff}: currentStreak exceeds bestStreak` };
        }
        if (bestStreak > won) {
          return { valid: false, error: `Inconsistent stats for ${diff}: bestStreak exceeds won` };
        }
        if (won === 0 && (bestTime !== 0 || bestScore !== 0 || totalWinTime !== 0 || totalScore !== 0)) {
          return { valid: false, error: `Inconsistent stats for ${diff}: win metrics present with zero wins` };
        }
      }
    }

    // Consistency validation for achievements
    if (data.achievements !== undefined) {
      if (!_isPlainObject(data.achievements)) {
        return { valid: false, error: 'Invalid achievements section in backup' };
      }
      if (data.achievements.bonusScore !== undefined && !_isNonNegIntField(data.achievements.bonusScore)) {
        return { valid: false, error: 'Invalid achievements.bonusScore' };
      }
      if (data.achievements.spentBonusScore !== undefined && !_isNonNegIntField(data.achievements.spentBonusScore)) {
        return { valid: false, error: 'Invalid achievements.spentBonusScore' };
      }
      const bonusScore = data.achievements.bonusScore || 0;
      const spentBonusScore = data.achievements.spentBonusScore || 0;
      if (spentBonusScore > bonusScore) {
        return { valid: false, error: 'Inconsistent achievements: spentBonusScore exceeds bonusScore' };
      }
    }

    return { valid: true };
  }

  function serializeBackup() {
    const rawData = {
      game: loadGame(),
      profile: getProfile(),
      stats: getStats(),
      daily: getAllDailyResults(),
      zodiacEaster: getZodiacEaster(),
      achievements: getAchievements(),
      settings: getSettings(),
      sound: isSoundEnabled(),
      language: getLanguage(),
      theme: getTheme()
    };

    const minified = JSON.stringify(rawData);
    const payload = _encodePayload(minified);
    const checksum = _computeChecksum(payload);
    const envelope = {
      app: 'Sudoku_Web_PC',
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      checksum,
      payload
    };
    return JSON.stringify(envelope, null, 2);
  }

  async function exportData() {
    try {
      const jsonStr = serializeBackup();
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
        return { success: false, code: 'invalid_format', error: 'Backup file is empty or malformed' };
      }

      let parsed;
      try {
        parsed = JSON.parse(rawContent);
      } catch (_) {
        return { success: false, code: 'invalid_format', error: 'Backup file is not valid JSON' };
      }

      // Strict Method B2 v3.0 envelope & signature enforcement
      if (
        !_isPlainObject(parsed) ||
        parsed.app !== 'Sudoku_Web_PC' ||
        parsed.version !== BACKUP_VERSION ||
        typeof parsed.checksum !== 'string' ||
        !/^[0-9a-f]{16}$/.test(parsed.checksum) ||
        typeof parsed.payload !== 'string' ||
        parsed.payload.length === 0
      ) {
        return {
          success: false,
          code: 'invalid_signature',
          error: 'Backup signature mismatch or modified file'
        };
      }

      const expectedChecksum = _computeChecksum(parsed.payload);
      if (expectedChecksum !== parsed.checksum) {
        return {
          success: false,
          code: 'invalid_signature',
          error: 'Backup signature mismatch or modified file'
        };
      }

      let decodedStr;
      try {
        decodedStr = _decodePayload(parsed.payload);
      } catch (_) {
        return {
          success: false,
          code: 'invalid_signature',
          error: 'Backup signature mismatch or modified file'
        };
      }

      let data;
      try {
        data = JSON.parse(decodedStr);
      } catch (_) {
        return { success: false, code: 'invalid_data', error: 'Decoded backup payload is not valid JSON' };
      }

      // Run full consistency validation BEFORE mutating localStorage
      const check = _validateImportedData(data);
      if (!check.valid) {
        return { success: false, code: 'invalid_data', error: check.error };
      }

      // Atomic write across all 10 storage keys after all checks pass
      // 1. Stats
      if (_isPlainObject(data.stats)) {
        saveStats(_sanitizeStats(data.stats));
      }

      // 2. Profile
      if (_isPlainObject(data.profile)) {
        const cleanProfile = _sanitizeProfile(data.profile);
        if (typeof data.profile.onboardingCompleted !== 'boolean' && _hasPlayedAnyMatch()) {
          cleanProfile.onboardingCompleted = true;
        }
        saveProfile(cleanProfile);
      }

      // 3. Gameplay settings (including keybindings, mobileVolume & hapticEnabled)
      settingsCache = null;
      if (_isPlainObject(data.settings)) {
        saveSettings({
          ...data.settings,
          mobileVolume: Object.prototype.hasOwnProperty.call(data.settings, 'mobileVolume')
            ? data.settings.mobileVolume
            : DEFAULT_SETTINGS.mobileVolume,
          hapticEnabled: Object.prototype.hasOwnProperty.call(data.settings, 'hapticEnabled')
            ? data.settings.hapticEnabled
            : DEFAULT_SETTINGS.hapticEnabled,
          keybindings: data.settings.keybindings
        });
      }

      // 4. Sound
      if (data.sound !== undefined) {
        setSoundEnabled(Boolean(data.sound));
      }

      // 5. Language
      if (data.language === 'en' || data.language === 'vi') {
        setLanguage(data.language);
      }

      // 6. Theme
      if (data.theme === 'dark' || data.theme === 'light') {
        setTheme(data.theme);
      }

      // 7. Active game state
      if (_isValidGameState(data.game)) {
        saveGame(data.game);
      } else if (data.game === null) {
        clearGame();
      }

      // 8. Daily Challenge records (Lifetime storage - preserves existing wins)
      if (_isPlainObject(data.daily)) {
        _mergeImportedDaily(data.daily);
      }

      // 9. Zodiac Easter Egg progress
      if (_isPlainObject(data.zodiacEaster)) {
        saveZodiacEaster(data.zodiacEaster);
      }

      // 10. Achievements progress
      if (_isPlainObject(data.achievements)) {
        saveAchievements(data.achievements);
      }

      syncDifficultyUnlocks();
      return { success: true };
    } catch (e) {
      console.warn('Import failed:', e);
      return { success: false, code: 'invalid_data', error: e.message };
    }
  }

  /* ---------- public API ---------- */
  return {
    VALID_DIFFS, DIFF_UNLOCK_THRESHOLDS, DEFAULT_KEYBINDINGS,
    getStorageStatus,
    saveGame, loadGame, clearGame, hasActiveGame,
    getProfile, saveProfile,
    isOnboardingCompleted, setOnboardingCompleted,
    getUnlockedDifficulties, isDifficultyUnlocked, syncDifficultyUnlocks,
    getZodiac, setZodiac, isZodiacAuto, setZodiacAuto,
    getZodiacEaster, saveZodiacEaster, resetZodiacEaster,
    getAchievements, saveAchievements, resetAchievements,
    getStats, saveStats, recordGameResult,
    getTotalPermanentScore, deductPermanentScore,
    getDailyResult, saveDailyResult, getAllDailyResults, getDailyMonthSummary,
    isSoundEnabled, setSoundEnabled,
    getLanguage, setLanguage,
    getTheme, setTheme,
    getSettings, saveSettings, updateSetting,
    getKeybindings, saveKeybindings, resetKeybindings,
    normalizeKeyToken: _normalizeKeyToken,
    resetAllData,
    serializeBackup, exportData, importData
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Storage;
}
