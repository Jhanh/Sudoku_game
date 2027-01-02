/* =========================================================
   game.js - Game state, timer, scoring, undo, auto-save
   ========================================================= */
const Game = (() => {
  let state = null;
  let timerInterval = null;
  let conflictTimer = null;
  let lastHintTime = 0;
  let onUpdate = null;
  let onGameOver = null;
  let onThreeMistakes = null;

  function _clearTransientTimers() {
    if (conflictTimer) {
      clearTimeout(conflictTimer);
      conflictTimer = null;
    }
  }

  function _syncDisplayScore() {
    if (!state) return;
    if (!Number.isFinite(state.rawScore)) {
      state.rawScore = Number.isFinite(state.score) ? state.score : 0;
    }
    state.score = Math.max(0, state.rawScore);
  }

  function _clearHintOverlayState() {
    if (!state) return;
    state.hintOverlay = null;
    state.hintExplanation = null;
    state.hintedCell = null;
  }

  function _vibrate(kind) {
    if (typeof Sound !== 'undefined' && typeof Sound.vibrate === 'function') {
      Sound.vibrate(kind);
    }
  }

  const DIFF_LABELS = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
    expert: 'Chuyên gia',
    legend: 'Huyền thoại'
  };
  const SCORE_PER_CELL = { easy: 10, medium: 20, hard: 40, expert: 65, legend: 100 };
  const PERFECT_BONUS = { easy: 100, medium: 200, hard: 300, expert: 500, legend: 700 };

  /* ---- mistake & revive configuration ---- */
  const MISTAKE_PENALTIES = { easy: 5, medium: 7, hard: 10, expert: 15, legend: 25 };
  const FREE_HINTS_COUNT = { easy: 3, medium: 3, hard: 3, expert: 3, legend: 5 };
  const REVIVE_BASE_COST = { easy: 50, medium: 100, hard: 150, expert: 250, legend: 400 };
  const HINT_PERMANENT_COST = { easy: 50, medium: 100, hard: 150, expert: 250, legend: 400 };
  const TIME_MULTIPLIER_CONFIG = {
    easy: { peak: 55, base: 135 },
    medium: { peak: 120, base: 300 },
    hard: { peak: 225, base: 570 },
    expert: { peak: 420, base: 1050 },
    legend: { peak: 810, base: 1980 }
  };
  const AUTO_NOTES_SPEED_CAP = 1.5;

  /* ---- penalties configuration ---- */
  const HINT_PENALTIES = {
    easy: [30, 50, 70],
    medium: [50, 70, 90],
    hard: [50, 100, 150],
    expert: [70, 140, 200],
    legend: [60, 100, 180, 250, 350]
  };

  function getHintPenalty(difficulty, hintCountUsed) {
    const list = HINT_PENALTIES[difficulty] || [30, 50, 70];
    const idx = Math.min(Math.max(0, hintCountUsed), list.length - 1);
    return list[idx];
  }

  function getWrongPenalty(difficulty) {
    return MISTAKE_PENALTIES[difficulty] || 5;
  }

  /* ---- scoring multipliers ---- */
  function getStreakMultiplier(streak) {
    if (streak >= 51) return 2.5;
    if (streak >= 41) return 2.0;
    if (streak >= 31) return 1.7;
    if (streak >= 21) return 1.5;
    if (streak >= 11) return 1.2;
    return 1.0;
  }

  function getTimeMultiplier(difficulty, seconds, autoNotesUsed = false) {
    const cfg = TIME_MULTIPLIER_CONFIG[difficulty];
    if (!cfg) return 1.0;
    if (seconds == null || typeof seconds === 'boolean') return 1.0;
    const t = Number(seconds);
    if (!Number.isFinite(t)) return 1.0;
    let raw;
    if (t <= cfg.peak) {
      raw = 2.0;
    } else if (t >= cfg.base) {
      raw = 1.0;
    } else {
      raw = Math.round((1 + (cfg.base - t) / (cfg.base - cfg.peak)) * 100) / 100;
    }
    return autoNotesUsed ? Math.min(raw, AUTO_NOTES_SPEED_CAP) : raw;
  }

  function getScoreBreakdown(st) {
    if (!st) return null;
    const timeMult = getTimeMultiplier(st.difficulty, st.timer, !!st.autoNotesUsed);
    const rawScore = Number.isFinite(st.rawScore) ? st.rawScore : (st.score || 0);
    const perfectBonus = st.perfectBonus || 0;
    const subtotal = rawScore + perfectBonus;
    const finalScore = Math.round(Math.max(0, subtotal) * timeMult);
    const debt = rawScore < 0 ? Math.abs(rawScore) : 0;
    const baseScore = st.baseScore || 0;
    const hintPenalties = st.hintPenalties || 0;
    const wrongPenalties = st.wrongPenalties || 0;
    const revivePenalties = st.revivePenalties || 0;
    const comboBonus = Math.max(0, (rawScore + hintPenalties + wrongPenalties + revivePenalties) - baseScore);
    const cellPts = SCORE_PER_CELL[st.difficulty] || 10;

    return {
      difficulty: st.difficulty,
      diffLabel: (typeof I18n !== 'undefined' ? I18n.t('diff_' + st.difficulty) : (DIFF_LABELS[st.difficulty] || st.difficulty)),
      cellPts,
      correctCount: st.correctCount || 0,
      baseScore,
      comboBonus,
      perfectBonus,
      hintPenalties,
      wrongPenalties,
      revivePenalties,
      isPerfect: st.mistakes === 0 && perfectBonus > 0,
      rawScore,
      debt,
      subtotal,
      maxStreak: st.maxStreak || 0,
      currentStreak: st.correctStreak || 0,
      reviveCount: st.reviveCount || 0,
      timer: st.timer || 0,
      formattedTime: formatTime(st.timer || 0),
      timeMultiplier: timeMult,
      finalScore,
      mistakes: st.mistakes || 0
    };
  }

  /* ---- helpers ---- */
  function idx(r, c) { return r * 9 + c; }

  function _getTopology() {
    const variantId = (state && typeof state.variantId === 'string' && state.variantId.trim())
      ? state.variantId.trim()
      : 'classic';
    if (typeof SudokuEngine !== 'undefined' && typeof SudokuEngine.getTopology === 'function') {
      return SudokuEngine.getTopology(variantId);
    }
    return null;
  }

  function _computeValidCandidatesList(cleanBoard) {
    const topology = _getTopology();
    if (typeof SudokuEngine !== 'undefined') {
      if (typeof SudokuEngine.computeCandidates === 'function') {
        const masks = SudokuEngine.computeCandidates(cleanBoard, topology);
        const size = (topology && topology.size) || 9;
        const out = new Array(masks.length);
        for (let i = 0; i < masks.length; i++) {
          const m = masks[i];
          const cands = [];
          for (let d = 1; d <= size; d++) {
            if (m & (1 << d)) cands.push(d);
          }
          out[i] = cands;
        }
        return out;
      }
      if (typeof SudokuEngine.getAllValidCandidates === 'function') {
        return SudokuEngine.getAllValidCandidates(cleanBoard, topology);
      }
    }
    return new Array(81).fill(null).map(() => []);
  }

  function _getCompletedUnitsForCell(cellIdx) {
    const topology = _getTopology();
    if (!state || !topology || !Array.isArray(topology.units)) return [];
    const completed = [];
    for (let u = 0; u < topology.units.length; u++) {
      const unit = topology.units[u];
      if (!unit.includes(cellIdx)) continue;
      let unitComplete = true;
      for (let k = 0; k < unit.length; k++) {
        const ci = unit[k];
        if (state.current[ci] === 0 || state.current[ci] !== state.solution[ci]) {
          unitComplete = false;
          break;
        }
      }
      if (unitComplete) completed.push(u);
    }
    return completed;
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function _createMatchId() {
    return 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }

  function _isMistakeLocked() {
    return Boolean(state && !state.isTutorial && (state.mistakes || 0) >= 3);
  }

  function _notifyLossOrAbandon() {
    if (state && state.isTutorial) return;
    if (typeof Zodiac !== 'undefined' && typeof Zodiac.recordLossOrAbandon === 'function') {
      const res = Zodiac.recordLossOrAbandon();
      if (res && res.reset && typeof App !== 'undefined' && typeof App.onZodiacStreakReset === 'function') {
        App.onZodiacStreakReset(res);
      }
    }
  }

  function _completeMatchWin() {
    _vibrate('win');
    if (state && state.isTutorial) {
      state.isFinished = true;
      state.isPaused = false;
      stopTimer();
      _clearTransientTimers();
      _clearHintOverlayState();
      if (onUpdate) onUpdate(state);
      if (onGameOver) onGameOver('tutorial_win', state, null, null, null);
      return;
    }
    state.isFinished = true;
    state.isPaused = false;
    stopTimer();
    _clearTransientTimers();
    _clearHintOverlayState();
    state.perfectBonus = (state.mistakes === 0) ? (PERFECT_BONUS[state.difficulty] || 0) : 0;
    const breakdown = getScoreBreakdown(state);
    const recRes = Storage.recordGameResult(state.difficulty, true, state.timer, state.mistakes, breakdown.finalScore);
    breakdown.newlyUnlockedDifficulties = (recRes && Array.isArray(recRes.newlyUnlocked)) ? recRes.newlyUnlocked : [];
    if (state.isDaily && state.dailyDateStr && typeof Storage.saveDailyResult === 'function') {
      Storage.saveDailyResult(state.dailyDateStr, {
        result: 'win',
        score: breakdown.finalScore,
        time: state.timer,
        mistakes: state.mistakes,
        difficulty: state.difficulty
      });
    }
    Storage.clearGame();

    let zodiacResult = null;
    const matchSummary = {
      matchId: state.matchId,
      difficulty: state.difficulty,
      mistakes: state.mistakes || 0,
      hintsUsed: state.hintsUsed || 0,
      autoNotesUsed: !!state.autoNotesUsed,
      notesPlaced: !!state.notesPlaced,
      undoUsed: !!state.undoUsed,
      fastFillAlwaysOn: state.fastFillAlwaysOn !== false,
      firstMoveMade: !!state.firstMoveMade,
      reviveCount: state.reviveCount || 0,
      timeMultiplier: breakdown.timeMultiplier,
      maxStreak: state.maxStreak || 0,
      timer: state.timer || 0,
      isDaily: !!state.isDaily,
      dailyDateStr: state.dailyDateStr || null
    };
    if (typeof Zodiac !== 'undefined' && typeof Zodiac.recordWin === 'function') {
      zodiacResult = Zodiac.recordWin(matchSummary);
    }

    let achResult = null;
    if (typeof Achievements !== 'undefined' && typeof Achievements.recordMatchWin === 'function') {
      achResult = Achievements.recordMatchWin(matchSummary);
      if (achResult && Array.isArray(achResult.newlyUnlockedDifficulties) && achResult.newlyUnlockedDifficulties.length > 0) {
        const merged = new Set(breakdown.newlyUnlockedDifficulties || []);
        achResult.newlyUnlockedDifficulties.forEach(d => merged.add(d));
        breakdown.newlyUnlockedDifficulties = [...merged];
      }
      breakdown.achievementResult = achResult;
    }

    if (onUpdate) onUpdate(state);
    if (onGameOver) onGameOver('win', state, breakdown, zodiacResult, achResult);
  }

  function serializeState() {
    if (!state) return null;
    return {
      matchId: state.matchId || null,
      variantId: (typeof state.variantId === 'string' && state.variantId.trim()) ? state.variantId.trim() : 'classic',
      puzzle: state.puzzle,
      solution: state.solution,
      current: state.current,
      notes: state.notes,
      given: state.given,
      mistakes: state.mistakes,
      reviveCount: state.reviveCount || 0,
      hints: state.hints,
      hintsUsed: state.hintsUsed || 0,
      hintsBought: state.hintsBought || 0,
      rawScore: Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0),
      score: Math.max(0, Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)),
      baseScore: state.baseScore,
      perfectBonus: state.perfectBonus || 0,
      hintPenalties: state.hintPenalties || 0,
      wrongPenalties: state.wrongPenalties || 0,
      revivePenalties: state.revivePenalties || 0,
      correctCount: state.correctCount,
      correctStreak: state.correctStreak,
      maxStreak: state.maxStreak,
      difficulty: state.difficulty,
      timer: state.timer,
      undoStack: state.undoStack,
      notesMode: state.notesMode,
      notesPlaced: !!state.notesPlaced,
      undoUsed: !!state.undoUsed,
      firstMoveMade: !!state.firstMoveMade,
      fastFillAlwaysOn: state.fastFillAlwaysOn !== false,
      autoNotesMode: state.autoNotesMode || false,
      autoNotesUsed: state.autoNotesUsed || false,
      fastFillMode: state.fastFillMode,
      fastFillDigit: state.fastFillDigit,
      isDaily: !!state.isDaily,
      dailyDateStr: state.dailyDateStr || state.dailyDate || null,
      dailyDate: state.dailyDate || state.dailyDateStr || null,
      isFinished: state.isFinished
    };
  }

  const MAX_UNDO_DEPTH = 100;
  const MAX_NOTES_BATCH_UNDO = 5;

  function _buildCleanBoard() {
    const clean = new Array(81);
    for (let i = 0; i < 81; i++) {
      const v = state.current[i];
      clean[i] = (v !== 0 && (state.given[i] || v === state.solution[i])) ? v : 0;
    }
    return clean;
  }

  function _hasCleanBoardConflict(cleanBoard, r, c, digit) {
    const topology = _getTopology();
    if (topology && typeof SudokuEngine !== 'undefined' && typeof SudokuEngine.findConflicts === 'function') {
      if (cleanBoard[idx(r, c)] === digit) return true;
      return SudokuEngine.findConflicts(cleanBoard, r, c, digit, topology).length > 0;
    }
    for (let col = 0; col < 9; col++) {
      if (cleanBoard[idx(r, col)] === digit) return true;
    }
    for (let row = 0; row < 9; row++) {
      if (cleanBoard[idx(row, c)] === digit) return true;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let row = br; row < br + 3; row++) {
      for (let col = bc; col < bc + 3; col++) {
        if (cleanBoard[idx(row, col)] === digit) return true;
      }
    }
    return false;
  }

  function _encodeNotesSnapshot(notesObj) {
    const encoded = {};
    if (!notesObj || typeof notesObj !== 'object') return encoded;
    const keys = Object.keys(notesObj);
    for (let k = 0; k < keys.length; k++) {
      const key = keys[k];
      const parts = key.split(',');
      if (parts.length !== 2) continue;
      const r = Number(parts[0]);
      const c = Number(parts[1]);
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r > 8 || c < 0 || c > 8) continue;
      const list = notesObj[key];
      if (!Array.isArray(list) || list.length === 0) continue;
      let mask = 0;
      for (let j = 0; j < list.length; j++) {
        const d = list[j];
        if (Number.isInteger(d) && d >= 1 && d <= 9) {
          mask |= (1 << d);
        }
      }
      if (mask !== 0) {
        encoded[idx(r, c)] = mask;
      }
    }
    return encoded;
  }

  function _decodeNotesSnapshot(snapshot) {
    const decoded = {};
    if (!snapshot || typeof snapshot !== 'object') return decoded;
    const keys = Object.keys(snapshot);
    for (let k = 0; k < keys.length; k++) {
      const i = Number(keys[k]);
      if (!Number.isInteger(i) || i < 0 || i >= 81) continue;
      if (state && (state.current[i] !== 0 || (state.given && state.given[i]))) continue;
      const mask = snapshot[keys[k]];
      if (typeof mask !== 'number' || !Number.isFinite(mask) || mask <= 0) continue;
      const digits = [];
      for (let d = 1; d <= 9; d++) {
        if (mask & (1 << d)) digits.push(d);
      }
      if (digits.length > 0) {
        const r = Math.floor(i / 9);
        const c = i % 9;
        decoded[`${r},${c}`] = digits;
      }
    }
    return decoded;
  }

  function pushUndo(action) {
    if (!state || !state.undoStack) return;
    state.undoStack.push(action);
    if (state.undoStack.length > MAX_UNDO_DEPTH) {
      state.undoStack.shift();
    }
  }

  function save() {
    if (state && !state.isFinished && !state.isTutorial) {
      Storage.saveGame(serializeState());
    }
  }

  /* ---- timer ---- */
  function startTimer() {
    stopTimer();
    if (state && state.isTutorial) return;
    timerInterval = setInterval(() => {
      if (state && !state.isPaused && !state.isFinished && !state.isTutorial && (state.mistakes || 0) < 3) {
        state.timer++;
        if (onUpdate) onUpdate(state, 'timer');
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  }

  /* ---- auto-remove notes ---- */
  function removeRelatedNotes(row, col, num) {
    const selfIdx = idx(row, col);
    const clearedSet = new Set();

    const clearAtIdx = (ci) => {
      const r = Math.floor(ci / 9);
      const c = ci % 9;
      const k = `${r},${c}`;
      const list = state.notes[k];
      if (!Array.isArray(list) || list.length === 0) return;
      if (list.includes(num)) {
        state.notes[k] = list.filter(n => n !== num);
        if (ci !== selfIdx) clearedSet.add(ci);
      }
    };

    clearAtIdx(selfIdx);
    const topology = _getTopology();
    if (topology && Array.isArray(topology.peersArr) && Array.isArray(topology.peersArr[selfIdx])) {
      const peers = topology.peersArr[selfIdx];
      for (let k = 0; k < peers.length; k++) {
        clearAtIdx(peers[k]);
      }
    } else {
      for (let c = 0; c < 9; c++) clearAtIdx(idx(row, c));
      for (let r = 0; r < 9; r++) clearAtIdx(idx(r, col));
      const br = Math.floor(row / 3) * 3, bc = Math.floor(col / 3) * 3;
      for (let r = br; r < br + 3; r++) {
        for (let c = bc; c < bc + 3; c++) {
          clearAtIdx(idx(r, c));
        }
      }
    }

    return [...clearedSet];
  }

  function checkComplete() {
    return state.current.every((v, i) => v === state.solution[i]);
  }

  /* Count correct placements of a digit */
  function countDigit(num) {
    let c = 0;
    for (let i = 0; i < 81; i++) {
      if (state.current[i] === num && state.current[i] === state.solution[i]) c++;
    }
    return c;
  }

  function getRemaining(num) { return 9 - countDigit(num); }

  /* ---- public API ---- */

  function start(difficulty) {
    const hadActiveReal = state !== null && !state.isFinished && !state.isTutorial;
    const hadSaved = typeof Storage !== 'undefined' && typeof Storage.hasActiveGame === 'function' && Storage.hasActiveGame();
    if (state && state.isTutorial) {
      state = null;
    }
    if (hadActiveReal || hadSaved) {
      _notifyLossOrAbandon();
    }
    _clearTransientTimers();
    lastHintTime = 0;
    const { puzzle, solution } = SudokuEngine.generate(difficulty);
    const settings = (typeof Storage !== 'undefined' && Storage.getSettings) ? Storage.getSettings() : {};
    const defaultFastFill = !!settings.fastFillDefault;
    const givenArr = puzzle.map(v => v !== 0);
    state = {
      matchId: _createMatchId(),
      variantId: 'classic',
      puzzle: [...puzzle],
      solution: [...solution],
      current: [...puzzle],
      notes: {},
      given: givenArr,
      fixed: givenArr,
      mistakes: 0,
      reviveCount: 0,
      hints: FREE_HINTS_COUNT[difficulty] || 3,
      hintsUsed: 0,
      hintsBought: 0,
      rawScore: 0,
      score: 0,
      baseScore: 0,
      perfectBonus: 0,
      hintPenalties: 0,
      wrongPenalties: 0,
      revivePenalties: 0,
      correctCount: 0,
      correctStreak: 0,
      maxStreak: 0,
      difficulty,
      timer: 0,
      undoStack: [],
      selectedCell: null,
      notesMode: false,
      notesPlaced: false,
      undoUsed: false,
      firstMoveMade: false,
      fastFillAlwaysOn: true,
      autoNotesMode: false,
      autoNotesUsed: false,
      fastFillMode: defaultFastFill,
      fastFillDigit: null,
      conflictCells: null,
      hintOverlay: null,
      hintExplanation: null,
      hintedCell: null,
      isFinished: false,
      isPaused: false,
      isDaily: false,
      dailyDateStr: null,
      dailyDate: null,
      isTutorial: false
    };
    save();
    startTimer();
    if (onUpdate) onUpdate(state);
  }

  function startFromPuzzle(puzzle, solution, difficulty, options = {}) {
    const hadActiveReal = state !== null && !state.isFinished && !state.isTutorial;
    const hadSaved = typeof Storage !== 'undefined' && typeof Storage.hasActiveGame === 'function' && Storage.hasActiveGame();
    if (state && state.isTutorial) {
      state = null;
    }
    if (hadActiveReal || hadSaved) {
      _notifyLossOrAbandon();
    }
    _clearTransientTimers();
    lastHintTime = 0;
    const settings = (typeof Storage !== 'undefined' && Storage.getSettings) ? Storage.getSettings() : {};
    const defaultFastFill = !!settings.fastFillDefault;
    const givenArr = puzzle.map(v => v !== 0);
    const resolvedDailyDate = options.dateStr || options.dailyDate || null;
    const resolvedVariantId = (typeof options.variantId === 'string' && options.variantId.trim())
      ? options.variantId.trim()
      : 'classic';
    state = {
      matchId: _createMatchId(),
      variantId: resolvedVariantId,
      puzzle: [...puzzle],
      solution: [...solution],
      current: [...puzzle],
      notes: {},
      given: givenArr,
      fixed: givenArr,
      mistakes: 0,
      reviveCount: 0,
      hints: FREE_HINTS_COUNT[difficulty] || 3,
      hintsUsed: 0,
      hintsBought: 0,
      rawScore: 0,
      score: 0,
      baseScore: 0,
      perfectBonus: 0,
      hintPenalties: 0,
      wrongPenalties: 0,
      revivePenalties: 0,
      correctCount: 0,
      correctStreak: 0,
      maxStreak: 0,
      difficulty,
      timer: 0,
      undoStack: [],
      selectedCell: null,
      notesMode: false,
      notesPlaced: false,
      undoUsed: false,
      firstMoveMade: false,
      fastFillAlwaysOn: true,
      autoNotesMode: false,
      autoNotesUsed: false,
      fastFillMode: defaultFastFill,
      fastFillDigit: null,
      conflictCells: null,
      hintOverlay: null,
      hintExplanation: null,
      hintedCell: null,
      isFinished: false,
      isPaused: false,
      isDaily: !!options.isDaily,
      dailyDateStr: resolvedDailyDate,
      dailyDate: resolvedDailyDate,
      isTutorial: false
    };
    save();
    startTimer();
    if (onUpdate) onUpdate(state);
  }

  function startTutorial(puzzle, solution) {
    if (
      !Array.isArray(puzzle) || puzzle.length !== 81 ||
      !Array.isArray(solution) || solution.length !== 81
    ) {
      return false;
    }
    for (let i = 0; i < 81; i++) {
      const pv = puzzle[i];
      const sv = solution[i];
      if (!Number.isInteger(pv) || pv < 0 || pv > 9) return false;
      if (!Number.isInteger(sv) || sv < 1 || sv > 9) return false;
      if (pv !== 0 && pv !== sv) return false;
    }

    stopTimer();
    _clearTransientTimers();
    lastHintTime = 0;

    const givenArr = puzzle.map(v => v !== 0);
    state = {
      matchId: _createMatchId(),
      variantId: 'classic',
      puzzle: [...puzzle],
      solution: [...solution],
      current: [...puzzle],
      notes: {},
      given: givenArr,
      fixed: givenArr,
      mistakes: 0,
      reviveCount: 0,
      hints: 3,
      hintsUsed: 0,
      hintsBought: 0,
      rawScore: 0,
      score: 0,
      baseScore: 0,
      perfectBonus: 0,
      hintPenalties: 0,
      wrongPenalties: 0,
      revivePenalties: 0,
      correctCount: 0,
      correctStreak: 0,
      maxStreak: 0,
      difficulty: 'easy',
      timer: 0,
      undoStack: [],
      selectedCell: null,
      notesMode: false,
      notesPlaced: false,
      undoUsed: false,
      firstMoveMade: false,
      fastFillAlwaysOn: false,
      autoNotesMode: false,
      autoNotesUsed: false,
      fastFillMode: false,
      fastFillDigit: null,
      conflictCells: null,
      hintOverlay: null,
      hintExplanation: null,
      hintedCell: null,
      isFinished: false,
      isPaused: false,
      isDaily: false,
      dailyDateStr: null,
      dailyDate: null,
      isTutorial: true
    };
    if (onUpdate) onUpdate(state);
    return true;
  }

  function exitTutorial() {
    if (!state || !state.isTutorial) return false;
    stopTimer();
    _clearTransientTimers();
    lastHintTime = 0;
    state = null;
    return true;
  }

  function resume() {
    const saved = Storage.loadGame();
    if (!saved || saved.isFinished) return false;
    if (
      !Array.isArray(saved.current) || saved.current.length !== 81 ||
      !Array.isArray(saved.solution) || saved.solution.length !== 81
    ) {
      return false;
    }
    _clearTransientTimers();
    lastHintTime = 0;
    const hasPuzzle = Array.isArray(saved.puzzle) && saved.puzzle.length === 81;
    const givenArr = Array.isArray(saved.given) && saved.given.length === 81
      ? [...saved.given]
      : (Array.isArray(saved.fixed) && saved.fixed.length === 81
        ? [...saved.fixed]
        : (hasPuzzle ? saved.puzzle.map(v => v !== 0) : saved.current.map(() => false)));
    const puzzleArr = hasPuzzle
      ? [...saved.puzzle]
      : saved.current.map((v, i) => (givenArr[i] ? v : 0));
    const resumedDailyDate = saved.dailyDateStr || saved.dailyDate || null;
    const correctCount = Math.max(0, saved.correctCount ?? 0);
    const fastFillMode = saved.fastFillMode ?? false;
    const defaultFastFillAlwaysOn = correctCount === 0 ? true : !!fastFillMode;
    const defaultFreeHints = FREE_HINTS_COUNT[saved.difficulty] || 3;
    const rawScore = Number.isFinite(saved.rawScore) ? saved.rawScore : Math.max(0, saved.score ?? 0);
    const { autoNotesPenalty: _legacyAutoNotesPenalty, ...cleanSaved } = saved;
    const resolvedVariantId = (typeof saved.variantId === 'string' && saved.variantId.trim())
      ? saved.variantId.trim()
      : 'classic';
    state = {
      ...cleanSaved,
      matchId: saved.matchId || _createMatchId(),
      variantId: resolvedVariantId,
      puzzle: puzzleArr,
      solution: [...saved.solution],
      current: [...saved.current],
      notes: (saved.notes && typeof saved.notes === 'object' && !Array.isArray(saved.notes)) ? saved.notes : {},
      undoStack: Array.isArray(saved.undoStack) ? saved.undoStack : [],
      given: givenArr,
      fixed: givenArr,
      mistakes: Math.max(0, saved.mistakes ?? 0),
      rawScore,
      score: Math.max(0, rawScore),
      timer: Math.max(0, saved.timer ?? 0),
      hints: Math.max(0, saved.hints ?? defaultFreeHints),
      reviveCount: Math.max(0, saved.reviveCount ?? 0),
      hintsUsed: Math.max(0, saved.hintsUsed ?? 0),
      hintsBought: Math.max(0, saved.hintsBought ?? 0),
      baseScore: Math.max(0, saved.baseScore ?? 0),
      perfectBonus: Math.max(0, saved.perfectBonus ?? 0),
      hintPenalties: Math.max(0, saved.hintPenalties ?? 0),
      wrongPenalties: Math.max(0, saved.wrongPenalties ?? 0),
      revivePenalties: Math.max(0, saved.revivePenalties ?? 0),
      notesPlaced: saved.notesPlaced ?? false,
      undoUsed: saved.undoUsed ?? false,
      firstMoveMade: saved.firstMoveMade ?? false,
      fastFillAlwaysOn: saved.fastFillAlwaysOn ?? defaultFastFillAlwaysOn,
      autoNotesMode: saved.autoNotesMode ?? false,
      autoNotesUsed: saved.autoNotesUsed ?? false,
      correctCount,
      correctStreak: Math.max(0, saved.correctStreak ?? 0),
      maxStreak: Math.max(0, saved.maxStreak ?? 0),
      selectedCell: null,
      fastFillMode,
      fastFillDigit: saved.fastFillDigit ?? null,
      conflictCells: null,
      hintOverlay: null,
      hintExplanation: null,
      hintedCell: null,
      isDaily: saved.isDaily ?? false,
      dailyDateStr: resumedDailyDate,
      dailyDate: resumedDailyDate,
      isPaused: false,
      isTutorial: false
    };
    if ((state.mistakes || 0) >= 3) {
      state.isPaused = true;
      stopTimer();
      if (onUpdate) onUpdate(state);
      if (onThreeMistakes) {
        onThreeMistakes(state);
      } else if (typeof App !== 'undefined' && App.showReviveModal) {
        App.showReviveModal(state);
      }
      return true;
    }
    startTimer();
    if (onUpdate) onUpdate(state);
    return true;
  }

  function selectCell(row, col) {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row > 8 || col < 0 || col > 8) return;

    const i = idx(row, col);
    const val = state.current[i];
    const isGiven = state.given[i];
    const isCorrectPlaced = (val !== 0 && val === state.solution[i]);

    // In Fast-Fill (Tia chớp) mode:
    if (state.fastFillMode) {
      // 1. If clicking a cell that already contains a valid digit (given or correctly placed):
      if (isGiven || isCorrectPlaced) {
        // Toggle or switch active Tia chớp digit to this number (even if completed, to inspect its 9 cells!)
        if (state.fastFillDigit === val) {
          state.fastFillDigit = null;
          state.selectedCell = { row, col };
        } else {
          state.fastFillDigit = val;
          state.selectedCell = { row, col };
        }
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        _vibrate('tap');
        save();
        if (onUpdate) onUpdate(state);
        return;
      }

      // 2. If clicking an editable cell (empty or mistake):
      if (!isGiven) {
        if (state.fastFillDigit !== null) {
          if (getRemaining(state.fastFillDigit) > 0) {
            state.selectedCell = { row, col };
            if (state.notesMode) {
              _placeNote(row, col, state.fastFillDigit);
            } else {
              _placeValue(row, col, state.fastFillDigit);
            }
            return;
          } else {
            // Selected digit is already completed (viewing mode): do not place!
            // Just select the clicked cell (pure selection - no disk write)
            state.selectedCell = { row, col };
            if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
            _vibrate('tap');
            if (onUpdate) onUpdate(state);
            return;
          }
        } else {
          // Waiting for player to select next Tia chớp digit (pure selection - no disk write)
          state.selectedCell = { row, col };
          if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
          _vibrate('tap');
          if (onUpdate) onUpdate(state);
          return;
        }
      }
    }

    // Standard mode (Tia chớp off):
    state.selectedCell = { row, col };
    if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
    _vibrate('tap');
    if (onUpdate) onUpdate(state);
  }

  function moveSelection(row, col) {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    if (typeof row !== 'number' || typeof col !== 'number' || !Number.isFinite(row) || !Number.isFinite(col)) return;
    const nextRow = Math.max(0, Math.min(8, Math.trunc(row)));
    const nextCol = Math.max(0, Math.min(8, Math.trunc(col)));
    state.selectedCell = { row: nextRow, col: nextCol };
    if (onUpdate) onUpdate(state);
  }

  function placeNumber(num) {
    if (!state || !state.selectedCell || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    if (!Number.isInteger(num) || num < 1 || num > 9) return;
    if (getRemaining(num) === 0) return;
    const { row, col } = state.selectedCell;
    const i = idx(row, col);
    if (state.given[i]) return;

    if (state.notesMode) {
      _placeNote(row, col, num);
    } else {
      _placeValue(row, col, num);
    }
  }

  function _placeNote(row, col, num) {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    const i = idx(row, col);
    if (state.given[i]) return;
    // Can't add notes to a cell that already has a value
    if (state.current[i] !== 0) {
      if (onUpdate) onUpdate(state);
      return;
    }

    const key = `${row},${col}`;
    const oldNotes = state.notes[key] ? [...state.notes[key]] : [];

    if (!state.notes[key]) state.notes[key] = [];
    const ni = state.notes[key].indexOf(num);
    if (ni >= 0) {
      // Removing note is always allowed
      state.notes[key].splice(ni, 1);
      pushUndo({ type: 'note', row, col, oldNotes });
      save();
      if (typeof Sound !== 'undefined' && Sound.playNote) Sound.playNote();
      _vibrate('note');
      if (onUpdate) onUpdate(state);
      return;
    }

    // Adding note: verify collision against placed peers via TopologyConfig
    const highlightMistakes = (typeof Storage === 'undefined' || !Storage.getSettings)
      ? true
      : (Storage.getSettings().highlightMistakes !== false);
    const topology = _getTopology();
    const conflictSet = new Set();
    if (topology && typeof SudokuEngine !== 'undefined' && typeof SudokuEngine.findConflicts === 'function') {
      const checkBoard = highlightMistakes ? _buildCleanBoard() : state.current;
      const conflicts = SudokuEngine.findConflicts(checkBoard, row, col, num, topology);
      for (let k = 0; k < conflicts.length; k++) {
        conflictSet.add(conflicts[k].index);
      }
    } else {
      const isBlockingPeer = (ci) => {
        if (state.current[ci] !== num) return false;
        if (highlightMistakes && !state.given[ci] && state.current[ci] !== state.solution[ci]) {
          return false;
        }
        return true;
      };
      for (let c = 0; c < 9; c++) {
        const ci = idx(row, c);
        if (isBlockingPeer(ci)) conflictSet.add(ci);
      }
      for (let r = 0; r < 9; r++) {
        const ci = idx(r, col);
        if (isBlockingPeer(ci)) conflictSet.add(ci);
      }
      const br = Math.floor(row / 3) * 3, bc = Math.floor(col / 3) * 3;
      for (let r = br; r < br + 3; r++) {
        for (let c = bc; c < bc + 3; c++) {
          const ci = idx(r, c);
          if (isBlockingPeer(ci)) conflictSet.add(ci);
        }
      }
    }

    if (conflictSet.size > 0) {
      state.conflictCells = [...conflictSet];
      state.conflictId = (state.conflictId || 0) + 1;
      if (typeof Sound !== 'undefined' && Sound.playError) Sound.playError();
      _vibrate('error');
      if (onUpdate) onUpdate(state);
      if (conflictTimer) clearTimeout(conflictTimer);
      const activeMatchId = state.matchId;
      conflictTimer = setTimeout(() => {
        conflictTimer = null;
        if (state && !state.isFinished && state.matchId === activeMatchId) {
          state.conflictCells = null;
          if (onUpdate) onUpdate(state);
        }
      }, 1200);
      return;
    }

    state.notes[key].push(num);
    state.notesPlaced = true;
    pushUndo({ type: 'note', row, col, oldNotes });
    save();
    if (typeof Sound !== 'undefined' && Sound.playNote) Sound.playNote();
    _vibrate('note');
    if (onUpdate) onUpdate(state);
  }

  function _placeValue(row, col, num) {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    const i = idx(row, col);
    if (state.given[i]) return;
    const oldValue = state.current[i];
    const key = `${row},${col}`;
    const oldNotes = state.notes[key] ? [...state.notes[key]] : [];

    // If cell already has the correct number, don't overwrite
    if (oldValue === state.solution[i] && oldValue !== 0) {
      if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
      _vibrate('tap');
      if (onUpdate) onUpdate(state);
      return;
    }

    // If same value already placed, do nothing
    if (oldValue === num) {
      if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
      _vibrate('tap');
      if (onUpdate) onUpdate(state);
      return;
    }

    _clearHintOverlayState();
    if (!state.fastFillMode) state.fastFillAlwaysOn = false;
    state.firstMoveMade = true;

    state.current[i] = num;
    state.notes[key] = [];

    const isCorrect = num === state.solution[i];

    if (!isCorrect) {
      const prevCorrectStreak = state.correctStreak || 0;
      state.correctStreak = 0;
      state.mistakes++;

      // Penalty per mistake turn (supports signed rawScore debt)
      const penalty = getWrongPenalty(state.difficulty);
      state.rawScore = (Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)) - penalty;
      _syncDisplayScore();
      state.wrongPenalties = (state.wrongPenalties || 0) + penalty;

      pushUndo({
        type: 'value',
        row, col,
        oldValue, oldNotes,
        error: true,
        prevCorrectStreak,
        penaltyDeducted: penalty,
        pointsEarned: 0,
        basePts: 0
      });
      save();
      if (typeof Sound !== 'undefined' && Sound.playError) Sound.playError();
      _vibrate('error');
      if (onUpdate) onUpdate(state);

      // Check 3 mistakes limit (real matches only; tutorial sandbox never locks on mistakes)
      if (!state.isTutorial && state.mistakes >= 3) {
        stopTimer();
        state.isPaused = true;
        if (onThreeMistakes) {
          onThreeMistakes(state);
        } else if (typeof App !== 'undefined' && App.showReviveModal) {
          App.showReviveModal(state);
        }
      }
      return;
    }

    // Correct placement
    const prevCorrectStreak = state.correctStreak || 0;
    state.correctStreak = prevCorrectStreak + 1;
    state.maxStreak = Math.max(state.maxStreak || 0, state.correctStreak);
    state.correctCount = (state.correctCount || 0) + 1;

    const streakMult = getStreakMultiplier(state.correctStreak);
    const basePts = SCORE_PER_CELL[state.difficulty] || 10;
    const pointsEarned = Math.round(basePts * streakMult);

    state.baseScore = (state.baseScore || 0) + basePts;
    state.rawScore = (Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)) + pointsEarned;
    _syncDisplayScore();

    // Automatically remove number from related notes across topology peers when enabled
    let clearedPeerCells = [];
    if (typeof Storage === 'undefined' || !Storage.getSettings || Storage.getSettings().autoClearNotes !== false) {
      clearedPeerCells = removeRelatedNotes(row, col, num);
    }

    const completedUnits = _getCompletedUnitsForCell(i);
    state.lastCompletedUnits = completedUnits.length > 0 ? completedUnits : null;

    const undoEntry = {
      type: 'value',
      row, col,
      oldValue, oldNotes,
      placedValue: num,
      error: false,
      prevCorrectStreak,
      pointsEarned,
      basePts
    };
    if (clearedPeerCells.length > 0) {
      undoEntry.clearedPeerCells = clearedPeerCells;
    }
    pushUndo(undoEntry);
    save();

    if (checkComplete()) {
      _completeMatchWin();
      return;
    }

    const remainingForDigit = getRemaining(num);
    if (remainingForDigit === 0 && state.fastFillDigit === num) {
      state.fastFillDigit = null;
      state.selectedCell = null;
    }

    if (typeof Sound !== 'undefined') {
      if (remainingForDigit === 0 && Sound.playDigitComplete) {
        Sound.playDigitComplete();
      } else if (Sound.playCorrect) {
        Sound.playCorrect(state.correctStreak);
      }
    }
    if (remainingForDigit === 0 || completedUnits.length > 0) {
      _vibrate('complete');
    } else {
      _vibrate('correct');
    }

    if (onUpdate) onUpdate(state);
  }

  function undo() {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    if (!Array.isArray(state.undoStack) || state.undoStack.length === 0) return;

    let action = null;
    while (state.undoStack.length > 0) {
      const candidate = state.undoStack.pop();
      if (!candidate) continue;
      if (candidate.type === 'notes_batch') {
        action = candidate;
        break;
      }
      if (!Number.isInteger(candidate.row) || !Number.isInteger(candidate.col)) continue;
      const ci = idx(candidate.row, candidate.col);
      // Never undo a given or permanent hinted cell
      if (state.given && state.given[ci]) continue;
      action = candidate;
      break;
    }
    if (!action) {
      save();
      if (onUpdate) onUpdate(state);
      return;
    }

    _clearHintOverlayState();
    state.undoUsed = true;

    if (action.type === 'notes_batch') {
      state.notes = _decodeNotesSnapshot(action.notesMask);
      state.autoNotesMode = Boolean(action.prevAutoNotesMode);
      // NEVER revert state.autoNotesUsed (x1.50 speed cap remains permanently enforced)
    } else {
      const key = `${action.row},${action.col}`;
      const safeOldNotes = Array.isArray(action.oldNotes) ? [...action.oldNotes] : [];

      if (action.type === 'value') {
        const i = idx(action.row, action.col);
        // If it was an error: DO NOT refund mistake count, DO NOT refund mistake penalty!
        // The mistakes counter stays (e.g. 2/3 remains 2/3).
        // Only reset cell value to empty/oldValue and restore notes.
        if (action.error) {
          // state.mistakes and score penalty are IRREVERSIBLE
        } else {
          // If undoing a correct placement: subtract directly from rawScore (can go negative!)
          const pts = action.pointsEarned !== undefined ? action.pointsEarned : SCORE_PER_CELL[state.difficulty];
          const basePts = action.basePts !== undefined ? action.basePts : SCORE_PER_CELL[state.difficulty];
          state.rawScore = (Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)) - pts;
          _syncDisplayScore();
          state.baseScore = Math.max(0, (state.baseScore || 0) - basePts);
          state.correctCount = Math.max(0, (state.correctCount || 0) - 1);
        }
        // Reset streak to 0
        state.correctStreak = 0;
        state.current[i] = action.oldValue;
        state.notes[key] = safeOldNotes;

        if (Array.isArray(action.clearedPeerCells) && action.clearedPeerCells.length > 0) {
          const digit = Number.isInteger(action.placedValue) ? action.placedValue : 0;
          if (digit >= 1 && digit <= 9) {
            const cleanBoard = _buildCleanBoard();
            for (let k = 0; k < action.clearedPeerCells.length; k++) {
              const peerIdx = action.clearedPeerCells[k];
              if (!Number.isInteger(peerIdx) || peerIdx < 0 || peerIdx >= 81) continue;
              if (state.current[peerIdx] !== 0 || (state.given && state.given[peerIdx])) continue;
              const pr = Math.floor(peerIdx / 9);
              const pc = peerIdx % 9;
              if (_hasCleanBoardConflict(cleanBoard, pr, pc, digit)) continue;
              const peerKey = `${pr},${pc}`;
              const curNotes = Array.isArray(state.notes[peerKey]) ? state.notes[peerKey] : [];
              if (!curNotes.includes(digit)) {
                curNotes.push(digit);
                curNotes.sort((a, b) => a - b);
                state.notes[peerKey] = curNotes;
              }
            }
          }
        }

        if (
          state.autoNotesMode === true &&
          state.current[i] === 0 &&
          (!Array.isArray(state.notes[key]) || state.notes[key].length === 0) &&
          typeof SudokuEngine !== 'undefined'
        ) {
          state.notes[key] = _computeValidCandidatesList(_buildCleanBoard())[i];
        }
      } else if (action.type === 'note') {
        state.notes[key] = safeOldNotes;
      } else if (action.type === 'erase') {
        const i = idx(action.row, action.col);
        state.current[i] = action.oldValue;
        state.notes[key] = safeOldNotes;
        if (action.wasCorrect) {
          const restorePts = action.deductedScore || SCORE_PER_CELL[state.difficulty];
          state.rawScore = (Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)) + restorePts;
          _syncDisplayScore();
          state.baseScore = (state.baseScore || 0) + (action.deductedBase || SCORE_PER_CELL[state.difficulty]);
          state.correctCount = (state.correctCount || 0) + 1;
        }
        state.correctStreak = 0;
      }
    }

    save();
    if (typeof Sound !== 'undefined' && Sound.playErase) Sound.playErase();
    if (onUpdate) onUpdate(state);
  }

  function erase() {
    if (!state || !state.selectedCell || state.isFinished || state.isPaused || _isMistakeLocked()) return false;
    const { row, col } = state.selectedCell;
    const i = idx(row, col);
    if ((state.given && state.given[i]) || (state.fixed && state.fixed[i])) return false;

    const key = `${row},${col}`;
    const oldValue = state.current[i];
    const oldNotes = state.notes[key] ? [...state.notes[key]] : [];

    if (oldValue !== 0) {
      // Protect already-correct cells from accidental deletion and combo-streak point-farming
      if (oldValue === state.solution[i]) return false;

      // Only erase wrong placements
      state.current[i] = 0;
      state.notes[key] = [];
      if (
        state.autoNotesMode === true &&
        state.current[i] === 0 &&
        state.notes[key].length === 0 &&
        typeof SudokuEngine !== 'undefined'
      ) {
        state.notes[key] = _computeValidCandidatesList(_buildCleanBoard())[i];
      }
      pushUndo({ type: 'erase', row, col, oldValue, oldNotes, wasCorrect: false, deductedScore: 0, deductedBase: 0 });
      save();
      if (typeof Sound !== 'undefined' && Sound.playErase) Sound.playErase();
      if (onUpdate) onUpdate(state);
      return true;
    }

    if (oldNotes.length === 0) return false;

    state.notes[key] = [];
    pushUndo({ type: 'erase', row, col, oldValue: 0, oldNotes, wasCorrect: false, deductedScore: 0, deductedBase: 0 });
    save();
    if (typeof Sound !== 'undefined' && Sound.playErase) Sound.playErase();
    if (onUpdate) onUpdate(state);
    return true;
  }

  function toggleNotes() {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    state.notesMode = !state.notesMode;
    save();
    if (onUpdate) onUpdate(state);
  }

  function toggleFastFill(digit) {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    state.fastFillMode = !state.fastFillMode;
    if (state.fastFillMode) {
      if (digit !== undefined && Number.isInteger(digit) && digit >= 1 && digit <= 9) {
        state.fastFillDigit = digit;
      } else if (state.selectedCell) {
        const ci = idx(state.selectedCell.row, state.selectedCell.col);
        const curVal = state.current[ci];
        state.fastFillDigit = (curVal >= 1 && curVal <= 9 && (state.given[ci] || curVal === state.solution[ci]))
          ? curVal
          : null;
      } else {
        state.fastFillDigit = null;
      }
    } else {
      state.fastFillDigit = null;
    }
    if (state.firstMoveMade && !state.fastFillMode) {
      state.fastFillAlwaysOn = false;
    }
    if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
    save();
    if (onUpdate) onUpdate(state);
  }

  function selectFastFillDigit(num) {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return;
    if (!Number.isInteger(num) || num < 1 || num > 9) return;
    if (!state.fastFillMode) {
      placeNumber(num);
      return;
    }
    state.fastFillDigit = (state.fastFillDigit === num) ? null : num;
    state.selectedCell = null;
    if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
    _vibrate('tap');
    save();
    if (onUpdate) onUpdate(state);
  }

  function _findHintTarget() {
    if (!state || state.isFinished) return null;

    // Use Smart Hint algorithm to find logical deduction on empty editable cells
    const smartHint = (typeof SudokuEngine !== 'undefined' && SudokuEngine.getSmartHint)
      ? SudokuEngine.getSmartHint(state.current, state.solution, _getTopology())
      : null;

    if (
      smartHint &&
      !state.given[smartHint.index] &&
      state.current[smartHint.index] !== state.solution[smartHint.index]
    ) {
      return {
        row: smartHint.row,
        col: smartHint.col,
        hintVal: smartHint.value,
        hintOverlay: smartHint.hintOverlay || null,
        explanation: {
          code: smartHint.code || null,
          tier: smartHint.tier || 1,
          technique: smartHint.technique,
          reasonVi: smartHint.reasonVi,
          reasonEn: smartHint.reasonEn
        }
      };
    }

    let row, col;
    if (state.selectedCell) {
      const si = idx(state.selectedCell.row, state.selectedCell.col);
      if (!state.given[si] && state.current[si] !== state.solution[si]) {
        row = state.selectedCell.row;
        col = state.selectedCell.col;
      }
    }
    if (row === undefined) {
      const targets = [];
      for (let i = 0; i < 81; i++) {
        if (!state.given[i] && state.current[i] !== state.solution[i]) {
          targets.push(i);
        }
      }
      if (targets.length === 0) return null;
      const ri = targets[Math.floor(Math.random() * targets.length)];
      row = Math.floor(ri / 9);
      col = ri % 9;
    }

    const hintVal = state.solution[idx(row, col)];
    return {
      row,
      col,
      hintVal,
      hintOverlay: null,
      explanation: {
        technique: 'Direct Placement',
        reasonVi: `Điền số ${hintVal} vào ô hàng ${row + 1}, cột ${col + 1} (Direct Placement)`,
        reasonEn: `Place ${hintVal} at Row ${row + 1}, Col ${col + 1} (Direct Placement)`
      }
    };
  }

  function _applyHint(isPurchased = false, precomputedTarget = null) {
    if (!state || state.isFinished || _isMistakeLocked()) return false;
    if (!isPurchased && state.isPaused) return false;

    const target = precomputedTarget || _findHintTarget();
    if (!target) return false;

    _clearHintOverlayState();
    const { row, col, hintVal, explanation, hintOverlay } = target;
    state.hintExplanation = explanation;
    if (hintOverlay) {
      hintOverlay.activeStep = 0;
    }
    state.hintOverlay = hintOverlay || null;

    const i = idx(row, col);
    const key = `${row},${col}`;

    if (!isPurchased) {
      // Free hint: deduct in-match hint penalty (supports signed rawScore debt)
      const hintIdx = state.hintsUsed || 0;
      const penalty = getHintPenalty(state.difficulty, hintIdx);
      state.hintsUsed = hintIdx + 1;
      state.hints--;
      state.rawScore = (Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)) - penalty;
      _syncDisplayScore();
      state.hintPenalties = (state.hintPenalties || 0) + penalty;
    } else {
      // Purchased via profile points: already paid permanent score, don't deduct match score
      state.hintsUsed = (state.hintsUsed || 0) + 1;
    }

    state.current[i] = hintVal;
    state.notes[key] = [];
    state.given[i] = true; // Mark as given so it can't be erased

    // Remove any prior undo entries for this cell so Undo cannot overwrite a permanent hint
    if (Array.isArray(state.undoStack) && state.undoStack.length > 0) {
      state.undoStack = state.undoStack.filter(a => !(a.row === row && a.col === col));
    }

    if (typeof Storage === 'undefined' || !Storage.getSettings || Storage.getSettings().autoClearNotes !== false) {
      removeRelatedNotes(row, col, hintVal);
    }

    // Don't add to undo stack (hints are permanent)
    state.selectedCell = { row, col };
    state.hintedCell = { row, col };

    // Check completion BEFORE playing hint audio so playHint does not overlap playWin
    const willWin = checkComplete();
    if (willWin) {
      _completeMatchWin();
      return true;
    }

    if (getRemaining(hintVal) === 0 && state.fastFillDigit === hintVal) {
      state.fastFillDigit = null;
    }

    save();

    if (typeof Sound !== 'undefined' && Sound.playHint) Sound.playHint();
    if (onUpdate) onUpdate(state);

    return true;
  }

  function clearHintOverlay() {
    if (!state) return;
    _clearHintOverlayState();
    if (onUpdate) onUpdate(state);
  }

  function setHintStep(index) {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return false;
    const overlay = state.hintOverlay;
    if (!overlay || !Array.isArray(overlay.steps) || overlay.steps.length === 0) return false;
    if (typeof index !== 'number' || !Number.isFinite(index)) return false;

    const maxIdx = overlay.steps.length - 1;
    const currentIdx = Number.isInteger(overlay.activeStep)
      ? Math.max(0, Math.min(maxIdx, overlay.activeStep))
      : 0;
    const nextIdx = Math.max(0, Math.min(maxIdx, Math.trunc(index)));

    if (nextIdx === currentIdx) return false;

    overlay.activeStep = nextIdx;
    if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
    if (onUpdate) onUpdate(state);
    return true;
  }

  function prevHintStep() {
    if (!state || !state.hintOverlay || !Array.isArray(state.hintOverlay.steps) || state.hintOverlay.steps.length === 0) {
      return false;
    }
    const cur = Number.isInteger(state.hintOverlay.activeStep) ? state.hintOverlay.activeStep : 0;
    return setHintStep(cur - 1);
  }

  function nextHintStep() {
    if (!state || !state.hintOverlay || !Array.isArray(state.hintOverlay.steps) || state.hintOverlay.steps.length === 0) {
      return false;
    }
    const cur = Number.isInteger(state.hintOverlay.activeStep) ? state.hintOverlay.activeStep : 0;
    return setHintStep(cur + 1);
  }

  function useHint() {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked() || state.hints <= 0) return;
    const now = Date.now();
    if (now - lastHintTime < 350) return;
    lastHintTime = now;
    _applyHint(false);
  }

  function getHintPermanentCost(difficulty) {
    const diff = difficulty || (state ? state.difficulty : 'easy');
    const base = HINT_PERMANENT_COST[diff] || 50;
    const bought = state ? (state.hintsBought || 0) : 0;
    return base * Math.pow(2, bought);
  }

  function buyExtraHint() {
    if (!state || state.isFinished || state.isTutorial || _isMistakeLocked()) return false;
    if (checkComplete()) return false;
    const target = _findHintTarget();
    if (!target) return false;

    const cost = getHintPermanentCost(state.difficulty);
    const totalPermanent = Storage.getTotalPermanentScore();
    if (totalPermanent < cost) return false;

    const ok = Storage.deductPermanentScore(cost);
    if (!ok) return false;

    state.hintsBought = (state.hintsBought || 0) + 1;
    const applied = _applyHint(true, target);
    if (!applied) {
      state.hintsBought = Math.max(0, state.hintsBought - 1);
      return false;
    }
    return true;
  }

  /* ---- auto notes (fast notes) ---- */
  function fillAllCandidates() {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked() || typeof SudokuEngine === 'undefined') return;
    const validCands = _computeValidCandidatesList(_buildCleanBoard());
    for (let i = 0; i < 81; i++) {
      if (state.current[i] === 0) {
        const r = Math.floor(i / 9), c = i % 9;
        state.notes[`${r},${c}`] = validCands[i];
      }
    }
  }

  function toggleAutoNotes() {
    if (!state || state.isFinished || state.isPaused || _isMistakeLocked()) return null;

    const prevAutoNotesMode = Boolean(state.autoNotesMode);
    const notesMask = _encodeNotesSnapshot(state.notes);
    if (Array.isArray(state.undoStack)) {
      let batchCount = 0;
      for (let k = 0; k < state.undoStack.length; k++) {
        if (state.undoStack[k] && state.undoStack[k].type === 'notes_batch') {
          batchCount++;
        }
      }
      while (batchCount >= MAX_NOTES_BATCH_UNDO) {
        const oldestIdx = state.undoStack.findIndex(entry => entry && entry.type === 'notes_batch');
        if (oldestIdx < 0) break;
        state.undoStack.splice(oldestIdx, 1);
        batchCount--;
      }
    }
    pushUndo({
      type: 'notes_batch',
      prevAutoNotesMode,
      notesMask
    });

    state.autoNotesMode = !state.autoNotesMode;

    let capJustApplied = false;
    if (state.autoNotesMode) {
      if (!state.autoNotesUsed) {
        state.autoNotesUsed = true;
        capJustApplied = true;
      }
      fillAllCandidates();
    } else {
      // Clear all notes to keep screen clean
      state.notes = {};
    }

    save();
    if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
    if (onUpdate) onUpdate(state);

    return {
      mode: state.autoNotesMode,
      capJustApplied,
      speedCap: AUTO_NOTES_SPEED_CAP
    };
  }

  /* ---- mistake revival & scoring ---- */
  function getReviveCost() {
    if (!state) return 0;
    const base = REVIVE_BASE_COST[state.difficulty] || 50;
    const count = (state.reviveCount || 0) + 1;
    return base * count;
  }

  function canRevive() {
    if (!state) return false;
    return (state.rawScore ?? 0) >= getReviveCost();
  }

  function revive() {
    if (!state || state.isFinished || (state.mistakes || 0) < 3) return false;
    const cost = getReviveCost();
    if ((state.rawScore ?? 0) < cost) return false;

    state.rawScore = (Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)) - cost;
    _syncDisplayScore();
    state.revivePenalties = (state.revivePenalties || 0) + cost;
    state.reviveCount = (state.reviveCount || 0) + 1;
    state.mistakes = 2; // Reduced from 3/3 to 2/3!

    // Clear the error cell that caused the 3rd mistake and drop its undo entry
    if (state.undoStack && state.undoStack.length > 0) {
      const last = state.undoStack[state.undoStack.length - 1];
      if (last.type === 'value' && last.error) {
        const i = idx(last.row, last.col);
        if (!state.given[i]) {
          state.current[i] = 0;
          state.notes[`${last.row},${last.col}`] = (last.oldValue === 0 && Array.isArray(last.oldNotes))
            ? [...last.oldNotes]
            : [];
        }
        state.selectedCell = { row: last.row, col: last.col };
        state.undoStack.pop();
      }
    }

    state.isPaused = false;
    startTimer();
    save();
    if (onUpdate) onUpdate(state);
    return true;
  }

  function giveUpFromMistakes() {
    if (!state || state.isFinished) return;
    if (state.isTutorial) {
      state.isFinished = true;
      state.isPaused = false;
      stopTimer();
      _clearTransientTimers();
      _clearHintOverlayState();
      if (onUpdate) onUpdate(state);
      return;
    }
    state.isFinished = true;
    state.isPaused = false;
    stopTimer();
    _clearTransientTimers();
    _clearHintOverlayState();
    const breakdown = getScoreBreakdown(state);
    Storage.recordGameResult(state.difficulty, false, state.timer, state.mistakes, breakdown.finalScore);
    if (state.isDaily && state.dailyDateStr && typeof Storage.saveDailyResult === 'function') {
      Storage.saveDailyResult(state.dailyDateStr, {
        result: 'lose',
        score: breakdown.finalScore,
        time: state.timer,
        mistakes: state.mistakes,
        difficulty: state.difficulty
      });
    }
    Storage.clearGame();
    _notifyLossOrAbandon();
    if (onUpdate) onUpdate(state);
    if (onGameOver) onGameOver('total_mistakes_over', state, breakdown);
  }

  function modifyScore(delta) {
    if (!state || state.isFinished || !Number.isFinite(delta)) return;
    state.rawScore = (Number.isFinite(state.rawScore) ? state.rawScore : (state.score || 0)) + delta;
    _syncDisplayScore();
    save();
    if (onUpdate) onUpdate(state);
  }

  function pause() {
    if (!state || state.isFinished || state.isTutorial || state.isPaused || _isMistakeLocked()) return false;
    state.isPaused = true;
    save();
    if (onUpdate) onUpdate(state);
    return true;
  }

  function togglePause() {
    if (!state || state.isFinished || state.isTutorial || _isMistakeLocked()) return;
    state.isPaused = !state.isPaused;
    save();
    if (onUpdate) onUpdate(state);
  }

  function giveUp() {
    if (!state || state.isFinished) return;
    if (state.isTutorial) {
      state.isFinished = true;
      state.isPaused = false;
      stopTimer();
      _clearTransientTimers();
      _clearHintOverlayState();
      if (onUpdate) onUpdate(state);
      return;
    }
    state.isFinished = true;
    state.isPaused = false;
    stopTimer();
    _clearTransientTimers();
    _clearHintOverlayState();
    const breakdown = getScoreBreakdown(state);
    Storage.recordGameResult(state.difficulty, false, state.timer, state.mistakes, breakdown.finalScore);
    if (state.isDaily && state.dailyDateStr && typeof Storage.saveDailyResult === 'function') {
      Storage.saveDailyResult(state.dailyDateStr, {
        result: 'lose',
        score: breakdown.finalScore,
        time: state.timer,
        mistakes: state.mistakes,
        difficulty: state.difficulty
      });
    }
    Storage.clearGame();
    _notifyLossOrAbandon();
    if (onUpdate) onUpdate(state);
    if (onGameOver) onGameOver('give_up', state, breakdown);
  }

  function abandonSaved() {
    const hadActiveReal = state !== null && !state.isFinished && !state.isTutorial;
    const hadSaved = typeof Storage !== 'undefined' && typeof Storage.hasActiveGame === 'function' && Storage.hasActiveGame();
    if (state && state.isTutorial) {
      state = null;
    }
    if (hadActiveReal || hadSaved) {
      _notifyLossOrAbandon();
    }
    _clearTransientTimers();
    Storage.clearGame();
    state = null;
    stopTimer();
  }

  function destroy() {
    _clearTransientTimers();
    if (state && !state.isTutorial) {
      save();
    }
    stopTimer();
    state = null;
  }

  function getState() { return state; }
  function isActive() { return state !== null && !state.isFinished; }

  function setCallbacks(update, gameover, threeMistakes) {
    onUpdate = update;
    onGameOver = gameover;
    onThreeMistakes = threeMistakes;
  }

  return {
    start, startFromPuzzle, startTutorial, exitTutorial, resume, selectCell, moveSelection, placeNumber,
    undo, erase, toggleNotes, toggleAutoNotes, fillAllCandidates, toggleFastFill, selectFastFillDigit,
    useHint, buyExtraHint, getHintPermanentCost, clearHintOverlay,
    prevHintStep, nextHintStep, setHintStep,
    getReviveCost, canRevive, revive, giveUpFromMistakes, modifyScore,
    save, pause, togglePause, giveUp, abandonSaved, destroy,
    startTimer, stopTimer,
    getState, isActive, setCallbacks,
    getRemaining, formatTime,
    getStreakMultiplier, getTimeMultiplier, getScoreBreakdown,
    getHintPenalty, getWrongPenalty,
    FREE_HINTS_COUNT, HINT_PENALTIES, MISTAKE_PENALTIES, REVIVE_BASE_COST, HINT_PERMANENT_COST,
    TIME_MULTIPLIER_CONFIG, AUTO_NOTES_SPEED_CAP,
    DIFF_LABELS, SCORE_PER_CELL, PERFECT_BONUS, idx
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Game;
}

