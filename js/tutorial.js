/* =========================================================
   tutorial.js - 9-Step Interactive Spotlight Onboarding Tour
   & Guided Sandbox Match (Pure Vanilla ES6+ IIFE)
   Phase 1 (Steps 1-3): Home Lobby spotlight (no Variants step)
   Phase 2 (Steps 4-9): Real isolated sandbox board via Game.startTutorial()
   ========================================================= */
const Tutorial = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TOTAL_STEPS = 9;
  const VIEWPORT_MARGIN = 16;
  const POPOVER_GAP = 16;

  /* ---------- Fixed, mathematically verified 75-given Sandbox Board ----------
     Unique solution (SudokuEngine.countSolutions(TUTORIAL_PUZZLE, 2) === 1).
     6 strategic empty cells:
       - CELL_A  (2, 2) idx 20 -> digit 8 (Step 5: Row 3 Full House, only empty 8)
       - CELL_B1 (3, 1) idx 28 -> digit 5 (Step 6: Lightning rapid tap #1)
       - CELL_B2 (5, 7) idx 52 -> digit 5 (Step 6: Lightning rapid tap #2)
       - CELL_C  (1, 4) idx 13 -> digit 9 (Step 8: K01 Full House via Game.useHint())
       - CELL_D1 (7, 4) idx 67 -> digit 1 (Step 7 shows [1, 9] notes; Step 9 final #1)
       - CELL_D2 (7, 5) idx 68 -> digit 9 (Step 9 final #2)
     --------------------------------------------------------------------------- */
  const TUTORIAL_SOLUTION = [
    5, 3, 4, 6, 7, 8, 9, 1, 2,
    6, 7, 2, 1, 9, 5, 3, 4, 8,
    1, 9, 8, 3, 4, 2, 5, 6, 7,

    8, 5, 9, 7, 6, 1, 4, 2, 3,
    4, 2, 6, 8, 5, 3, 7, 9, 1,
    7, 1, 3, 9, 2, 4, 8, 5, 6,

    9, 6, 1, 5, 3, 7, 2, 8, 4,
    2, 8, 7, 4, 1, 9, 6, 3, 5,
    3, 4, 5, 2, 8, 6, 1, 7, 9
  ];

  const CELL_A = { row: 2, col: 2, index: 20, digit: 8 };
  const CELL_B1 = { row: 3, col: 1, index: 28, digit: 5 };
  const CELL_B2 = { row: 5, col: 7, index: 52, digit: 5 };
  const CELL_C = { row: 1, col: 4, index: 13, digit: 9 };
  const CELL_D1 = { row: 7, col: 4, index: 67, digit: 1 };
  const CELL_D2 = { row: 7, col: 5, index: 68, digit: 9 };

  const TUTORIAL_EMPTY_INDICES = [
    CELL_A.index,
    CELL_B1.index,
    CELL_B2.index,
    CELL_C.index,
    CELL_D1.index,
    CELL_D2.index
  ];

  const TUTORIAL_PUZZLE = TUTORIAL_SOLUTION.map((val, idx) =>
    TUTORIAL_EMPTY_INDICES.includes(idx) ? 0 : val
  );

  /* ---------- Runtime State ---------- */
  let active = false;
  let currentStep = 0; // 1..9 when active, 0 when inactive
  let inSandbox = false;
  let celebrating = false;
  let step8HintUsed = false;
  let savedHomeOverride = false;
  let allowedSelectors = [];
  let eventsBound = false;
  let advanceTimer = null;
  let pendingAdvanceFromStep = 0;
  let repositionTimer = null;
  let firstVisitTimer = null;
  let resizeRaf = null;
  let renderRaf = null;

  /* ---------- i18n & Icon Helpers ---------- */
  function _t(key, fallback, params) {
    if (typeof I18n !== 'undefined' && typeof I18n.t === 'function') {
      const val = I18n.t(key, params || {});
      return (val === key && fallback !== undefined) ? fallback : val;
    }
    let str = fallback !== undefined ? fallback : key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return str;
  }

  function _icon(name, size, className = '') {
    if (typeof Icons !== 'undefined' && typeof Icons.get === 'function') {
      return Icons.get(name, className ? { size, className } : { size });
    }
    return '';
  }

  function _isTouchDevice() {
    return Boolean(
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: none) and (pointer: coarse)').matches
    );
  }

  function _adaptTouchCopy(str, isHtml = false) {
    if (!str || !_isTouchDevice()) return str;
    let out = String(str);
    if (isHtml) {
      out = out.replace(/\s*\(<kbd\b[^>]*>.*?<\/kbd>\)/gi, '');
      out = out.replace(/<kbd\b[^>]*>.*?<\/kbd>/gi, '');
    } else {
      out = out.replace(/\s*\((?:hoặc nhấn[^)]*|or press[^)]*|[A-Z])\)/g, '');
    }
    return out.replace(/\s{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  }

  function _getGameState() {
    return (typeof Game !== 'undefined' && typeof Game.getState === 'function')
      ? Game.getState()
      : null;
  }

  function _clearTimers() {
    if (advanceTimer) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
    pendingAdvanceFromStep = 0;
    if (repositionTimer) {
      clearTimeout(repositionTimer);
      repositionTimer = null;
    }
    if (firstVisitTimer) {
      clearTimeout(firstVisitTimer);
      firstVisitTimer = null;
    }
    if (resizeRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = null;
    }
    if (renderRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(renderRaf);
      renderRaf = null;
    }
  }

  function _cellSelector(cell) {
    return `#sudoku-board .cell[data-row="${cell.row}"][data-col="${cell.col}"]`;
  }

  function _numKeySelector(digit) {
    return `#numpad .num-key[data-num="${digit}"]`;
  }

  /* ---------- Step 1 Saved-Game Home Preservation ---------- */
  function _applyStep1SavedGameOverride() {
    if (savedHomeOverride) return;
    const contSection = document.getElementById('continue-section');
    const quickPlaySection = document.querySelector('.quick-play-section');
    if (!contSection || !quickPlaySection) return;

    const continueVisible = !contSection.classList.contains('hidden');
    if (continueVisible) {
      savedHomeOverride = true;
      contSection.classList.add('hidden');
      quickPlaySection.classList.remove('hidden');
    }
  }

  function _restoreStep1SavedGameOverride() {
    if (!savedHomeOverride) return;
    const contSection = document.getElementById('continue-section');
    const quickPlaySection = document.querySelector('.quick-play-section');
    if (contSection) contSection.classList.remove('hidden');
    if (quickPlaySection) quickPlaySection.classList.add('hidden');
    savedHomeOverride = false;
  }

  /* ---------- Geometry & Bounding Rect Helpers ---------- */
  function _measureElements(selectors, pad = 6, radius = 14) {
    const list = Array.isArray(selectors) ? selectors : [selectors];
    let minL = Infinity;
    let minT = Infinity;
    let maxR = -Infinity;
    let maxB = -Infinity;
    let found = false;

    for (let i = 0; i < list.length; i++) {
      const els = document.querySelectorAll(list[i]);
      for (let j = 0; j < els.length; j++) {
        const rect = els[j].getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        found = true;
        if (rect.left < minL) minL = rect.left;
        if (rect.top < minT) minT = rect.top;
        if (rect.right > maxR) maxR = rect.right;
        if (rect.bottom > maxB) maxB = rect.bottom;
      }
    }

    if (!found) return null;

    const vw = window.innerWidth || 1366;
    const vh = window.innerHeight || 768;
    const x = Math.max(4, minL - pad);
    const y = Math.max(4, minT - pad);
    const r = Math.min(vw - 4, maxR + pad);
    const b = Math.min(vh - 4, maxB + pad);
    const width = Math.max(0, r - x);
    const height = Math.max(0, b - y);

    return {
      x,
      y,
      left: x,
      top: y,
      right: x + width,
      bottom: y + height,
      width,
      height,
      rx: radius
    };
  }

  function _overlapArea(a, b, buffer = 8) {
    const l = Math.max(a.left, b.left - buffer);
    const r = Math.min(a.right, b.right + buffer);
    const t = Math.max(a.top, b.top - buffer);
    const bt = Math.min(a.bottom, b.bottom + buffer);
    if (r <= l || bt <= t) return 0;
    return (r - l) * (bt - t);
  }

  function _clamp(val, min, max) {
    if (max < min) return min;
    return Math.min(Math.max(val, min), max);
  }

  function _positionPopover(popoverEl, cutouts, anchorRect, preferredOrder, isCenterFallback) {
    if (!popoverEl) return;
    const vw = window.innerWidth || 1366;
    const vh = window.innerHeight || 768;
    const isNarrow = vw < 768;
    const margin = isNarrow ? 12 : VIEWPORT_MARGIN;
    const gap = isNarrow ? 10 : POPOVER_GAP;
    const popRect = popoverEl.getBoundingClientRect();
    const popW = Math.min(popRect.width || (isNarrow ? vw - margin * 2 : 382), vw - margin * 2);
    const popH = popRect.height || 210;
    const minX = margin;
    const maxX = Math.max(minX, vw - margin - popW);
    const minY = margin;
    const maxY = Math.max(minY, vh - margin - popH);

    const candidates = [];
    const anchor = anchorRect || cutouts[0] || null;
    const order = isNarrow
      ? ['top', 'bottom']
      : (Array.isArray(preferredOrder) && preferredOrder.length > 0
        ? preferredOrder
        : ['bottom', 'top', 'right', 'left']);

    const addCandidate = (placement, idealX, idealY, priority) => {
      const cx = _clamp(idealX, minX, maxX);
      const cy = _clamp(idealY, minY, maxY);
      const box = { left: cx, top: cy, right: cx + popW, bottom: cy + popH };
      let overlap = 0;
      for (let i = 0; i < cutouts.length; i++) {
        overlap += _overlapArea(box, cutouts[i], isNarrow ? 6 : 10);
      }
      const drift = Math.hypot(cx - idealX, cy - idealY);
      candidates.push({ placement, x: cx, y: cy, overlap, drift, priority });
    };

    if (isNarrow) {
      const centeredX = (vw - popW) / 2;
      if (cutouts.length > 0) {
        let minTop = Infinity;
        let maxBottom = -Infinity;
        for (let i = 0; i < cutouts.length; i++) {
          if (cutouts[i].top < minTop) minTop = cutouts[i].top;
          if (cutouts[i].bottom > maxBottom) maxBottom = cutouts[i].bottom;
        }
        // Prefer clean vertical bands above or below all spotlighted elements
        const preferBottomFirst = anchor && (anchor.top + anchor.height / 2) < vh * 0.45;
        if (preferBottomFirst) {
          addCandidate('bottom', centeredX, maxBottom + gap, 0);
          addCandidate('top', centeredX, minTop - gap - popH, 1);
        } else {
          addCandidate('top', centeredX, minTop - gap - popH, 0);
          addCandidate('bottom', centeredX, maxBottom + gap, 1);
        }
        if (anchor) {
          addCandidate('top', centeredX, anchor.top - gap - popH, 2);
          addCandidate('bottom', centeredX, anchor.bottom + gap, 3);
        }
        // Check vertical gap between stacked cutouts (e.g. board cell + numpad)
        if (cutouts.length >= 2) {
          const sorted = [...cutouts].sort((a, b) => a.top - b.top);
          for (let i = 0; i < sorted.length - 1; i++) {
            const bandTop = sorted[i].bottom + gap;
            const bandBot = sorted[i + 1].top - gap;
            if (bandBot - bandTop >= popH) {
              addCandidate('bottom', centeredX, bandTop + (bandBot - bandTop - popH) / 2, 4);
            }
          }
        }
      }
      addCandidate('top', centeredX, minY, 12);
      addCandidate('bottom', centeredX, maxY, 13);
      if (isCenterFallback || !anchor) {
        addCandidate('center', centeredX, (vh - popH) / 2, isCenterFallback ? 5 : 20);
      }
    } else {
      if (anchor) {
        const centerX = anchor.left + (anchor.width - popW) / 2;
        const centerY = anchor.top + (anchor.height - popH) / 2;
        const placements = {
          top: [centerX, anchor.top - gap - popH],
          bottom: [centerX, anchor.bottom + gap],
          left: [anchor.left - gap - popW, centerY],
          right: [anchor.right + gap, centerY]
        };
        order.forEach((dir, idx) => {
          const pt = placements[dir];
          if (pt) addCandidate(dir, pt[0], pt[1], idx);
        });
      }

      // Extra safe panel/viewport fallback positions for multi-cutout interactive steps
      const controlsEl = document.querySelector('.controls-panel');
      if (controlsEl && inSandbox) {
        const cr = controlsEl.getBoundingClientRect();
        if (cr.width > 0 && cr.height > 0) {
          addCandidate('top', cr.left + (cr.width - popW) / 2, cr.top, 10);
          addCandidate('bottom', cr.left + (cr.width - popW) / 2, cr.bottom - popH, 11);
        }
      }

      // Viewport corners & center fallbacks
      addCandidate('top', maxX, minY + 64, 20);
      addCandidate('bottom', maxX, maxY, 21);
      addCandidate('top', minX, minY + 64, 22);
      addCandidate('bottom', minX, maxY, 23);
      if (isCenterFallback || !anchor) {
        addCandidate('center', (vw - popW) / 2, (vh - popH) / 2, isCenterFallback ? 5 : 30);
      }
    }

    // Pick lowest overlap first, then minimal clamp drift, then preferred priority
    candidates.sort((a, b) => {
      if (a.overlap !== b.overlap) return a.overlap - b.overlap;
      const driftDiff = (a.drift > 24 ? 1 : 0) - (b.drift > 24 ? 1 : 0);
      if (driftDiff !== 0) return driftDiff;
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.drift - b.drift;
    });

    const chosen = candidates[0] || {
      placement: 'center',
      x: _clamp((vw - popW) / 2, minX, maxX),
      y: _clamp((vh - popH) / 2, minY, maxY)
    };

    popoverEl.style.left = `${Math.round(chosen.x)}px`;
    popoverEl.style.top = `${Math.round(chosen.y)}px`;
    popoverEl.setAttribute('data-placement', chosen.placement);
  }

  /* ---------- SVG Cutout Mask & Glowing Rings ---------- */
  function _renderSpotlightLayer(cutouts, rings) {
    const svg = document.getElementById('tour-backdrop-svg');
    const maskBg = document.getElementById('tour-mask-bg');
    const dimRect = document.getElementById('tour-dim-rect');
    const cutoutsGroup = document.getElementById('tour-cutouts-group');
    const ringsLayer = document.getElementById('tour-rings-layer');
    if (!svg || !cutoutsGroup || !ringsLayer) return;

    const vw = window.innerWidth || 1366;
    const vh = window.innerHeight || 768;
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    svg.setAttribute('width', String(vw));
    svg.setAttribute('height', String(vh));
    if (maskBg) {
      maskBg.setAttribute('width', String(vw));
      maskBg.setAttribute('height', String(vh));
    }
    if (dimRect) {
      dimRect.setAttribute('width', String(vw));
      dimRect.setAttribute('height', String(vh));
    }

    cutoutsGroup.innerHTML = '';
    for (let i = 0; i < cutouts.length; i++) {
      const c = cutouts[i];
      const effectiveRx = Math.min(c.rx || 14, c.width / 2, c.height / 2);
      const rxAttr = String(Number(effectiveRx.toFixed(2)));
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', String(Math.round(c.x)));
      rect.setAttribute('y', String(Math.round(c.y)));
      rect.setAttribute('width', String(Math.round(c.width)));
      rect.setAttribute('height', String(Math.round(c.height)));
      rect.setAttribute('rx', rxAttr);
      rect.setAttribute('ry', rxAttr);
      rect.setAttribute('fill', '#000000');
      cutoutsGroup.appendChild(rect);
    }

    ringsLayer.innerHTML = '';
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const ringRx = Math.min(r.rx || 14, r.width / 2, r.height / 2);
      const ringEl = document.createElement('div');
      ringEl.className = 'tour-ring';
      if (r.pulse) ringEl.classList.add('is-pulse');
      if (r.secondary) ringEl.classList.add('is-secondary');
      if (r.success) ringEl.classList.add('is-success');
      ringEl.style.left = `${Math.round(r.x)}px`;
      ringEl.style.top = `${Math.round(r.y)}px`;
      ringEl.style.width = `${Math.round(r.width)}px`;
      ringEl.style.height = `${Math.round(r.height)}px`;
      ringEl.style.borderRadius = `${Number(ringRx.toFixed(2))}px`;
      ringsLayer.appendChild(ringEl);
    }
  }

  function _nudgeActiveRings() {
    const rings = document.querySelectorAll('#tour-rings-layer .tour-ring');
    rings.forEach(ring => {
      if (ring.classList.contains('is-secondary')) return;
      ring.classList.remove('is-nudge');
      void ring.offsetWidth;
      ring.classList.add('is-nudge');
    });
  }

  /* ---------- Build Current Step Configuration ---------- */
  function _buildStepView() {
    const st = _getGameState();

    // Celebration view after winning the guided sandbox match
    if (celebrating) {
      const boardRect = _measureElements('#sudoku-board', 8, 16);
      const cutouts = boardRect ? [boardRect] : [];
      const rings = boardRect ? [{ ...boardRect, success: true }] : [];
      return {
        isCelebration: true,
        icon: 'party-popper',
        counterText: _t('tour_win_badge', 'Hoàn thành hướng dẫn'),
        title: _t('tour_win_title', 'Bạn đã sẵn sàng chinh phục Sudoku!'),
        desc: _t('tour_win_desc', 'Bạn đã nắm vững luật chơi, Tia chớp, Ghi chú và Gợi ý thông minh. Chọn một độ khó trên Sảnh chính để bắt đầu ván thật ngay thôi!'),
        prompt: null,
        nextLabel: _t('tour_btn_start_now', 'Bắt đầu chơi ngay'),
        nextDisabled: false,
        cutouts,
        rings,
        anchor: boardRect,
        preferredOrder: ['right', 'bottom', 'top', 'left'],
        centerFallback: true,
        allowed: []
      };
    }

    const counterText = _t('tour_step_counter', `Bước ${currentStep} / ${TOTAL_STEPS}`, {
      current: currentStep,
      total: TOTAL_STEPS
    });

    // Step 1: 5 difficulties & permanent unlock
    if (currentStep === 1) {
      const cardsRect = _measureElements('.quick-play-cards', 8, 18);
      return {
        icon: 'sparkles',
        counterText,
        title: _t('tour_s1_title', '5 cấp độ khó từ Dễ đến Huyền thoại'),
        desc: _t('tour_s1_desc', 'Bắt đầu tự do với <strong>Dễ</strong> và <strong>Trung bình</strong>. Điểm tích lũy qua từng ván sẽ mở khóa vĩnh viễn <strong>Khó</strong>, <strong>Chuyên gia</strong> và <strong>Huyền thoại</strong>.'),
        prompt: null,
        nextLabel: _t('tour_btn_next', 'Tiếp theo'),
        nextDisabled: false,
        cutouts: cardsRect ? [cardsRect] : [],
        rings: cardsRect ? [{ ...cardsRect }] : [],
        anchor: cardsRect,
        preferredOrder: ['top', 'bottom', 'right', 'left'],
        allowed: []
      };
    }

    // Step 2: Daily Challenge & 5 monthly cups
    if (currentStep === 2) {
      const dailyRect = _measureElements('.nav-item[data-tab="daily"]', 6, 999);
      return {
        icon: 'calendar-days',
        counterText,
        title: _t('tour_s2_title', 'Thử thách hàng ngày'),
        desc: _t('tour_s2_desc', 'Mỗi ngày có một đề Sudoku riêng. Giải đều đặn để thu thập sao vàng và nâng cấp đủ <strong>5 bậc cúp tháng</strong> theo mùa.'),
        prompt: null,
        nextLabel: _t('tour_btn_next', 'Tiếp theo'),
        nextDisabled: false,
        cutouts: dailyRect ? [dailyRect] : [],
        rings: dailyRect ? [{ ...dailyRect }] : [],
        anchor: dailyRect,
        preferredOrder: ['top', 'right', 'left', 'bottom'],
        allowed: []
      };
    }

    // Step 3: Profile, 9 ranks, 59 achievements, theme, language, JSON backup
    if (currentStep === 3) {
      const profileRect = _measureElements('.nav-item[data-tab="profile"]', 6, 999);
      return {
        icon: 'user',
        counterText,
        title: _t('tour_s3_title', 'Hồ sơ, thành tựu và cài đặt'),
        desc: _t('tour_s3_desc', 'Theo dõi <strong>9 cấp bậc danh hiệu</strong>, <strong>59 mốc thành tựu</strong>, chuyển Sáng / Tối, đổi ngôn ngữ và sao lưu dữ liệu JSON bất cứ lúc nào.'),
        prompt: null,
        nextLabel: _t('tour_btn_enter_sandbox', 'Vào ván chơi thử'),
        nextDisabled: false,
        cutouts: profileRect ? [profileRect] : [],
        rings: profileRect ? [{ ...profileRect }] : [],
        anchor: profileRect,
        preferredOrder: ['top', 'left', 'right', 'bottom'],
        allowed: []
      };
    }

    // Step 4: Match HUD bar (.game-info-bar, or .game-header on mobile where .game-info-bar uses display: contents)
    if (currentStep === 4) {
      const hudRect = _measureElements('.game-info-bar', 8, 14) || _measureElements('.game-header', 6, 14);
      return {
        icon: 'target',
        counterText,
        title: _t('tour_s4_title', 'Thanh thông số trận đấu'),
        desc: _t('tour_s4_desc', 'Theo dõi độ khó, điểm số cộng dồn theo <strong>chuỗi Combo</strong>, giới hạn tối đa <strong>3 lỗi sai</strong> và đồng hồ tốc độ hoàn thành ván.'),
        prompt: null,
        nextLabel: _t('tour_btn_next', 'Tiếp theo'),
        nextDisabled: false,
        cutouts: hudRect ? [hudRect] : [],
        rings: hudRect ? [{ ...hudRect }] : [],
        anchor: hudRect,
        preferredOrder: ['bottom', 'right', 'left', 'top'],
        allowed: []
      };
    }

    // Step 5 (Interactive): Full House Cell A + Numpad digit 8
    if (currentStep === 5) {
      const cellASel = _cellSelector(CELL_A);
      const numSel = _numKeySelector(CELL_A.digit);
      const rowRect = _measureElements(`#sudoku-board .cell[data-row="${CELL_A.row}"]`, 4, 10);
      const cellARect = _measureElements(cellASel, 4, 10);
      const numRect = _measureElements(numSel, 6, 14);

      const cellSelected = !!(st && st.selectedCell &&
        st.selectedCell.row === CELL_A.row && st.selectedCell.col === CELL_A.col);

      const cutouts = [];
      if (rowRect) cutouts.push(rowRect);
      else if (cellARect) cutouts.push(cellARect);
      if (numRect) cutouts.push(numRect);

      const rings = [];
      if (cellARect) rings.push({ ...cellARect, pulse: !cellSelected });
      if (numRect) rings.push({ ...numRect, pulse: cellSelected });

      return {
        icon: 'puzzle',
        counterText,
        title: _t('tour_s5_title', 'Luật hàng, cột và khối 3×3'),
        desc: _t('tour_s5_desc', 'Mỗi hàng ngang, cột dọc và khối 3×3 chứa đủ <strong>1 - 9</strong> không trùng lặp. Hàng đang sáng chỉ còn thiếu đúng số <strong>{digit}</strong>.', {
          digit: CELL_A.digit
        }),
        prompt: {
          icon: 'circle-arrow-right',
          text: cellSelected
            ? _t('tour_s5_prompt_digit', 'Tuyệt vời! Bấm phím số {digit} (hoặc nhấn phím {digit}) để điền.', { digit: CELL_A.digit })
            : _t('tour_s5_prompt_select', 'Bấm vào ô đang sáng trên bàn cờ, rồi chọn số {digit}.', { digit: CELL_A.digit }),
          done: false
        },
        nextLabel: _t('tour_btn_next', 'Tiếp theo'),
        nextDisabled: true,
        cutouts,
        rings,
        anchor: rowRect || cellARect,
        preferredOrder: ['bottom', 'top', 'right', 'left'],
        allowed: [cellASel, numSel]
      };
    }

    // Step 6 (Interactive 2-beat Lightning F)
    if (currentStep === 6) {
      const fastFillOn = !!(st && st.fastFillMode);
      if (!fastFillOn) {
        // Beat 6a: Turn on Lightning mode
        const ffRect = _measureElements('#btn-fast-fill', 6, 14);
        return {
          icon: 'zap',
          counterText,
          title: _t('tour_s6_title', 'Điền siêu tốc với Tia chớp (F)'),
          desc: _t('tour_s6a_desc', 'Bật <strong>Tia chớp</strong> (<kbd class="tour-kbd">F</kbd>) để khóa một chữ số và nhấp liên tiếp nhiều ô mà không cần chọn lại bàn phím số.'),
          prompt: {
            icon: 'zap',
            text: _t('tour_s6a_prompt', 'Bấm nút Tia chớp đang sáng (hoặc nhấn phím F).'),
            done: false
          },
          nextLabel: _t('tour_btn_next', 'Tiếp theo'),
          nextDisabled: true,
          cutouts: ffRect ? [ffRect] : [],
          rings: ffRect ? [{ ...ffRect, pulse: true }] : [],
          anchor: ffRect,
          preferredOrder: ['bottom', 'left', 'top', 'right'],
          allowed: ['#btn-fast-fill']
        };
      }

      // Beat 6b: Lock digit 5 on numpad, then rapidly tap B1 & B2
      const digitLocked = !!(st && st.fastFillDigit === CELL_B1.digit);
      const b1Done = !!(st && st.current && st.current[CELL_B1.index] === CELL_B1.digit);
      const b2Done = !!(st && st.current && st.current[CELL_B2.index] === CELL_B2.digit);
      const remCount = (b1Done ? 0 : 1) + (b2Done ? 0 : 1);

      const numSel = _numKeySelector(CELL_B1.digit);
      const b1Sel = _cellSelector(CELL_B1);
      const b2Sel = _cellSelector(CELL_B2);

      const numRect = _measureElements(numSel, 6, 14);
      const b1Rect = !b1Done ? _measureElements(b1Sel, 4, 10) : null;
      const b2Rect = !b2Done ? _measureElements(b2Sel, 4, 10) : null;

      const cutouts = [];
      const rings = [];
      if (numRect) {
        cutouts.push(numRect);
        rings.push({ ...numRect, pulse: !digitLocked });
      }
      if (b1Rect) {
        cutouts.push(b1Rect);
        rings.push({ ...b1Rect, pulse: digitLocked, secondary: !digitLocked });
      }
      if (b2Rect) {
        cutouts.push(b2Rect);
        rings.push({ ...b2Rect, pulse: digitLocked, secondary: !digitLocked });
      }

      const allowed = [];
      if (!digitLocked) {
        allowed.push(numSel);
      } else {
        if (!b1Done) allowed.push(b1Sel);
        if (!b2Done) allowed.push(b2Sel);
      }

      return {
        icon: 'zap',
        counterText,
        title: _t('tour_s6_title', 'Điền siêu tốc với Tia chớp (F)'),
        desc: _t('tour_s6b_desc', 'Chọn số <strong>{digit}</strong> trên bàn phím số để khóa, sau đó nhấp lần lượt vào cả <strong>2 ô đang sáng</strong> trên bàn cờ.', {
          digit: CELL_B1.digit
        }),
        prompt: {
          icon: 'zap',
          text: !digitLocked
            ? _t('tour_s6b_prompt_pick', 'Chọn phím số {digit} (hoặc nhấn {digit}) để khóa Tia chớp.', { digit: CELL_B1.digit })
            : _t('tour_s6b_prompt_tap', 'Nhấp vào các ô đang sáng để điền nhanh số {digit} (còn {left} ô).', {
              digit: CELL_B1.digit,
              left: Math.max(1, remCount)
            }),
          done: false
        },
        nextLabel: _t('tour_btn_next', 'Tiếp theo'),
        nextDisabled: true,
        cutouts,
        rings,
        anchor: numRect || b1Rect || b2Rect,
        preferredOrder: ['top', 'bottom', 'right', 'left'],
        allowed
      };
    }

    // Step 7: Notes (N) & Fast Notes (A) with live board candidate preview
    if (currentStep === 7) {
      const notesToolsRect = _measureElements(['#btn-auto-notes', '#btn-notes'], 6, 14);
      const previewCellsRect = _measureElements([_cellSelector(CELL_D1), _cellSelector(CELL_D2)], 5, 10);
      const cutouts = [];
      const rings = [];
      if (notesToolsRect) {
        cutouts.push(notesToolsRect);
        rings.push({ ...notesToolsRect });
      }
      if (previewCellsRect) {
        cutouts.push(previewCellsRect);
        rings.push({ ...previewCellsRect, secondary: true });
      }

      return {
        icon: 'pencil-sparkles',
        counterText,
        title: _t('tour_s7_title', 'Ghi chú (N) và Bút chì nhanh (A)'),
        desc: _t('tour_s7_desc', 'Dùng <strong>Ghi chú</strong> (<kbd class="tour-kbd">N</kbd>) để đánh dấu ứng viên thủ công, hoặc <strong>Bút chì nhanh</strong> (<kbd class="tour-kbd">A</kbd>) để tự điền toàn bộ ứng viên như trên bàn cờ (giới hạn hệ số tốc độ ở <strong>x1.50</strong>).'),
        prompt: null,
        nextLabel: _t('tour_btn_next', 'Tiếp theo'),
        nextDisabled: false,
        cutouts,
        rings,
        anchor: notesToolsRect,
        preferredOrder: ['bottom', 'left', 'top', 'right'],
        allowed: []
      };
    }

    // Step 8 (Interactive): Smart Hint (H), Erase & Undo
    if (currentStep === 8) {
      if (!step8HintUsed) {
        const toolsRow1Rect = _measureElements(['#btn-undo', '#btn-erase', '#btn-hint'], 6, 14);
        const hintBtnRect = _measureElements('#btn-hint', 5, 13);
        const cutouts = toolsRow1Rect ? [toolsRow1Rect] : (hintBtnRect ? [hintBtnRect] : []);
        const rings = [];
        if (hintBtnRect) rings.push({ ...hintBtnRect, pulse: true });
        return {
          icon: 'lightbulb',
          counterText,
          title: _t('tour_s8_title', 'Gợi ý thông minh (H), Xóa và Hoàn tác'),
          desc: _t('tour_s8_desc', '<strong>Hoàn tác</strong> và <strong>Xóa</strong> giúp sửa nhanh ô sai. Khi gặp nước khó, bấm <strong>Gợi ý</strong> (<kbd class="tour-kbd">H</kbd>) để xem phân tích logic trực quan ngay trên bàn cờ.'),
          prompt: {
            icon: 'lightbulb',
            text: _t('tour_s8_prompt_click', 'Bấm thử nút Gợi ý đang sáng (hoặc nhấn H) để xem giải thích.'),
            done: false
          },
          nextLabel: _t('tour_btn_next', 'Tiếp theo'),
          nextDisabled: true,
          cutouts,
          rings,
          anchor: toolsRow1Rect || hintBtnRect,
          preferredOrder: ['bottom', 'left', 'top', 'right'],
          allowed: ['#btn-hint']
        };
      }

      // Hint revealed: spotlight explanation banner & hinted row on board so user can read calmly
      const bannerEl = document.getElementById('hint-explanation-banner');
      const bannerVisible = !!(bannerEl && !bannerEl.classList.contains('hidden'));
      const bannerRect = bannerVisible ? _measureElements('#hint-explanation-banner', 5, 12) : null;
      const hintRowRect = _measureElements(`#sudoku-board .cell[data-row="${CELL_C.row}"]`, 5, 10);
      const boardRect = _measureElements('#sudoku-board', 6, 14);
      const cutouts = [];
      const rings = [];
      if (bannerRect) {
        cutouts.push(bannerRect);
        rings.push({ ...bannerRect, success: true });
      }
      if (hintRowRect) {
        cutouts.push(hintRowRect);
        rings.push({ ...hintRowRect, success: true });
      } else if (boardRect) {
        cutouts.push(boardRect);
        rings.push({ ...boardRect, success: true });
      }

      return {
        icon: 'lightbulb',
        counterText,
        title: _t('tour_s8_title', 'Gợi ý thông minh (H), Xóa và Hoàn tác'),
        desc: _t('tour_s8_desc', '<strong>Hoàn tác</strong> và <strong>Xóa</strong> giúp sửa nhanh ô sai. Khi gặp nước khó, bấm <strong>Gợi ý</strong> (<kbd class="tour-kbd">H</kbd>) để xem phân tích logic trực quan ngay trên bàn cờ.'),
        prompt: {
          icon: 'circle-check',
          text: _t('tour_s8_prompt_done', 'Đã mở gợi ý logic! Đọc giải thích trên bàn cờ rồi bấm Tiếp theo.'),
          done: true
        },
        nextLabel: _t('tour_btn_next', 'Tiếp theo'),
        nextDisabled: false,
        cutouts,
        rings,
        anchor: boardRect || hintRowRect,
        preferredOrder: ['right', 'bottom', 'top', 'left'],
        allowed: []
      };
    }

    // Step 9 (Interactive finish): fill remaining final empty cell(s)
    const remCells = [CELL_D1, CELL_D2].filter(c => !st || !st.current || st.current[c.index] !== c.digit);
    const activeCells = remCells.length > 0 ? remCells : [CELL_D1, CELL_D2];
    const cellSelectors = activeCells.map(_cellSelector);
    const cellsRect = _measureElements(cellSelectors, 5, 10);
    const numpadRect = _measureElements('#numpad', 6, 14);

    const selIsTarget = !!(st && st.selectedCell && activeCells.some(c =>
      c.row === st.selectedCell.row && c.col === st.selectedCell.col
    ));

    const cutouts = [];
    const rings = [];
    if (cellsRect) {
      cutouts.push(cellsRect);
      rings.push({ ...cellsRect, pulse: !selIsTarget });
    }
    if (numpadRect) {
      cutouts.push(numpadRect);
      rings.push({ ...numpadRect, pulse: selIsTarget });
    }

    const allowed = [...cellSelectors];
    activeCells.forEach(c => {
      const sel = _numKeySelector(c.digit);
      if (!allowed.includes(sel)) allowed.push(sel);
    });
    // Also allow the other remaining digit key so normal selection works cleanly
    if (remCells.length === 2) {
      [CELL_D1.digit, CELL_D2.digit].forEach(d => {
        const sel = _numKeySelector(d);
        if (!allowed.includes(sel)) allowed.push(sel);
      });
    }

    return {
      icon: 'trophy',
      counterText,
      title: _t('tour_s9_title', 'Hoàn tất ván chơi thử'),
      desc: _t('tour_s9_desc', 'Chỉ còn <strong>{left} ô cuối cùng</strong>. Tự tay điền nốt số còn thiếu để khép lại ván chơi thử nhé!', {
        left: Math.max(1, remCells.length)
      }),
      prompt: {
        icon: 'circle-arrow-right',
        text: _t('tour_s9_prompt', 'Bấm vào ô trống đang sáng và chọn số đúng trên bàn phím số.'),
        done: false
      },
      nextLabel: _t('tour_btn_next', 'Tiếp theo'),
      nextDisabled: true,
      cutouts,
      rings,
      anchor: numpadRect || cellsRect,
      preferredOrder: ['top', 'bottom', 'left', 'right'],
      allowed
    };
  }

  /* ---------- Render Popover & Spotlight ---------- */
  function _renderStep() {
    if (!active) return;
    const root = document.getElementById('tutorial-spotlight-root');
    const popover = document.getElementById('tour-popover');
    if (!root || !popover) return;

    const view = _buildStepView();
    allowedSelectors = view.allowed || [];

    root.classList.remove('hidden');
    popover.classList.toggle('is-celebration', Boolean(view.isCelebration));

    const iconEl = document.getElementById('tour-step-icon');
    const counterEl = document.getElementById('tour-step-counter');
    const progressFill = document.getElementById('tour-progress-fill');
    const titleEl = document.getElementById('tour-popover-title');
    const descEl = document.getElementById('tour-popover-desc');
    const promptWrap = document.getElementById('tour-action-prompt');
    const promptIcon = document.getElementById('tour-action-prompt-icon');
    const promptText = document.getElementById('tour-action-prompt-text');
    const skipBtn = document.getElementById('btn-tour-skip');
    const nextBtn = document.getElementById('btn-tour-next');

    if (iconEl) iconEl.innerHTML = _icon(view.icon || 'sparkles', view.isCelebration ? 24 : 16);
    if (counterEl) counterEl.textContent = view.counterText;
    if (progressFill) {
      const pct = view.isCelebration ? 100 : Math.min(100, Math.round((currentStep / TOTAL_STEPS) * 1000) / 10);
      progressFill.style.width = `${pct}%`;
    }
    if (titleEl) titleEl.textContent = _adaptTouchCopy(view.title, false);
    if (descEl) descEl.innerHTML = _adaptTouchCopy(view.desc, true);

    if (promptWrap && promptIcon && promptText) {
      if (view.prompt && view.prompt.text) {
        promptWrap.classList.remove('hidden');
        promptWrap.classList.toggle('is-done', Boolean(view.prompt.done));
        promptIcon.innerHTML = _icon(view.prompt.icon || 'circle-arrow-right', 15);
        promptText.textContent = _adaptTouchCopy(view.prompt.text, false);
      } else {
        promptWrap.classList.add('hidden');
        promptWrap.classList.remove('is-done');
      }
    }

    if (skipBtn) {
      skipBtn.textContent = _t('tour_btn_skip', 'Bỏ qua hướng dẫn');
    }
    if (nextBtn) {
      nextBtn.textContent = view.nextLabel || _t('tour_btn_next', 'Tiếp theo');
      nextBtn.disabled = Boolean(view.nextDisabled);
    }

    _renderSpotlightLayer(view.cutouts, view.rings);
    _positionPopover(popover, view.cutouts, view.anchor, view.preferredOrder, Boolean(view.centerFallback));
  }

  function _scheduleRender(withSettleSync = false) {
    if (!active) return;
    if (typeof requestAnimationFrame === 'function') {
      if (renderRaf) cancelAnimationFrame(renderRaf);
      renderRaf = requestAnimationFrame(() => {
        renderRaf = null;
        _renderStep();
      });
    } else {
      _renderStep();
    }
    if (withSettleSync) {
      if (repositionTimer) clearTimeout(repositionTimer);
      repositionTimer = setTimeout(() => {
        repositionTimer = null;
        if (active) _renderStep();
      }, 420);
    }
  }

  /* ---------- Step Transition Lifecycle ---------- */
  function _enterSandbox() {
    _restoreStep1SavedGameOverride();
    inSandbox = true;
    step8HintUsed = false;
    celebrating = false;

    if (typeof App !== 'undefined' && typeof App.startTutorialMatch === 'function') {
      App.startTutorialMatch(TUTORIAL_PUZZLE, TUTORIAL_SOLUTION);
    } else if (typeof Game !== 'undefined' && typeof Game.startTutorial === 'function') {
      Game.startTutorial(TUTORIAL_PUZZLE, TUTORIAL_SOLUTION);
    }

    // Ensure Fast-Fill starts OFF for Steps 4-5 regardless of settings
    const st = _getGameState();
    if (st && st.fastFillMode && typeof Game.toggleFastFill === 'function') {
      Game.toggleFastFill();
    }
  }

  function _goToStep(stepNum) {
    if (!active) return;
    _clearTimers();

    const prevStep = currentStep;

    // Clean up Step 1 saved-game override immediately upon leaving Step 1
    if (prevStep === 1 && stepNum !== 1) {
      _restoreStep1SavedGameOverride();
    }

    // Clean up Step 7 auto-notes preview when leaving Step 7
    if (prevStep === 7 && stepNum !== 7) {
      const st = _getGameState();
      if (st && st.autoNotesMode && typeof Game !== 'undefined' && typeof Game.toggleAutoNotes === 'function') {
        Game.toggleAutoNotes();
      }
    }

    // Clean up Step 8 hint overlay when moving to Step 9
    if (prevStep === 8 && stepNum === 9) {
      if (typeof Game !== 'undefined' && typeof Game.clearHintOverlay === 'function') {
        Game.clearHintOverlay();
      }
    }

    currentStep = stepNum;

    if (stepNum === 1) {
      _applyStep1SavedGameOverride();
    }

    if (stepNum === 4 && !inSandbox) {
      _enterSandbox();
    }

    if (stepNum === 7) {
      const st = _getGameState();
      if (st && st.fastFillMode && typeof Game !== 'undefined' && typeof Game.toggleFastFill === 'function') {
        Game.toggleFastFill();
      }
      if (st && !st.autoNotesMode && typeof Game !== 'undefined' && typeof Game.toggleAutoNotes === 'function') {
        Game.toggleAutoNotes();
      }
    }

    _scheduleRender(stepNum === 1 || stepNum === 4 || stepNum === 8);
  }

  function _cleanupAndExit(opts = {}) {
    const markCompleted = opts.markCompleted !== false;
    const silent = Boolean(opts.silent);
    const wasInSandbox = inSandbox;

    _clearTimers();
    _restoreStep1SavedGameOverride();

    active = false;
    currentStep = 0;
    inSandbox = false;
    celebrating = false;
    step8HintUsed = false;
    allowedSelectors = [];

    const root = document.getElementById('tutorial-spotlight-root');
    if (root) root.classList.add('hidden');

    if (markCompleted && typeof Storage !== 'undefined' && typeof Storage.setOnboardingCompleted === 'function') {
      Storage.setOnboardingCompleted(true);
    }

    if (wasInSandbox) {
      if (typeof Game !== 'undefined' && typeof Game.exitTutorial === 'function') {
        Game.exitTutorial();
      }
      if (typeof App !== 'undefined' && typeof App.goToLobby === 'function') {
        App.goToLobby({ skipAutoTour: true });
      }
    }

    if (!silent && typeof Sound !== 'undefined' && typeof Sound.playTap === 'function') {
      Sound.playTap();
    }
  }

  /* ---------- Public Flow Controls ---------- */
  function start() {
    if (firstVisitTimer) {
      clearTimeout(firstVisitTimer);
      firstVisitTimer = null;
    }
    if (active) {
      _cleanupAndExit({ markCompleted: false, silent: true });
    }

    // Close any open modal cleanly before starting Spotlight Tour
    document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));

    // Ensure Home tab on Lobby screen is visible for Phase 1 without re-triggering entrance animations
    if (typeof App !== 'undefined') {
      const lobbyEl = document.getElementById('screen-lobby');
      const homeTabEl = document.getElementById('tab-home');
      if (typeof App.showScreen === 'function' && (!lobbyEl || !lobbyEl.classList.contains('active'))) {
        App.showScreen('lobby');
      }
      if (typeof App.showTab === 'function' && (!homeTabEl || !homeTabEl.classList.contains('active'))) {
        App.showTab('home');
      }
    }

    active = true;
    inSandbox = false;
    celebrating = false;
    step8HintUsed = false;
    currentStep = 0;
    _goToStep(1);
  }

  function show() {
    start();
  }

  function startIfFirstVisit() {
    if (active || firstVisitTimer) return false;
    if (typeof Storage === 'undefined' || typeof Storage.isOnboardingCompleted !== 'function') return false;
    if (Storage.isOnboardingCompleted()) return false;
    if (typeof Storage.hasActiveGame === 'function' && Storage.hasActiveGame()) return false;

    const launch = () => {
      if (firstVisitTimer) {
        clearTimeout(firstVisitTimer);
        firstVisitTimer = null;
      }
      if (active) return;
      if (Storage.isOnboardingCompleted()) return;
      if (typeof Storage.hasActiveGame === 'function' && Storage.hasActiveGame()) return;
      const lobbyEl = document.getElementById('screen-lobby');
      if (lobbyEl && !lobbyEl.classList.contains('active')) return;
      start();
    };

    // Wait for #screen-lobby transition (0.3s) & #tab-home fadeIn (0.3s) to settle before measuring Step 1
    firstVisitTimer = setTimeout(launch, 360);
    return true;
  }

  function next() {
    if (!active) return;

    if (celebrating) {
      _cleanupAndExit({ markCompleted: true });
      return;
    }

    // Respect interactive step gates
    if (currentStep === 5 || currentStep === 6 || currentStep === 9) return;
    if (currentStep === 8 && !step8HintUsed) return;

    if (typeof Sound !== 'undefined' && typeof Sound.playTap === 'function') {
      Sound.playTap();
    }

    if (currentStep < TOTAL_STEPS) {
      _goToStep(currentStep + 1);
    } else {
      _cleanupAndExit({ markCompleted: true });
    }
  }

  function skip(opts = {}) {
    if (!active) return;
    _cleanupAndExit({
      markCompleted: opts.markCompleted !== false,
      silent: Boolean(opts.silent)
    });
  }

  function hide() {
    if (!active) return;
    _cleanupAndExit({ markCompleted: false, silent: true });
  }

  function isActive() {
    return active;
  }

  function getCurrentStep() {
    return active ? currentStep : 0;
  }

  /* ---------- Reactive Game Observers ---------- */
  function onGameUpdate(state) {
    if (!active || !inSandbox || !state || !state.isTutorial || celebrating) return;

    // Step 5: Auto-advance when Cell A is filled with digit 8
    if (currentStep === 5) {
      if (state.current && state.current[CELL_A.index] === CELL_A.digit) {
        if (pendingAdvanceFromStep !== 5) {
          pendingAdvanceFromStep = 5;
          allowedSelectors = [];
          advanceTimer = setTimeout(() => {
            advanceTimer = null;
            if (active && currentStep === 5) {
              _goToStep(6);
            }
          }, 340);
        }
        return;
      }
      _scheduleRender(false);
      return;
    }

    // Step 6: Beat 6a (turn on Fast-Fill) -> Beat 6b (lock digit 5 + tap B1 & B2) -> Step 7
    if (currentStep === 6) {
      const b1Done = !!(state.current && state.current[CELL_B1.index] === CELL_B1.digit);
      const b2Done = !!(state.current && state.current[CELL_B2.index] === CELL_B2.digit);
      if (b1Done && b2Done) {
        if (pendingAdvanceFromStep !== 6) {
          pendingAdvanceFromStep = 6;
          allowedSelectors = [];
          advanceTimer = setTimeout(() => {
            advanceTimer = null;
            if (active && currentStep === 6) {
              const cur = _getGameState();
              if (cur && cur.fastFillMode && typeof Game !== 'undefined' && typeof Game.toggleFastFill === 'function') {
                Game.toggleFastFill();
              }
              _goToStep(7);
            }
          }, 360);
        }
        return;
      }
      _scheduleRender(false);
      return;
    }

    // Step 8: Detect Smart Hint trigger -> expand spotlight to banner + board and unlock Next
    if (currentStep === 8) {
      if (!step8HintUsed && ((state.hintsUsed || 0) >= 1 || (state.current && state.current[CELL_C.index] === CELL_C.digit))) {
        step8HintUsed = true;
        _scheduleRender(true);
      }
      return;
    }

    // Step 9: Keep spotlight synced as player selects/fills remaining final cell(s)
    if (currentStep === 9) {
      _scheduleRender(false);
    }
  }

  function onTutorialWin() {
    if (!active || !inSandbox) return;
    _clearTimers();
    celebrating = true;
    allowedSelectors = [];
    if (typeof Sound !== 'undefined' && typeof Sound.playWin === 'function') {
      Sound.playWin();
    }
    _scheduleRender(false);
  }

  /* ---------- Capture-Phase Pointer & Keyboard Guards ---------- */
  function _isTargetAllowed(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target.closest('#tour-popover')) return true;
    for (let i = 0; i < allowedSelectors.length; i++) {
      if (target.closest(allowedSelectors[i])) return true;
    }
    return false;
  }

  function _guardPointerEvent(e) {
    if (!active) return;
    if (_isTargetAllowed(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (e.type === 'pointerdown' || e.type === 'mousedown') {
      _nudgeActiveRings();
    }
  }

  const TOUR_NAMED_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Backspace', 'Delete', 'Space',
    'Home', 'End', 'PageUp', 'PageDown',
    'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'
  ]);

  const TOUR_CODE_PUNCTUATION_MAP = {
    BracketLeft: '[',
    BracketRight: ']',
    Minus: '-',
    Equal: '=',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backslash: '\\',
    Backquote: '`'
  };

  function _getKeybindings() {
    const kb = (typeof Storage !== 'undefined' && typeof Storage.getKeybindings === 'function')
      ? Storage.getKeybindings()
      : null;
    return {
      fastFill: (kb && typeof kb.fastFill === 'string' && kb.fastFill) ? kb.fastFill : 'f',
      hint: (kb && typeof kb.hint === 'string' && kb.hint) ? kb.hint : 'h'
    };
  }

  function _eventToKeyToken(e) {
    if (!e) return null;
    let key = e.key || '';
    const code = e.code || '';

    if (key === ' ' || key === 'Spacebar' || code === 'Space') {
      key = 'Space';
    } else if (
      !key || key === 'Process' || key === 'Unidentified' || key === 'Dead' ||
      (key.length === 1 && key.charCodeAt(0) > 127)
    ) {
      if (/^Key[A-Z]$/.test(code)) {
        key = code.slice(3).toLowerCase();
      } else if (/^Digit[0-9]$/.test(code)) {
        key = code.slice(5);
      } else if (/^Numpad[0-9]$/.test(code)) {
        key = code.slice(6);
      } else if (TOUR_CODE_PUNCTUATION_MAP[code]) {
        key = TOUR_CODE_PUNCTUATION_MAP[code];
      } else if (TOUR_NAMED_KEYS.has(code)) {
        key = code;
      }
    }

    if (TOUR_NAMED_KEYS.has(key)) {
      return key;
    }
    if (key.length === 1 && !/\s/.test(key)) {
      return key.toLowerCase();
    }
    return null;
  }

  function _eventToDigit(e) {
    if (!e) return null;
    const key = e.key || '';
    if (key.length === 1 && key >= '1' && key <= '9') {
      return key;
    }
    const code = e.code || '';
    const isImeOrEmptyKey = !key || key === 'Process' || key === 'Unidentified' || key === 'Dead' ||
      (key.length === 1 && key.charCodeAt(0) > 127);
    if (/^Digit[1-9]$/.test(code) && (isImeOrEmptyKey || !e.shiftKey)) {
      return code.slice(5);
    }
    if (/^Numpad[1-9]$/.test(code) && isImeOrEmptyKey) {
      return code.slice(6);
    }
    return null;
  }

  function handleKeydown(e) {
    if (!active) return false;
    const key = e.key;
    const hasModifier = e.ctrlKey || e.metaKey || e.altKey;

    // Escape always skips/exits tour cleanly
    if (key === 'Escape') {
      e.preventDefault();
      if (celebrating) {
        _cleanupAndExit({ markCompleted: true });
      } else {
        skip();
      }
      return true;
    }

    // Enter advances on passive steps, post-hint Step 8, or celebration
    if (key === 'Enter' && !hasModifier) {
      const canAdvance = celebrating ||
        currentStep === 1 || currentStep === 2 || currentStep === 3 ||
        currentStep === 4 || currentStep === 7 ||
        (currentStep === 8 && step8HintUsed);
      if (canAdvance) {
        e.preventDefault();
        next();
      } else {
        e.preventDefault();
      }
      return true;
    }

    // Step-specific interactive keyboard pass-through
    const st = _getGameState();
    if (!hasModifier && st && st.isTutorial && !celebrating) {
      const kb = _getKeybindings();
      const eventToken = _eventToKeyToken(e);
      const digit = _eventToDigit(e);

      // Step 5: allow entering digit 8 when Cell A is selected
      if (currentStep === 5 && digit === String(CELL_A.digit)) {
        if (st.selectedCell && st.selectedCell.row === CELL_A.row && st.selectedCell.col === CELL_A.col) {
          return false;
        }
      }

      // Step 6a: allow only the configured Fast-Fill shortcut to turn on Lightning mode
      if (currentStep === 6 && !st.fastFillMode && !e.repeat && eventToken && eventToken === kb.fastFill) {
        return false;
      }

      // Step 6b: allow digit 5 to lock Lightning digit
      if (currentStep === 6 && st.fastFillMode && st.fastFillDigit !== CELL_B1.digit && digit === String(CELL_B1.digit)) {
        return false;
      }

      // Step 8: allow only the configured Hint shortcut before hint is used
      if (currentStep === 8 && !step8HintUsed && !e.repeat && eventToken && eventToken === kb.hint) {
        return false;
      }

      // Step 9: allow remaining final digits (1 and 9)
      if (currentStep === 9 && (digit === String(CELL_D1.digit) || digit === String(CELL_D2.digit))) {
        return false;
      }
    }

    // Block all other global shortcuts (Space pause, Undo, Erase, Notes, Arrows, etc.)
    if (key !== 'Tab') {
      e.preventDefault();
    }
    return true;
  }

  /* ---------- Resize & Language Reactivity ---------- */
  function reposition() {
    if (!active) return;
    _renderStep();
  }

  function updateLanguage() {
    if (!active) return;
    _renderStep();
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    const skipBtn = document.getElementById('btn-tour-skip');
    const nextBtn = document.getElementById('btn-tour-next');
    if (skipBtn) skipBtn.addEventListener('click', () => skip());
    if (nextBtn) nextBtn.addEventListener('click', () => next());

    // Capture-phase guard blocks clicks outside popover & allowed interactive targets
    ['pointerdown', 'mousedown', 'click', 'contextmenu'].forEach(evtName => {
      document.addEventListener(evtName, _guardPointerEvent, true);
    });

    // Re-sync spotlight cutout & ring immediately after screen/tab/banner entrance animations settle
    const onLayoutSettle = (e) => {
      if (!active) return;
      if (e.type === 'transitionend' && e.propertyName && e.propertyName !== 'transform') return;
      const id = e.target && e.target.id;
      if (id === 'screen-lobby' || id === 'tab-home' || id === 'screen-game' || id === 'hint-explanation-banner') {
        reposition();
      }
    };
    document.addEventListener('transitionend', onLayoutSettle, true);
    document.addEventListener('animationend', onLayoutSettle, true);

    window.addEventListener('resize', () => {
      if (!active) return;
      if (typeof requestAnimationFrame === 'function') {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = null;
          reposition();
        });
      } else {
        reposition();
      }
    });
  }

  return {
    TUTORIAL_PUZZLE,
    TUTORIAL_SOLUTION,
    TOTAL_STEPS,
    start,
    show,
    startIfFirstVisit,
    next,
    skip,
    hide,
    isActive,
    getCurrentStep,
    onGameUpdate,
    onTutorialWin,
    handleKeydown,
    reposition,
    updateLanguage,
    bindEvents
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Tutorial;
}
