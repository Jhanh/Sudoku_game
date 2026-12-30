/* =========================================================
   sudoku-engine.js - Puzzle generator, 25-technique logical
   solver/grader with HoDoKu-calibrated Dual Grading, smart
   hybrid isomorphic seeding, and Smart Hint Type 2.
   Zero em-dashes (U+2014). Pure Vanilla ES6 IIFE.

   Cumulative tiers (pure logic, no guessing/bifurcation):
   - Tier 1 (easy):   K01 Full House, K02 Naked Single, K03 Hidden Single
   - Tier 2 (medium): + K04 Pointing Pair/Triple, K05 Box-Line Reduction,
                        K06 Naked Pair, K07 Hidden Pair
   - Tier 3 (hard):   + K08 Naked Triple, K09 Hidden Triple,
                        K10 Naked/Hidden Quad, K11 X-Wing, K12 Skyscraper,
                        K13 2-String Kite, K14 BUG+1
   - Tier 4 (expert): + K15 Empty Rectangle, K16 Finned/Sashimi X-Wing,
                        K17 W-Wing, K18 XY-Wing, K19 XYZ-Wing,
                        K20 Unique Rectangle (Types 1-4), K21 Swordfish
   - Tier 5 (legend): + K22 X-Chain / Simple Coloring, K23 XY-Chain,
                        K24 3D Medusa, K25 ALS-XZ
   ========================================================= */
const SudokuEngine = (() => {

  /* ---------- generalized constraint topology (TopologyConfig) ---------- */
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

  function _buildClassicUnits() {
    const units = [];
    // 9 rows (units 0..8)
    for (let r = 0; r < 9; r++) {
      const row = [];
      for (let c = 0; c < 9; c++) row.push(r * 9 + c);
      units.push(row);
    }
    // 9 columns (units 9..17)
    for (let c = 0; c < 9; c++) {
      const col = [];
      for (let r = 0; r < 9; r++) col.push(r * 9 + c);
      units.push(col);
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
        units.push(box);
      }
    }
    return units;
  }

  function createTopology(config) {
    const cfg = (config && typeof config === 'object') ? config : {};
    const id = (typeof cfg.id === 'string' && cfg.id.trim()) ? cfg.id.trim() : 'custom';
    const size = (Number.isInteger(cfg.size) && cfg.size > 0) ? cfg.size : 9;
    const cellCount = (Number.isInteger(cfg.cellCount) && cfg.cellCount > 0)
      ? cfg.cellCount
      : (size * size);

    // Normalize units (unique valid cell indices per unit)
    const rawUnits = Array.isArray(cfg.units)
      ? cfg.units
      : ((size === 9 && cellCount === 81) ? _buildClassicUnits() : []);
    const units = [];
    for (let u = 0; u < rawUnits.length; u++) {
      const rawUnit = rawUnits[u];
      if (!Array.isArray(rawUnit)) continue;
      const seen = new Set();
      const cleanUnit = [];
      for (let k = 0; k < rawUnit.length; k++) {
        const ci = rawUnit[k];
        if (Number.isInteger(ci) && ci >= 0 && ci < cellCount && !seen.has(ci)) {
          seen.add(ci);
          cleanUnit.push(ci);
        }
      }
      if (cleanUnit.length > 0) units.push(cleanUnit);
    }

    // Derive peers (Sets), peersArr (sorted Arrays), and isPeer lookup table
    const peers = new Array(cellCount);
    for (let i = 0; i < cellCount; i++) peers[i] = new Set();
    for (let u = 0; u < units.length; u++) {
      const unit = units[u];
      const len = unit.length;
      for (let a = 0; a < len; a++) {
        const ca = unit[a];
        const setA = peers[ca];
        for (let b = a + 1; b < len; b++) {
          const cb = unit[b];
          setA.add(cb);
          peers[cb].add(ca);
        }
      }
    }

    const peersArr = new Array(cellCount);
    const isPeer = new Uint8Array(cellCount * cellCount);
    for (let i = 0; i < cellCount; i++) {
      const arr = Array.from(peers[i]).sort((a, b) => a - b);
      peersArr[i] = arr;
      const base = i * cellCount;
      for (let k = 0; k < arr.length; k++) {
        isPeer[base + arr[k]] = 1;
      }
    }

    // 3x27-bit peer bitsets when cellCount <= 81, null for larger grids (e.g. Samurai)
    let peerLo = null;
    let peerMid = null;
    let peerHi = null;
    if (cellCount <= 81) {
      peerLo = new Int32Array(cellCount);
      peerMid = new Int32Array(cellCount);
      peerHi = new Int32Array(cellCount);
      for (let i = 0; i < cellCount; i++) {
        const arr = peersArr[i];
        let lo = 0, mid = 0, hi = 0;
        for (let k = 0; k < arr.length; k++) {
          const p = arr[k];
          if (p < 27) lo |= (1 << p);
          else if (p < 54) mid |= (1 << (p - 27));
          else hi |= (1 << (p - 54));
        }
        peerLo[i] = lo;
        peerMid[i] = mid;
        peerHi[i] = hi;
      }
    }

    // Region map (defaulting to standard 3x3 boxes on 9x9)
    const regionMap = new Uint8Array(cellCount);
    if (cfg.regionMap && typeof cfg.regionMap.length === 'number' && cfg.regionMap.length === cellCount) {
      for (let i = 0; i < cellCount; i++) {
        regionMap[i] = cfg.regionMap[i] & 0xFF;
      }
    } else if (size === 9 && cellCount === 81) {
      regionMap.set(BOX_OF);
    }

    const cages = Array.isArray(cfg.cages) ? cfg.cages : null;
    const extraValidator = (typeof cfg.extraValidator === 'function') ? cfg.extraValidator : null;
    const hintHooks = Array.isArray(cfg.hintHooks)
      ? cfg.hintHooks.filter(fn => typeof fn === 'function')
      : null;
    const renderHooks = (cfg.renderHooks && (typeof cfg.renderHooks === 'object' || typeof cfg.renderHooks === 'function'))
      ? cfg.renderHooks
      : null;

    return {
      id,
      size,
      cellCount,
      units,
      peers,
      peersArr,
      isPeer,
      peerLo,
      peerMid,
      peerHi,
      regionMap,
      cages,
      extraValidator,
      hintHooks,
      renderHooks
    };
  }

  const CLASSIC_TOPOLOGY = createTopology({
    id: 'classic',
    size: 9,
    cellCount: 81,
    units: _buildClassicUnits(),
    regionMap: BOX_OF,
    cages: null,
    extraValidator: null,
    hintHooks: null,
    renderHooks: null
  });

  const TOPOLOGIES = Object.create(null);
  TOPOLOGIES.classic = CLASSIC_TOPOLOGY;

  function registerTopology(topology) {
    if (!topology || typeof topology !== 'object') return null;
    const id = (typeof topology.id === 'string') ? topology.id.trim() : '';
    if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') return null;
    const normalized = (
      Array.isArray(topology.units) &&
      Array.isArray(topology.peers) &&
      Array.isArray(topology.peersArr) &&
      topology.isPeer && typeof topology.isPeer.length === 'number' &&
      topology.regionMap && typeof topology.regionMap.length === 'number'
    )
      ? topology
      : createTopology(topology);
    TOPOLOGIES[normalized.id] = normalized;
    return normalized;
  }

  function getTopology(variantId = 'classic') {
    if (variantId && typeof variantId === 'object' && Array.isArray(variantId.units) && Array.isArray(variantId.peersArr)) {
      return variantId;
    }
    if (typeof variantId === 'string' && Object.prototype.hasOwnProperty.call(TOPOLOGIES, variantId)) {
      return TOPOLOGIES[variantId];
    }
    return CLASSIC_TOPOLOGY;
  }

  function _resolveTopology(topology) {
    if (!topology || topology === CLASSIC_TOPOLOGY) return CLASSIC_TOPOLOGY;
    if (typeof topology === 'string') return getTopology(topology);
    if (typeof topology === 'object' && Array.isArray(topology.peersArr) && Array.isArray(topology.units)) {
      return topology;
    }
    return CLASSIC_TOPOLOGY;
  }

  /* ---------- precomputed classic fast-path aliases ---------- */
  const UNITS = CLASSIC_TOPOLOGY.units;
  const PEERS = CLASSIC_TOPOLOGY.peers;
  const PEERS_ARR = CLASSIC_TOPOLOGY.peersArr;

  const ALL_CANDS = 0x3FE; // bits 1..9
  const POPCOUNT = new Uint8Array(1024);
  for (let m = 1; m < 1024; m++) {
    POPCOUNT[m] = POPCOUNT[m >> 1] + (m & 1);
  }

  const MASK27 = (1 << 27) - 1;
  const IS_PEER = CLASSIC_TOPOLOGY.isPeer;
  const PEER_LO = CLASSIC_TOPOLOGY.peerLo;
  const PEER_MID = CLASSIC_TOPOLOGY.peerMid;
  const PEER_HI = CLASSIC_TOPOLOGY.peerHi;

  function getUnits(topology = CLASSIC_TOPOLOGY) {
    return _resolveTopology(topology).units;
  }

  function getPeers(idx, topology = CLASSIC_TOPOLOGY) {
    const topo = _resolveTopology(topology);
    if (!Number.isInteger(idx) || idx < 0 || idx >= topo.cellCount) return [];
    return topo.peersArr[idx];
  }

  function arePeers(a, b, topology = CLASSIC_TOPOLOGY) {
    if (topology === undefined || topology === CLASSIC_TOPOLOGY) {
      if (a < 0 || a >= 81 || b < 0 || b >= 81) return false;
      return IS_PEER[a * 81 + b] === 1;
    }
    const topo = _resolveTopology(topology);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a >= topo.cellCount || b < 0 || b >= topo.cellCount) {
      return false;
    }
    return topo.isPeer[a * topo.cellCount + b] === 1;
  }

  function computeCandidates(board, topology = CLASSIC_TOPOLOGY) {
    const topo = _resolveTopology(topology);
    const cellCount = topo.cellCount;
    const size = topo.size || 9;
    const allMask = (1 << (size + 1)) - 2; // bits 1..size (0x3FE for 9x9)
    const masks = new Int32Array(cellCount);
    if (!board || typeof board.length !== 'number') return masks;

    const hasExtra = typeof topo.extraValidator === 'function';
    for (let i = 0; i < cellCount; i++) {
      if (board[i] !== 0) {
        masks[i] = 0;
        continue;
      }
      let used = 0;
      const peers = topo.peersArr[i];
      for (let k = 0; k < peers.length; k++) {
        const pv = board[peers[k]];
        if (pv >= 1 && pv <= size) {
          used |= (1 << pv);
        }
      }
      let avail = allMask & ~used;
      if (hasExtra && avail !== 0) {
        const r = (i / size) | 0;
        const c = i % size;
        for (let d = 1; d <= size; d++) {
          const bit = 1 << d;
          if ((avail & bit) && !topo.extraValidator(board, r, c, d, topo)) {
            avail &= ~bit;
          }
        }
      }
      masks[i] = avail;
    }
    return masks;
  }

  function findConflicts(board, row, col, val, topology = CLASSIC_TOPOLOGY) {
    const topo = _resolveTopology(topology);
    const size = topo.size || 9;
    if (!board || typeof board.length !== 'number') return [];
    if (!Number.isInteger(row) || !Number.isInteger(col) || !Number.isInteger(val)) return [];
    if (row < 0 || col < 0 || val < 1 || val > size) return [];
    const cellIdx = row * size + col;
    if (cellIdx < 0 || cellIdx >= topo.cellCount) return [];

    const conflicts = [];
    const peers = topo.peersArr[cellIdx];
    for (let k = 0; k < peers.length; k++) {
      const pi = peers[k];
      if (board[pi] === val) {
        conflicts.push({
          row: (pi / size) | 0,
          col: pi % size,
          index: pi
        });
      }
    }
    return conflicts;
  }

  const GIVENS_RANGES = {
    easy:   [38, 44],
    medium: [31, 36],
    hard:   [26, 30],
    expert: [23, 26],
    legend: [20, 24]
  };

  const GRADE_BY_LEVEL = {
    1: 'easy',
    2: 'medium',
    3: 'hard',
    4: 'expert',
    5: 'legend'
  };

  const LEVEL_BY_GRADE = {
    easy: 1,
    medium: 2,
    hard: 3,
    expert: 4,
    legend: 5
  };

  /* ---------- technique metadata (K01 - K25, HoDoKu weights) ---------- */
  const TECH_META = {
    K01: { code: 'K01', num: 1,  tier: 1, weight: 4,   en: 'Full House',                 vi: 'Ô trống cuối cùng' },
    K02: { code: 'K02', num: 2,  tier: 1, weight: 4,   en: 'Naked Single',               vi: 'Ứng viên duy nhất' },
    K03: { code: 'K03', num: 3,  tier: 1, weight: 10,  en: 'Hidden Single',              vi: 'Vị trí ẩn duy nhất' },
    K04: { code: 'K04', num: 4,  tier: 2, weight: 50,  en: 'Pointing Pair/Triple',       vi: 'Chỉ hướng (khối -> đường)' },
    K05: { code: 'K05', num: 5,  tier: 2, weight: 50,  en: 'Box-Line Reduction',         vi: 'Thu gọn (đường -> khối)' },
    K06: { code: 'K06', num: 6,  tier: 2, weight: 60,  en: 'Naked Pair',                 vi: 'Cặp đôi trần' },
    K07: { code: 'K07', num: 7,  tier: 2, weight: 70,  en: 'Hidden Pair',                vi: 'Cặp đôi ẩn' },
    K08: { code: 'K08', num: 8,  tier: 3, weight: 80,  en: 'Naked Triple',               vi: 'Bộ ba trần' },
    K09: { code: 'K09', num: 9,  tier: 3, weight: 100, en: 'Hidden Triple',              vi: 'Bộ ba ẩn' },
    K10: { code: 'K10', num: 10, tier: 3, weight: 120, en: 'Naked/Hidden Quad',          vi: 'Bộ bốn trần / ẩn' },
    K11: { code: 'K11', num: 11, tier: 3, weight: 140, en: 'X-Wing',                     vi: 'Cánh chữ X (X-Wing)' },
    K12: { code: 'K12', num: 12, tier: 3, weight: 130, en: 'Skyscraper',                 vi: 'Tòa nhà chọc trời (Skyscraper)' },
    K13: { code: 'K13', num: 13, tier: 3, weight: 150, en: '2-String Kite',              vi: 'Cánh diều hai dây (2-String Kite)' },
    K14: { code: 'K14', num: 14, tier: 3, weight: 100, en: 'BUG+1',                      vi: 'Ngôi mộ nhị trị + 1 (BUG+1)' },
    K15: { code: 'K15', num: 15, tier: 4, weight: 140, en: 'Empty Rectangle',            vi: 'Hình chữ nhật rỗng (Empty Rectangle)' },
    K16: { code: 'K16', num: 16, tier: 4, weight: 150, en: 'Finned/Sashimi X-Wing',      vi: 'X-Wing có vây (Finned/Sashimi X-Wing)' },
    K17: { code: 'K17', num: 17, tier: 4, weight: 150, en: 'W-Wing',                     vi: 'Cánh chữ W (W-Wing)' },
    K18: { code: 'K18', num: 18, tier: 4, weight: 160, en: 'XY-Wing',                    vi: 'Cánh chữ Y (XY-Wing)' },
    K19: { code: 'K19', num: 19, tier: 4, weight: 180, en: 'XYZ-Wing',                   vi: 'Cánh XYZ (XYZ-Wing)' },
    K20: { code: 'K20', num: 20, tier: 4, weight: 140, en: 'Unique Rectangle',           vi: 'Hình chữ nhật duy nhất (UR)' },
    K21: { code: 'K21', num: 21, tier: 4, weight: 180, en: 'Swordfish',                  vi: 'Cá kiếm (Swordfish)' },
    K22: { code: 'K22', num: 22, tier: 5, weight: 200, en: 'X-Chain / Simple Coloring',  vi: 'Chuỗi X / Tô màu đơn sắc' },
    K23: { code: 'K23', num: 23, tier: 5, weight: 260, en: 'XY-Chain',                   vi: 'Chuỗi ô đôi XY (XY-Chain)' },
    K24: { code: 'K24', num: 24, tier: 5, weight: 300, en: '3D Medusa',                  vi: 'Tô màu 3D Medusa' },
    K25: { code: 'K25', num: 25, tier: 5, weight: 320, en: 'ALS-XZ',                     vi: 'Tập gần khóa ALS-XZ' }
  };

  /* ---------- Dual Grading target specifications ---------- */
  const DIFFICULTY_SPECS = {
    easy: {
      level: 1,
      minGivens: 38, maxGivens: 44,
      minScore: 120, maxScore: 380,
      minBottleneckEmpty: 0,
      checkSteps: () => true
    },
    medium: {
      level: 2,
      minGivens: 31, maxGivens: 36,
      minScore: 450, maxScore: 800,
      minBottleneckEmpty: 0,
      checkSteps: (tc) => tc[2] >= 2
    },
    hard: {
      level: 3,
      minGivens: 26, maxGivens: 30,
      minScore: 850, maxScore: 1450,
      minBottleneckEmpty: 0,
      checkSteps: (tc) => tc[3] >= 2 || (tc[3] >= 1 && tc[2] >= 4)
    },
    expert: {
      level: 4,
      minGivens: 23, maxGivens: 26,
      minScore: 1500, maxScore: 2400,
      minBottleneckEmpty: 32,
      checkSteps: (tc) => tc[4] >= 2
    },
    legend: {
      level: 5,
      minGivens: 20, maxGivens: 24,
      minScore: 2500, maxScore: Infinity,
      minBottleneckEmpty: 38,
      checkSteps: (tc) => tc[5] >= 2 || (tc[5] >= 1 && tc[4] >= 3)
    }
  };

  /* ---------- bitmask & array utilities ---------- */
  function popcount(n) {
    return POPCOUNT[n & 0x3FF];
  }

  function getSingleDigit(mask) {
    for (let d = 1; d <= 9; d++) {
      if (mask === (1 << d)) return d;
    }
    return 0;
  }

  function maskToDigits(mask) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      if (mask & (1 << d)) out.push(d);
    }
    return out;
  }

  function unitLabelVi(u) {
    if (u < 9) return `hàng ${u + 1}`;
    if (u < 18) return `cột ${u - 8}`;
    const b = u - 18;
    return `khối (${((b / 3) | 0) + 1}, ${(b % 3) + 1})`;
  }

  function unitLabelEn(u) {
    if (u < 9) return `row ${u + 1}`;
    if (u < 18) return `column ${u - 8}`;
    const b = u - 18;
    return `box (${((b / 3) | 0) + 1}, ${(b % 3) + 1})`;
  }

  function cellLabelVi(idx) {
    return `(H${ROW_OF[idx] + 1}, C${COL_OF[idx] + 1})`;
  }

  function cellLabelEn(idx) {
    return `R${ROW_OF[idx] + 1}C${COL_OF[idx] + 1}`;
  }

  function uniqueInts(arr) {
    const seen = new Set();
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (!seen.has(v)) {
        seen.add(v);
        out.push(v);
      }
    }
    return out;
  }

  /* ---------- validation & fast MRV bitmask solver ---------- */
  function isValidPlacement(board, row, col, val, topology = CLASSIC_TOPOLOGY) {
    const topo = _resolveTopology(topology);
    const size = topo.size || 9;
    if (!board || typeof board.length !== 'number') return false;
    if (!Number.isInteger(row) || !Number.isInteger(col) || !Number.isInteger(val)) return false;
    if (row < 0 || col < 0 || val < 1 || val > size) return false;
    const cellIdx = row * size + col;
    if (cellIdx < 0 || cellIdx >= topo.cellCount) return false;
    if (board[cellIdx] === val) return false;

    const peers = topo.peersArr[cellIdx];
    for (let k = 0; k < peers.length; k++) {
      if (board[peers[k]] === val) return false;
    }
    if (typeof topo.extraValidator === 'function') {
      if (!topo.extraValidator(board, row, col, val, topo)) return false;
    }
    return true;
  }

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

      let bestIdx = k;
      let bestMask = 0;
      let minCands = 10;

      for (let j = k; j < emptyLen; j++) {
        const pos = empties[j];
        const mask = (~(rows[ROW_OF[pos]] | cols[COL_OF[pos]] | boxes[BOX_OF[pos]])) & ALL_CANDS;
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

  function _solveBoard(puzzle) {
    const sol = puzzle.slice();
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);
    const empties = new Uint8Array(81);
    let emptyLen = 0;

    for (let i = 0; i < 81; i++) {
      const v = sol[i];
      if (v) {
        const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
        const bit = 1 << v;
        if ((rows[r] & bit) || (cols[c] & bit) || (boxes[b] & bit)) return null;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      } else {
        empties[emptyLen++] = i;
      }
    }

    function solve(k) {
      if (k === emptyLen) return true;

      let bestIdx = k;
      let bestMask = 0;
      let minCands = 10;

      for (let j = k; j < emptyLen; j++) {
        const pos = empties[j];
        const mask = (~(rows[ROW_OF[pos]] | cols[COL_OF[pos]] | boxes[BOX_OF[pos]])) & ALL_CANDS;
        if (mask === 0) return false;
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
        let d = 1;
        while ((1 << d) !== bit) d++;
        sol[pos] = d;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        if (solve(k + 1)) return true;
        rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
        sol[pos] = 0;
      }

      empties[k] = empties[bestIdx];
      empties[bestIdx] = pos;
      return false;
    }

    return solve(0) ? sol : null;
  }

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

    let altMask = (~(rows[r0] | cols[c0] | boxes[b0])) & ALL_CANDS & ~(1 << backup);
    if (altMask === 0) return true;

    function hasAny(k) {
      if (k === emptyLen) return true;
      let bestIdx = k;
      let bestMask = 0;
      let minCands = 10;
      for (let j = k; j < emptyLen; j++) {
        const p = empties[j];
        const mask = (~(rows[ROW_OF[p]] | cols[COL_OF[p]] | boxes[BOX_OF[p]])) & ALL_CANDS;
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

  /* ---------- candidate state helpers ---------- */
  function _buildBitmasks(current) {
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);

    for (let i = 0; i < 81; i++) {
      const val = current[i];
      if (val > 0) {
        const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
        const bit = 1 << val;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[b] |= bit;
      }
    }
    return { rows, cols, boxes };
  }

  function _initCandidates(board) {
    const candidates = new Uint16Array(81);
    const { rows, cols, boxes } = _buildBitmasks(board);
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0) {
        const used = rows[ROW_OF[i]] | cols[COL_OF[i]] | boxes[BOX_OF[i]];
        candidates[i] = (~used) & ALL_CANDS;
      }
    }
    return candidates;
  }

  function _placeDigit(board, candidates, idx, d) {
    board[idx] = d;
    candidates[idx] = 0;
    const bit = ~(1 << d);
    const peers = PEERS_ARR[idx];
    for (let k = 0; k < peers.length; k++) {
      candidates[peers[k]] &= bit;
    }
  }

  function _snapshotDisplayCandidates(candidates, cells) {
    const map = {};
    for (let i = 0; i < cells.length; i++) {
      const idx = cells[i];
      if (candidates[idx] !== 0) {
        map[idx] = maskToDigits(candidates[idx]);
      }
    }
    return map;
  }

  function _makePlacementStep(code, index, value, patternCells, pivotCells, digits, reasonVi, reasonEn, candidates) {
    const meta = TECH_META[code];
    const pCells = uniqueInts(patternCells || [index]);
    const pivCells = uniqueInts(pivotCells || []);
    return {
      kind: 'placement',
      code: meta.code,
      num: meta.num,
      tier: meta.tier,
      technique: meta.en,
      techniqueVi: meta.vi,
      techniqueEn: meta.en,
      index,
      row: ROW_OF[index],
      col: COL_OF[index],
      value,
      patternCells: pCells,
      pivotCells: pivCells,
      colorGroups: null,
      digits: uniqueInts(digits || [value]),
      eliminatedCandidates: [],
      displayCandidates: _snapshotDisplayCandidates(candidates, uniqueInts(pCells.concat(pivCells, [index]))),
      reasonVi,
      reasonEn
    };
  }

  function _makeElimStep(code, patternCells, pivotCells, colorGroups, digits, elims, reasonVi, reasonEn, candidates, techLabelOverride) {
    const meta = TECH_META[code];
    const pCells = uniqueInts(patternCells || []);
    const pivCells = uniqueInts(pivotCells || []);
    const elimItems = [];
    const seen = new Set();
    const elimCells = [];
    for (let i = 0; i < elims.length; i++) {
      const e = elims[i];
      const key = e.index * 16 + e.digit;
      if (seen.has(key)) continue;
      seen.add(key);
      elimItems.push({
        index: e.index,
        row: ROW_OF[e.index],
        col: COL_OF[e.index],
        digit: e.digit,
        code: meta.code,
        tier: meta.tier
      });
      elimCells.push(e.index);
    }
    const cgCells = colorGroups
      ? (Array.isArray(colorGroups.a) ? colorGroups.a : []).concat(Array.isArray(colorGroups.b) ? colorGroups.b : [])
      : [];
    const allDispCells = uniqueInts(pCells.concat(pivCells, cgCells, elimCells));
    return {
      kind: 'elimination',
      code: meta.code,
      num: meta.num,
      tier: meta.tier,
      technique: (techLabelOverride && techLabelOverride.en) || meta.en,
      techniqueVi: (techLabelOverride && techLabelOverride.vi) || meta.vi,
      techniqueEn: (techLabelOverride && techLabelOverride.en) || meta.en,
      patternCells: pCells,
      pivotCells: pivCells,
      colorGroups: colorGroups || null,
      digits: uniqueInts(digits || []),
      eliminatedCandidates: elimItems,
      displayCandidates: _snapshotDisplayCandidates(candidates, allDispCells),
      reasonVi,
      reasonEn
    };
  }

  function _makeBatchPlace(code, placements) {
    if (!placements || placements.length === 0) return null;
    const meta = TECH_META[code];
    return {
      kind: 'placement',
      code: meta.code,
      num: meta.num,
      tier: meta.tier,
      weight: meta.weight,
      placements
    };
  }

  function _countDistinctElimDigits(elims) {
    if (!elims || elims.length === 0) return 0;
    let mask = 0;
    for (let i = 0; i < elims.length; i++) mask |= (1 << elims[i].digit);
    return POPCOUNT[mask];
  }

  function _makeBatchElim(code, elims, stepCount) {
    if (!elims || elims.length === 0) return null;
    const meta = TECH_META[code];
    return {
      kind: 'elimination',
      code: meta.code,
      num: meta.num,
      tier: meta.tier,
      weight: meta.weight,
      stepCount: stepCount > 0 ? stepCount : 1,
      eliminatedCandidates: elims
    };
  }

  function _extractBitsetElims(lo, mid, hi, digit, out) {
    let m = lo;
    while (m) {
      const lsb = m & -m;
      m ^= lsb;
      out.push({ index: 31 - Math.clz32(lsb), digit });
    }
    m = mid;
    while (m) {
      const lsb = m & -m;
      m ^= lsb;
      out.push({ index: 27 + (31 - Math.clz32(lsb)), digit });
    }
    m = hi;
    while (m) {
      const lsb = m & -m;
      m ^= lsb;
      out.push({ index: 54 + (31 - Math.clz32(lsb)), digit });
    }
  }

  /* =========================================================
     25 CUMULATIVE PURE-LOGIC TECHNIQUES (K01 - K25)
     Each finder supports:
       - opts.collectAll = false (default, Smart Hint): returns
         the first clean human-readable step with hintOverlay data.
       - opts.collectAll = true (solveLogical Dual Grader): collects
         the full isomorphism-invariant round for that technique.
     ========================================================= */

  // K01: Full House (Tier 1, weight 4)
  function _findK01(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const placedVal = collectAll ? new Int8Array(81) : null;
    const placements = collectAll ? [] : null;

    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      let emptyCount = 0;
      let target = -1;
      let usedMask = 0;
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        const v = board[idx];
        if (v === 0) {
          emptyCount++;
          target = idx;
          if (emptyCount > 1) break;
        } else {
          usedMask |= (1 << v);
        }
      }
      if (emptyCount === 1) {
        const missing = ALL_CANDS & ~usedMask;
        if (popcount(missing) === 1 && (candidates[target] & missing)) {
          const d = getSingleDigit(missing);
          if (!collectAll) {
            return _makePlacementStep(
              'K01', target, d, unit, [target], [d],
              `${unitLabelVi(u).replace(/^./, s => s.toUpperCase())} chỉ còn trống duy nhất ô ${cellLabelVi(target)}, điền số ${d}`,
              `${unitLabelEn(u).replace(/^./, s => s.toUpperCase())} has only one empty cell ${cellLabelEn(target)}: place ${d}`,
              candidates
            );
          }
          if (placedVal[target] === 0) {
            placedVal[target] = d;
            placements.push({ index: target, value: d });
          } else if (placedVal[target] !== d) {
            return { kind: 'conflict' };
          }
        }
      }
    }
    return collectAll ? _makeBatchPlace('K01', placements) : null;
  }

  // K02: Naked Single (Tier 1, weight 4)
  function _findK02(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const placements = collectAll ? [] : null;

    for (let i = 0; i < 81; i++) {
      if (board[i] === 0 && popcount(candidates[i]) === 1) {
        const d = getSingleDigit(candidates[i]);
        if (!collectAll) {
          return _makePlacementStep(
            'K02', i, d, [i], [], [d],
            `Ô ${cellLabelVi(i)} chỉ còn duy nhất ứng viên ${d}`,
            `Cell ${cellLabelEn(i)} has only one possible candidate: ${d}`,
            candidates
          );
        }
        placements.push({ index: i, value: d });
      }
    }
    return collectAll ? _makeBatchPlace('K02', placements) : null;
  }

  // K03: Hidden Single (Tier 1, weight 10)
  function _findK03(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const placedVal = collectAll ? new Int8Array(81) : null;
    const placements = collectAll ? [] : null;

    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      for (let d = 1; d <= 9; d++) {
        const mask = 1 << d;
        let count = 0;
        let target = -1;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (board[idx] === 0 && (candidates[idx] & mask)) {
            count++;
            target = idx;
            if (count > 1) break;
          }
        }
        if (count === 1) {
          if (!collectAll) {
            const step = _makePlacementStep(
              'K03', target, d, [target], [], [d],
              `Trong ${unitLabelVi(u)}, chỉ ô ${cellLabelVi(target)} chứa được số ${d}`,
              `In ${unitLabelEn(u)}, only ${cellLabelEn(target)} can hold ${d}`,
              candidates
            );
            step.unitIndex = u;
            return step;
          }
          if (placedVal[target] === 0) {
            placedVal[target] = d;
            placements.push({ index: target, value: d });
          } else if (placedVal[target] !== d) {
            return { kind: 'conflict' };
          }
        }
      }
    }
    return collectAll ? _makeBatchPlace('K03', placements) : null;
  }

  // K04: Pointing Pair / Triple (Box -> Line, Tier 2, weight 50)
  function _findK04(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    let patternCount = 0;

    for (let b = 0; b < 9; b++) {
      const box = UNITS[18 + b];
      const boxStartR = ((b / 3) | 0) * 3;
      const boxStartC = (b % 3) * 3;
      for (let d = 1; d <= 9; d++) {
        const mask = 1 << d;
        const hits = [];
        let firstR = -1, firstC = -1;
        let sameR = true, sameC = true;
        for (let k = 0; k < 9; k++) {
          const ci = box[k];
          if (board[ci] === 0 && (candidates[ci] & mask)) {
            hits.push(ci);
            const r = ROW_OF[ci], c = COL_OF[ci];
            if (firstR === -1) { firstR = r; firstC = c; }
            else {
              if (r !== firstR) sameR = false;
              if (c !== firstC) sameC = false;
            }
          }
        }
        if (hits.length >= 2 && hits.length <= 3) {
          if (sameR) {
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let c = 0; c < 9; c++) {
              if (c >= boxStartC && c < boxStartC + 3) continue;
              const ci = firstR * 9 + c;
              if (board[ci] === 0 && (candidates[ci] & mask)) {
                elims.push({ index: ci, digit: d });
              }
            }
            if (elims.length > prevLen) {
              if (!collectAll) {
                return _makeElimStep(
                  'K04', hits, [], null, [d], elims,
                  `Trong khối (${((b / 3) | 0) + 1}, ${(b % 3) + 1}), số ${d} chỉ nằm ở hàng ${firstR + 1} nên loại khỏi phần còn lại của hàng`,
                  `In box (${((b / 3) | 0) + 1}, ${(b % 3) + 1}), ${d} is locked to row ${firstR + 1}, eliminating it along the row`,
                  candidates
                );
              }
              patternCount++;
            }
          }
          if (sameC) {
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let r = 0; r < 9; r++) {
              if (r >= boxStartR && r < boxStartR + 3) continue;
              const ci = r * 9 + firstC;
              if (board[ci] === 0 && (candidates[ci] & mask)) {
                elims.push({ index: ci, digit: d });
              }
            }
            if (elims.length > prevLen) {
              if (!collectAll) {
                return _makeElimStep(
                  'K04', hits, [], null, [d], elims,
                  `Trong khối (${((b / 3) | 0) + 1}, ${(b % 3) + 1}), số ${d} chỉ nằm ở cột ${firstC + 1} nên loại khỏi phần còn lại của cột`,
                  `In box (${((b / 3) | 0) + 1}, ${(b % 3) + 1}), ${d} is locked to column ${firstC + 1}, eliminating it along the column`,
                  candidates
                );
              }
              patternCount++;
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K04', allElims, patternCount) : null;
  }

  // K05: Box-Line Reduction / Claiming (Line -> Box, Tier 2, weight 50)
  function _findK05(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    let patternCount = 0;

    // Rows -> Box
    for (let r = 0; r < 9; r++) {
      const boxStartR = ((r / 3) | 0) * 3;
      for (let d = 1; d <= 9; d++) {
        const mask = 1 << d;
        const hits = [];
        let firstBC = -1;
        let sameBox = true;
        for (let c = 0; c < 9; c++) {
          const ci = r * 9 + c;
          if (board[ci] === 0 && (candidates[ci] & mask)) {
            hits.push(ci);
            const bc = (c / 3) | 0;
            if (firstBC === -1) firstBC = bc;
            else if (bc !== firstBC) { sameBox = false; break; }
          }
        }
        if (sameBox && hits.length >= 2 && hits.length <= 3) {
          const boxStartC = firstBC * 3;
          const elims = collectAll ? allElims : [];
          const prevLen = elims.length;
          for (let rr = boxStartR; rr < boxStartR + 3; rr++) {
            if (rr === r) continue;
            for (let cc = boxStartC; cc < boxStartC + 3; cc++) {
              const bi = rr * 9 + cc;
              if (board[bi] === 0 && (candidates[bi] & mask)) {
                elims.push({ index: bi, digit: d });
              }
            }
          }
          if (elims.length > prevLen) {
            if (!collectAll) {
              return _makeElimStep(
                'K05', hits, [], null, [d], elims,
                `Trên hàng ${r + 1}, số ${d} chỉ rơi vào khối (${((r / 3) | 0) + 1}, ${firstBC + 1}) nên loại khỏi các ô còn lại trong khối`,
                `On row ${r + 1}, ${d} is confined to box (${((r / 3) | 0) + 1}, ${firstBC + 1}), eliminating it from the rest of the box`,
                candidates
              );
            }
            patternCount++;
          }
        }
      }
    }

    // Cols -> Box
    for (let c = 0; c < 9; c++) {
      const boxStartC = ((c / 3) | 0) * 3;
      for (let d = 1; d <= 9; d++) {
        const mask = 1 << d;
        const hits = [];
        let firstBR = -1;
        let sameBox = true;
        for (let r = 0; r < 9; r++) {
          const ci = r * 9 + c;
          if (board[ci] === 0 && (candidates[ci] & mask)) {
            hits.push(ci);
            const br = (r / 3) | 0;
            if (firstBR === -1) firstBR = br;
            else if (br !== firstBR) { sameBox = false; break; }
          }
        }
        if (sameBox && hits.length >= 2 && hits.length <= 3) {
          const boxStartR = firstBR * 3;
          const elims = collectAll ? allElims : [];
          const prevLen = elims.length;
          for (let rr = boxStartR; rr < boxStartR + 3; rr++) {
            for (let cc = boxStartC; cc < boxStartC + 3; cc++) {
              if (cc === c) continue;
              const bi = rr * 9 + cc;
              if (board[bi] === 0 && (candidates[bi] & mask)) {
                elims.push({ index: bi, digit: d });
              }
            }
          }
          if (elims.length > prevLen) {
            if (!collectAll) {
              return _makeElimStep(
                'K05', hits, [], null, [d], elims,
                `Trên cột ${c + 1}, số ${d} chỉ rơi vào khối (${firstBR + 1}, ${((c / 3) | 0) + 1}) nên loại khỏi các ô còn lại trong khối`,
                `On column ${c + 1}, ${d} is confined to box (${firstBR + 1}, ${((c / 3) | 0) + 1}), eliminating it from the rest of the box`,
                candidates
              );
            }
            patternCount++;
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K05', allElims, patternCount) : null;
  }

  // K06: Naked Pair (Tier 2, weight 60)
  function _findK06(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    let patternCount = 0;

    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const pairs = [];
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        if (board[idx] === 0 && popcount(candidates[idx]) === 2) pairs.push(idx);
      }
      for (let i = 0; i < pairs.length; i++) {
        for (let j = i + 1; j < pairs.length; j++) {
          const a = pairs[i], b = pairs[j];
          if (candidates[a] === candidates[b]) {
            const pairMask = candidates[a];
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let k = 0; k < 9; k++) {
              const idx = unit[k];
              if (idx !== a && idx !== b && board[idx] === 0 && (candidates[idx] & pairMask)) {
                const rem = candidates[idx] & pairMask;
                for (let d = 1; d <= 9; d++) {
                  if (rem & (1 << d)) elims.push({ index: idx, digit: d });
                }
              }
            }
            if (elims.length > prevLen) {
              if (!collectAll) {
                const ds = maskToDigits(pairMask);
                return _makeElimStep(
                  'K06', [a, b], [], null, ds, elims,
                  `Cặp đôi trần {${ds.join(', ')}} tại ${cellLabelVi(a)} và ${cellLabelVi(b)} loại bỏ hai số này khỏi các ô khác trong ${unitLabelVi(u)}`,
                  `Naked Pair {${ds.join(', ')}} in ${cellLabelEn(a)} and ${cellLabelEn(b)} eliminates them from ${unitLabelEn(u)}`,
                  candidates
                );
              }
              patternCount++;
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K06', allElims, patternCount) : null;
  }

  // K07: Hidden Pair (Tier 2, weight 70)
  function _findK07(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    let patternCount = 0;

    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const posMaskByDigit = new Uint16Array(10);
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << d;
        let pm = 0;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (board[idx] === 0 && (candidates[idx] & bit)) pm |= (1 << k);
        }
        posMaskByDigit[d] = pm;
      }
      for (let d1 = 1; d1 <= 8; d1++) {
        const m1 = posMaskByDigit[d1];
        if (POPCOUNT[m1] !== 2) continue;
        for (let d2 = d1 + 1; d2 <= 9; d2++) {
          if (posMaskByDigit[d2] !== m1) continue;
          const cells = [];
          for (let k = 0; k < 9; k++) if (m1 & (1 << k)) cells.push(unit[k]);
          const keepMask = (1 << d1) | (1 << d2);
          const elims = collectAll ? allElims : [];
          const prevLen = elims.length;
          for (let ci = 0; ci < cells.length; ci++) {
            const idx = cells[ci];
            const extra = candidates[idx] & ~keepMask;
            if (extra) {
              for (let d = 1; d <= 9; d++) {
                if (extra & (1 << d)) elims.push({ index: idx, digit: d });
              }
            }
          }
          if (elims.length > prevLen) {
            if (!collectAll) {
              return _makeElimStep(
                'K07', cells, [], null, [d1, d2], elims,
                `Cặp đôi ẩn {${d1}, ${d2}} chỉ nằm ở ${cellLabelVi(cells[0])} và ${cellLabelVi(cells[1])} trong ${unitLabelVi(u)}, loại các ứng viên khác`,
                `Hidden Pair {${d1}, ${d2}} is restricted to ${cellLabelEn(cells[0])} and ${cellLabelEn(cells[1])} in ${unitLabelEn(u)}`,
                candidates
              );
            }
            patternCount++;
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K07', allElims, patternCount) : null;
  }

  // K08: Naked Triple (Tier 3, weight 80)
  function _findK08(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    const seenKeys = collectAll ? new Set() : null;

    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const open = [];
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        if (board[idx] === 0) {
          const pc = popcount(candidates[idx]);
          if (pc >= 2 && pc <= 3) open.push(idx);
        }
      }
      if (open.length < 3) continue;
      for (let i = 0; i < open.length - 2; i++) {
        const a = open[i];
        const ma = candidates[a];
        for (let j = i + 1; j < open.length - 1; j++) {
          const b = open[j];
          const mab = ma | candidates[b];
          if (popcount(mab) > 3) continue;
          for (let l = j + 1; l < open.length; l++) {
            const c = open[l];
            const union = mab | candidates[c];
            if (popcount(union) !== 3) continue;
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let k = 0; k < 9; k++) {
              const idx = unit[k];
              if (idx === a || idx === b || idx === c || board[idx] !== 0) continue;
              const rem = candidates[idx] & union;
              if (rem) {
                for (let d = 1; d <= 9; d++) {
                  if (rem & (1 << d)) elims.push({ index: idx, digit: d });
                }
              }
            }
            if (elims.length > prevLen) {
              if (!collectAll) {
                const ds = maskToDigits(union);
                return _makeElimStep(
                  'K08', [a, b, c], [], null, ds, elims,
                  `Bộ ba trần {${ds.join(', ')}} trong ${unitLabelVi(u)} loại bỏ ba số này khỏi các ô còn lại`,
                  `Naked Triple {${ds.join(', ')}} in ${unitLabelEn(u)} eliminates them from other cells`,
                  candidates
                );
              }
              seenKeys.add((u << 10) | union);
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K08', allElims, seenKeys.size) : null;
  }

  // K09: Hidden Triple (Tier 3, weight 100)
  function _findK09(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    const seenKeys = collectAll ? new Set() : null;

    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const posMask = new Uint16Array(10);
      const validDigits = [];
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << d;
        let pm = 0;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (board[idx] === 0 && (candidates[idx] & bit)) pm |= (1 << k);
        }
        const cnt = POPCOUNT[pm];
        if (cnt >= 2 && cnt <= 3) {
          posMask[d] = pm;
          validDigits.push(d);
        }
      }
      if (validDigits.length < 3) continue;
      for (let i = 0; i < validDigits.length - 2; i++) {
        const d1 = validDigits[i];
        const m1 = posMask[d1];
        for (let j = i + 1; j < validDigits.length - 1; j++) {
          const d2 = validDigits[j];
          const m12 = m1 | posMask[d2];
          if (POPCOUNT[m12] > 3) continue;
          for (let l = j + 1; l < validDigits.length; l++) {
            const d3 = validDigits[l];
            const unionPos = m12 | posMask[d3];
            if (POPCOUNT[unionPos] !== 3) continue;
            const cells = [];
            for (let k = 0; k < 9; k++) if (unionPos & (1 << k)) cells.push(unit[k]);
            const keepMask = (1 << d1) | (1 << d2) | (1 << d3);
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let ci = 0; ci < cells.length; ci++) {
              const idx = cells[ci];
              const extra = candidates[idx] & ~keepMask;
              if (extra) {
                for (let d = 1; d <= 9; d++) {
                  if (extra & (1 << d)) elims.push({ index: idx, digit: d });
                }
              }
            }
            if (elims.length > prevLen) {
              if (!collectAll) {
                return _makeElimStep(
                  'K09', cells, [], null, [d1, d2, d3], elims,
                  `Bộ ba ẩn {${d1}, ${d2}, ${d3}} chỉ xuất hiện trong 3 ô thuộc ${unitLabelVi(u)}, loại các ứng viên thừa`,
                  `Hidden Triple {${d1}, ${d2}, ${d3}} occupies only 3 cells in ${unitLabelEn(u)}, removing extra candidates`,
                  candidates
                );
              }
              seenKeys.add((u << 10) | unionPos);
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K09', allElims, seenKeys.size) : null;
  }

  // K10: Naked / Hidden Quad (Tier 3, weight 120)
  function _findK10(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    const seenKeys = collectAll ? new Set() : null;

    // Pass 1: Naked Quad
    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const open = [];
      let totalEmpty = 0;
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        if (board[idx] === 0) {
          totalEmpty++;
          const pc = popcount(candidates[idx]);
          if (pc >= 2 && pc <= 4) open.push(idx);
        }
      }
      if (totalEmpty < 5 || open.length < 4) continue;
      for (let i = 0; i < open.length - 3; i++) {
        const a = open[i], ma = candidates[a];
        for (let j = i + 1; j < open.length - 2; j++) {
          const b = open[j], mab = ma | candidates[b];
          if (popcount(mab) > 4) continue;
          for (let l = j + 1; l < open.length - 1; l++) {
            const c = open[l], mabc = mab | candidates[c];
            if (popcount(mabc) > 4) continue;
            for (let m = l + 1; m < open.length; m++) {
              const dCell = open[m];
              const union = mabc | candidates[dCell];
              if (popcount(union) !== 4) continue;
              const elims = collectAll ? allElims : [];
              const prevLen = elims.length;
              for (let k = 0; k < 9; k++) {
                const idx = unit[k];
                if (idx === a || idx === b || idx === c || idx === dCell || board[idx] !== 0) continue;
                const rem = candidates[idx] & union;
                if (rem) {
                  for (let dg = 1; dg <= 9; dg++) {
                    if (rem & (1 << dg)) elims.push({ index: idx, digit: dg });
                  }
                }
              }
              if (elims.length > prevLen) {
                if (!collectAll) {
                  const ds = maskToDigits(union);
                  return _makeElimStep(
                    'K10', [a, b, c, dCell], [], null, ds, elims,
                    `Bộ bốn trần {${ds.join(', ')}} trong ${unitLabelVi(u)} loại bỏ bốn số này khỏi các ô còn lại`,
                    `Naked Quad {${ds.join(', ')}} in ${unitLabelEn(u)} eliminates them from other cells`,
                    candidates,
                    { en: 'Naked Quad', vi: 'Bộ bốn trần' }
                  );
                }
                seenKeys.add((u << 10) | union);
              }
            }
          }
        }
      }
    }
    if (collectAll && allElims.length > 0) return _makeBatchElim('K10', allElims, seenKeys.size);

    // Pass 2: Hidden Quad
    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const posMask = new Uint16Array(10);
      const validDigits = [];
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << d;
        let pm = 0;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (board[idx] === 0 && (candidates[idx] & bit)) pm |= (1 << k);
        }
        const cnt = POPCOUNT[pm];
        if (cnt >= 2 && cnt <= 4) {
          posMask[d] = pm;
          validDigits.push(d);
        }
      }
      if (validDigits.length < 4) continue;
      for (let i = 0; i < validDigits.length - 3; i++) {
        const d1 = validDigits[i], m1 = posMask[d1];
        for (let j = i + 1; j < validDigits.length - 2; j++) {
          const d2 = validDigits[j], m12 = m1 | posMask[d2];
          if (POPCOUNT[m12] > 4) continue;
          for (let l = j + 1; l < validDigits.length - 1; l++) {
            const d3 = validDigits[l], m123 = m12 | posMask[d3];
            if (POPCOUNT[m123] > 4) continue;
            for (let m = l + 1; m < validDigits.length; m++) {
              const d4 = validDigits[m];
              const unionPos = m123 | posMask[d4];
              if (POPCOUNT[unionPos] !== 4) continue;
              const cells = [];
              for (let k = 0; k < 9; k++) if (unionPos & (1 << k)) cells.push(unit[k]);
              const keepMask = (1 << d1) | (1 << d2) | (1 << d3) | (1 << d4);
              const elims = collectAll ? allElims : [];
              const prevLen = elims.length;
              for (let ci = 0; ci < cells.length; ci++) {
                const idx = cells[ci];
                const extra = candidates[idx] & ~keepMask;
                if (extra) {
                  for (let dg = 1; dg <= 9; dg++) {
                    if (extra & (1 << dg)) elims.push({ index: idx, digit: dg });
                  }
                }
              }
              if (elims.length > prevLen) {
                if (!collectAll) {
                  return _makeElimStep(
                    'K10', cells, [], null, [d1, d2, d3, d4], elims,
                    `Bộ bốn ẩn {${d1}, ${d2}, ${d3}, ${d4}} chỉ xuất hiện trong 4 ô thuộc ${unitLabelVi(u)}, loại các ứng viên thừa`,
                    `Hidden Quad {${d1}, ${d2}, ${d3}, ${d4}} occupies only 4 cells in ${unitLabelEn(u)}, removing extra candidates`,
                    candidates,
                    { en: 'Hidden Quad', vi: 'Bộ bốn ẩn' }
                  );
                }
                seenKeys.add((u << 10) | unionPos);
              }
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K10', allElims, seenKeys.size) : null;
  }

  // K11: X-Wing (rows->cols & cols->rows, Tier 3, weight 140)
  function _findK11(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;

      // Rows -> Cols
      const rowLines = [];
      for (let r = 0; r < 9; r++) {
        let mask = 0;
        for (let c = 0; c < 9; c++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) mask |= (1 << c);
        }
        if (POPCOUNT[mask] === 2) rowLines.push({ r, mask });
      }
      for (let i = 0; i < rowLines.length - 1; i++) {
        for (let j = i + 1; j < rowLines.length; j++) {
          if (rowLines[i].mask !== rowLines[j].mask) continue;
          const r1 = rowLines[i].r, r2 = rowLines[j].r;
          const cols = [];
          for (let c = 0; c < 9; c++) if (rowLines[i].mask & (1 << c)) cols.push(c);
          const c1 = cols[0], c2 = cols[1];
          const elims = collectAll ? allElims : [];
          const prevLen = elims.length;
          for (let r = 0; r < 9; r++) {
            if (r === r1 || r === r2) continue;
            const i1 = r * 9 + c1, i2 = r * 9 + c2;
            if (board[i1] === 0 && (candidates[i1] & bit)) elims.push({ index: i1, digit: d });
            if (board[i2] === 0 && (candidates[i2] & bit)) elims.push({ index: i2, digit: d });
          }
          if (!collectAll && elims.length > prevLen) {
            return _makeElimStep(
              'K11',
              [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2],
              [], null, [d], elims,
              `X-Wing cho số ${d} trên hàng ${r1 + 1}, ${r2 + 1} loại bỏ số ${d} khỏi cột ${c1 + 1}, ${c2 + 1}`,
              `X-Wing for ${d} in rows ${r1 + 1} and ${r2 + 1} eliminates ${d} from columns ${c1 + 1} and ${c2 + 1}`,
              candidates
            );
          }
        }
      }

      // Cols -> Rows
      const colLines = [];
      for (let c = 0; c < 9; c++) {
        let mask = 0;
        for (let r = 0; r < 9; r++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) mask |= (1 << r);
        }
        if (POPCOUNT[mask] === 2) colLines.push({ c, mask });
      }
      for (let i = 0; i < colLines.length - 1; i++) {
        for (let j = i + 1; j < colLines.length; j++) {
          if (colLines[i].mask !== colLines[j].mask) continue;
          const c1 = colLines[i].c, c2 = colLines[j].c;
          const rows = [];
          for (let r = 0; r < 9; r++) if (colLines[i].mask & (1 << r)) rows.push(r);
          const r1 = rows[0], r2 = rows[1];
          const elims = collectAll ? allElims : [];
          const prevLen = elims.length;
          for (let c = 0; c < 9; c++) {
            if (c === c1 || c === c2) continue;
            const i1 = r1 * 9 + c, i2 = r2 * 9 + c;
            if (board[i1] === 0 && (candidates[i1] & bit)) elims.push({ index: i1, digit: d });
            if (board[i2] === 0 && (candidates[i2] & bit)) elims.push({ index: i2, digit: d });
          }
          if (!collectAll && elims.length > prevLen) {
            return _makeElimStep(
              'K11',
              [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2],
              [], null, [d], elims,
              `X-Wing cho số ${d} trên cột ${c1 + 1}, ${c2 + 1} loại bỏ số ${d} khỏi hàng ${r1 + 1}, ${r2 + 1}`,
              `X-Wing for ${d} in columns ${c1 + 1} and ${c2 + 1} eliminates ${d} from rows ${r1 + 1} and ${r2 + 1}`,
              candidates
            );
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K11', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K12: Skyscraper (rows & cols, Tier 3, weight 130)
  function _findK12(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;

      // Rows
      const rowPairs = [];
      for (let r = 0; r < 9; r++) {
        const cols = [];
        for (let c = 0; c < 9; c++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) cols.push(c);
        }
        if (cols.length === 2) rowPairs.push({ r, c0: cols[0], c1: cols[1] });
      }
      for (let i = 0; i < rowPairs.length - 1; i++) {
        const p1 = rowPairs[i];
        for (let j = i + 1; j < rowPairs.length; j++) {
          const p2 = rowPairs[j];
          const c1Arr = [p1.c0, p1.c1];
          const c2Arr = [p2.c0, p2.c1];
          for (let a = 0; a < 2; a++) {
            for (let b = 0; b < 2; b++) {
              if (c1Arr[a] !== c2Arr[b]) continue;
              const other1 = c1Arr[1 - a];
              const other2 = c2Arr[1 - b];
              if (other1 === other2) continue;
              const base1 = p1.r * 9 + c1Arr[a];
              const base2 = p2.r * 9 + c2Arr[b];
              const roof1 = p1.r * 9 + other1;
              const roof2 = p2.r * 9 + other2;
              const elims = collectAll ? allElims : [];
              const prevLen = elims.length;
              for (let e = 0; e < 81; e++) {
                if (e === roof1 || e === roof2 || board[e] !== 0 || !(candidates[e] & bit)) continue;
                if (arePeers(e, roof1) && arePeers(e, roof2)) {
                  elims.push({ index: e, digit: d });
                }
              }
              if (!collectAll && elims.length > prevLen) {
                return _makeElimStep(
                  'K12', [base1, base2, roof1, roof2], [roof1, roof2], null, [d], elims,
                  `Skyscraper cho số ${d} nối từ hàng ${p1.r + 1}, ${p2.r + 1} loại bỏ số ${d} tại ô thấy cả hai đỉnh`,
                  `Skyscraper for ${d} on rows ${p1.r + 1} and ${p2.r + 1} eliminates ${d} from cells seeing both roofs`,
                  candidates
                );
              }
            }
          }
        }
      }

      // Cols
      const colPairs = [];
      for (let c = 0; c < 9; c++) {
        const rows = [];
        for (let r = 0; r < 9; r++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) rows.push(r);
        }
        if (rows.length === 2) colPairs.push({ c, r0: rows[0], r1: rows[1] });
      }
      for (let i = 0; i < colPairs.length - 1; i++) {
        const p1 = colPairs[i];
        for (let j = i + 1; j < colPairs.length; j++) {
          const p2 = colPairs[j];
          const r1Arr = [p1.r0, p1.r1];
          const r2Arr = [p2.r0, p2.r1];
          for (let a = 0; a < 2; a++) {
            for (let b = 0; b < 2; b++) {
              if (r1Arr[a] !== r2Arr[b]) continue;
              const other1 = r1Arr[1 - a];
              const other2 = r2Arr[1 - b];
              if (other1 === other2) continue;
              const base1 = r1Arr[a] * 9 + p1.c;
              const base2 = r2Arr[b] * 9 + p2.c;
              const roof1 = other1 * 9 + p1.c;
              const roof2 = other2 * 9 + p2.c;
              const elims = collectAll ? allElims : [];
              const prevLen = elims.length;
              for (let e = 0; e < 81; e++) {
                if (e === roof1 || e === roof2 || board[e] !== 0 || !(candidates[e] & bit)) continue;
                if (arePeers(e, roof1) && arePeers(e, roof2)) {
                  elims.push({ index: e, digit: d });
                }
              }
              if (!collectAll && elims.length > prevLen) {
                return _makeElimStep(
                  'K12', [base1, base2, roof1, roof2], [roof1, roof2], null, [d], elims,
                  `Skyscraper cho số ${d} nối từ cột ${p1.c + 1}, ${p2.c + 1} loại bỏ số ${d} tại ô thấy cả hai đỉnh`,
                  `Skyscraper for ${d} on columns ${p1.c + 1} and ${p2.c + 1} eliminates ${d} from cells seeing both roofs`,
                  candidates
                );
              }
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K12', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K13: 2-String Kite (Tier 3, weight 150)
  function _findK13(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      const rowPairs = [];
      for (let r = 0; r < 9; r++) {
        const cells = [];
        for (let c = 0; c < 9; c++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) cells.push(idx);
        }
        if (cells.length === 2 && BOX_OF[cells[0]] !== BOX_OF[cells[1]]) {
          rowPairs.push(cells);
        }
      }
      const colPairs = [];
      for (let c = 0; c < 9; c++) {
        const cells = [];
        for (let r = 0; r < 9; r++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) cells.push(idx);
        }
        if (cells.length === 2 && BOX_OF[cells[0]] !== BOX_OF[cells[1]]) {
          colPairs.push(cells);
        }
      }
      for (let i = 0; i < rowPairs.length; i++) {
        const rp = rowPairs[i];
        for (let j = 0; j < colPairs.length; j++) {
          const cp = colPairs[j];
          for (let a = 0; a < 2; a++) {
            const rInBox = rp[a];
            const rEnd = rp[1 - a];
            for (let b = 0; b < 2; b++) {
              const cInBox = cp[b];
              const cEnd = cp[1 - b];
              if (rInBox === cInBox || rEnd === cEnd) continue;
              if (BOX_OF[rInBox] !== BOX_OF[cInBox]) continue;
              const target = ROW_OF[cEnd] * 9 + COL_OF[rEnd];
              if (target !== rEnd && target !== cEnd && board[target] === 0 && (candidates[target] & bit)) {
                if (!collectAll) {
                  return _makeElimStep(
                    'K13',
                    [rInBox, cInBox, rEnd, cEnd],
                    [rInBox, cInBox],
                    null, [d], [{ index: target, digit: d }],
                    `2-String Kite cho số ${d} loại bỏ số ${d} tại ô giao điểm ${cellLabelVi(target)}`,
                    `2-String Kite for ${d} eliminates ${d} at intersection ${cellLabelEn(target)}`,
                    candidates
                  );
                }
                allElims.push({ index: target, digit: d });
              }
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K13', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K14: BUG+1 (placement technique, strict parity check, Tier 3, weight 100)
  function _findK14(board, candidates, opts) {
    let pivot = -1;
    let emptyCount = 0;
    for (let i = 0; i < 81; i++) {
      if (board[i] !== 0) continue;
      emptyCount++;
      const pc = popcount(candidates[i]);
      if (pc === 2) continue;
      if (pc === 3 && pivot === -1) {
        pivot = i;
      } else {
        return null;
      }
    }
    if (pivot === -1 || emptyCount < 4) return null;

    const pRow = ROW_OF[pivot];
    const pCol = COL_OF[pivot];
    const pBox = BOX_OF[pivot];
    const pUnits = [pRow, 9 + pCol, 18 + pBox];

    let targetDigit = 0;
    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const isPivotUnit = (u === pUnits[0] || u === pUnits[1] || u === pUnits[2]);
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << d;
        let cnt = 0;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (board[idx] === 0 && (candidates[idx] & bit)) cnt++;
        }
        if (cnt === 0 || cnt === 2) continue;
        if (isPivotUnit && cnt === 3 && (candidates[pivot] & bit)) {
          if (targetDigit === 0) targetDigit = d;
          else if (targetDigit !== d) return null;
        } else {
          return null;
        }
      }
    }

    if (targetDigit === 0) return null;

    for (let ui = 0; ui < 3; ui++) {
      const unit = UNITS[pUnits[ui]];
      const bit = 1 << targetDigit;
      let cnt = 0;
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        if (board[idx] === 0 && (candidates[idx] & bit)) cnt++;
      }
      if (cnt !== 3) return null;
    }

    if (opts && opts.collectAll) {
      return _makeBatchPlace('K14', [{ index: pivot, value: targetDigit }]);
    }

    return _makePlacementStep(
      'K14', pivot, targetDigit, [pivot], [pivot], maskToDigits(candidates[pivot]),
      `BUG+1: để tránh thế hòa hai nghiệm, ô ${cellLabelVi(pivot)} buộc phải nhận số ${targetDigit}`,
      `BUG+1: to avoid a deadly bivalue pattern, ${cellLabelEn(pivot)} must be ${targetDigit}`,
      candidates
    );
  }

  // K15: Empty Rectangle (Tier 4, weight 140)
  function _findK15(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;

      // Precompute row & column strong links for digit d
      const rowLinks = [];
      for (let r = 0; r < 9; r++) {
        let c0 = -1, c1 = -1, cnt = 0;
        for (let c = 0; c < 9; c++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) {
            if (cnt === 0) c0 = idx;
            else if (cnt === 1) c1 = idx;
            cnt++;
            if (cnt > 2) break;
          }
        }
        if (cnt === 2) rowLinks.push([r, c0, c1]);
      }

      const colLinks = [];
      for (let c = 0; c < 9; c++) {
        let r0 = -1, r1 = -1, cnt = 0;
        for (let r = 0; r < 9; r++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) {
            if (cnt === 0) r0 = idx;
            else if (cnt === 1) r1 = idx;
            cnt++;
            if (cnt > 2) break;
          }
        }
        if (cnt === 2) colLinks.push([c, r0, r1]);
      }

      if (rowLinks.length === 0 && colLinks.length === 0) continue;

      for (let b = 0; b < 9; b++) {
        const box = UNITS[18 + b];
        const boxCells = [];
        for (let k = 0; k < 9; k++) {
          const idx = box[k];
          if (board[idx] === 0 && (candidates[idx] & bit)) boxCells.push(idx);
        }
        if (boxCells.length < 2) continue;

        const br = (b / 3) | 0;
        const bc = b % 3;
        const rStart = br * 3;
        const cStart = bc * 3;

        for (let erRow = rStart; erRow < rStart + 3; erRow++) {
          for (let erCol = cStart; erCol < cStart + 3; erCol++) {
            let validER = true;
            let hasRowBranch = false;
            let hasColBranch = false;
            for (let k = 0; k < boxCells.length; k++) {
              const ci = boxCells[k];
              const rr = ROW_OF[ci], cc = COL_OF[ci];
              if (rr !== erRow && cc !== erCol) { validER = false; break; }
              if (rr === erRow && cc !== erCol) hasRowBranch = true;
              if (cc === erCol && rr !== erRow) hasColBranch = true;
            }
            if (!validER || !hasRowBranch || !hasColBranch) continue;

            // Orientation A: Column strong link (p, q) outside box stack -> target at (otherRow, erCol)
            for (let li = 0; li < colLinks.length; li++) {
              const [cLink, p, q] = colLinks[li];
              if (((cLink / 3) | 0) === bc) continue;
              for (let side = 0; side < 2; side++) {
                const a = side === 0 ? p : q;
                const other = side === 0 ? q : p;
                if (ROW_OF[a] !== erRow) continue;
                const otherRow = ROW_OF[other];
                if (((otherRow / 3) | 0) === br) continue;
                const target = otherRow * 9 + erCol;
                if (board[target] === 0 && (candidates[target] & bit)) {
                  if (!collectAll) {
                    return _makeElimStep(
                      'K15', boxCells.concat([p, q]), [p, q], null, [d], [{ index: target, digit: d }],
                      `Hình chữ nhật rỗng cho số ${d} tại khối (${br + 1}, ${bc + 1}) kết hợp cột ${cLink + 1} loại bỏ số ${d} tại ${cellLabelVi(target)}`,
                      `Empty Rectangle for ${d} in box (${br + 1}, ${bc + 1}) with column ${cLink + 1} eliminates ${d} at ${cellLabelEn(target)}`,
                      candidates
                    );
                  }
                  allElims.push({ index: target, digit: d });
                }
              }
            }

            // Orientation B: Row strong link (p, q) outside box band -> target at (erRow, otherCol)
            for (let li = 0; li < rowLinks.length; li++) {
              const [rLink, p, q] = rowLinks[li];
              if (((rLink / 3) | 0) === br) continue;
              for (let side = 0; side < 2; side++) {
                const a = side === 0 ? p : q;
                const other = side === 0 ? q : p;
                if (COL_OF[a] !== erCol) continue;
                const otherCol = COL_OF[other];
                if (((otherCol / 3) | 0) === bc) continue;
                const target = erRow * 9 + otherCol;
                if (board[target] === 0 && (candidates[target] & bit)) {
                  if (!collectAll) {
                    return _makeElimStep(
                      'K15', boxCells.concat([p, q]), [p, q], null, [d], [{ index: target, digit: d }],
                      `Hình chữ nhật rỗng cho số ${d} tại khối (${br + 1}, ${bc + 1}) kết hợp hàng ${rLink + 1} loại bỏ số ${d} tại ${cellLabelVi(target)}`,
                      `Empty Rectangle for ${d} in box (${br + 1}, ${bc + 1}) with row ${rLink + 1} eliminates ${d} at ${cellLabelEn(target)}`,
                      candidates
                    );
                  }
                  allElims.push({ index: target, digit: d });
                }
              }
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K15', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K16: Finned / Sashimi X-Wing (rows->cols & cols->rows, Tier 4, weight 150)
  function _findK16(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;

      // Rows -> Cols
      const rowMasks = new Uint16Array(9);
      for (let r = 0; r < 9; r++) {
        let mask = 0;
        for (let c = 0; c < 9; c++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) mask |= (1 << c);
        }
        rowMasks[r] = mask;
      }

      for (let rBase = 0; rBase < 9; rBase++) {
        const bm = rowMasks[rBase];
        if (POPCOUNT[bm] !== 2) continue;
        let c1 = -1, c2 = -1;
        for (let c = 0; c < 9; c++) {
          if (bm & (1 << c)) {
            if (c1 === -1) c1 = c;
            else c2 = c;
          }
        }
        for (let rFin = 0; rFin < 9; rFin++) {
          if (rFin === rBase) continue;
          const fm = rowMasks[rFin];
          const fc = POPCOUNT[fm];
          if (fc < 2 || fc > 4) continue;
          const finColsMask = fm & ~bm;
          if (finColsMask === 0) continue;

          for (let side = 0; side < 2; side++) {
            const cCover = side === 0 ? c1 : c2;
            const cOther = side === 0 ? c2 : c1;
            if (!(fm & (1 << cOther))) continue;
            const finBC = (cCover / 3) | 0;
            const finBandMask = 7 << (finBC * 3);
            if ((finColsMask & ~finBandMask) !== 0) continue;

            const finBR = (rFin / 3) | 0;
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let rr = finBR * 3; rr < finBR * 3 + 3; rr++) {
              if (rr === rFin || rr === rBase) continue;
              const target = rr * 9 + cCover;
              if (board[target] === 0 && (candidates[target] & bit)) {
                elims.push({ index: target, digit: d });
              }
            }
            if (!collectAll && elims.length > prevLen) {
              const isSashimi = (fm & (1 << cCover)) === 0;
              const pat = [rBase * 9 + c1, rBase * 9 + c2, rFin * 9 + cOther];
              if (!isSashimi) pat.push(rFin * 9 + cCover);
              const fins = [];
              for (let c = finBC * 3; c < finBC * 3 + 3; c++) {
                if (finColsMask & (1 << c)) {
                  const fi = rFin * 9 + c;
                  pat.push(fi);
                  fins.push(fi);
                }
              }
              const tagEn = isSashimi ? 'Sashimi X-Wing' : 'Finned X-Wing';
              const tagVi = isSashimi ? 'Sashimi X-Wing' : 'Finned X-Wing';
              return _makeElimStep(
                'K16', pat, fins, null, [d], elims,
                `${tagVi} cho số ${d} trên hàng ${rBase + 1}, ${rFin + 1} loại bỏ số ${d} tại cột ${cCover + 1} trong khối vây`,
                `${tagEn} for ${d} on rows ${rBase + 1} and ${rFin + 1} eliminates ${d} in column ${cCover + 1} inside the fin box`,
                candidates,
                { en: tagEn, vi: `X-Wing có vây (${tagVi})` }
              );
            }
          }
        }
      }

      // Cols -> Rows
      const colMasks = new Uint16Array(9);
      for (let c = 0; c < 9; c++) {
        let mask = 0;
        for (let r = 0; r < 9; r++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) mask |= (1 << r);
        }
        colMasks[c] = mask;
      }

      for (let cBase = 0; cBase < 9; cBase++) {
        const bm = colMasks[cBase];
        if (POPCOUNT[bm] !== 2) continue;
        let r1 = -1, r2 = -1;
        for (let r = 0; r < 9; r++) {
          if (bm & (1 << r)) {
            if (r1 === -1) r1 = r;
            else r2 = r;
          }
        }
        for (let cFin = 0; cFin < 9; cFin++) {
          if (cFin === cBase) continue;
          const fm = colMasks[cFin];
          const fc = POPCOUNT[fm];
          if (fc < 2 || fc > 4) continue;
          const finRowsMask = fm & ~bm;
          if (finRowsMask === 0) continue;

          for (let side = 0; side < 2; side++) {
            const rCover = side === 0 ? r1 : r2;
            const rOther = side === 0 ? r2 : r1;
            if (!(fm & (1 << rOther))) continue;
            const finBR = (rCover / 3) | 0;
            const finBandMask = 7 << (finBR * 3);
            if ((finRowsMask & ~finBandMask) !== 0) continue;

            const finBC = (cFin / 3) | 0;
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let cc = finBC * 3; cc < finBC * 3 + 3; cc++) {
              if (cc === cFin || cc === cBase) continue;
              const target = rCover * 9 + cc;
              if (board[target] === 0 && (candidates[target] & bit)) {
                elims.push({ index: target, digit: d });
              }
            }
            if (!collectAll && elims.length > prevLen) {
              const isSashimi = (fm & (1 << rCover)) === 0;
              const pat = [r1 * 9 + cBase, r2 * 9 + cBase, rOther * 9 + cFin];
              if (!isSashimi) pat.push(rCover * 9 + cFin);
              const fins = [];
              for (let r = finBR * 3; r < finBR * 3 + 3; r++) {
                if (finRowsMask & (1 << r)) {
                  const fi = r * 9 + cFin;
                  pat.push(fi);
                  fins.push(fi);
                }
              }
              const tagEn = isSashimi ? 'Sashimi X-Wing' : 'Finned X-Wing';
              const tagVi = isSashimi ? 'Sashimi X-Wing' : 'Finned X-Wing';
              return _makeElimStep(
                'K16', pat, fins, null, [d], elims,
                `${tagVi} cho số ${d} trên cột ${cBase + 1}, ${cFin + 1} loại bỏ số ${d} tại hàng ${rCover + 1} trong khối vây`,
                `${tagEn} for ${d} on columns ${cBase + 1} and ${cFin + 1} eliminates ${d} in row ${rCover + 1} inside the fin box`,
                candidates,
                { en: tagEn, vi: `X-Wing có vây (${tagVi})` }
              );
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K16', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // Helper: list strong links (conjugate pairs) for a given digit
  function _getStrongLinks(board, candidates, d) {
    const bit = 1 << d;
    const links = [];
    const seen = new Set();
    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      let c0 = -1, c1 = -1, cnt = 0;
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        if (board[idx] === 0 && (candidates[idx] & bit)) {
          if (cnt === 0) c0 = idx;
          else if (cnt === 1) c1 = idx;
          cnt++;
          if (cnt > 2) break;
        }
      }
      if (cnt === 2) {
        const a = c0 < c1 ? c0 : c1;
        const b = c0 < c1 ? c1 : c0;
        const key = a * 81 + b;
        if (!seen.has(key)) {
          seen.add(key);
          links.push([a, b]);
        }
      }
    }
    return links;
  }

  // K17: W-Wing (Tier 4, weight 150)
  function _findK17(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    const bivalues = [];
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0 && popcount(candidates[i]) === 2) bivalues.push(i);
    }
    if (bivalues.length < 2) return null;

    const linksByDigit = new Array(10).fill(null);

    for (let i = 0; i < bivalues.length - 1; i++) {
      const u = bivalues[i];
      const mu = candidates[u];
      for (let j = i + 1; j < bivalues.length; j++) {
        const v = bivalues[j];
        if (candidates[v] !== mu) continue;
        if (arePeers(u, v)) continue;
        const ds = maskToDigits(mu);
        for (let di = 0; di < 2; di++) {
          const linkD = ds[di];
          const elimD = ds[1 - di];
          const elimBit = 1 << elimD;
          if (!linksByDigit[linkD]) linksByDigit[linkD] = _getStrongLinks(board, candidates, linkD);
          const links = linksByDigit[linkD];
          for (let li = 0; li < links.length; li++) {
            const [p, q] = links[li];
            if (p === u || p === v || q === u || q === v) continue;
            const matchDirect = arePeers(u, p) && arePeers(v, q);
            const matchCross = arePeers(u, q) && arePeers(v, p);
            if (!matchDirect && !matchCross) continue;
            const elims = collectAll ? allElims : [];
            const prevLen = elims.length;
            for (let e = 0; e < 81; e++) {
              if (e === u || e === v || board[e] !== 0 || !(candidates[e] & elimBit)) continue;
              if (arePeers(e, u) && arePeers(e, v)) {
                elims.push({ index: e, digit: elimD });
              }
            }
            if (!collectAll && elims.length > prevLen) {
              return _makeElimStep(
                'K17', [u, v, p, q], [u, v], null, [linkD, elimD], elims,
                `W-Wing nối cặp {${ds.join(', ')}} qua liên kết mạnh của số ${linkD}, loại số ${elimD} ở các ô thấy cả hai đầu`,
                `W-Wing links {${ds.join(', ')}} via a strong link on ${linkD}, eliminating ${elimD} from common peers`,
                candidates
              );
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K17', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K18: XY-Wing (Y-Wing, Tier 4, weight 160)
  function _findK18(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;
    const bivalues = [];
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0 && popcount(candidates[i]) === 2) bivalues.push(i);
    }
    for (let pi = 0; pi < bivalues.length; pi++) {
      const p = bivalues[pi];
      const mp = candidates[p];
      const [x, y] = maskToDigits(mp);
      const bx = 1 << x, by = 1 << y;
      const wingsX = [];
      const wingsY = [];
      const peers = PEERS_ARR[p];
      for (let k = 0; k < peers.length; k++) {
        const w = peers[k];
        if (board[w] !== 0 || popcount(candidates[w]) !== 2) continue;
        const mw = candidates[w];
        if (mw === mp) continue;
        if (mw & bx) wingsX.push(w);
        else if (mw & by) wingsY.push(w);
      }
      for (let i = 0; i < wingsX.length; i++) {
        const w1 = wingsX[i];
        const zBit = candidates[w1] & ~bx;
        for (let j = 0; j < wingsY.length; j++) {
          const w2 = wingsY[j];
          if ((candidates[w2] & ~by) !== zBit) continue;
          const z = getSingleDigit(zBit);
          const elims = collectAll ? allElims : [];
          const prevLen = elims.length;
          for (let e = 0; e < 81; e++) {
            if (e === p || e === w1 || e === w2 || board[e] !== 0 || !(candidates[e] & zBit)) continue;
            if (arePeers(e, w1) && arePeers(e, w2)) {
              elims.push({ index: e, digit: z });
            }
          }
          if (!collectAll && elims.length > prevLen) {
            return _makeElimStep(
              'K18', [p, w1, w2], [p], null, [x, y, z], elims,
              `XY-Wing bản lề ${cellLabelVi(p)} {${x}, ${y}} với hai cánh loại bỏ số ${z} khỏi các ô giao nhau`,
              `XY-Wing pivot ${cellLabelEn(p)} {${x}, ${y}} eliminates ${z} from cells seeing both pincers`,
              candidates
            );
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K18', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K19: XYZ-Wing (Tier 4, weight 180)
  function _findK19(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    for (let p = 0; p < 81; p++) {
      if (board[p] !== 0 || popcount(candidates[p]) !== 3) continue;
      const mp = candidates[p];
      const peers = PEERS_ARR[p];
      const wings = [];
      for (let k = 0; k < peers.length; k++) {
        const w = peers[k];
        if (board[w] === 0 && popcount(candidates[w]) === 2 && (candidates[w] & ~mp) === 0) {
          wings.push(w);
        }
      }
      if (wings.length < 2) continue;
      for (let i = 0; i < wings.length - 1; i++) {
        const w1 = wings[i];
        const m1 = candidates[w1];
        for (let j = i + 1; j < wings.length; j++) {
          const w2 = wings[j];
          const m2 = candidates[w2];
          if ((m1 | m2) !== mp) continue;
          const zBit = m1 & m2;
          if (popcount(zBit) !== 1) continue;
          const z = getSingleDigit(zBit);
          const elims = collectAll ? allElims : [];
          const prevLen = elims.length;
          for (let e = 0; e < 81; e++) {
            if (e === p || e === w1 || e === w2 || board[e] !== 0 || !(candidates[e] & zBit)) continue;
            if (arePeers(e, p) && arePeers(e, w1) && arePeers(e, w2)) {
              elims.push({ index: e, digit: z });
            }
          }
          if (!collectAll && elims.length > prevLen) {
            const ds = maskToDigits(mp);
            return _makeElimStep(
              'K19', [p, w1, w2], [p], null, ds, elims,
              `XYZ-Wing bản lề ${cellLabelVi(p)} {${ds.join(', ')}} loại bỏ số ${z} khỏi các ô thấy cả ba ô`,
              `XYZ-Wing pivot ${cellLabelEn(p)} {${ds.join(', ')}} eliminates ${z} from cells seeing all three`,
              candidates
            );
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K19', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K20: Unique Rectangle Types 1 - 4 (strictly 2 rows, 2 cols, 2 boxes, Tier 4, weight 140)
  function _findK20(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const type1Elims = collectAll ? [] : null;
    const type2Elims = collectAll ? [] : null;
    const type3Elims = collectAll ? [] : null;
    const type4Elims = collectAll ? [] : null;

    for (let r1 = 0; r1 < 8; r1++) {
      for (let r2 = r1 + 1; r2 < 9; r2++) {
        for (let c1 = 0; c1 < 8; c1++) {
          for (let c2 = c1 + 1; c2 < 9; c2++) {
            const a = r1 * 9 + c1;
            const b = r1 * 9 + c2;
            const c = r2 * 9 + c1;
            const d = r2 * 9 + c2;
            if (board[a] !== 0 || board[b] !== 0 || board[c] !== 0 || board[d] !== 0) continue;

            // Strictly verify rectangle spans EXACTLY 2 boxes
            const ba = BOX_OF[a], bb = BOX_OF[b], bc = BOX_OF[c], bd = BOX_OF[d];
            const sameBand = (ba === bb && bc === bd && ba !== bc);
            const sameStack = (ba === bc && bb === bd && ba !== bb);
            if (!sameBand && !sameStack) continue;

            const corners = [a, b, c, d];
            const common = candidates[a] & candidates[b] & candidates[c] & candidates[d];
            if (popcount(common) < 2) continue;

            const pairCandidates = maskToDigits(common);
            for (let pi = 0; pi < pairCandidates.length - 1; pi++) {
              const x = pairCandidates[pi];
              for (let pj = pi + 1; pj < pairCandidates.length; pj++) {
                const y = pairCandidates[pj];
                const pairMask = (1 << x) | (1 << y);
                const floor = [];
                const roof = [];
                for (let k = 0; k < 4; k++) {
                  const idx = corners[k];
                  if (candidates[idx] === pairMask) floor.push(idx);
                  else roof.push(idx);
                }

                // Type 1: 3 floor corners, 1 roof corner
                if (floor.length === 3 && roof.length === 1) {
                  const rf = roof[0];
                  if (!collectAll) {
                    return _makeElimStep(
                      'K20', corners, [rf], null, [x, y],
                      [{ index: rf, digit: x }, { index: rf, digit: y }],
                      `Hình chữ nhật duy nhất (loại 1) {${x}, ${y}} loại bỏ ${x}, ${y} khỏi ${cellLabelVi(rf)}`,
                      `Unique Rectangle (Type 1) {${x}, ${y}} eliminates ${x}, ${y} from ${cellLabelEn(rf)}`,
                      candidates,
                      { en: 'Unique Rectangle Type 1', vi: 'Hình chữ nhật duy nhất (loại 1)' }
                    );
                  }
                  type1Elims.push({ index: rf, digit: x }, { index: rf, digit: y });
                  continue;
                }

                if (floor.length !== 2 || roof.length !== 2) continue;
                const u = roof[0], v = roof[1];
                const exU = candidates[u] & ~pairMask;
                const exV = candidates[v] & ~pairMask;

                // Type 2: both roof cells share the exact same single extra digit z
                if (exU === exV && popcount(exU) === 1) {
                  const z = getSingleDigit(exU);
                  const elims = collectAll ? type2Elims : [];
                  const prevLen = elims.length;
                  for (let e = 0; e < 81; e++) {
                    if (e === a || e === b || e === c || e === d) continue;
                    if (board[e] === 0 && (candidates[e] & exU) && arePeers(e, u) && arePeers(e, v)) {
                      elims.push({ index: e, digit: z });
                    }
                  }
                  if (!collectAll && elims.length > prevLen) {
                    return _makeElimStep(
                      'K20', corners, [u, v], null, [x, y, z], elims,
                      `Hình chữ nhật duy nhất (loại 2) {${x}, ${y}} loại bỏ số ${z} khỏi các ô thấy cả hai ô mái`,
                      `Unique Rectangle (Type 2) {${x}, ${y}} eliminates ${z} from cells seeing both roof cells`,
                      candidates,
                      { en: 'Unique Rectangle Type 2', vi: 'Hình chữ nhật duy nhất (loại 2)' }
                    );
                  }
                }

                // Shared units for Types 3 and 4
                const sharedUnits = [];
                if (ROW_OF[u] === ROW_OF[v]) sharedUnits.push(ROW_OF[u]);
                if (COL_OF[u] === COL_OF[v]) sharedUnits.push(9 + COL_OF[u]);
                if (BOX_OF[u] === BOX_OF[v]) sharedUnits.push(18 + BOX_OF[u]);

                // Type 3: roof cells form a virtual cell holding extra = exU | exV
                if (sharedUnits.length > 0) {
                  const extra = exU | exV;
                  const extraCnt = popcount(extra);
                  if (extraCnt >= 2 && extraCnt <= 3) {
                    for (let sui = 0; sui < sharedUnits.length; sui++) {
                      const uid = sharedUnits[sui];
                      const unit = UNITS[uid];
                      const others = [];
                      for (let k = 0; k < 9; k++) {
                        const idx = unit[k];
                        if (idx === u || idx === v || board[idx] !== 0) continue;
                        if (popcount(candidates[idx]) >= 2 && (candidates[idx] & ~extra) === 0) {
                          others.push(idx);
                        }
                      }
                      const need = extraCnt - 1;
                      if (need === 1 && others.length >= 1) {
                        for (let oi = 0; oi < others.length; oi++) {
                          const p1 = others[oi];
                          const elims = collectAll ? type3Elims : [];
                          const prevLen = elims.length;
                          for (let k = 0; k < 9; k++) {
                            const idx = unit[k];
                            if (idx === u || idx === v || idx === p1 || board[idx] !== 0) continue;
                            const rem = candidates[idx] & extra;
                            if (rem) {
                              for (let dg = 1; dg <= 9; dg++) {
                                if (rem & (1 << dg)) elims.push({ index: idx, digit: dg });
                              }
                            }
                          }
                          if (!collectAll && elims.length > prevLen) {
                            const ds = maskToDigits(extra);
                            return _makeElimStep(
                              'K20', corners.concat([p1]), [u, v], null, [x, y].concat(ds), elims,
                              `Hình chữ nhật duy nhất (loại 3) tạo bộ đôi ảo {${ds.join(', ')}} trong ${unitLabelVi(uid)}`,
                              `Unique Rectangle (Type 3) forms a virtual pair {${ds.join(', ')}} in ${unitLabelEn(uid)}`,
                              candidates,
                              { en: 'Unique Rectangle Type 3', vi: 'Hình chữ nhật duy nhất (loại 3)' }
                            );
                          }
                        }
                      } else if (need === 2 && others.length >= 2) {
                        for (let oi = 0; oi < others.length - 1; oi++) {
                          for (let oj = oi + 1; oj < others.length; oj++) {
                            const p1 = others[oi], p2 = others[oj];
                            if ((candidates[p1] | candidates[p2]) === extra || popcount(candidates[p1] | candidates[p2]) >= 2) {
                              const elims = collectAll ? type3Elims : [];
                              const prevLen = elims.length;
                              for (let k = 0; k < 9; k++) {
                                const idx = unit[k];
                                if (idx === u || idx === v || idx === p1 || idx === p2 || board[idx] !== 0) continue;
                                const rem = candidates[idx] & extra;
                                if (rem) {
                                  for (let dg = 1; dg <= 9; dg++) {
                                    if (rem & (1 << dg)) elims.push({ index: idx, digit: dg });
                                  }
                                }
                              }
                              if (!collectAll && elims.length > prevLen) {
                                const ds = maskToDigits(extra);
                                return _makeElimStep(
                                  'K20', corners.concat([p1, p2]), [u, v], null, [x, y].concat(ds), elims,
                                  `Hình chữ nhật duy nhất (loại 3) tạo bộ ba ảo {${ds.join(', ')}} trong ${unitLabelVi(uid)}`,
                                  `Unique Rectangle (Type 3) forms a virtual triple {${ds.join(', ')}} in ${unitLabelEn(uid)}`,
                                  candidates,
                                  { en: 'Unique Rectangle Type 3', vi: 'Hình chữ nhật duy nhất (loại 3)' }
                                );
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }

                // Type 4: one of {x, y} is locked strongly to u, v in a shared unit
                for (let sui = 0; sui < sharedUnits.length; sui++) {
                  const uid = sharedUnits[sui];
                  const unit = UNITS[uid];
                  for (let side = 0; side < 2; side++) {
                    const lockedD = side === 0 ? x : y;
                    const elimD = side === 0 ? y : x;
                    const lockedBit = 1 << lockedD;
                    let cnt = 0;
                    for (let k = 0; k < 9; k++) {
                      const idx = unit[k];
                      if (board[idx] === 0 && (candidates[idx] & lockedBit)) cnt++;
                    }
                    if (cnt === 2) {
                      if (!collectAll) {
                        return _makeElimStep(
                          'K20', corners, [u, v], null, [x, y],
                          [
                            { index: u, digit: elimD },
                            { index: v, digit: elimD }
                          ],
                          `Hình chữ nhật duy nhất (loại 4): số ${lockedD} khóa ở hai ô mái nên loại số ${elimD} tại ${cellLabelVi(u)}, ${cellLabelVi(v)}`,
                          `Unique Rectangle (Type 4): ${lockedD} is locked to the roof, eliminating ${elimD} from ${cellLabelEn(u)} and ${cellLabelEn(v)}`,
                          candidates,
                          { en: 'Unique Rectangle Type 4', vi: 'Hình chữ nhật duy nhất (loại 4)' }
                        );
                      }
                      type4Elims.push({ index: u, digit: elimD }, { index: v, digit: elimD });
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    if (collectAll) {
      if (type1Elims.length > 0) return _makeBatchElim('K20', type1Elims);
      if (type2Elims.length > 0) return _makeBatchElim('K20', type2Elims);
      if (type3Elims.length > 0) return _makeBatchElim('K20', type3Elims);
      if (type4Elims.length > 0) return _makeBatchElim('K20', type4Elims);
    }
    return null;
  }

  // K21: Swordfish (3-Fish, rows->cols & cols->rows, Tier 4, weight 180)
  function _findK21(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;

      // Rows -> Cols
      const rowLines = [];
      for (let r = 0; r < 9; r++) {
        let mask = 0;
        for (let c = 0; c < 9; c++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) mask |= (1 << c);
        }
        const pc = POPCOUNT[mask];
        if (pc >= 2 && pc <= 3) rowLines.push({ r, mask });
      }
      if (rowLines.length >= 3) {
        for (let i = 0; i < rowLines.length - 2; i++) {
          const r1 = rowLines[i];
          for (let j = i + 1; j < rowLines.length - 1; j++) {
            const r2 = rowLines[j];
            const m12 = r1.mask | r2.mask;
            if (POPCOUNT[m12] > 3) continue;
            for (let l = j + 1; l < rowLines.length; l++) {
              const r3 = rowLines[l];
              const union = m12 | r3.mask;
              if (POPCOUNT[union] !== 3) continue;
              const cols = [];
              for (let c = 0; c < 9; c++) if (union & (1 << c)) cols.push(c);
              const elims = collectAll ? allElims : [];
              const prevLen = elims.length;
              for (let r = 0; r < 9; r++) {
                if (r === r1.r || r === r2.r || r === r3.r) continue;
                for (let ci = 0; ci < 3; ci++) {
                  const idx = r * 9 + cols[ci];
                  if (board[idx] === 0 && (candidates[idx] & bit)) {
                    elims.push({ index: idx, digit: d });
                  }
                }
              }
              if (!collectAll && elims.length > prevLen) {
                const pat = [];
                const rs = [r1, r2, r3];
                for (let ri = 0; ri < 3; ri++) {
                  for (let ci = 0; ci < 3; ci++) {
                    if (rs[ri].mask & (1 << cols[ci])) pat.push(rs[ri].r * 9 + cols[ci]);
                  }
                }
                return _makeElimStep(
                  'K21', pat, [], null, [d], elims,
                  `Swordfish cho số ${d} trên 3 hàng loại bỏ số ${d} khỏi cột ${cols.map(x => x + 1).join(', ')}`,
                  `Swordfish for ${d} in 3 rows eliminates ${d} from columns ${cols.map(x => x + 1).join(', ')}`,
                  candidates
                );
              }
            }
          }
        }
      }

      // Cols -> Rows
      const colLines = [];
      for (let c = 0; c < 9; c++) {
        let mask = 0;
        for (let r = 0; r < 9; r++) {
          const idx = r * 9 + c;
          if (board[idx] === 0 && (candidates[idx] & bit)) mask |= (1 << r);
        }
        const pc = POPCOUNT[mask];
        if (pc >= 2 && pc <= 3) colLines.push({ c, mask });
      }
      if (colLines.length >= 3) {
        for (let i = 0; i < colLines.length - 2; i++) {
          const c1 = colLines[i];
          for (let j = i + 1; j < colLines.length - 1; j++) {
            const c2 = colLines[j];
            const m12 = c1.mask | c2.mask;
            if (POPCOUNT[m12] > 3) continue;
            for (let l = j + 1; l < colLines.length; l++) {
              const c3 = colLines[l];
              const union = m12 | c3.mask;
              if (POPCOUNT[union] !== 3) continue;
              const rows = [];
              for (let r = 0; r < 9; r++) if (union & (1 << r)) rows.push(r);
              const elims = collectAll ? allElims : [];
              const prevLen = elims.length;
              for (let c = 0; c < 9; c++) {
                if (c === c1.c || c === c2.c || c === c3.c) continue;
                for (let ri = 0; ri < 3; ri++) {
                  const idx = rows[ri] * 9 + c;
                  if (board[idx] === 0 && (candidates[idx] & bit)) {
                    elims.push({ index: idx, digit: d });
                  }
                }
              }
              if (!collectAll && elims.length > prevLen) {
                const pat = [];
                const cs = [c1, c2, c3];
                for (let ci = 0; ci < 3; ci++) {
                  for (let ri = 0; ri < 3; ri++) {
                    if (cs[ci].mask & (1 << rows[ri])) pat.push(rows[ri] * 9 + cs[ci].c);
                  }
                }
                return _makeElimStep(
                  'K21', pat, [], null, [d], elims,
                  `Swordfish cho số ${d} trên 3 cột loại bỏ số ${d} khỏi hàng ${rows.map(x => x + 1).join(', ')}`,
                  `Swordfish for ${d} in 3 columns eliminates ${d} from rows ${rows.map(x => x + 1).join(', ')}`,
                  candidates
                );
              }
            }
          }
        }
      }
    }
    return collectAll ? _makeBatchElim('K21', allElims, _countDistinctElimDigits(allElims)) : null;
  }

  // K22: X-Chain / Simple Coloring (Tier 5, weight 200)
  function _findK22(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const maxLen = (opts && opts.maxChainLen) ? opts.maxChainLen : 10;
    const linksByDigit = new Array(10);

    // Phase 1: Simple Coloring (Color Wrap first, then Color Trap)
    const wrapElims = collectAll ? [] : null;
    const trapElims = collectAll ? [] : null;

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      const links = _getStrongLinks(board, candidates, d);
      linksByDigit[d] = links;
      if (links.length < 2) continue;

      const adj = new Map();
      for (let i = 0; i < links.length; i++) {
        const [a, b] = links[i];
        if (!adj.has(a)) adj.set(a, []);
        if (!adj.has(b)) adj.set(b, []);
        adj.get(a).push(b);
        adj.get(b).push(a);
      }

      const visited = new Set();
      for (const start of adj.keys()) {
        if (visited.has(start)) continue;
        const colorOf = new Map();
        const colorA = [];
        const colorB = [];
        const queue = [start];
        colorOf.set(start, 0);
        visited.add(start);
        let qHead = 0;
        let oddCycle = false;

        while (qHead < queue.length) {
          const cur = queue[qHead++];
          const col = colorOf.get(cur);
          if (col === 0) colorA.push(cur);
          else colorB.push(cur);
          const nbrs = adj.get(cur);
          for (let ni = 0; ni < nbrs.length; ni++) {
            const nxt = nbrs[ni];
            if (!colorOf.has(nxt)) {
              colorOf.set(nxt, 1 - col);
              visited.add(nxt);
              queue.push(nxt);
            } else if (colorOf.get(nxt) === col) {
              oddCycle = true;
            }
          }
        }
        if (oddCycle || colorA.length + colorB.length < 3) continue;

        let wrapA = false;
        for (let i = 0; i < colorA.length - 1 && !wrapA; i++) {
          for (let j = i + 1; j < colorA.length; j++) {
            if (arePeers(colorA[i], colorA[j])) { wrapA = true; break; }
          }
        }
        let wrapB = false;
        for (let i = 0; i < colorB.length - 1 && !wrapB; i++) {
          for (let j = i + 1; j < colorB.length; j++) {
            if (arePeers(colorB[i], colorB[j])) { wrapB = true; break; }
          }
        }

        if (wrapA && !wrapB) {
          if (!collectAll) {
            const elims = colorA.map(idx => ({ index: idx, digit: d }));
            return _makeElimStep(
              'K22', colorA.concat(colorB), [], { a: colorA, b: colorB }, [d], elims,
              `Tô màu đơn sắc (trùng màu): hai ô cùng màu của số ${d} xung đột nên loại toàn bộ nhóm màu sai`,
              `Simple Coloring (Color Wrap): two same-color cells for ${d} conflict, eliminating that color`,
              candidates,
              { en: 'Simple Coloring (Wrap)', vi: 'Tô màu đơn sắc (trùng màu)' }
            );
          }
          for (let i = 0; i < colorA.length; i++) wrapElims.push({ index: colorA[i], digit: d });
          continue;
        }
        if (wrapB && !wrapA) {
          if (!collectAll) {
            const elims = colorB.map(idx => ({ index: idx, digit: d }));
            return _makeElimStep(
              'K22', colorA.concat(colorB), [], { a: colorA, b: colorB }, [d], elims,
              `Tô màu đơn sắc (trùng màu): hai ô cùng màu của số ${d} xung đột nên loại toàn bộ nhóm màu sai`,
              `Simple Coloring (Color Wrap): two same-color cells for ${d} conflict, eliminating that color`,
              candidates,
              { en: 'Simple Coloring (Wrap)', vi: 'Tô màu đơn sắc (trùng màu)' }
            );
          }
          for (let i = 0; i < colorB.length; i++) wrapElims.push({ index: colorB[i], digit: d });
          continue;
        }

        if (!wrapA && !wrapB && colorA.length > 0 && colorB.length > 0) {
          const elims = collectAll ? trapElims : [];
          const prevLen = elims.length;
          for (let e = 0; e < 81; e++) {
            if (colorOf.has(e) || board[e] !== 0 || !(candidates[e] & bit)) continue;
            let seesA = false, seesB = false;
            for (let i = 0; i < colorA.length; i++) {
              if (arePeers(e, colorA[i])) { seesA = true; break; }
            }
            if (!seesA) continue;
            for (let i = 0; i < colorB.length; i++) {
              if (arePeers(e, colorB[i])) { seesB = true; break; }
            }
            if (seesB) elims.push({ index: e, digit: d });
          }
          if (!collectAll && elims.length > prevLen) {
            return _makeElimStep(
              'K22', colorA.concat(colorB), [], { a: colorA, b: colorB }, [d], elims,
              `Tô màu đơn sắc (kẹp màu): ô thấy cả hai nhóm màu đối lập nên loại bỏ số ${d}`,
              `Simple Coloring (Color Trap): cells seeing both opposite colors cannot be ${d}`,
              candidates,
              { en: 'Simple Coloring (Trap)', vi: 'Tô màu đơn sắc (kẹp màu)' }
            );
          }
        }
      }
    }

    if (collectAll) {
      if (wrapElims.length > 0) return _makeBatchElim('K22', wrapElims, _countDistinctElimDigits(wrapElims));
      if (trapElims.length > 0) return _makeBatchElim('K22', trapElims, _countDistinctElimDigits(trapElims));
    }

    // Phase 2: X-Chain (shortest even alternating length 4..maxLen)
    let bestLen = maxLen + 1;
    let bestElims = [];
    let bestHint = null;

    const distOdd = new Uint8Array(81);
    const distEven = new Uint8Array(81);
    const parentOdd = new Int8Array(81);
    const parentEven = new Int8Array(81);

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      const links = linksByDigit[d];
      if (!links || links.length < 2) continue;

      const strongAdj = new Array(81);
      for (let i = 0; i < links.length; i++) {
        const [a, b] = links[i];
        if (!strongAdj[a]) strongAdj[a] = [];
        if (!strongAdj[b]) strongAdj[b] = [];
        strongAdj[a].push(b);
        strongAdj[b].push(a);
      }

      const candCells = [];
      for (let i = 0; i < 81; i++) {
        if (board[i] === 0 && (candidates[i] & bit)) candCells.push(i);
      }
      if (candCells.length < 4) continue;

      const weakAdj = new Array(81);
      for (let i = 0; i < candCells.length; i++) {
        const u = candCells[i];
        const list = [];
        const peers = PEERS_ARR[u];
        for (let k = 0; k < peers.length; k++) {
          const p = peers[k];
          if (board[p] === 0 && (candidates[p] & bit)) list.push(p);
        }
        weakAdj[u] = list;
      }

      for (let si = 0; si < candCells.length; si++) {
        const start = candCells[si];
        if (!strongAdj[start]) continue;

        distOdd.fill(0);
        distEven.fill(0);
        if (!collectAll) {
          parentOdd.fill(-1);
          parentEven.fill(-1);
        }

        const qCell = [start];
        const qPar = [0]; // 0 = odd (need strong link), 1 = even (need weak link)
        distOdd[start] = 1;
        let qHead = 0;

        while (qHead < qCell.length) {
          const cur = qCell[qHead];
          const par = qPar[qHead++];
          const curLen = par === 0 ? distOdd[cur] : distEven[cur];
          const limit = Math.min(maxLen, collectAll ? bestLen : bestLen - 1);
          if (curLen >= limit) continue;

          if (par === 0) {
            const sNbrs = strongAdj[cur];
            if (!sNbrs) continue;
            const nextLen = curLen + 1;
            for (let ni = 0; ni < sNbrs.length; ni++) {
              const nxt = sNbrs[ni];
              if (distEven[nxt] !== 0) continue;
              distEven[nxt] = nextLen;
              if (!collectAll) parentEven[nxt] = cur;
              if (nextLen < limit) {
                qCell.push(nxt);
                qPar.push(1);
              }
              if (nextLen >= 4) {
                // Common peers of start and nxt (works even if nxt === start, meaning start must be d)
                const elims = [];
                for (let ci = 0; ci < candCells.length; ci++) {
                  const e = candCells[ci];
                  if (e === start || e === nxt) continue;
                  if (arePeers(e, start) && arePeers(e, nxt)) {
                    elims.push({ index: e, digit: d });
                  }
                }
                if (elims.length > 0) {
                  if (collectAll) {
                    if (nextLen < bestLen) {
                      bestLen = nextLen;
                      bestElims = elims;
                    } else if (nextLen === bestLen) {
                      for (let ei = 0; ei < elims.length; ei++) bestElims.push(elims[ei]);
                    }
                  } else if (nxt !== start && nextLen < bestLen) {
                    const path = [];
                    let p = nxt, pp = 1;
                    while (p !== -1) {
                      path.push(p);
                      p = pp === 1 ? parentEven[p] : parentOdd[p];
                      pp = 1 - pp;
                    }
                    path.reverse();
                    const pathSet = new Set(path);
                    if (path.length === nextLen && pathSet.size === path.length) {
                      const cleanElims = elims.filter(el => !pathSet.has(el.index));
                      if (cleanElims.length > 0) {
                        bestLen = nextLen;
                        bestHint = { d, path, start, end: nxt, elims: cleanElims };
                      }
                    }
                  }
                }
              }
            }
          } else {
            const wNbrs = weakAdj[cur];
            if (!wNbrs) continue;
            const nextLen = curLen + 1;
            for (let ni = 0; ni < wNbrs.length; ni++) {
              const nxt = wNbrs[ni];
              if (distOdd[nxt] !== 0) continue;
              if (!strongAdj[nxt]) continue;
              distOdd[nxt] = nextLen;
              if (!collectAll) parentOdd[nxt] = cur;
              if (nextLen < limit) {
                qCell.push(nxt);
                qPar.push(0);
              }
            }
          }
        }
      }
    }

    if (collectAll) {
      return _makeBatchElim('K22', bestElims, _countDistinctElimDigits(bestElims));
    }
    if (bestHint) {
      const { d, path, start, end, elims } = bestHint;
      const colorA = [];
      const colorB = [];
      for (let i = 0; i < path.length; i++) {
        if ((i & 1) === 0) colorA.push(path[i]);
        else colorB.push(path[i]);
      }
      return _makeElimStep(
        'K22', path, [start, end], { a: colorA, b: colorB }, [d], elims,
        `Chuỗi X dài ${path.length} ô cho số ${d} từ ${cellLabelVi(start)} đến ${cellLabelVi(end)} loại bỏ số ${d}`,
        `X-Chain of length ${path.length} for ${d} from ${cellLabelEn(start)} to ${cellLabelEn(end)} eliminates ${d}`,
        candidates,
        { en: 'X-Chain', vi: 'Chuỗi X (X-Chain)' }
      );
    }
    return null;
  }

  // K23: XY-Chain (bivalue chain length 4..maxLen, Tier 5, weight 260)
  function _findK23(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const maxLen = (opts && opts.maxChainLen) ? opts.maxChainLen : 10;

    const bivalues = [];
    const isBivalue = new Uint8Array(81);
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0 && popcount(candidates[i]) === 2) {
        bivalues.push(i);
        isBivalue[i] = 1;
      }
    }
    if (bivalues.length < 4) return null;

    const bvPeers = new Array(81);
    for (let i = 0; i < bivalues.length; i++) {
      const u = bivalues[i];
      const peers = PEERS_ARR[u];
      const list = [];
      for (let k = 0; k < peers.length; k++) {
        if (isBivalue[peers[k]]) list.push(peers[k]);
      }
      bvPeers[u] = list;
    }

    let bestLen = maxLen + 1;
    let bestElims = [];
    let bestHint = null;

    const dist = new Uint8Array(810);
    const parentState = new Int16Array(810);

    for (let si = 0; si < bivalues.length; si++) {
      const start = bivalues[si];
      const [d0, d1] = maskToDigits(candidates[start]);
      const startChoices = [[d0, d1], [d1, d0]];

      for (let ci = 0; ci < 2; ci++) {
        const targetD = startChoices[ci][0];
        const firstCarry = startChoices[ci][1];
        const targetBit = 1 << targetD;

        dist.fill(0);
        if (!collectAll) parentState.fill(-1);

        const initS = start * 10 + firstCarry;
        dist[initS] = 1;
        const queue = [initS];
        let qHead = 0;

        while (qHead < queue.length) {
          const curS = queue[qHead++];
          const len = dist[curS];
          const limit = Math.min(maxLen, collectAll ? bestLen : bestLen - 1);
          if (len >= limit) continue;

          const cur = (curS / 10) | 0;
          const carry = curS - cur * 10;
          const carryBit = 1 << carry;
          const nbrs = bvPeers[cur];
          const nextLen = len + 1;

          for (let ni = 0; ni < nbrs.length; ni++) {
            const nxt = nbrs[ni];
            const mn = candidates[nxt];
            if (!(mn & carryBit)) continue;

            const nextCarry = getSingleDigit(mn & ~carryBit);
            const nextS = nxt * 10 + nextCarry;
            if (dist[nextS] !== 0) continue;

            dist[nextS] = nextLen;
            if (!collectAll) parentState[nextS] = curS;
            if (nextLen < limit) queue.push(nextS);

            if (nextLen >= 4 && nextCarry === targetD) {
              const elims = [];
              for (let e = 0; e < 81; e++) {
                if (e === start || e === nxt || board[e] !== 0 || !(candidates[e] & targetBit)) continue;
                if (arePeers(e, start) && arePeers(e, nxt)) {
                  elims.push({ index: e, digit: targetD });
                }
              }
              if (elims.length > 0) {
                if (collectAll) {
                  if (nextLen < bestLen) {
                    bestLen = nextLen;
                    bestElims = elims;
                  } else if (nextLen === bestLen) {
                    for (let ei = 0; ei < elims.length; ei++) bestElims.push(elims[ei]);
                  }
                } else if (nxt !== start && nextLen < bestLen) {
                  const path = [];
                  for (let ps = nextS; ps !== -1; ps = parentState[ps]) {
                    path.push((ps / 10) | 0);
                  }
                  path.reverse();
                  const pathSet = new Set(path);
                  if (path.length === nextLen && pathSet.size === path.length) {
                    const cleanElims = elims.filter(el => !pathSet.has(el.index));
                    if (cleanElims.length > 0) {
                      bestLen = nextLen;
                      bestHint = { targetD, path, start, end: nxt, elims: cleanElims };
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    if (collectAll) {
      return _makeBatchElim('K23', bestElims, _countDistinctElimDigits(bestElims));
    }
    if (bestHint) {
      const { targetD, path, start, end, elims } = bestHint;
      return _makeElimStep(
        'K23', path, [start, end], null, [targetD], elims,
        `XY-Chain dài ${path.length} ô từ ${cellLabelVi(start)} đến ${cellLabelVi(end)} loại bỏ số ${targetD}`,
        `XY-Chain of length ${path.length} from ${cellLabelEn(start)} to ${cellLabelEn(end)} eliminates ${targetD}`,
        candidates
      );
    }
    return null;
  }

  // K24: 3D Medusa (Rules 1 - 6 across strong-link candidate components, Tier 5, weight 300)
  function _findK24(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    // Build strong-link candidate graph (node id = cell * 10 + digit)
    const adj = new Array(810);
    const activeNodes = [];
    function addEdge(u, v) {
      if (!adj[u]) { adj[u] = [v]; activeNodes.push(u); }
      else if (adj[u].indexOf(v) === -1) adj[u].push(v);
      if (!adj[v]) { adj[v] = [u]; activeNodes.push(v); }
      else if (adj[v].indexOf(u) === -1) adj[v].push(u);
    }

    // 1. Bivalue cell strong links
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0 && popcount(candidates[i]) === 2) {
        const [d1, d2] = maskToDigits(candidates[i]);
        addEdge(i * 10 + d1, i * 10 + d2);
      }
    }

    // 2. Unit conjugate pair strong links
    for (let d = 1; d <= 9; d++) {
      const links = _getStrongLinks(board, candidates, d);
      for (let i = 0; i < links.length; i++) {
        addEdge(links[i][0] * 10 + d, links[i][1] * 10 + d);
      }
    }

    if (activeNodes.length < 3) return null;

    const colorOf = new Int8Array(810);
    colorOf.fill(-1);

    const digitsInA = new Uint16Array(81);
    const digitsInB = new Uint16Array(81);
    const seenALo = new Int32Array(10);
    const seenAMid = new Int32Array(10);
    const seenAHi = new Int32Array(10);
    const seenBLo = new Int32Array(10);
    const seenBMid = new Int32Array(10);
    const seenBHi = new Int32Array(10);

    function buildHintVisuals(colorA, colorB, digitsSet) {
      const pureA = [];
      const pureB = [];
      const mixed = [];
      const touched = new Set();
      for (let i = 0; i < colorA.length; i++) touched.add((colorA[i] / 10) | 0);
      for (let i = 0; i < colorB.length; i++) touched.add((colorB[i] / 10) | 0);
      touched.forEach(cell => {
        const inA = digitsInA[cell] !== 0;
        const inB = digitsInB[cell] !== 0;
        if (inA && inB) mixed.push(cell);
        else if (inA) pureA.push(cell);
        else pureB.push(cell);
      });
      return {
        pattern: Array.from(touched),
        pivots: mixed,
        colorGroups: { a: pureA, b: pureB },
        digits: Array.from(digitsSet)
      };
    }

    for (let ni = 0; ni < activeNodes.length; ni++) {
      const start = activeNodes[ni];
      if (colorOf[start] !== -1) continue;

      const colorA = [];
      const colorB = [];
      const queue = [start];
      colorOf[start] = 0;
      let qHead = 0;
      let oddCycle = false;

      while (qHead < queue.length) {
        const cur = queue[qHead++];
        const col = colorOf[cur];
        if (col === 0) colorA.push(cur);
        else colorB.push(cur);
        const nbrs = adj[cur];
        for (let k = 0; k < nbrs.length; k++) {
          const nxt = nbrs[k];
          if (colorOf[nxt] === -1) {
            colorOf[nxt] = 1 - col;
            queue.push(nxt);
          } else if (colorOf[nxt] === col) {
            oddCycle = true;
          }
        }
      }

      if (oddCycle || colorA.length + colorB.length < 3) continue;

      digitsInA.fill(0);
      digitsInB.fill(0);
      seenALo.fill(0); seenAMid.fill(0); seenAHi.fill(0);
      seenBLo.fill(0); seenBMid.fill(0); seenBHi.fill(0);

      let elimA = false;
      let elimB = false;
      const cellsInA = Array.from({ length: 10 }, () => []);
      const cellsInB = Array.from({ length: 10 }, () => []);
      const compDigits = new Set();

      for (let i = 0; i < colorA.length; i++) {
        const node = colorA[i];
        const cell = (node / 10) | 0;
        const d = node - cell * 10;
        digitsInA[cell] |= (1 << d);
        cellsInA[d].push(cell);
        seenALo[d] |= PEER_LO[cell];
        seenAMid[d] |= PEER_MID[cell];
        seenAHi[d] |= PEER_HI[cell];
        compDigits.add(d);
      }
      for (let i = 0; i < colorB.length; i++) {
        const node = colorB[i];
        const cell = (node / 10) | 0;
        const d = node - cell * 10;
        digitsInB[cell] |= (1 << d);
        cellsInB[d].push(cell);
        seenBLo[d] |= PEER_LO[cell];
        seenBMid[d] |= PEER_MID[cell];
        seenBHi[d] |= PEER_HI[cell];
        compDigits.add(d);
      }

      // Rule 1: Two candidates of same color in the same cell
      for (let i = 0; i < 81; i++) {
        if (popcount(digitsInA[i]) >= 2) elimA = true;
        if (popcount(digitsInB[i]) >= 2) elimB = true;
      }

      // Rule 2: Two candidates of same digit and same color see each other
      for (let d = 1; d <= 9; d++) {
        const ca = cellsInA[d];
        for (let i = 0; i < ca.length - 1 && !elimA; i++) {
          for (let j = i + 1; j < ca.length; j++) {
            if (arePeers(ca[i], ca[j])) { elimA = true; break; }
          }
        }
        const cb = cellsInB[d];
        for (let i = 0; i < cb.length - 1 && !elimB; i++) {
          for (let j = i + 1; j < cb.length; j++) {
            if (arePeers(cb[i], cb[j])) { elimB = true; break; }
          }
        }
      }

      // Rule 6: An empty cell loses all candidates if color X is true
      for (let i = 0; i < 81 && (!elimA || !elimB); i++) {
        if (board[i] !== 0) continue;
        const cm = candidates[i];
        if (cm === 0) continue;
        const w = (i / 27) | 0;
        const bBit = 1 << (i - w * 27);

        if (!elimA && digitsInA[i] === 0) {
          let allKilled = true;
          for (let d = 1; d <= 9; d++) {
            const dBit = 1 << d;
            if (!(cm & dBit)) continue;
            if (digitsInB[i] & dBit) continue;
            const seenW = w === 0 ? seenALo[d] : (w === 1 ? seenAMid[d] : seenAHi[d]);
            if (!(seenW & bBit)) { allKilled = false; break; }
          }
          if (allKilled) elimA = true;
        }

        if (!elimB && digitsInB[i] === 0) {
          let allKilled = true;
          for (let d = 1; d <= 9; d++) {
            const dBit = 1 << d;
            if (!(cm & dBit)) continue;
            if (digitsInA[i] & dBit) continue;
            const seenW = w === 0 ? seenBLo[d] : (w === 1 ? seenBMid[d] : seenBHi[d]);
            if (!(seenW & bBit)) { allKilled = false; break; }
          }
          if (allKilled) elimB = true;
        }
      }

      if (elimA && !elimB) {
        const elims = colorA.map(node => ({ index: (node / 10) | 0, digit: node % 10 }));
        if (!collectAll) {
          const vis = buildHintVisuals(colorA, colorB, compDigits);
          return _makeElimStep(
            'K24', vis.pattern, vis.pivots, vis.colorGroups, vis.digits, elims,
            'Tô màu 3D Medusa phát hiện mâu thuẫn trong một nhóm màu nên loại bỏ toàn bộ ứng viên nhóm màu sai',
            '3D Medusa detects a contradiction in one color group, eliminating every candidate of that color',
            candidates
          );
        }
        for (let i = 0; i < elims.length; i++) allElims.push(elims[i]);
        continue;
      }

      if (elimB && !elimA) {
        const elims = colorB.map(node => ({ index: (node / 10) | 0, digit: node % 10 }));
        if (!collectAll) {
          const vis = buildHintVisuals(colorA, colorB, compDigits);
          return _makeElimStep(
            'K24', vis.pattern, vis.pivots, vis.colorGroups, vis.digits, elims,
            'Tô màu 3D Medusa phát hiện mâu thuẫn trong một nhóm màu nên loại bỏ toàn bộ ứng viên nhóm màu sai',
            '3D Medusa detects a contradiction in one color group, eliminating every candidate of that color',
            candidates
          );
        }
        for (let i = 0; i < elims.length; i++) allElims.push(elims[i]);
        continue;
      }

      if (elimA && elimB) continue;

      // Rules 3, 4, 5: Eliminate uncolored candidates
      const compElims = collectAll ? allElims : [];
      const prevLen = compElims.length;

      for (let i = 0; i < 81; i++) {
        if (board[i] !== 0) continue;
        const cm = candidates[i];
        const dA = digitsInA[i];
        const dB = digitsInB[i];
        const uncolored = cm & ~(dA | dB);
        if (uncolored === 0) continue;

        // Rule 3: Cell has both colors -> eliminate all uncolored candidates in this cell
        if (dA !== 0 && dB !== 0) {
          for (let d = 1; d <= 9; d++) {
            if (uncolored & (1 << d)) compElims.push({ index: i, digit: d });
          }
          continue;
        }

        // Rule 4 & Rule 5
        const w = (i / 27) | 0;
        const bBit = 1 << (i - w * 27);
        for (let d = 1; d <= 9; d++) {
          if (!(uncolored & (1 << d))) continue;
          const sA = ((w === 0 ? seenALo[d] : (w === 1 ? seenAMid[d] : seenAHi[d])) & bBit) !== 0;
          const sB = ((w === 0 ? seenBLo[d] : (w === 1 ? seenBMid[d] : seenBHi[d])) & bBit) !== 0;
          if ((sA && sB) || (sA && dB !== 0) || (sB && dA !== 0)) {
            compElims.push({ index: i, digit: d });
          }
        }
      }

      if (!collectAll && compElims.length > prevLen) {
        const vis = buildHintVisuals(colorA, colorB, compDigits);
        return _makeElimStep(
          'K24', vis.pattern, vis.pivots, vis.colorGroups, vis.digits, compElims,
          'Tô màu 3D Medusa loại bỏ các ứng viên nhìn thấy đồng thời cả hai nhóm màu đối lập',
          '3D Medusa eliminates uncolored candidates seeing both opposite color groups',
          candidates
        );
      }
    }

    return collectAll ? _makeBatchElim('K24', allElims) : null;
  }

  // K25: ALS-XZ (Singly-Linked & Doubly-Linked, ALS size 1 - 4, Tier 5, weight 320)
  function _findK25(board, candidates, opts) {
    const collectAll = !!(opts && opts.collectAll);
    const allElims = collectAll ? [] : null;

    // Precompute candidate cell bitsets per digit (3 x 27-bit words)
    const candLo = new Int32Array(10);
    const candMid = new Int32Array(10);
    const candHi = new Int32Array(10);
    for (let i = 0; i < 81; i++) {
      if (board[i] !== 0) continue;
      const cm = candidates[i];
      if (cm === 0) continue;
      const w = (i / 27) | 0;
      const bBit = 1 << (i - w * 27);
      for (let d = 1; d <= 9; d++) {
        if (cm & (1 << d)) {
          if (w === 0) candLo[d] |= bBit;
          else if (w === 1) candMid[d] |= bBit;
          else candHi[d] |= bBit;
        }
      }
    }

    // Enumerate unique ALSs of size 1..4 across all 27 units
    const alsList = [];
    const seenAls = new Set();

    function registerAls(cells, candMask, key) {
      if (seenAls.has(key)) return;
      seenAls.add(key);

      let selfLo = 0, selfMid = 0, selfHi = 0;
      const posLo = new Int32Array(10);
      const posMid = new Int32Array(10);
      const posHi = new Int32Array(10);
      const seeLo = new Int32Array(10);
      const seeMid = new Int32Array(10);
      const seeHi = new Int32Array(10);

      for (let d = 1; d <= 9; d++) {
        if (candMask & (1 << d)) {
          seeLo[d] = MASK27;
          seeMid[d] = MASK27;
          seeHi[d] = MASK27;
        }
      }

      for (let ci = 0; ci < cells.length; ci++) {
        const idx = cells[ci];
        if (idx < 27) selfLo |= (1 << idx);
        else if (idx < 54) selfMid |= (1 << (idx - 27));
        else selfHi |= (1 << (idx - 54));

        const cm = candidates[idx];
        const pLo = PEER_LO[idx], pMid = PEER_MID[idx], pHi = PEER_HI[idx];
        for (let d = 1; d <= 9; d++) {
          if (cm & (1 << d)) {
            if (idx < 27) posLo[d] |= (1 << idx);
            else if (idx < 54) posMid[d] |= (1 << (idx - 27));
            else posHi[d] |= (1 << (idx - 54));
            seeLo[d] &= pLo;
            seeMid[d] &= pMid;
            seeHi[d] &= pHi;
          }
        }
      }

      alsList.push({
        cells,
        candMask,
        selfLo, selfMid, selfHi,
        posLo, posMid, posHi,
        seeLo, seeMid, seeHi
      });
    }

    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u];
      const open = [];
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        if (board[idx] === 0 && popcount(candidates[idx]) >= 2) open.push(idx);
      }
      const len = open.length;
      for (let i = 0; i < len; i++) {
        const c0 = open[i], m0 = candidates[c0];
        if (popcount(m0) === 2) {
          registerAls([c0], m0, c0 + 1);
        }
        for (let j = i + 1; j < len; j++) {
          const c1 = open[j], m1 = m0 | candidates[c1];
          const pc1 = popcount(m1);
          if (pc1 === 3) {
            registerAls([c0, c1], m1, (c0 + 1) + (c1 + 1) * 82);
          }
          if (pc1 > 5) continue;
          for (let k = j + 1; k < len; k++) {
            const c2 = open[k], m2 = m1 | candidates[c2];
            const pc2 = popcount(m2);
            if (pc2 === 4) {
              registerAls([c0, c1, c2], m2, (c0 + 1) + (c1 + 1) * 82 + (c2 + 1) * 6724);
            }
            if (pc2 > 5) continue;
            for (let l = k + 1; l < len; l++) {
              const c3 = open[l], m3 = m2 | candidates[c3];
              if (popcount(m3) === 5) {
                registerAls(
                  [c0, c1, c2, c3], m3,
                  (c0 + 1) + (c1 + 1) * 82 + (c2 + 1) * 6724 + (c3 + 1) * 551368
                );
              }
            }
          }
        }
      }
    }

    if (alsList.length < 2) return null;

    // Prefer smaller ALSs in Smart Hint mode for cleaner readability
    if (!collectAll) {
      alsList.sort((a, b) => a.cells.length - b.cells.length);
    }

    const rccs = [];
    for (let i = 0; i < alsList.length - 1; i++) {
      const A = alsList[i];
      for (let j = i + 1; j < alsList.length; j++) {
        const B = alsList[j];
        const common = A.candMask & B.candMask;
        if (POPCOUNT[common] < 2) continue;

        rccs.length = 0;
        for (let d = 1; d <= 9; d++) {
          if (!(common & (1 << d))) continue;
          if (
            (B.posLo[d] & ~A.seeLo[d]) === 0 &&
            (B.posMid[d] & ~A.seeMid[d]) === 0 &&
            (B.posHi[d] & ~A.seeHi[d]) === 0
          ) {
            rccs.push(d);
            if (rccs.length > 2) break;
          }
        }
        if (rccs.length === 0 || rccs.length > 2) continue;

        const elims = collectAll ? allElims : [];
        const prevLen = elims.length;

        if (rccs.length === 1) {
          const x = rccs[0];
          const zMask = common & ~(1 << x);
          const notABLo = ~(A.selfLo | B.selfLo);
          const notABMid = ~(A.selfMid | B.selfMid);
          const notABHi = ~(A.selfHi | B.selfHi);
          for (let z = 1; z <= 9; z++) {
            if (!(zMask & (1 << z))) continue;
            const eLo = candLo[z] & A.seeLo[z] & B.seeLo[z] & notABLo;
            const eMid = candMid[z] & A.seeMid[z] & B.seeMid[z] & notABMid;
            const eHi = candHi[z] & A.seeHi[z] & B.seeHi[z] & notABHi;
            if (eLo || eMid || eHi) {
              _extractBitsetElims(eLo, eMid, eHi, z, elims);
            }
          }
        } else {
          // Doubly-Linked ALS-XZ (rccs.length === 2)
          const x1 = rccs[0], x2 = rccs[1];
          const rccMask = (1 << x1) | (1 << x2);
          const notALo = ~A.selfLo, notAMid = ~A.selfMid, notAHi = ~A.selfHi;
          const notBLo = ~B.selfLo, notBMid = ~B.selfMid, notBHi = ~B.selfHi;
          const notABLo = ~(A.selfLo | B.selfLo);
          const notABMid = ~(A.selfMid | B.selfMid);
          const notABHi = ~(A.selfHi | B.selfHi);

          // Non-RCC candidates of A become locked to A
          const aOther = A.candMask & ~rccMask;
          for (let w = 1; w <= 9; w++) {
            if (!(aOther & (1 << w))) continue;
            const eLo = candLo[w] & A.seeLo[w] & notALo;
            const eMid = candMid[w] & A.seeMid[w] & notAMid;
            const eHi = candHi[w] & A.seeHi[w] & notAHi;
            if (eLo || eMid || eHi) _extractBitsetElims(eLo, eMid, eHi, w, elims);
          }

          // Non-RCC candidates of B become locked to B
          const bOther = B.candMask & ~rccMask;
          for (let w = 1; w <= 9; w++) {
            if (!(bOther & (1 << w))) continue;
            const eLo = candLo[w] & B.seeLo[w] & notBLo;
            const eMid = candMid[w] & B.seeMid[w] & notBMid;
            const eHi = candHi[w] & B.seeHi[w] & notBHi;
            if (eLo || eMid || eHi) _extractBitsetElims(eLo, eMid, eHi, w, elims);
          }

          // RCC digits x1, x2 eliminated from cells outside A U B seeing all of A_x and B_x
          for (let ri = 0; ri < 2; ri++) {
            const rx = rccs[ri];
            const eLo = candLo[rx] & A.seeLo[rx] & B.seeLo[rx] & notABLo;
            const eMid = candMid[rx] & A.seeMid[rx] & B.seeMid[rx] & notABMid;
            const eHi = candHi[rx] & A.seeHi[rx] & B.seeHi[rx] & notABHi;
            if (eLo || eMid || eHi) _extractBitsetElims(eLo, eMid, eHi, rx, elims);
          }
        }

        if (!collectAll && elims.length > prevLen) {
          const setB = new Set(B.cells);
          const pureA = [];
          const overlap = [];
          for (let ai = 0; ai < A.cells.length; ai++) {
            if (setB.has(A.cells[ai])) overlap.push(A.cells[ai]);
            else pureA.push(A.cells[ai]);
          }
          const setA = new Set(A.cells);
          const pureB = B.cells.filter(c => !setA.has(c));
          const digits = uniqueInts(rccs.concat(elims.map(e => e.digit)));
          const isDoubly = rccs.length === 2;
          const label = isDoubly
            ? { en: 'ALS-XZ (Doubly-Linked)', vi: 'Tập gần khóa ALS-XZ (liên kết kép)' }
            : { en: 'ALS-XZ', vi: 'Tập gần khóa ALS-XZ' };
          const elimDigits = uniqueInts(elims.map(e => e.digit)).join(', ');
          return _makeElimStep(
            'K25', A.cells.concat(B.cells), overlap, { a: pureA, b: pureB }, digits, elims,
            isDoubly
              ? `ALS-XZ liên kết kép qua cặp {${rccs.join(', ')}} loại bỏ ứng viên {${elimDigits}}`
              : `ALS-XZ liên kết qua số hạn chế ${rccs[0]} loại bỏ số ${elimDigits} khỏi các ô thấy cả hai tập`,
            isDoubly
              ? `Doubly-linked ALS-XZ on RCCs {${rccs.join(', ')}} eliminates {${elimDigits}}`
              : `ALS-XZ linked by RCC ${rccs[0]} eliminates ${elimDigits} from cells seeing both sets`,
            candidates,
            label
          );
        }
      }
    }

    return collectAll ? _makeBatchElim('K25', allElims) : null;
  }

  // Ordered cumulative pipeline K01 - K25
  const TECHNIQUE_FINDERS = [
    _findK01, _findK02, _findK03,                                     // Tier 1 (easy)
    _findK04, _findK05, _findK06, _findK07,                           // Tier 2 (medium)
    _findK08, _findK09, _findK10, _findK11, _findK12, _findK13, _findK14, // Tier 3 (hard)
    _findK15, _findK16, _findK17, _findK18, _findK19, _findK20, _findK21, // Tier 4 (expert)
    _findK22, _findK23, _findK24, _findK25                            // Tier 5 (legend)
  ];

  const TECHNIQUE_TIERS = [
    1, 1, 1,
    2, 2, 2, 2,
    3, 3, 3, 3, 3, 3, 3,
    4, 4, 4, 4, 4, 4, 4,
    5, 5, 5, 5
  ];

  function _findNextStep(board, candidates, maxTier, opts) {
    for (let i = 0; i < TECHNIQUE_FINDERS.length; i++) {
      if (maxTier && TECHNIQUE_TIERS[i] > maxTier) return null;
      const step = TECHNIQUE_FINDERS[i](board, candidates, opts);
      if (step) return step;
    }
    return null;
  }

  /* ---------- Dual Grading helper ---------- */
  function _computeDualGrade(highestLevel, tierCounts, emptyAtFirstBottleneck, ratingScore) {
    const t2Plus = tierCounts[2] + tierCounts[3] + tierCounts[4] + tierCounts[5];
    const t3Plus = tierCounts[3] + tierCounts[4] + tierCounts[5];
    const t4Plus = tierCounts[4] + tierCounts[5];

    if (
      highestLevel === 5 &&
      (tierCounts[5] >= 2 || (tierCounts[5] >= 1 && tierCounts[4] >= 3)) &&
      emptyAtFirstBottleneck >= 38 &&
      ratingScore >= 2500
    ) {
      return 'legend';
    }
    if (
      highestLevel >= 4 &&
      t4Plus >= 2 &&
      emptyAtFirstBottleneck >= 32 &&
      ratingScore >= 1500
    ) {
      return 'expert';
    }
    if (
      highestLevel >= 3 &&
      (t3Plus >= 2 || (t3Plus >= 1 && tierCounts[2] >= 4)) &&
      ratingScore >= 850
    ) {
      return 'hard';
    }
    if (
      highestLevel >= 2 &&
      t2Plus >= 2 &&
      ratingScore >= 450
    ) {
      return 'medium';
    }
    return 'easy';
  }

  function _matchesTargetDifficulty(diff, givens, logic) {
    const spec = DIFFICULTY_SPECS[diff];
    if (!spec || !logic || !logic.solved) return false;
    if (givens < spec.minGivens || givens > spec.maxGivens) return false;
    if (logic.highestLevel !== spec.level) return false;
    if (logic.ratingScore < spec.minScore || logic.ratingScore > spec.maxScore) return false;
    if (spec.minBottleneckEmpty > 0 && logic.emptyAtFirstBottleneck < spec.minBottleneckEmpty) return false;
    if (!spec.checkSteps(logic.tierCounts)) return false;
    return logic.grade === diff;
  }

  /* ---------- logical solver & Dual Grader (K01 - K25) ---------- */
  function solveLogical(puzzle, options) {
    const board = puzzle.slice();
    const candidates = _initCandidates(board);
    const maxTier = (options && options.maxTier) ? options.maxTier : 0;
    const solverOpts = { collectAll: true, maxChainLen: 10 };

    let emptyCount = 0;
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0) emptyCount++;
    }

    let highestLevel = 1;
    let highestCode = 'K01';
    let highestNum = 1;
    let ratingScore = 0;
    let emptyAtFirstBottleneck = 0;
    const tierCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const usedSet = new Set();

    while (emptyCount > 0) {
      const step = _findNextStep(board, candidates, maxTier, solverOpts);
      if (!step || step.kind === 'conflict') break;

      if (step.tier >= 4 && emptyAtFirstBottleneck === 0) {
        emptyAtFirstBottleneck = emptyCount;
      }

      usedSet.add(step.code);
      if (step.tier > highestLevel || (step.tier === highestLevel && step.num > highestNum)) {
        highestLevel = step.tier;
        highestCode = step.code;
        highestNum = step.num;
      }

      if (step.kind === 'placement') {
        const list = step.placements;
        let placed = 0;
        let valid = true;
        for (let k = 0; k < list.length; k++) {
          const { index, value } = list[k];
          if (board[index] !== 0 || !(candidates[index] & (1 << value))) {
            valid = false;
            break;
          }
          _placeDigit(board, candidates, index, value);
          emptyCount--;
          placed++;
        }
        if (!valid || placed === 0) break;
        ratingScore += placed * step.weight;
        tierCounts[step.tier] += placed;
      } else {
        let changed = false;
        for (let k = 0; k < step.eliminatedCandidates.length; k++) {
          const el = step.eliminatedCandidates[k];
          const bit = 1 << el.digit;
          if (candidates[el.index] & bit) {
            candidates[el.index] &= ~bit;
            changed = true;
          }
        }
        if (!changed) break;
        const sc = step.stepCount || 1;
        ratingScore += sc * step.weight;
        tierCounts[step.tier] += sc;
      }
    }

    const solved = emptyCount === 0;
    const grade = solved
      ? _computeDualGrade(highestLevel, tierCounts, emptyAtFirstBottleneck, ratingScore)
      : (GRADE_BY_LEVEL[highestLevel] || 'legend');
    const techniquesUsed = Array.from(usedSet).sort((a, b) => TECH_META[a].num - TECH_META[b].num);

    return {
      solved,
      grade,
      highestLevel,
      highestCode,
      ratingScore,
      tierCounts,
      emptyAtFirstBottleneck,
      techniquesUsed
    };
  }

  /* ---------- curated & verified seed banks (20 Hard, 60 Expert, 60 Legend) ---------- */
  const HARD_FALLBACK_SEEDS = [
    '400018530000070040008004000040600108306000004080042600800000406004085300002401000',
    '050390008031002500090500100803000025005000400010405089000009050587000000000850003',
    '079001000081090056040080190008400060000059070050000009005800000000943005000075401',
    '000600020000020641000000087000010490006948000040000000102480060009260010000090500',
    '001020000000000860380709000900200040010080090050007012000590000790000406000600180',
    '000030000008009600210085003501000006000004005760900000094203070000000300800000014',
    '800600020902080010630025400205003000000200800160000230020060050540002000001050002',
    '000879000000000000001406800603000010000080070010000053038000706006020530075040000',
    '000000231100080000670000000000000148402000070005340006000030000009820310001590000',
    '000000001840000070000003040060800410700001608400000000000600054900004007374059100',
    '000700000030214900200009803900028000000400000702000030004000352020300107007000004',
    '400000008000007005608003700030086200504100800080000006001090680006005904900000050',
    '074600000020870014008020000000290060702080000000037000006003070307000890040700002',
    '300010007060507010000008540100009000043001072052704009001003008007000090000070400',
    '080005006032000090900000403000507000820960000100420700006070000090100320000000040',
    '600208000007006300850709010000000000085060003040021580000000400090602007000094031',
    '000430000000000001008001097600500940004000000000194200310002650240810000009003100',
    '001090004030007950089300700010700090900060500000019003098004000000031009070000030',
    '017009040000010096360000100030001070400900000070203900100000000095100704000300219',
    '001403709000010000006007100060701400074000310100305200007100003090000001013604000'
  ];

  const EXPERT_SEEDS = [
    '000040001000006085092180040000000000000070020670009300060090500500300000018407000',
    '000002800040109600006000900010000040500040001200070000050003000400000000020900763',
    '300000709090600040008001006000000500700000000062940000100080000004200801000010034',
    '003200007000001200570000800700040090000106000210090080405020031000500000800003600',
    '000004000019000000860900200000200008000070000540006003200007060600400850700600001',
    '800000004560007000040600000000800050050026000000710009020000060670400300000003502',
    '406000000000025000000700109005000040100090700790000056040008500001002300500010002',
    '000040005350080006000100000060070000810500020003000009000030008100800060009000740',
    '000090000100036070000200684300500900040000008000460003700000800090050020210009007',
    '000030600600000050023690008014000003200000000005920000050200010000500004300014200',
    '308400002400070900506000000005001009000724000100000000000000394010030007000206108',
    '506007400900000030807000002002040000000006080000030500000060100094005000080701000',
    '200960100000000086000007300730000060001050900500000023094600000070020000002003008',
    '401000205000300060000200089000000000030718000809004001000000906060000000507093000',
    '000000002000300900076040003000074060000000800091000000005700000002089056018002000',
    '071286090000000000020000601300000056200030400008049000590014200000000360000005000',
    '003200600900006412500000090410000000005001073000000800004065000000107000030800000',
    '000067010100000603050000079800500200607000008000003000020800000900005030000210480',
    '000200400600050000008000070007600020300000008000405006700510000003004980090000100',
    '001030000059000370320900050100008000060020000097050006004100720000006100002000900',
    '900050000010000035000002070000803029003090040020070600050007000630010000000000407',
    '000090725000000000540006000002010030300000090700608001403500000020060008070001600',
    '010000090800000004204060007000701000030000060040000001097200300000040002300006800',
    '415000000000060000206500700000800030900070801070003000001006904020050000600000513',
    '000000000003010600090042080800205000000080006000706009020900000006400328004500000',
    '000300079008070000004059020000010000900006040050000302200003900000800007081000430',
    '030850000074060005009300000200006100000000040007000002800000400001004026000070050',
    '008500002050460000009001000004009000700000500300200080560080004001005800070900130',
    '400150008600008040000030000850000030000002000100000056006023081009000704000900020',
    '000030180000201000004900070100709005708000000000500000030042700006000009200000061',
    '000004005000300014070020000000000032900001000700800400006290070000000080003070509',
    '000000030500048009000070052080004000130700000705280010000010640009500071300000000',
    '008003400000700000970860000000090000000000001302070005100000068090006740027000100',
    '907500000002000008000260050030005060000340007600000001289000000100000000000700302',
    '705206008008003070040900060000000000080579000002000040000090200000800054600004900',
    '000200050060030084308000009000000040005709600040300002020600507090000020004003006',
    '000010004050320000008007020000603009603000000200700060090000800000000041487000500',
    '000003025000017000000000480023000800900040006016000342070001000000620000340900000',
    '050010000002000000400208053080004000000090400000060100010085020040000000003620008',
    '025017006004608000009000000000070890050000000006050020040100000090064100500900078',
    '490106080000000016500000900000000050000375000060000002001000004080001060030904075',
    '009000860000000000012000005050290001004000300000050002800001003905400080400006000',
    '265000004000600028030000900006703500000002403000000080080000016000900200047000000',
    '000007000040300075089004000020800100850030000003791800000000480290000010000600003',
    '807000030500000207090060000030000008070014000004200000000005009002601400000800020',
    '000000070007050002600300400000005040008000901049080000030800009006000020280600030',
    '000900600400010070070004521050203000001000000900001340000040000205000060000085100',
    '090001000000200060400000200860035900900000100052009680030004017000516030000000000',
    '800000650030020040000800070200100000000008020000460030507900000100000709000040300',
    '600050001090007085000302000000100000010040803000200040086700000400000006200003070',
    '600000020000400039000050400004810003000603794300000100001006000700000008520900600',
    '700020560002000008008406000000002300003009050209100000430590200000008006900000000',
    '700200006603070009000010000005000017900000002000095000060043051000700004080000000',
    '000020000300000708000100354450200000070000419000000080005901000010086000700000030',
    '000700000004910000326080090400800012000027000500600030000065800600000000009408005',
    '608005000090020600020008100000900030007604002040030000009010007030009200700050000',
    '100000900420058000300000060060200500080000000000300007000003090030021000005060240',
    '300000050904008000610300000240600900000070000007089014000030002009401300060000009',
    '040000300700910000300500000000030190020000070009050000001007005000095400400160008',
    '000803000310000400009020000080007315000010240000200007700000050930008000006190000'
  ];

  const LEGEND_SEEDS = [
    '090060024050000608000700000000000300106300070400009000001000005020830000000002000',
    '400010900067008000000009030000005010000070008020004000030200006100090004002030000',
    '090006800000000007600003000005000900000050000203400100000500609300004000002901070',
    '000090401070000000500300200007000000002530890000960300005000004300000010400010000',
    '040000000003050400006002009100000008007630090000700000000020080000500070020014500',
    '000005000620400007001000002030000940400000000007010008080090300000870200900000500',
    '043000006020090300000070000000800050000650070030001800001000005500000080000200400',
    '804000000000010095000039000000004006050000001730002000070000039000600000900008020',
    '017000060000030005000700000002400008000015000000000390080040003000060002060029010',
    '300040500000000809089010200000009006401007000500100000000023900070000000206000000',
    '000000040700030000040080001408000002090000100020005060300040800000200037080000050',
    '000000705000002090006000000930500000010800020000009004007006000080000030300024810',
    '000080067012300004000004000060150000000030000430006090000000000605000823090000000',
    '000020700600000000090500004908040020000300050470001000060008000000030800040000206',
    '010050000850300002600000300090000060004001000200000007000780040000030010020500800',
    '090000000004000503000910700020000000600030000000750900006000000700005082403806000',
    '000000000100060020059008037000000040200090600000184000008500000047000083000000090',
    '600400000007000690009500000000059200230000010000080070000600702080003000003000004',
    '000000900089010000030078020500040007000000800001050006200000001090706300000400000',
    '005000009082004001000700000007000006100300200000090500000430000001006000700005430',
    '200000004008000160007190008000000070400200000680000020100043000005006000000010007',
    '000006300050072040000000009003200007008000000900001600040098070300000000100060900',
    '000009004060001070000540030000010000004700000700800509070000040208000003000005001',
    '000006002070900046405000000000002000080000090007803000901400050000030400003700000',
    '905100000010000000006000092002005407070204003001000000050970000004000020000003060',
    '006100004010900820050002000700000083000008005009060200003040000060000100090000058',
    '004021000030000000009006005090000304000083017000000000050010003080062040200800600',
    '046200700300900000000001900060000004401057000000000050050600130000000800004002009',
    '560700080700003000002000010800000901019002600000094000200000000000306040000008052',
    '000000075000009430020500000000004300000192000005600000018000006067000010400200009',
    '600500003090060000002007100006100580010030000000800000900004030408000002007080006',
    '600040080090320010800900000005001026000000000237000000040007300000860200000000001',
    '600903500000000000079400020400061000703000060000005900000019050025000030000008004',
    '600704100005001090020800070000200008000006000850000900000000310000900000009450002',
    '800060051300020000004309000003800702000001004000070080008402060570000000002000000',
    '000700000040009025100000304020005000000630010010080002807050000400000009000003060',
    '830010020400005003000900060000720000200001070010540000080000010000000500006003700',
    '800710000009800000000000050010000500400090830005000402007230000300006100002900006',
    '020010000000060003700000400080003001105008900070000020003040005900600800000080070',
    '800000540700050090000090100050020860006310007003000000029006000000080000400002001',
    '050000900007900064000004370030000000924008000600050040001500000000120006000000008',
    '500010800700000000004086050100000570000004306000300000007058000890000000003907400',
    '080000030000000071500020000800002740600005100010900080006090007000006000207100400',
    '300004070000007002006009050090006000042080000000030061730000540800000300009000000',
    '000002070420061000009000008014000093700006520000000000200009000037005080000100700',
    '600700000002008001080040720000005007006000803100900000003002000900100570000500040',
    '004000070003006900000000065200170006080500000000000400070008000900030040800009502',
    '300008940009600000010053000040000086000001000007000005005200000000007210070040009',
    '100805200402170000300000000060000008000091005000040900800000009007000030030006102',
    '006000000501000402000001095280007000003009008000105000600300200010000000009400300',
    '060015003084000005000260900005003090030600400000071000007000030190006000000100000',
    '100090000000503000002706004000009000008070530900100028807040300000000070020000600',
    '100200000086040000000080605070020000090600053000003760000500004000130000004000009',
    '401902000920700000060000080004018000010000063000000007003000050000005070600409000',
    '070408001541000000000002060060000900300020040000804006096000000000000108200503000',
    '009600450008000000500200008000004100900070000750000020007060090010300570000010000',
    '000003500020500070690080000000000004060002710000640800000000400710000003802700600',
    '025000070900000000400510002050200600102090004090007050600040000000300000000900860',
    '470060009900020000000000010003007080000500201600900030040000800000000002001403700',
    '000000570860030000400009000040007106007000098500000720000085000001400000300006900'
  ];

  function _decodeSeed(str) {
    const out = new Array(81);
    for (let i = 0; i < 81; i++) {
      const ch = str.charCodeAt(i);
      out[i] = (ch >= 49 && ch <= 57) ? (ch - 48) : 0;
    }
    return out;
  }

  /* ---------- 6 isomorphic transformations ---------- */
  function _transformPuzzle(base, rngFunc) {
    // 1. Digit permutation (1..9)
    const digits = shuffleWith([1, 2, 3, 4, 5, 6, 7, 8, 9], rngFunc);
    const digitMap = [0, digits[0], digits[1], digits[2], digits[3], digits[4], digits[5], digits[6], digits[7], digits[8]];

    // 2. Horizontal band permutation (0..2)
    const bands = shuffleWith([0, 1, 2], rngFunc);
    // 3. Vertical stack permutation (0..2)
    const stacks = shuffleWith([0, 1, 2], rngFunc);
    // 4. Row permutation inside each band
    const rowMap = new Array(9);
    for (let b = 0; b < 3; b++) {
      const inner = shuffleWith([0, 1, 2], rngFunc);
      for (let r = 0; r < 3; r++) rowMap[b * 3 + r] = bands[b] * 3 + inner[r];
    }
    // 5. Column permutation inside each stack
    const colMap = new Array(9);
    for (let s = 0; s < 3; s++) {
      const inner = shuffleWith([0, 1, 2], rngFunc);
      for (let c = 0; c < 3; c++) colMap[s * 3 + c] = stacks[s] * 3 + inner[c];
    }
    // 6. Dihedral symmetry (0..7: 4 rotations x optional reflection)
    const dihedral = Math.floor(rngFunc() * 8);
    const flip = (dihedral & 4) !== 0;
    const rot = dihedral & 3;

    const out = new Array(81);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        let nr = rowMap[r];
        let nc = colMap[c];
        if (flip) nc = 8 - nc;
        if (rot === 1) { const t = nr; nr = nc; nc = 8 - t; }
        else if (rot === 2) { nr = 8 - nr; nc = 8 - nc; }
        else if (rot === 3) { const t = nr; nr = 8 - nc; nc = t; }
        out[nr * 9 + nc] = digitMap[base[r * 9 + c]];
      }
    }
    return out;
  }

  function _generateFromPool(pool, rngFunc) {
    const idx = Math.floor(rngFunc() * pool.length);
    const base = _decodeSeed(pool[idx]);
    const puzzle = _transformPuzzle(base, rngFunc);
    const solution = _solveBoard(puzzle);
    return { puzzle, solution };
  }

  /* ---------- live board generator (easy, medium, hard) ---------- */
  function _fillBoardWithRng(board, rngFunc) {
    const rows = new Uint16Array(9);
    const cols = new Uint16Array(9);
    const boxes = new Uint16Array(9);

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

  function _buildDigOrder(solution, useDigitCluster, rngFunc) {
    if (!useDigitCluster) {
      return shuffleWith([...Array(81).keys()], rngFunc);
    }
    const digits = shuffleWith([1, 2, 3, 4, 5, 6, 7, 8, 9], rngFunc);
    const order = [];
    for (let di = 0; di < 9; di++) {
      const d = digits[di];
      const cells = [];
      for (let i = 0; i < 81; i++) {
        if (solution[i] === d) cells.push(i);
      }
      shuffleWith(cells, rngFunc);
      for (let ci = 0; ci < cells.length; ci++) order.push(cells[ci]);
    }
    return order;
  }

  function _generateWithRng(difficulty, rngFunc, isSeeded) {
    const diff = GIVENS_RANGES[difficulty] ? difficulty : 'medium';

    // Expert & Legend: curated verified seed banks + 6 isomorphic transforms (< 2ms)
    if (diff === 'expert' && EXPERT_SEEDS.length > 0) {
      return _generateFromPool(EXPERT_SEEDS, rngFunc);
    }
    if (diff === 'legend' && LEGEND_SEEDS.length > 0) {
      return _generateFromPool(LEGEND_SEEDS, rngFunc);
    }

    const [minG, maxG] = GIVENS_RANGES[diff];
    const targetLevel = LEVEL_BY_GRADE[diff];
    const solveOpts = { maxTier: targetLevel };
    const maxRemove = 81 - minG;
    const useTimeBudget = !isSeeded && diff === 'hard';
    const startTime = useTimeBudget ? Date.now() : 0;
    const HARD_BUDGET_MS = 80;
    const maxAttempts = diff === 'medium'
      ? 140
      : (diff === 'hard' ? (isSeeded ? 12 : 120) : 60);

    let bestCandidate = null;
    let bestScoreGap = Infinity;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (useTimeBudget && attempt > 0 && (Date.now() - startTime) >= HARD_BUDGET_MS) {
        break;
      }

      const targetGivens = minG + Math.floor(rngFunc() * (maxG - minG + 1));
      const targetRemove = 81 - targetGivens;

      const solution = new Array(81).fill(0);
      _fillBoardWithRng(solution, rngFunc);

      const puzzle = solution.slice();
      const useCluster = (diff === 'medium' && (attempt % 3 !== 0)) || (diff === 'hard' && (attempt % 2 === 1));
      const positions = _buildDigOrder(solution, useCluster, rngFunc);
      let removed = 0;
      let posCursor = 0;

      for (; posCursor < 81 && removed < targetRemove; posCursor++) {
        const pos = positions[posCursor];
        const backup = puzzle[pos];
        puzzle[pos] = 0;
        if (_isRemovalUnique(puzzle, pos, backup)) removed++;
        else puzzle[pos] = backup;
      }

      let actualGivens = 81 - removed;
      if (actualGivens < minG || actualGivens > maxG) {
        if (diff === 'easy') continue;
      }

      let logic = solveLogical(puzzle, solveOpts);
      if (_matchesTargetDifficulty(diff, actualGivens, logic)) {
        return { puzzle, solution };
      }

      // Dig further within range for medium/hard if tier or score is still below target
      if (diff !== 'easy' && logic.solved && removed < maxRemove) {
        const spec = DIFFICULTY_SPECS[diff];
        let overshootCount = 0;
        for (; posCursor < 81 && removed < maxRemove; posCursor++) {
          if (useTimeBudget && (Date.now() - startTime) >= HARD_BUDGET_MS) break;
          const pos = positions[posCursor];
          const backup = puzzle[pos];
          puzzle[pos] = 0;
          if (_isRemovalUnique(puzzle, pos, backup)) {
            removed++;
            actualGivens = 81 - removed;
            if (actualGivens >= minG && actualGivens <= maxG) {
              logic = solveLogical(puzzle, solveOpts);
              if (_matchesTargetDifficulty(diff, actualGivens, logic)) {
                return { puzzle, solution };
              }
              if (!logic.solved || logic.ratingScore > spec.maxScore) {
                puzzle[pos] = backup;
                removed--;
                overshootCount++;
                if (overshootCount >= 6) break;
                continue;
              }
              if (logic.highestLevel === targetLevel) {
                const midScore = (spec.minScore + spec.maxScore) * 0.5;
                const gap = Math.abs(logic.ratingScore - midScore);
                if (gap < bestScoreGap) {
                  bestScoreGap = gap;
                  bestCandidate = { puzzle: puzzle.slice(), solution: solution.slice() };
                }
              }
            }
          } else {
            puzzle[pos] = backup;
          }
        }
      } else if (diff === 'easy' && logic.solved && logic.highestLevel === 1 && actualGivens >= minG && actualGivens <= maxG) {
        const gap = Math.abs(logic.ratingScore - 250);
        if (gap < bestScoreGap) {
          bestScoreGap = gap;
          bestCandidate = { puzzle: puzzle.slice(), solution: solution.slice() };
        }
      }
    }

    // Smart Hybrid fallback for hard: verified dual-graded pool with 6-op isomorphism
    if (diff === 'hard' && HARD_FALLBACK_SEEDS.length > 0) {
      return _generateFromPool(HARD_FALLBACK_SEEDS, rngFunc);
    }

    if (bestCandidate) {
      return bestCandidate;
    }

    // Safe fallback for easy / medium
    const solution = new Array(81).fill(0);
    _fillBoardWithRng(solution, rngFunc);
    const puzzle = solution.slice();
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

  /* ---------- public generate & seeded PRNG ---------- */
  function generate(difficulty) {
    return _generateWithRng(difficulty, Math.random, false);
  }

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
   * Dynamic daily difficulty by player unlock tier (A.9).
   * Never returns 'legend'.
   * @param {string} dateStr - Format YYYY-MM-DD
   * @param {string[]} [unlockedDifficulties]
   * @returns {'easy'|'medium'|'hard'|'expert'}
   */
  function getDailyDifficulty(dateStr, unlockedDifficulties) {
    let unlocked = unlockedDifficulties;
    if (!Array.isArray(unlocked)) {
      if (typeof Storage !== 'undefined' && Storage && typeof Storage.getUnlockedDifficulties === 'function') {
        unlocked = Storage.getUnlockedDifficulties();
      } else {
        unlocked = ['easy', 'medium'];
      }
    }
    const val = _hashString('daily_diff_' + dateStr) % 100;
    if (unlocked.includes('expert')) {
      if (val < 20) return 'easy';
      if (val < 55) return 'medium';
      if (val < 90) return 'hard';
      return 'expert';
    }
    if (unlocked.includes('hard')) {
      if (val < 20) return 'easy';
      if (val < 60) return 'medium';
      return 'hard';
    }
    return val < 40 ? 'easy' : 'medium';
  }

  /**
   * Deterministically generate a unique Sudoku puzzle from date seed.
   * @param {string} dateStr - Format YYYY-MM-DD
   * @param {'easy'|'medium'|'hard'|'expert'|'legend'} [difficulty]
   * @returns {{ puzzle: number[], solution: number[], difficulty: string }}
   */
  function generateFromSeed(dateStr, difficulty) {
    const diff = difficulty || getDailyDifficulty(dateStr);
    const seed = _hashString('daily_puzzle_' + dateStr + '_' + diff);
    const rng = _seededRng(seed);
    const { puzzle, solution } = _generateWithRng(diff, rng, true);
    return { puzzle, solution, difficulty: diff };
  }

  /* ---------- get all valid candidates for empty cells ---------- */
  function getAllValidCandidates(current, topology = CLASSIC_TOPOLOGY) {
    const topo = _resolveTopology(topology);
    const size = topo.size || 9;
    const masks = computeCandidates(current, topo);
    const result = new Array(topo.cellCount);

    for (let i = 0; i < topo.cellCount; i++) {
      const m = masks[i];
      if (m === 0) {
        result[i] = [];
      } else {
        const cands = [];
        for (let d = 1; d <= size; d++) {
          if (m & (1 << d)) cands.push(d);
        }
        result[i] = cands;
      }
    }
    return result;
  }

  function _cloneHintStep(l) {
    return {
      kind: l.kind || (l.eliminatedCandidates && l.eliminatedCandidates.length > 0 ? 'elimination' : 'placement'),
      code: l.code,
      tier: l.tier,
      technique: l.technique,
      techniqueVi: l.techniqueVi,
      techniqueEn: l.techniqueEn,
      patternCells: l.patternCells.slice(),
      pivotCells: l.pivotCells.slice(),
      colorGroups: l.colorGroups ? { a: l.colorGroups.a.slice(), b: l.colorGroups.b.slice() } : null,
      digits: l.digits.slice(),
      eliminatedCandidates: l.eliminatedCandidates.slice(),
      displayCandidates: Object.assign({}, l.displayCandidates),
      reasonVi: l.reasonVi,
      reasonEn: l.reasonEn
    };
  }

  function _addCausalDependencies(step, neededMask) {
    if (!step) return;
    if (step.kind === 'placement') {
      const tIdx = step.index;
      if (tIdx >= 0 && tIdx < 81) {
        neededMask[tIdx] |= ALL_CANDS;
        if (step.code === 'K03') {
          const dBit = 1 << step.value;
          if (Number.isInteger(step.unitIndex) && step.unitIndex >= 0 && step.unitIndex < 27) {
            const unit = UNITS[step.unitIndex];
            for (let k = 0; k < 9; k++) {
              neededMask[unit[k]] |= dBit;
            }
          } else {
            const peers = PEERS_ARR[tIdx];
            for (let k = 0; k < peers.length; k++) {
              neededMask[peers[k]] |= dBit;
            }
          }
        }
      }
      return;
    }

    let digitsMask = 0;
    if (Array.isArray(step.digits)) {
      for (let i = 0; i < step.digits.length; i++) {
        const d = step.digits[i];
        if (d >= 1 && d <= 9) digitsMask |= (1 << d);
      }
    }
    if (digitsMask === 0) digitsMask = ALL_CANDS;

    const coreCells = [];
    if (Array.isArray(step.patternCells)) {
      for (let i = 0; i < step.patternCells.length; i++) coreCells.push(step.patternCells[i]);
    }
    if (Array.isArray(step.pivotCells)) {
      for (let i = 0; i < step.pivotCells.length; i++) coreCells.push(step.pivotCells[i]);
    }
    if (step.colorGroups) {
      if (Array.isArray(step.colorGroups.a)) {
        for (let i = 0; i < step.colorGroups.a.length; i++) coreCells.push(step.colorGroups.a[i]);
      }
      if (Array.isArray(step.colorGroups.b)) {
        for (let i = 0; i < step.colorGroups.b.length; i++) coreCells.push(step.colorGroups.b[i]);
      }
    }

    const seenCore = new Uint8Array(81);
    const seenUnits = new Uint8Array(27);
    for (let i = 0; i < coreCells.length; i++) {
      const ci = coreCells[i];
      if (ci < 0 || ci >= 81 || seenCore[ci]) continue;
      seenCore[ci] = 1;
      neededMask[ci] |= ALL_CANDS;

      const uIds = [ROW_OF[ci], 9 + COL_OF[ci], 18 + BOX_OF[ci]];
      for (let ui = 0; ui < 3; ui++) {
        const u = uIds[ui];
        if (seenUnits[u]) continue;
        seenUnits[u] = 1;
        const unit = UNITS[u];
        for (let k = 0; k < 9; k++) {
          neededMask[unit[k]] |= digitsMask;
        }
      }
    }

    if (Array.isArray(step.eliminatedCandidates)) {
      for (let i = 0; i < step.eliminatedCandidates.length; i++) {
        const el = step.eliminatedCandidates[i];
        if (el && el.index >= 0 && el.index < 81) {
          neededMask[el.index] |= digitsMask;
        }
      }
    }
  }

  function _pruneHintSteps(rawLayers, placementStep, isDirectFallback) {
    if (!Array.isArray(rawLayers) || rawLayers.length <= 1) {
      return rawLayers ? rawLayers.slice() : [];
    }

    const elimSteps = rawLayers.slice(0, rawLayers.length - 1);

    // Direct Placement fallback: keep at most 3 highest-tier eliminations in chronological order + placementStep
    if (isDirectFallback) {
      const topElims = elimSteps
        .map((step, origIdx) => ({ step, origIdx }))
        .sort((a, b) => {
          if (b.step.tier !== a.step.tier) return b.step.tier - a.step.tier;
          if (b.step.num !== a.step.num) return b.step.num - a.step.num;
          return a.origIdx - b.origIdx;
        })
        .slice(0, 3)
        .sort((a, b) => a.origIdx - b.origIdx)
        .map(item => item.step);
      return topElims.concat([placementStep]);
    }

    // Backward Causal Pruning starting from placementStep
    const neededMask = new Uint16Array(81);
    _addCausalDependencies(placementStep, neededMask);

    const keptIndices = [];
    for (let i = elimSteps.length - 1; i >= 0; i--) {
      const step = elimSteps[i];
      const elims = step && Array.isArray(step.eliminatedCandidates) ? step.eliminatedCandidates : [];
      let relevant = false;
      for (let k = 0; k < elims.length; k++) {
        const el = elims[k];
        if (el && el.index >= 0 && el.index < 81 && el.digit >= 1 && el.digit <= 9) {
          if (neededMask[el.index] & (1 << el.digit)) {
            relevant = true;
            break;
          }
        }
      }
      if (relevant) {
        keptIndices.push(i);
        _addCausalDependencies(step, neededMask);
      }
    }

    keptIndices.reverse();
    const pruned = [];
    for (let i = 0; i < keptIndices.length; i++) {
      pruned.push(elimSteps[keptIndices[i]]);
    }
    pruned.push(placementStep);
    return pruned;
  }

  /* ---------- Smart Hint Type 2 (A.5.2, C2, R2, Causal Pruning) ---------- */
  function getSmartHint(current, solution, topology = CLASSIC_TOPOLOGY) {
    const topo = _resolveTopology(topology);
    const cellCount = topo.cellCount;
    if (
      !Array.isArray(current) || current.length !== cellCount ||
      !Array.isArray(solution) || solution.length !== cellCount
    ) {
      return null;
    }

    // C2: ignore wrong (red) cells so logical deductions stay valid
    const cleanBoard = new Array(cellCount);
    let hasEmpty = false;
    for (let i = 0; i < cellCount; i++) {
      const v = current[i];
      if (v !== 0 && v === solution[i]) {
        cleanBoard[i] = v;
      } else {
        cleanBoard[i] = 0;
        hasEmpty = true;
      }
    }
    if (!hasEmpty) return null;

    const candidates = (topo === CLASSIC_TOPOLOGY && !topo.extraValidator)
      ? _initCandidates(cleanBoard)
      : Uint16Array.from(computeCandidates(cleanBoard, topo));

    // Invoke topology-specific hintHooks before falling back to K01-K25
    if (Array.isArray(topo.hintHooks) && topo.hintHooks.length > 0) {
      for (let hi = 0; hi < topo.hintHooks.length; hi++) {
        const hook = topo.hintHooks[hi];
        if (typeof hook !== 'function') continue;
        const hookResult = hook({
          board: cleanBoard,
          current,
          solution,
          candidates,
          topology: topo
        });
        if (
          hookResult &&
          typeof hookResult === 'object' &&
          Number.isInteger(hookResult.index) &&
          hookResult.index >= 0 &&
          hookResult.index < cellCount &&
          hookResult.value === solution[hookResult.index]
        ) {
          return hookResult;
        }
      }
    }

    const rawLayers = [];
    const MAX_ELIM_STEPS = 18;
    const hintOpts = { collectAll: false, maxChainLen: 8 };
    let placementStep = null;
    let isDirectFallback = false;

    if (cellCount === 81) {
      for (let iter = 0; iter <= MAX_ELIM_STEPS; iter++) {
        const step = _findNextStep(cleanBoard, candidates, 0, hintOpts);
        if (!step) break;

        if (step.kind === 'placement') {
          if (step.value === solution[step.index]) {
            placementStep = step;
            rawLayers.push(step);
            break;
          }
          // Defensive guard: never emit a mismatched placement
          break;
        }

        if (iter === MAX_ELIM_STEPS) break;

        // Apply eliminations only when valid against solution
        let changed = false;
        const validElims = [];
        for (let k = 0; k < step.eliminatedCandidates.length; k++) {
          const el = step.eliminatedCandidates[k];
          if (el.digit === solution[el.index]) continue; // extra defensive guard
          const bit = 1 << el.digit;
          if (candidates[el.index] & bit) {
            candidates[el.index] &= ~bit;
            changed = true;
            validElims.push(el);
          }
        }
        if (!changed) break;

        step.eliminatedCandidates = validElims;
        rawLayers.push(step);
      }
    }

    // Fallback: Direct Placement on fewest-candidate empty cell
    if (!placementStep) {
      isDirectFallback = true;
      const size = topo.size || 9;
      let bestIdx = -1;
      let minCands = size + 1;
      for (let i = 0; i < cellCount; i++) {
        if (cleanBoard[i] === 0) {
          const cnt = popcount(candidates[i]);
          if (cnt > 0 && cnt < minCands) {
            minCands = cnt;
            bestIdx = i;
          }
        }
      }
      if (bestIdx === -1) {
        for (let i = 0; i < cellCount; i++) {
          if (cleanBoard[i] === 0) { bestIdx = i; break; }
        }
      }
      if (bestIdx === -1) return null;

      const val = solution[bestIdx];
      const bRow = (bestIdx / size) | 0;
      const bCol = bestIdx % size;
      placementStep = {
        kind: 'placement',
        code: 'K02',
        num: 0,
        tier: 1,
        technique: 'Direct Placement',
        techniqueVi: 'Điền trực tiếp',
        techniqueEn: 'Direct Placement',
        index: bestIdx,
        row: bRow,
        col: bCol,
        value: val,
        patternCells: [bestIdx],
        pivotCells: [],
        colorGroups: null,
        digits: [val],
        eliminatedCandidates: [],
        displayCandidates: _snapshotDisplayCandidates(candidates, [bestIdx]),
        reasonVi: `Điền số ${val} vào ô (H${bRow + 1}, C${bCol + 1}) để tiếp tục ván đấu`,
        reasonEn: `Place ${val} at R${bRow + 1}C${bCol + 1} to continue`
      };
      rawLayers.push(placementStep);
    }

    // Causal Pruning -> chronological steps[] (Step 0 -> Step N-1 ending with placementStep)
    const prunedRaw = _pruneHintSteps(rawLayers, placementStep, isDirectFallback);
    const steps = prunedRaw.map(_cloneHintStep);

    // Backward-compatible layers sorted by priority descending: highest tier first, then highest code number
    const sortedLayers = prunedRaw.slice().sort((a, b) => {
      if (b.tier !== a.tier) return b.tier - a.tier;
      return b.num - a.num;
    }).map(_cloneHintStep);

    const primary = sortedLayers[0];

    // Merge eliminations & display candidates across kept steps (earliest candidate view preserved)
    const allElims = [];
    const seenElim = new Set();
    const mergedDisplay = {};
    for (let li = 0; li < prunedRaw.length; li++) {
      const layer = prunedRaw[li];
      for (let ei = 0; ei < layer.eliminatedCandidates.length; ei++) {
        const el = layer.eliminatedCandidates[ei];
        const key = el.index * 16 + el.digit;
        if (!seenElim.has(key)) {
          seenElim.add(key);
          allElims.push(el);
        }
      }
      const dispKeys = Object.keys(layer.displayCandidates);
      for (let ki = 0; ki < dispKeys.length; ki++) {
        const k = dispKeys[ki];
        if (!mergedDisplay[k]) mergedDisplay[k] = layer.displayCandidates[k];
      }
    }

    const tIdx = placementStep.index;
    const tRow = placementStep.row;
    const tCol = placementStep.col;
    const tVal = placementStep.value;

    let reasonVi = primary.reasonVi;
    let reasonEn = primary.reasonEn;
    if (sortedLayers.length > 1 && primary.technique !== placementStep.technique) {
      reasonVi = `${primary.reasonVi} -> điền ${tVal} tại ${cellLabelVi(tIdx)}`;
      reasonEn = `${primary.reasonEn} -> place ${tVal} at ${cellLabelEn(tIdx)}`;
    } else if (sortedLayers.length > 1 && primary.code !== placementStep.code) {
      reasonVi = `${primary.reasonVi} -> điền ${tVal} tại ${cellLabelVi(tIdx)}`;
      reasonEn = `${primary.reasonEn} -> place ${tVal} at ${cellLabelEn(tIdx)}`;
    }

    return {
      index: tIdx,
      row: tRow,
      col: tCol,
      value: tVal,
      code: primary.code,
      tier: primary.tier,
      technique: primary.technique,
      reasonVi,
      reasonEn,
      hintOverlay: {
        targetCell: { index: tIdx, row: tRow, col: tCol, value: tVal },
        code: primary.code,
        tier: primary.tier,
        technique: primary.technique,
        patternCells: primary.patternCells.slice(),
        pivotCells: primary.pivotCells.slice(),
        colorGroups: primary.colorGroups ? { a: primary.colorGroups.a.slice(), b: primary.colorGroups.b.slice() } : null,
        eliminatedCandidates: allElims,
        displayCandidates: mergedDisplay,
        layers: sortedLayers,
        steps,
        activeStep: 0
      }
    };
  }

  /* ---------- public API ---------- */
  return {
    CLASSIC_TOPOLOGY,
    createTopology,
    registerTopology,
    getTopology,
    getUnits,
    getPeers,
    arePeers,
    computeCandidates,
    findConflicts,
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SudokuEngine;
}
