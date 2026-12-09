/* =========================================================
   sudoku-engine.js - Puzzle generator & logical grader
   Guarantees unique solution, international givens standards,
   and human-solving logical grading:
   - Easy: Solvable purely by Naked & Hidden Singles (givens ~38-45)
   - Medium: Solvable with Singles + Pointing/Box-Line & Naked Pairs (givens ~30-35)
   - Hard: Requires advanced subsets/intersections/deep deduction (givens ~24-28)
   ========================================================= */
const SudokuEngine = (() => {

  /* ---------- precomputed topology (units & peers) ---------- */
  const UNITS = [];
  const PEERS = new Array(81).fill(0).map(() => new Set());

  // 9 rows (units 0..8)
  for (let r = 0; r < 9; r++) {
    const row = [];
    for (let c = 0; c < 9; c++) row.push(r * 9 + c);
    UNITS.push(row);
  }
  // 9 columns (units 9..17)
  for (let c = 0; c < 9; c++) {
    const col = [];
    for (let r = 0; r < 9; r++) col.push(r * 9 + c);
    UNITS.push(col);
  }
  // 9 3x3 boxes (units 18..26)
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          box.push((br * 3 + r) * 9 + (bc * 3 + c));
        }
      }
      UNITS.push(box);
    }
  }

  // Precompute 20 peers for each of the 81 cells
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9;
    const br = Math.floor(r / 3), bc = Math.floor(c / 3);
    for (let col = 0; col < 9; col++) if (col !== c) PEERS[i].add(r * 9 + col);
    for (let row = 0; row < 9; row++) if (row !== r) PEERS[i].add(row * 9 + c);
    for (let ro = 0; ro < 3; ro++) {
      for (let co = 0; co < 3; co++) {
        const idx = (br * 3 + ro) * 9 + (bc * 3 + co);
        if (idx !== i) PEERS[i].add(idx);
      }
    }
  }
  const PEERS_ARR = PEERS.map(s => Array.from(s));

  // Precomputed cell coordinates & 10-bit popcount table for fast solver loops
  const ROW_OF = new Uint8Array(81);
  const COL_OF = new Uint8Array(81);
  const BOX_OF = new Uint8Array(81);
  for (let i = 0; i < 81; i++) {
    const r = (i / 9) | 0;
    const c = i - r * 9;
    ROW_OF[i] = r;
    COL_OF[i] = c;
    BOX_OF[i] = ((r / 3) | 0) * 3 + ((c / 3) | 0);
  }

  const POPCOUNT = new Uint8Array(1024);
  for (let m = 1; m < 1024; m++) {
    POPCOUNT[m] = POPCOUNT[m >> 1] + (m & 1);
  }

  /* ---------- utility ---------- */
  function popcount(n) {
    return POPCOUNT[n & 0x3FF];
  }

  function getSingleDigit(mask) {
    for (let d = 1; d <= 9; d++) {
      if (mask === (1 << d)) return d;
    }
    return 0;
  }

  /* ---------- validation (bitmask) ---------- */
  function isValidPlacement(board, row, col, num) {
    for (let c = 0; c < 9; c++)
      if (board[row * 9 + c] === num) return false;
    for (let r = 0; r < 9; r++)
      if (board[r * 9 + col] === num) return false;
    const br = Math.floor(row / 3) * 3, bc = Math.floor(col / 3) * 3;
    for (let r = br; r < br + 3; r++)
      for (let c = bc; c < bc + 3; c++)
        if (board[r * 9 + c] === num) return false;
    return true;
  }

  /* ---------- count solutions (bitmask + MRV heuristic) ---------- */
  function countSolutions(board, limit) {
    const maxLimit = limit > 0 ? limit : 2;
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);
    const empties = new Uint8Array(81);
    let emptyLen = 0;

    for (let i = 0; i < 81; i++) {
      const v = board[i];
      if (v) {
        const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
        const bit = 1 << v;
        if ((rows[r] & bit) || (cols[c] & bit) || (boxes[b] & bit)) {
          return 0;
        }
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      } else {
        empties[emptyLen++] = i;
      }
    }

    let count = 0;

    function solve(k) {
      if (count >= maxLimit) return;
      if (k === emptyLen) { count++; return; }

      // Minimum Remaining Values (MRV): pick empty cell with fewest valid candidates
      let bestIdx = k;
      let bestMask = 0;
      let minCands = 10;

      for (let j = k; j < emptyLen; j++) {
        const pos = empties[j];
        const mask = (~(rows[ROW_OF[pos]] | cols[COL_OF[pos]] | boxes[BOX_OF[pos]])) & 0x3FE;
        if (mask === 0) return;
        const cands = POPCOUNT[mask];
        if (cands < minCands) {
          minCands = cands;
          bestIdx = j;
          bestMask = mask;
          if (cands === 1) break;
        }
      }

      const pos = empties[bestIdx];
      empties[bestIdx] = empties[k];
      empties[k] = pos;

      const r = ROW_OF[pos], c = COL_OF[pos], b = BOX_OF[pos];
      let avail = bestMask;

      while (avail) {
        const bit = avail & -avail;
        avail ^= bit;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        solve(k + 1);
        rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
        if (count >= maxLimit) break;
      }

      empties[k] = empties[bestIdx];
      empties[bestIdx] = pos;
    }

    solve(0);
    return count;
  }

  /* Fast check: given puzzle with pos cleared (known solution has backup at pos),
     returns true iff NO alternative solution exists with a digit != backup at pos. */
  function _isRemovalUnique(puzzle, pos, backup) {
    const r0 = ROW_OF[pos], c0 = COL_OF[pos], b0 = BOX_OF[pos];
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);
    const empties = new Uint8Array(81);
    let emptyLen = 0;

    for (let i = 0; i < 81; i++) {
      const v = puzzle[i];
      if (v) {
        const bit = 1 << v;
        rows[ROW_OF[i]] |= bit;
        cols[COL_OF[i]] |= bit;
        boxes[BOX_OF[i]] |= bit;
      } else if (i !== pos) {
        empties[emptyLen++] = i;
      }
    }

    // Try every valid digit OTHER than backup at pos; if none is satisfiable, unique!
    let altMask = (~(rows[r0] | cols[c0] | boxes[b0])) & 0x3FE & ~(1 << backup);
    if (altMask === 0) return true; // Naked single: immediately unique

    function hasAny(k) {
      if (k === emptyLen) return true;
      let bestIdx = k;
      let bestMask = 0;
      let minCands = 10;
      for (let j = k; j < emptyLen; j++) {
        const p = empties[j];
        const mask = (~(rows[ROW_OF[p]] | cols[COL_OF[p]] | boxes[BOX_OF[p]])) & 0x3FE;
        if (mask === 0) return false;
        const cands = POPCOUNT[mask];
        if (cands < minCands) {
          minCands = cands;
          bestIdx = j;
          bestMask = mask;
          if (cands === 1) break;
        }
      }
      const p = empties[bestIdx];
      empties[bestIdx] = empties[k];
      empties[k] = p;

      const r = ROW_OF[p], c = COL_OF[p], b = BOX_OF[p];
      let avail = bestMask;
      let found = false;
      while (avail) {
        const bit = avail & -avail;
        avail ^= bit;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        if (hasAny(k + 1)) {
          rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
          found = true;
          break;
        }
        rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
      }

      empties[k] = empties[bestIdx];
      empties[bestIdx] = p;
      return found;
    }

    while (altMask) {
      const bit = altMask & -altMask;
      altMask ^= bit;
      rows[r0] |= bit; cols[c0] |= bit; boxes[b0] |= bit;
      const dup = hasAny(0);
      rows[r0] &= ~bit; cols[c0] &= ~bit; boxes[b0] &= ~bit;
      if (dup) return false;
    }
    return true;
  }

  /* ---------- human-style logical solver & grader ----------
     Grades difficulty strictly based on the techniques required:
     - Level 1: Solved purely by Naked Singles & Hidden Singles (Easy)
     - Level 2: Requires Pointing Pairs / Box-Line Reduction and/or Naked Pairs (Medium)
     - Level 3: Requires Hidden Pairs, Triples, X-Wing, or deep subset analysis (Hard)
  ------------------------------------------------------------ */
  function solveLogical(puzzle) {
    const board = [...puzzle];
    const candidates = new Uint16Array(81);
    const ALL = 0x3FE; // bits 1..9

    for (let i = 0; i < 81; i++) {
      candidates[i] = (board[i] === 0) ? ALL : 0;
    }

    // Prune candidates from initial clues
    for (let i = 0; i < 81; i++) {
      if (board[i] !== 0) {
        const bit = ~(1 << board[i]);
        for (const p of PEERS_ARR[i]) {
          candidates[p] &= bit;
        }
      }
    }

    let highestLevel = 1;
    let emptyCount = board.filter(v => v === 0).length;

    while (emptyCount > 0) {
      let progressed = false;

      // Technique 1.1: Naked Singles (cell has only 1 possible candidate)
      for (let i = 0; i < 81; i++) {
        if (board[i] === 0 && popcount(candidates[i]) === 1) {
          const d = getSingleDigit(candidates[i]);
          board[i] = d;
          candidates[i] = 0;
          const bit = ~(1 << d);
          for (const p of PEERS_ARR[i]) candidates[p] &= bit;
          emptyCount--;
          progressed = true;
        }
      }
      if (progressed) continue;

      // Technique 1.2: Hidden Singles (digit appears only once in row, col, or box)
      for (const u of UNITS) {
        for (let d = 1; d <= 9; d++) {
          const mask = 1 << d;
          let count = 0;
          let target = -1;
          for (const idx of u) {
            if (board[idx] === 0 && (candidates[idx] & mask)) {
              count++;
              target = idx;
              if (count > 1) break;
            }
          }
          if (count === 1) {
            board[target] = d;
            candidates[target] = 0;
            const bit = ~mask;
            for (const p of PEERS_ARR[target]) candidates[p] &= bit;
            emptyCount--;
            progressed = true;
            break;
          }
        }
        if (progressed) break;
      }
      if (progressed) continue;

      // Technique 2.1a: Pointing Pairs / Triples (Box -> Line intersection)
      let interProgress = false;
      for (let b = 0; b < 9; b++) {
        const box = UNITS[18 + b];
        const boxStartR = Math.floor(b / 3) * 3;
        const boxStartC = (b % 3) * 3;
        for (let d = 1; d <= 9; d++) {
          const mask = 1 << d;
          let count = 0;
          let firstR = -1;
          let firstC = -1;
          let sameR = true;
          let sameC = true;
          for (let k = 0; k < 9; k++) {
            const ci = box[k];
            if (board[ci] === 0 && (candidates[ci] & mask)) {
              count++;
              const r = Math.floor(ci / 9);
              const c = ci % 9;
              if (firstR === -1) {
                firstR = r;
                firstC = c;
              } else {
                if (r !== firstR) sameR = false;
                if (c !== firstC) sameC = false;
                if (!sameR && !sameC) break;
              }
            }
          }
          if (count >= 2 && count <= 3) {
            const bit = ~mask;
            if (sameR) {
              for (let c = 0; c < 9; c++) {
                if (c >= boxStartC && c < boxStartC + 3) continue;
                const ci = firstR * 9 + c;
                if (board[ci] === 0 && (candidates[ci] & mask)) {
                  candidates[ci] &= bit;
                  interProgress = true;
                }
              }
            }
            if (sameC) {
              for (let r = 0; r < 9; r++) {
                if (r >= boxStartR && r < boxStartR + 3) continue;
                const ci = r * 9 + firstC;
                if (board[ci] === 0 && (candidates[ci] & mask)) {
                  candidates[ci] &= bit;
                  interProgress = true;
                }
              }
            }
          }
        }
      }

      // Technique 2.1b: Box-Line Reduction / Claiming (Line -> Box intersection)
      for (let r = 0; r < 9; r++) {
        const bRow = Math.floor(r / 3);
        const boxStartR = bRow * 3;
        for (let d = 1; d <= 9; d++) {
          const mask = 1 << d;
          let count = 0;
          let firstBoxCol = -1;
          let sameBox = true;
          for (let c = 0; c < 9; c++) {
            const ci = r * 9 + c;
            if (board[ci] === 0 && (candidates[ci] & mask)) {
              count++;
              const bCol = Math.floor(c / 3);
              if (firstBoxCol === -1) {
                firstBoxCol = bCol;
              } else if (bCol !== firstBoxCol) {
                sameBox = false;
                break;
              }
            }
          }
          if (sameBox && count >= 2 && count <= 3) {
            const bit = ~mask;
            const boxStartC = firstBoxCol * 3;
            for (let rr = boxStartR; rr < boxStartR + 3; rr++) {
              if (rr === r) continue;
              for (let cc = boxStartC; cc < boxStartC + 3; cc++) {
                const bi = rr * 9 + cc;
                if (board[bi] === 0 && (candidates[bi] & mask)) {
                  candidates[bi] &= bit;
                  interProgress = true;
                }
              }
            }
          }
        }
      }

      for (let c = 0; c < 9; c++) {
        const bCol = Math.floor(c / 3);
        const boxStartC = bCol * 3;
        for (let d = 1; d <= 9; d++) {
          const mask = 1 << d;
          let count = 0;
          let firstBoxRow = -1;
          let sameBox = true;
          for (let r = 0; r < 9; r++) {
            const ci = r * 9 + c;
            if (board[ci] === 0 && (candidates[ci] & mask)) {
              count++;
              const bRow = Math.floor(r / 3);
              if (firstBoxRow === -1) {
                firstBoxRow = bRow;
              } else if (bRow !== firstBoxRow) {
                sameBox = false;
                break;
              }
            }
          }
          if (sameBox && count >= 2 && count <= 3) {
            const bit = ~mask;
            const boxStartR = firstBoxRow * 3;
            for (let rr = boxStartR; rr < boxStartR + 3; rr++) {
              for (let cc = boxStartC; cc < boxStartC + 3; cc++) {
                if (cc === c) continue;
                const bi = rr * 9 + cc;
                if (board[bi] === 0 && (candidates[bi] & mask)) {
                  candidates[bi] &= bit;
                  interProgress = true;
                }
              }
            }
          }
        }
      }

      if (interProgress) {
        if (highestLevel < 2) highestLevel = 2;
        continue;
      }

      // Technique 2.2: Naked Pairs
      let pairProgress = false;
      for (const u of UNITS) {
        const open = u.filter(idx => board[idx] === 0 && popcount(candidates[idx]) === 2);
        for (let i = 0; i < open.length; i++) {
          for (let j = i + 1; j < open.length; j++) {
            if (candidates[open[i]] === candidates[open[j]]) {
              const pairMask = candidates[open[i]];
              const bit = ~pairMask;
              for (const idx of u) {
                if (idx !== open[i] && idx !== open[j] && board[idx] === 0 && (candidates[idx] & pairMask)) {
                  candidates[idx] &= bit;
                  pairProgress = true;
                }
              }
            }
          }
        }
      }
      if (pairProgress) {
        if (highestLevel < 2) highestLevel = 2;
        continue;
      }

      // If singles, intersections, and pairs cannot advance the board,
      // the puzzle requires Level 3 (Hard) techniques or higher
      highestLevel = 3;
      break;
    }

    const solved = emptyCount === 0;
    const grade = solved ? (highestLevel === 1 ? 'easy' : (highestLevel === 2 ? 'medium' : 'hard')) : 'hard';
    return { solved, grade, highestLevel };
  }

  /* ---------- shared puzzle generator with pluggable RNG ---------- */
  const GIVENS_RANGES = {
    easy:   [38, 45],
    medium: [30, 35],
    hard:   [24, 28]
  };

  function _fillBoardWithRng(board, rngFunc) {
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);

    // Fill the 3 independent diagonal 3x3 boxes directly
    for (let d = 0; d < 3; d++) {
      const nums = shuffleWith([1, 2, 3, 4, 5, 6, 7, 8, 9], rngFunc);
      let k = 0;
      for (let r = d * 3; r < d * 3 + 3; r++) {
        for (let c = d * 3; c < d * 3 + 3; c++) {
          const n = nums[k++];
          const i = r * 9 + c;
          const bit = 1 << n;
          board[i] = n;
          rows[r] |= bit;
          cols[c] |= bit;
          boxes[BOX_OF[i]] |= bit;
        }
      }
    }

    const empties = [];
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0) empties.push(i);
    }

    function fill(k) {
      if (k === empties.length) return true;
      const pos = empties[k];
      const r = ROW_OF[pos], c = COL_OF[pos], b = BOX_OF[pos];
      const used = rows[r] | cols[c] | boxes[b];
      const cands = [];
      for (let n = 1; n <= 9; n++) {
        if (!(used & (1 << n))) cands.push(n);
      }
      shuffleWith(cands, rngFunc);
      for (let j = 0; j < cands.length; j++) {
        const n = cands[j];
        const bit = 1 << n;
        board[pos] = n;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        if (fill(k + 1)) return true;
        board[pos] = 0;
        rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
      }
      return false;
    }

    return fill(0);
  }

  function _isBetterCandidate(diff, next, best, maxG) {
    if (!best) return true;
    const nextInRange = next.actualGivens <= maxG;
    const bestInRange = best.actualGivens <= maxG;
    if (nextInRange !== bestInRange) return nextInRange;

    if (diff === 'hard') {
      if (next.logic.highestLevel !== best.logic.highestLevel) {
        return next.logic.highestLevel > best.logic.highestLevel;
      }
      return next.actualGivens < best.actualGivens;
    }
    if (diff === 'medium') {
      const nextScore = (next.logic.solved && next.logic.highestLevel === 2) ? 3
        : (next.logic.solved && next.logic.highestLevel === 1) ? 2 : 1;
      const bestScore = (best.logic.solved && best.logic.highestLevel === 2) ? 3
        : (best.logic.solved && best.logic.highestLevel === 1) ? 2 : 1;
      if (nextScore !== bestScore) return nextScore > bestScore;
      return next.actualGivens < best.actualGivens;
    }
    // easy: prefer solved Level 1
    const nextEasy = (next.logic.solved && next.logic.highestLevel === 1) ? 1 : 0;
    const bestEasy = (best.logic.solved && best.logic.highestLevel === 1) ? 1 : 0;
    if (nextEasy !== bestEasy) return nextEasy > bestEasy;
    return next.actualGivens > best.actualGivens;
  }

  function _generateWithRng(difficulty, rngFunc) {
    const diff = GIVENS_RANGES[difficulty] ? difficulty : 'medium';
    const [minG, maxG] = GIVENS_RANGES[diff];
    const maxAttempts = diff === 'hard' ? 28 : 24;
    const maxRemove = 81 - minG;
    let bestCandidate = null;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const targetGivens = minG + Math.floor(rngFunc() * (maxG - minG + 1));
      const targetRemove = 81 - targetGivens;

      const solution = new Array(81).fill(0);
      _fillBoardWithRng(solution, rngFunc);

      const puzzle = [...solution];
      const positions = shuffleWith([...Array(81).keys()], rngFunc);
      let removed = 0;
      let posCursor = 0;

      for (; posCursor < 81; posCursor++) {
        if (removed >= targetRemove) break;
        const pos = positions[posCursor];
        const backup = puzzle[pos];
        puzzle[pos] = 0;

        // Uniqueness check: must have strictly 1 solution
        if (_isRemovalUnique(puzzle, pos, backup)) {
          removed++;
        } else {
          puzzle[pos] = backup;
        }
      }

      let actualGivens = 81 - removed;
      let logic = solveLogical(puzzle);

      // For hard puzzles within <= maxG that have not yet reached Level 3, continue digging down to minG
      if (diff === 'hard' && logic.highestLevel < 3 && removed < maxRemove) {
        for (; posCursor < 81 && removed < maxRemove; posCursor++) {
          const pos = positions[posCursor];
          const backup = puzzle[pos];
          puzzle[pos] = 0;
          if (_isRemovalUnique(puzzle, pos, backup)) {
            removed++;
            actualGivens = 81 - removed;
            if (actualGivens <= maxG) {
              logic = solveLogical(puzzle);
              if (logic.highestLevel >= 3) break;
            }
          } else {
            puzzle[pos] = backup;
          }
        }
      }

      if (diff === 'easy') {
        if (logic.solved && logic.highestLevel === 1 && actualGivens <= maxG) {
          return { puzzle, solution };
        }
      } else if (diff === 'medium') {
        if (logic.solved && actualGivens <= maxG && (logic.highestLevel === 2 || (attempt >= 5 && actualGivens <= 33))) {
          return { puzzle, solution };
        }
      } else {
        // Hard enforces Level 3 deduction and <= maxG (28) givens
        if (actualGivens <= maxG && logic.highestLevel >= 3) {
          return { puzzle, solution };
        }
      }

      const cand = { puzzle, solution, actualGivens, logic };
      if (_isBetterCandidate(diff, cand, bestCandidate, maxG)) {
        bestCandidate = cand;
      }
    }

    if (bestCandidate) {
      return { puzzle: bestCandidate.puzzle, solution: bestCandidate.solution };
    }

    // Defensive fallback guaranteeing valid unique puzzle under any circumstance
    const solution = new Array(81).fill(0);
    _fillBoardWithRng(solution, rngFunc);
    const puzzle = [...solution];
    const positions = shuffleWith([...Array(81).keys()], rngFunc);
    let removed = 0;
    for (const pos of positions) {
      if (removed >= 81 - maxG) break;
      const backup = puzzle[pos];
      puzzle[pos] = 0;
      if (_isRemovalUnique(puzzle, pos, backup)) removed++;
      else puzzle[pos] = backup;
    }
    return { puzzle, solution };
  }

  /* ---------- generate puzzle ---------- */
  function generate(difficulty) {
    return _generateWithRng(difficulty, Math.random);
  }

  /* ---------- seeded PRNG (Mulberry32) for deterministic daily puzzles ---------- */
  function _seededRng(seed) {
    let s = (seed >>> 0) || 1;
    return function() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function _hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return hash >>> 0;
  }

  function shuffleWith(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /**
   * Determine daily puzzle difficulty deterministically by date string.
   * Ratio: Easy 30%, Medium 50%, Hard 20%.
   * @param {string} dateStr - Format YYYY-MM-DD
   * @returns {'easy'|'medium'|'hard'}
   */
  function getDailyDifficulty(dateStr) {
    const hash = _hashString('daily_diff_' + dateStr);
    const val = hash % 100;
    if (val < 30) return 'easy';       // 30%
    if (val < 80) return 'medium';     // 50%
    return 'hard';                     // 20%
  }

  /**
   * Deterministically generate a unique Sudoku puzzle from date seed.
   * @param {string} dateStr - Format YYYY-MM-DD
   * @param {'easy'|'medium'|'hard'} [difficulty]
   * @returns {{ puzzle: number[], solution: number[], difficulty: string }}
   */
  function generateFromSeed(dateStr, difficulty) {
    const diff = difficulty || getDailyDifficulty(dateStr);
    const seed = _hashString('daily_puzzle_' + dateStr + '_' + diff);
    const rng = _seededRng(seed);
    const { puzzle, solution } = _generateWithRng(diff, rng);
    return { puzzle, solution, difficulty: diff };
  }

  /* ---------- private helper: build bitmask state from current board ---------- */
  function _buildBitmasks(current) {
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);

    for (let i = 0; i < 81; i++) {
      const val = current[i];
      if (val > 0) {
        const r = Math.floor(i / 9), c = i % 9;
        const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
        const bit = 1 << val;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[b] |= bit;
      }
    }
    return { rows, cols, boxes };
  }

  /* ---------- get all valid candidates for empty cells ---------- */
  function getAllValidCandidates(current) {
    const result = new Array(81).fill(null).map(() => []);
    const { rows, cols, boxes } = _buildBitmasks(current);

    for (let i = 0; i < 81; i++) {
      if (current[i] === 0) {
        const r = Math.floor(i / 9), c = i % 9;
        const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
        const used = rows[r] | cols[c] | boxes[b];
        const cands = [];
        for (let d = 1; d <= 9; d++) {
          if (!(used & (1 << d))) {
            cands.push(d);
          }
        }
        result[i] = cands;
      }
    }
    return result;
  }

  /* ---------- smart hint with human logical explanation ---------- */
  function getSmartHint(current, solution) {
    if (
      !Array.isArray(current) || current.length !== 81 ||
      !Array.isArray(solution) || solution.length !== 81
    ) {
      return null;
    }
    const { rows, cols, boxes } = _buildBitmasks(current);

    const candidates = new Uint16Array(81);
    for (let i = 0; i < 81; i++) {
      if (current[i] === 0) {
        const r = Math.floor(i / 9), c = i % 9;
        const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
        const used = rows[r] | cols[c] | boxes[b];
        candidates[i] = (~used) & 0x3FE;
      }
    }

    // 1. Naked Singles
    for (let i = 0; i < 81; i++) {
      if (current[i] === 0 && popcount(candidates[i]) === 1) {
        const d = getSingleDigit(candidates[i]);
        if (d === solution[i]) {
          const r = Math.floor(i / 9), c = i % 9;
          return {
            index: i,
            row: r,
            col: c,
            value: d,
            technique: 'Naked Single',
            reasonVi: `Ô hàng ${r + 1}, cột ${c + 1} chỉ còn duy nhất số ${d} hợp lệ (Naked Single)`,
            reasonEn: `Row ${r + 1}, Col ${c + 1} has only one possible candidate: ${d} (Naked Single)`
          };
        }
      }
    }

    // 2. Hidden Singles in Rows
    for (let u = 0; u < 9; u++) {
      const row = UNITS[u];
      for (let d = 1; d <= 9; d++) {
        const mask = 1 << d;
        let count = 0;
        let targetIdx = -1;
        for (const idx of row) {
          if (current[idx] === 0 && (candidates[idx] & mask)) {
            count++;
            targetIdx = idx;
            if (count > 1) break;
          }
        }
        if (count === 1 && solution[targetIdx] === d) {
          const r = Math.floor(targetIdx / 9), c = targetIdx % 9;
          return {
            index: targetIdx,
            row: r,
            col: c,
            value: d,
            technique: 'Hidden Single',
            reasonVi: `Trong hàng ${r + 1}, chỉ ô cột ${c + 1} có thể chứa số ${d} (Hidden Single)`,
            reasonEn: `In row ${r + 1}, only column ${c + 1} can contain ${d} (Hidden Single)`
          };
        }
      }
    }

    // Hidden Singles in Columns
    for (let u = 9; u < 18; u++) {
      const col = UNITS[u];
      for (let d = 1; d <= 9; d++) {
        const mask = 1 << d;
        let count = 0;
        let targetIdx = -1;
        for (const idx of col) {
          if (current[idx] === 0 && (candidates[idx] & mask)) {
            count++;
            targetIdx = idx;
            if (count > 1) break;
          }
        }
        if (count === 1 && solution[targetIdx] === d) {
          const r = Math.floor(targetIdx / 9), c = targetIdx % 9;
          return {
            index: targetIdx,
            row: r,
            col: c,
            value: d,
            technique: 'Hidden Single',
            reasonVi: `Trong cột ${c + 1}, chỉ ô hàng ${r + 1} có thể chứa số ${d} (Hidden Single)`,
            reasonEn: `In column ${c + 1}, only row ${r + 1} can contain ${d} (Hidden Single)`
          };
        }
      }
    }

    // Hidden Singles in 3x3 Boxes
    for (let u = 18; u < 27; u++) {
      const box = UNITS[u];
      for (let d = 1; d <= 9; d++) {
        const mask = 1 << d;
        let count = 0;
        let targetIdx = -1;
        for (const idx of box) {
          if (current[idx] === 0 && (candidates[idx] & mask)) {
            count++;
            targetIdx = idx;
            if (count > 1) break;
          }
        }
        if (count === 1 && solution[targetIdx] === d) {
          const r = Math.floor(targetIdx / 9), c = targetIdx % 9;
          const br = Math.floor(r / 3) + 1, bc = Math.floor(c / 3) + 1;
          return {
            index: targetIdx,
            row: r,
            col: c,
            value: d,
            technique: 'Hidden Single',
            reasonVi: `Trong khối (${br}, ${bc}), chỉ ô (${r + 1}, ${c + 1}) chứa được số ${d} (Hidden Single)`,
            reasonEn: `In 3x3 block (${br}, ${bc}), only cell (${r + 1}, ${c + 1}) can contain ${d} (Hidden Single)`
          };
        }
      }
    }

    // 3. Candidate Elimination / Cell with fewest candidates
    let bestIdx = -1;
    let minCandidates = 10;
    for (let i = 0; i < 81; i++) {
      if (current[i] === 0) {
        const cnt = popcount(candidates[i]);
        if (cnt > 0 && cnt < minCandidates) {
          minCandidates = cnt;
          bestIdx = i;
        }
      }
    }

    if (bestIdx !== -1) {
      const r = Math.floor(bestIdx / 9), c = bestIdx % 9;
      const val = solution[bestIdx];
      return {
        index: bestIdx,
        row: r,
        col: c,
        value: val,
        technique: 'Candidate Elimination',
        reasonVi: `Loại trừ các ứng viên xung quanh, ô hàng ${r + 1}, cột ${c + 1} là số ${val} (Candidate Elimination)`,
        reasonEn: `Eliminating surrounding candidates, Row ${r + 1}, Col ${c + 1} must be ${val} (Candidate Elimination)`
      };
    }

    // 4. Fallback for any empty cell
    for (let i = 0; i < 81; i++) {
      if (current[i] === 0) {
        const r = Math.floor(i / 9), c = i % 9;
        const val = solution[i];
        return {
          index: i,
          row: r,
          col: c,
          value: val,
          technique: 'Direct Placement',
          reasonVi: `Điền số ${val} vào ô hàng ${r + 1}, cột ${c + 1} để tiếp tục ván đấu (Direct Placement)`,
          reasonEn: `Place ${val} at Row ${r + 1}, Col ${c + 1} to proceed (Direct Placement)`
        };
      }
    }

    return null;
  }

  /* ---------- public ---------- */
  return {
    generate,
    generateFromSeed,
    getDailyDifficulty,
    isValidPlacement,
    solveLogical,
    countSolutions,
    getAllValidCandidates,
    getSmartHint
  };
})();
