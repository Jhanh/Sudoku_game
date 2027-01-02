/* =========================================================
   ui-board.js - Sudoku board rendering & interaction
   ========================================================= */
const UIBoard = (() => {
  const boardEl = () => document.getElementById('sudoku-board');
  const pauseEl = () => document.getElementById('pause-overlay');
  const TOUCH_CLICK_GUARD_MS = 450;
  let cells = [];
  let lastConflictId = 0;
  let prevIsPaused = null;
  let lastTouchTime = 0;
  let introTimer = null;

  function _clearIntroTimer() {
    if (introTimer) {
      clearTimeout(introTimer);
      introTimer = null;
    }
  }

  function _stampTouchEnd(e) {
    if (!e || e.pointerType !== 'touch' || e.isPrimary === false) return;
    lastTouchTime = Date.now();
  }

  function resetRenderCache() {
    prevIsPaused = null;
    for (let i = 0; i < cells.length; i++) {
      const rec = cells[i];
      if (!rec) continue;
      rec.prevClass = null;
      rec.prevVal = null;
      rec.prevMode = null;
      rec.prevNotesSig = null;
      rec.prevConflictId = null;
      rec.prevBorderKey = null;
      if (rec.prevNoteStates) rec.prevNoteStates.fill(-1);
    }
  }

  function _getTopology(state) {
    if (typeof SudokuEngine !== 'undefined' && typeof SudokuEngine.getTopology === 'function') {
      return SudokuEngine.getTopology(state && state.variantId ? state.variantId : 'classic');
    }
    return null;
  }

  function _getRegionBorderKey(r, c, topology) {
    const size = (topology && topology.size) || 9;
    const regionMap = topology && topology.regionMap;
    let right = false;
    let bottom = false;
    if (regionMap && typeof regionMap.length === 'number' && regionMap.length >= size * size) {
      const idx = r * size + c;
      const reg = regionMap[idx];
      right = c < size - 1 && regionMap[idx + 1] !== reg;
      bottom = r < size - 1 && regionMap[idx + size] !== reg;
    } else {
      // Safe fallback when SudokuEngine is unavailable
      right = (c === 2 || c === 5);
      bottom = (r === 2 || r === 5);
    }
    if (right && bottom) return ' box-right box-bottom';
    if (right) return ' box-right';
    if (bottom) return ' box-bottom';
    return '';
  }

  function init() {
    _clearIntroTimer();
    const board = boardEl();
    if (!board) return;
    board.innerHTML = '';
    cells = [];
    lastConflictId = 0;
    prevIsPaused = null;
    lastTouchTime = 0;

    const initState = (typeof Game !== 'undefined' && typeof Game.getState === 'function') ? Game.getState() : null;
    const topology = _getTopology(initState);

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        const borderKey = _getRegionBorderKey(r, c, topology);
        cell.className = 'cell' + borderKey;
        cell.dataset.row = r;
        cell.dataset.col = c;

        // Value
        const valSpan = document.createElement('span');
        valSpan.className = 'cell-value';
        cell.appendChild(valSpan);

        // Notes grid
        const notesDiv = document.createElement('div');
        notesDiv.className = 'cell-notes';
        const noteSpansArr = [];
        for (let n = 1; n <= 9; n++) {
          const noteSpan = document.createElement('span');
          noteSpan.className = 'note empty';
          noteSpan.dataset.note = n;
          notesDiv.appendChild(noteSpan);
          noteSpansArr.push(noteSpan);
        }
        cell.appendChild(notesDiv);

        const handleCellSelect = () => {
          const st = Game.getState();
          if (!st || st.isPaused || st.isFinished || (st.mistakes || 0) >= 3) return;
          Game.selectCell(r, c);
        };

        cell.addEventListener('pointerdown', (e) => {
          if (!e || e.pointerType !== 'touch' || e.isPrimary === false) return;
          lastTouchTime = Date.now();
          handleCellSelect();
        });
        cell.addEventListener('pointerup', _stampTouchEnd);
        cell.addEventListener('pointercancel', _stampTouchEnd);

        cell.addEventListener('click', (e) => {
          if (e && e.pointerType === 'touch') return;
          if (Date.now() - lastTouchTime < TOUCH_CLICK_GUARD_MS && (!e || e.pointerType !== 'mouse')) return;
          handleCellSelect();
        });

        board.appendChild(cell);
        cells.push({
          el: cell,
          valSpan,
          notesDiv,
          noteSpansArr,
          prevClass: null,
          prevVal: null,
          prevMode: null,
          prevNotesSig: null,
          prevConflictId: null,
          prevBorderKey: null,
          prevNoteStates: new Int8Array(9).fill(-1)
        });
      }
    }

    resetRenderCache();

    if (topology && topology.renderHooks && typeof topology.renderHooks === 'object' && typeof topology.renderHooks.onInit === 'function') {
      topology.renderHooks.onInit({ boardEl: board, cells, topology });
    }
  }

  function _resolveCellIndex(item) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < 81) return item;
    if (item && typeof item === 'object') {
      if (typeof item.index === 'number' && Number.isInteger(item.index) && item.index >= 0 && item.index < 81) {
        return item.index;
      }
      if (typeof item.row === 'number' && typeof item.col === 'number') {
        const idx = item.row * 9 + item.col;
        if (idx >= 0 && idx < 81) return idx;
      }
    }
    return -1;
  }

  function _addCellsToSet(list, targetSet) {
    if (!Array.isArray(list)) return;
    for (let i = 0; i < list.length; i++) {
      const idx = _resolveCellIndex(list[i]);
      if (idx >= 0) targetSet.add(idx);
    }
  }

  function _addDigitsToMap(cellList, digits, map) {
    if (!Array.isArray(cellList) || !Array.isArray(digits) || digits.length === 0) return;
    for (let i = 0; i < cellList.length; i++) {
      const idx = _resolveCellIndex(cellList[i]);
      if (idx < 0) continue;
      let set = map.get(idx);
      if (!set) {
        set = new Set();
        map.set(idx, set);
      }
      for (let j = 0; j < digits.length; j++) {
        const d = Number(digits[j]);
        if (d >= 1 && d <= 9) set.add(d);
      }
    }
  }

  function _extractColorGroups(cg, setA, setB) {
    if (!cg || typeof cg !== 'object') return;
    if (Array.isArray(cg)) {
      if (Array.isArray(cg[0])) _addCellsToSet(cg[0], setA);
      if (Array.isArray(cg[1])) _addCellsToSet(cg[1], setB);
      return;
    }
    _addCellsToSet(cg.a || cg.A || cg.colorA || cg.groupA, setA);
    _addCellsToSet(cg.b || cg.B || cg.colorB || cg.groupB, setB);
  }

  function _buildHintOverlayMaps(hintOverlay) {
    const maps = {
      targetIdx: -1,
      isFinalStep: true,
      primaryPattern: new Set(),
      secondaryPattern: new Set(),
      pivotCells: new Set(),
      colorA: new Set(),
      colorB: new Set(),
      eliminatedByCell: new Map(),
      patternDigitsByCell: new Map(),
      displayCandidates: null
    };
    if (!hintOverlay) return maps;

    maps.targetIdx = _resolveCellIndex(hintOverlay.targetCell);

    const addElimList = (list) => {
      if (!Array.isArray(list)) return;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (!item) continue;
        const idx = _resolveCellIndex(item);
        const digit = Number(item.digit ?? item.value);
        if (idx >= 0 && digit >= 1 && digit <= 9) {
          let set = maps.eliminatedByCell.get(idx);
          if (!set) {
            set = new Set();
            maps.eliminatedByCell.set(idx, set);
          }
          set.add(digit);
        }
      }
    };

    const steps = Array.isArray(hintOverlay.steps) ? hintOverlay.steps : [];
    if (steps.length > 0) {
      const rawStep = Number.isInteger(hintOverlay.activeStep) ? hintOverlay.activeStep : 0;
      const activeIdx = Math.max(0, Math.min(steps.length - 1, rawStep));
      const step = steps[activeIdx] || null;
      maps.isFinalStep = (activeIdx === steps.length - 1);

      if (step) {
        _addCellsToSet(step.patternCells, maps.primaryPattern);
        _addCellsToSet(step.pivotCells, maps.pivotCells);
        _extractColorGroups(step.colorGroups, maps.colorA, maps.colorB);
        _addDigitsToMap(step.patternCells, step.digits, maps.patternDigitsByCell);
        _addDigitsToMap(step.pivotCells, step.digits, maps.patternDigitsByCell);
        if (step.colorGroups) {
          _addDigitsToMap(step.colorGroups.a || step.colorGroups.A, step.digits, maps.patternDigitsByCell);
          _addDigitsToMap(step.colorGroups.b || step.colorGroups.B, step.digits, maps.patternDigitsByCell);
        }
        addElimList(step.eliminatedCandidates);
        maps.displayCandidates = (step.displayCandidates && typeof step.displayCandidates === 'object')
          ? step.displayCandidates
          : null;
      }
      return maps;
    }

    // Legacy fallback when steps[] is absent
    maps.isFinalStep = true;
    maps.displayCandidates = (hintOverlay.displayCandidates && typeof hintOverlay.displayCandidates === 'object')
      ? hintOverlay.displayCandidates
      : null;

    const layers = Array.isArray(hintOverlay.layers) ? hintOverlay.layers : [];
    if (layers.length > 0) {
      const primary = layers[0];
      if (primary) {
        _addCellsToSet(primary.patternCells, maps.primaryPattern);
        _addCellsToSet(primary.pivotCells, maps.pivotCells);
        _extractColorGroups(primary.colorGroups, maps.colorA, maps.colorB);
        _addDigitsToMap(primary.patternCells, primary.digits, maps.patternDigitsByCell);
        _addDigitsToMap(primary.pivotCells, primary.digits, maps.patternDigitsByCell);
      }
      for (let li = 1; li < layers.length; li++) {
        const layer = layers[li];
        if (!layer) continue;
        _addCellsToSet(layer.patternCells, maps.secondaryPattern);
        _addCellsToSet(layer.pivotCells, maps.pivotCells);
        _extractColorGroups(layer.colorGroups, maps.colorA, maps.colorB);
        _addDigitsToMap(layer.patternCells, layer.digits, maps.patternDigitsByCell);
        _addDigitsToMap(layer.pivotCells, layer.digits, maps.patternDigitsByCell);
      }
    } else {
      _addCellsToSet(hintOverlay.patternCells, maps.primaryPattern);
    }

    _addCellsToSet(hintOverlay.pivotCells, maps.pivotCells);
    _extractColorGroups(hintOverlay.colorGroups, maps.colorA, maps.colorB);

    addElimList(hintOverlay.eliminatedCandidates);
    for (let li = 0; li < layers.length; li++) {
      if (layers[li]) addElimList(layers[li].eliminatedCandidates);
    }

    return maps;
  }

  function render(state) {
    if (!state || cells.length !== 81) return;
    const { current, solution, given, notes, selectedCell, hintedCell } = state;
    const isPaused = !!(state.isPaused && !state.isFinished);
    const activeOverlay = (!isPaused && state.hintOverlay) ? _buildHintOverlayMaps(state.hintOverlay) : null;
    const topology = _getTopology(state);

    const curConflictId = (state.conflictCells && state.conflictId) ? state.conflictId : 0;
    const isNewConflict = Boolean(curConflictId && curConflictId !== lastConflictId);
    const conflictSet = (state.conflictCells && state.conflictCells.length > 0) ? new Set(state.conflictCells) : null;

    if ((prevIsPaused !== null && prevIsPaused !== isPaused) || isNewConflict) {
      resetRenderCache();
    }

    // Cache settings once per render call instead of inside the 81-cell loop
    const settings = (typeof Storage !== 'undefined' && Storage.getSettings) ? Storage.getSettings() : {};

    // Determine selected cell info
    let selRow = -1, selCol = -1, selIdx = -1, selNum = 0;
    if (selectedCell) {
      selRow = selectedCell.row;
      selCol = selectedCell.col;
      selIdx = selRow * 9 + selCol;
      selNum = current[selIdx];
    }

    const useEnginePeers = Boolean(topology && typeof SudokuEngine !== 'undefined' && typeof SudokuEngine.arePeers === 'function');
    const selectedPeerSet = (!useEnginePeers && topology && topology.peers && selIdx >= 0) ? topology.peers[selIdx] : null;
    const targetNum = (state.fastFillMode && state.fastFillDigit) ? state.fastFillDigit : selNum;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const i = r * 9 + c;
        const cellRec = cells[i];
        const { el: cell, valSpan, notesDiv, noteSpansArr, prevNoteStates } = cellRec;
        const val = current[i];
        const isGiven = given[i];
        const isCorrect = val === solution[i];
        const key = `${r},${c}`;
        const cellNotes = notes[key] || [];

        // Build target className string in memory before touching DOM
        const borderKey = _getRegionBorderKey(r, c, topology);
        let baseClass = 'cell' + borderKey;

        // Highlight logic (only when not paused and no Smart Hint overlay is active)
        if (!isPaused && !activeOverlay && (selIdx >= 0 || (state.fastFillMode && state.fastFillDigit))) {
          if (selIdx >= 0) {
            if (i === selIdx) {
              baseClass += ' selected';
            } else if (useEnginePeers) {
              if (SudokuEngine.arePeers(selIdx, i, topology)) {
                baseClass += ' highlighted';
              }
            } else if (selectedPeerSet) {
              if (selectedPeerSet.has(i)) {
                baseClass += ' highlighted';
              }
            } else {
              const inRow = r === selRow;
              const inCol = c === selCol;
              const inBox = Math.floor(r / 3) === Math.floor(selRow / 3) && Math.floor(c / 3) === Math.floor(selCol / 3);
              if (inRow || inCol || inBox) {
                baseClass += ' highlighted';
              }
            }
          }

          // Same number highlight (uses fast-fill digit if active, else selected cell's number)
          if (settings.highlightSame !== false && targetNum !== 0 && val === targetNum && i !== selIdx) {
            baseClass += ' same-number';
          }
        }

        // Given vs user
        if (isGiven) {
          baseClass += ' given';
        } else if (val !== 0) {
          baseClass += ' user';
          if (!isCorrect && settings.highlightMistakes !== false) baseClass += ' error';
        }

        // Hint flash
        if (hintedCell && hintedCell.row === r && hintedCell.col === c) {
          baseClass += ' hint-flash';
        }

        // Smart Hint Type 2 overlay classes (single active step; cleared automatically when overlay is null or paused)
        let elimSet = null;
        let patDigitSet = null;
        let displayUnion = null;
        if (activeOverlay) {
          const isTarget = (i === activeOverlay.targetIdx);
          const inPrimary = activeOverlay.primaryPattern.has(i);
          const inSecondary = activeOverlay.secondaryPattern.has(i);
          const inPivot = activeOverlay.pivotCells.has(i);
          const inColorA = activeOverlay.colorA.has(i);
          const inColorB = activeOverlay.colorB.has(i);

          elimSet = activeOverlay.eliminatedByCell.get(i) || null;
          patDigitSet = activeOverlay.patternDigitsByCell.get(i) || null;

          if (isTarget) {
            baseClass += activeOverlay.isFinalStep ? ' hint-target hint-target-final' : ' hint-target';
          }
          if (inPrimary) {
            baseClass += ' hint-pattern';
          } else if (inSecondary) {
            baseClass += ' hint-pattern-secondary';
          }
          if (inPivot) {
            baseClass += ' hint-pivot';
          }
          if (inColorA) {
            baseClass += ' hint-color-a';
          } else if (inColorB) {
            baseClass += ' hint-color-b';
          }

          const hasElim = Boolean(elimSet && elimSet.size > 0);
          if (!isTarget && !inPrimary && !inSecondary && !inPivot && !inColorA && !inColorB && !hasElim) {
            baseClass += ' hint-dimmed';
          }

          const overlayCands = (activeOverlay.displayCandidates && Array.isArray(activeOverlay.displayCandidates[i]))
            ? activeOverlay.displayCandidates[i]
            : null;
          if (val === 0 && (overlayCands || elimSet)) {
            displayUnion = new Set(cellNotes);
            if (overlayCands) {
              for (let oi = 0; oi < overlayCands.length; oi++) {
                const od = Number(overlayCands[oi]);
                if (od >= 1 && od <= 9) displayUnion.add(od);
              }
            }
            if (elimSet) {
              elimSet.forEach(d => displayUnion.add(d));
            }
          }
        }

        // Conflict flash (manual note collision with existing placed numbers)
        const isConflictCell = Boolean(conflictSet && conflictSet.has(i));
        const nextClass = isConflictCell ? (baseClass + ' conflict-flash') : baseClass;
        const cellConflictId = isConflictCell ? curConflictId : 0;

        if (isConflictCell && isNewConflict) {
          cell.className = baseClass;
          void cell.offsetWidth;
          cell.className = nextClass;
          cellRec.prevClass = nextClass;
          cellRec.prevBorderKey = borderKey;
          cellRec.prevConflictId = cellConflictId;
        } else if (
          cellRec.prevClass !== nextClass ||
          cellRec.prevBorderKey !== borderKey ||
          cellRec.prevConflictId !== cellConflictId
        ) {
          cell.className = nextClass;
          cellRec.prevClass = nextClass;
          cellRec.prevBorderKey = borderKey;
          cellRec.prevConflictId = cellConflictId;
        }

        // Render value or notes using per-cell diffing (never mutates state.notes)
        if (isPaused) {
          if (cellRec.prevMode !== 'paused' || valSpan.textContent !== '') {
            valSpan.textContent = '';
            valSpan.style.display = '';
            notesDiv.style.display = 'none';
            cellRec.prevMode = 'paused';
            cellRec.prevVal = '';
            cellRec.prevNotesSig = '';
          }
        } else if (val !== 0) {
          if (cellRec.prevMode !== 'value') {
            valSpan.textContent = String(val);
            valSpan.style.display = '';
            notesDiv.style.display = 'none';
            cellRec.prevMode = 'value';
            cellRec.prevVal = val;
            cellRec.prevNotesSig = '';
          } else if (cellRec.prevVal !== val) {
            valSpan.textContent = String(val);
            cellRec.prevVal = val;
          }
        } else if (cellNotes.length > 0 || (displayUnion && displayUnion.size > 0)) {
          let presentMask = 0;
          if (displayUnion) {
            displayUnion.forEach(d => {
              if (d >= 1 && d <= 9) presentMask |= (1 << d);
            });
          } else {
            for (let k = 0; k < cellNotes.length; k++) {
              const d = cellNotes[k];
              if (d >= 1 && d <= 9) presentMask |= (1 << d);
            }
          }

          const hlMask = (!activeOverlay && targetNum && (presentMask & (1 << targetNum)))
            ? (1 << targetNum)
            : 0;

          let elimMask = 0;
          if (elimSet) {
            elimSet.forEach(d => {
              if (d >= 1 && d <= 9 && (presentMask & (1 << d))) elimMask |= (1 << d);
            });
          }

          let patMask = 0;
          if (patDigitSet) {
            patDigitSet.forEach(d => {
              if (d >= 1 && d <= 9 && (presentMask & (1 << d)) && !(elimMask & (1 << d))) {
                patMask |= (1 << d);
              }
            });
          }

          const notesSig = `${presentMask}|${hlMask}|${elimMask}|${patMask}`;
          if (cellRec.prevMode !== 'notes') {
            valSpan.style.display = 'none';
            notesDiv.style.display = '';
            cellRec.prevMode = 'notes';
            cellRec.prevVal = 0;
          }

          if (cellRec.prevNotesSig !== notesSig) {
            for (let ni = 0; ni < 9; ni++) {
              const n = ni + 1;
              const bit = 1 << n;
              let stCode = 0;
              if (presentMask & bit) {
                stCode = 1;
                if (hlMask & bit) stCode |= 2;
                if (elimMask & bit) stCode |= 4;
                else if (patMask & bit) stCode |= 8;
              }
              if (prevNoteStates[ni] !== stCode) {
                const ns = noteSpansArr[ni];
                if (stCode === 0) {
                  ns.textContent = '';
                  ns.className = 'note empty';
                } else {
                  ns.textContent = String(n);
                  let nCls = 'note';
                  if (stCode & 2) nCls += ' note-highlighted';
                  if (stCode & 4) nCls += ' note-eliminated';
                  else if (stCode & 8) nCls += ' note-pattern';
                  ns.className = nCls;
                }
                prevNoteStates[ni] = stCode;
              }
            }
            cellRec.prevNotesSig = notesSig;
          }
        } else if (cellRec.prevMode !== 'empty') {
          valSpan.textContent = '';
          valSpan.style.display = '';
          notesDiv.style.display = 'none';
          cellRec.prevMode = 'empty';
          cellRec.prevVal = 0;
          cellRec.prevNotesSig = '';
        }
      }
    }

    prevIsPaused = isPaused;
    if (curConflictId) {
      lastConflictId = curConflictId;
    } else if (!state.conflictCells) {
      lastConflictId = 0;
    }

    // Pause overlay (never remain shown once the match has finished)
    const po = pauseEl();
    if (po) {
      if (isPaused && !state.isFinished) po.classList.remove('hidden');
      else po.classList.add('hidden');
    }

    // Invoke topology-specific renderHooks if provided (Phase 4 extension point)
    if (topology && topology.renderHooks) {
      const hookCtx = { boardEl: boardEl(), cells, state, topology, isPaused };
      if (typeof topology.renderHooks === 'function') {
        topology.renderHooks(hookCtx);
      } else if (typeof topology.renderHooks === 'object') {
        if (typeof topology.renderHooks.afterRender === 'function') {
          topology.renderHooks.afterRender(hookCtx);
        } else if (typeof topology.renderHooks.render === 'function') {
          topology.renderHooks.render(hookCtx);
        }
      }
    }
  }

  function destroy() {
    _clearIntroTimer();
    const board = boardEl();
    if (board) board.innerHTML = '';
    cells = [];
    lastConflictId = 0;
    prevIsPaused = null;
    lastTouchTime = 0;
  }

  /* ---- intro wave animation (circular ripple on digits only) ---- */
  function playIntroAnimation(state, onComplete) {
    _clearIntroTimer();
    resetRenderCache();
    if (!state || !state.given) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const CENTER_R = 4;
    const CENTER_C = 4;
    const animatedElements = [];

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const i = r * 9 + c;
        if (state.given[i] && cells[i]) {
          const { valSpan } = cells[i];
          // Euclidean distance creates a smooth circular ripple outward from center
          const dist = Math.hypot(r - CENTER_R, c - CENTER_C);
          const delay = Math.round(dist * 85);

          valSpan.style.animationDelay = `${delay}ms`;
          valSpan.classList.add('reveal-anim');
          animatedElements.push(valSpan);
        }
      }
    }

    introTimer = setTimeout(() => {
      introTimer = null;
      animatedElements.forEach(valSpan => {
        valSpan.classList.remove('reveal-anim');
        valSpan.style.animationDelay = '';
      });
      if (typeof onComplete === 'function') onComplete();
    }, 950);
  }

  // Keep diff cache clean around print-from-pause transitions
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('beforeprint', resetRenderCache);
    window.addEventListener('afterprint', resetRenderCache);
    if (typeof window.matchMedia === 'function') {
      try {
        const printMql = window.matchMedia('print');
        if (printMql && typeof printMql.addEventListener === 'function') {
          printMql.addEventListener('change', resetRenderCache);
        }
      } catch (_) {}
    }
  }

  return { init, render, resetRenderCache, playIntroAnimation, destroy };
})();

