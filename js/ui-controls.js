/* =========================================================
   ui-controls.js - Info bar, tools, numpad rendering
   ========================================================= */
const UIControls = (() => {
  const TOUCH_CLICK_GUARD_MS = 450;
  let toolsBound = false;
  let lastRenderedStreak = 0;
  let lastNumpadTouchTime = 0;
  let comboTimer = null;

  function _vibrate(kind) {
    if (typeof Sound !== 'undefined' && typeof Sound.vibrate === 'function') {
      Sound.vibrate(kind);
    }
  }

  function _stampNumpadTouchEnd(e) {
    if (!e || e.pointerType !== 'touch' || e.isPrimary === false) return;
    lastNumpadTouchTime = Date.now();
  }

  const FALLBACK_KEYBINDINGS = {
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
  };

  function _t(key, fallback, params) {
    if (typeof I18n !== 'undefined' && typeof I18n.t === 'function') {
      const val = I18n.t(key, params || {});
      if (val !== key || fallback === undefined) return val;
    }
    let str = fallback !== undefined ? fallback : key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return str;
  }

  function _getActiveKeybindings() {
    if (typeof Storage !== 'undefined' && typeof Storage.getKeybindings === 'function') {
      return Object.assign({}, FALLBACK_KEYBINDINGS, Storage.getKeybindings());
    }
    return Object.assign({}, FALLBACK_KEYBINDINGS);
  }

  function formatKeyLabel(token) {
    if (token === null || token === undefined) return '';
    const str = String(token);
    if (!str) return '';
    if (str === ' ') return 'Space';
    if (/^Ctrl\+/i.test(str)) {
      const rest = str.slice(5);
      return `Ctrl+${formatKeyLabel(rest)}`;
    }
    switch (str) {
      case 'ArrowUp': return '↑';
      case 'ArrowDown': return '↓';
      case 'ArrowLeft': return '←';
      case 'ArrowRight': return '→';
      case 'Space': return 'Space';
      case 'Backspace': return 'Backspace';
      case 'Delete': return 'Del';
      default:
        if (/^[a-z]$/i.test(str)) return str.toUpperCase();
        return str;
    }
  }

  function _setTooltip(id, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.title = text;
    if (typeof el.setAttribute === 'function') {
      el.setAttribute('aria-label', text);
    }
  }

  function syncShortcutTooltips() {
    if (typeof document === 'undefined') return;
    const kb = _getActiveKeybindings();

    _setTooltip('btn-undo', `${_t('tool_undo', 'Hoàn tác')} (${formatKeyLabel(kb.undo)})`);
    _setTooltip('btn-erase', `${_t('tool_erase', 'Xóa')} (${formatKeyLabel(kb.erase)})`);
    _setTooltip('btn-hint', `${_t('sc_hint', _t('tool_hint', 'Gợi ý thông minh'))} (${formatKeyLabel(kb.hint)})`);
    _setTooltip('btn-auto-notes', `${_t('tool_auto_notes', 'Bút chì nhanh')} (${formatKeyLabel(kb.autoNotes)})`);
    _setTooltip('btn-notes', `${_t('tool_notes', 'Ghi chú')} (${formatKeyLabel(kb.notes)})`);
    _setTooltip('btn-fast-fill', `${_t('tool_fast_fill', 'Tia chớp')} (${formatKeyLabel(kb.fastFill)})`);
    _setTooltip('btn-hint-prev', `${_t('sc_hintPrev', 'Bước gợi ý trước')} (${formatKeyLabel(kb.hintPrev)})`);
    _setTooltip('btn-hint-next', `${_t('sc_hintNext', 'Bước gợi ý tiếp theo')} (${formatKeyLabel(kb.hintNext)})`);

    const st = (typeof Game !== 'undefined' && typeof Game.getState === 'function') ? Game.getState() : null;
    const effectivelyPaused = !!(st && st.isPaused && !st.isFinished);
    const pauseKeyLabel = formatKeyLabel(kb.pause);
    const pauseActionText = effectivelyPaused
      ? _t('btn_resume', 'Tiếp tục')
      : _t('game_paused_title', 'Tạm dừng');
    _setTooltip('btn-pause', `${pauseActionText} [${pauseKeyLabel}]`);

    const pauseSubtext = (typeof document.querySelector === 'function')
      ? document.querySelector('#pause-overlay .pause-subtext')
      : null;
    if (pauseSubtext) {
      pauseSubtext.textContent = _t('game_paused_instruction_key', `Nhấn ${pauseKeyLabel} để tiếp tục`, {
        key: pauseKeyLabel
      });
    }
  }

  function init() {
    lastNumpadTouchTime = 0;
    _buildNumpad();
    if (!toolsBound) {
      _bindTools();
      toolsBound = true;
    }
    syncShortcutTooltips();
    lastRenderedStreak = 0;
    if (comboTimer) {
      clearTimeout(comboTimer);
      comboTimer = null;
    }
    const streakEl = document.getElementById('info-streak');
    if (streakEl) {
      streakEl.classList.remove('streak-pop-flash');
    }
  }

  /* ---- build numpad ---- */
  function _buildNumpad() {
    const pad = document.getElementById('numpad');
    if (!pad) return;
    pad.innerHTML = '';
    for (let n = 1; n <= 9; n++) {
      const btn = document.createElement('button');
      btn.className = 'num-key';
      btn.dataset.num = n;

      const digit = document.createElement('span');
      digit.className = 'num-digit';
      digit.textContent = n;

      const remaining = document.createElement('span');
      remaining.className = 'num-remaining';
      remaining.id = `rem-${n}`;
      remaining.textContent = '9';

      btn.appendChild(digit);
      btn.appendChild(remaining);

      const handleNumKey = () => {
        const st = Game.getState();
        if (!st || st.isPaused || st.isFinished || (st.mistakes || 0) >= 3) return;
        if (st.fastFillMode) {
          Game.selectFastFillDigit(n);
        } else {
          Game.placeNumber(n);
        }
      };

      btn.addEventListener('pointerdown', (e) => {
        if (!e || e.pointerType !== 'touch' || e.isPrimary === false) return;
        lastNumpadTouchTime = Date.now();
        handleNumKey();
      });
      btn.addEventListener('pointerup', _stampNumpadTouchEnd);
      btn.addEventListener('pointercancel', _stampNumpadTouchEnd);

      btn.addEventListener('click', (e) => {
        if (e && e.pointerType === 'touch') return;
        if (Date.now() - lastNumpadTouchTime < TOUCH_CLICK_GUARD_MS && (!e || e.pointerType !== 'mouse')) return;
        handleNumKey();
      });
      pad.appendChild(btn);
    }
  }

  /* ---- bind tool buttons ---- */
  function _bindTools() {
    const undoBtn = document.getElementById('btn-undo');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        const st = Game.getState();
        if (!st || st.isPaused || st.isFinished || (st.mistakes || 0) >= 3) return;
        _vibrate('tap');
        if (typeof App !== 'undefined' && typeof App.handleUndo === 'function') {
          App.handleUndo();
        } else {
          Game.undo();
        }
      });
    }

    const eraseBtn = document.getElementById('btn-erase');
    if (eraseBtn) {
      eraseBtn.addEventListener('click', () => {
        const st = Game.getState();
        if (!st || st.isPaused || st.isFinished || (st.mistakes || 0) >= 3) return;
        _vibrate('tap');
        Game.erase();
      });
    }

    const fastFillBtn = document.getElementById('btn-fast-fill');
    if (fastFillBtn) {
      fastFillBtn.addEventListener('click', () => {
        const st = Game.getState();
        if (!st || st.isPaused || st.isFinished || (st.mistakes || 0) >= 3) return;
        _vibrate('tap');
        Game.toggleFastFill();
      });
    }

    const notesBtn = document.getElementById('btn-notes');
    if (notesBtn) {
      notesBtn.addEventListener('click', () => {
        const st = Game.getState();
        if (!st || st.isPaused || st.isFinished || (st.mistakes || 0) >= 3) return;
        _vibrate('tap');
        Game.toggleNotes();
      });
    }

    const autoNotesBtn = document.getElementById('btn-auto-notes');
    if (autoNotesBtn) {
      autoNotesBtn.addEventListener('click', () => {
        const st = Game.getState();
        if (!st || st.isPaused || st.isFinished || (st.mistakes || 0) >= 3) return;
        _vibrate('tap');
        if (typeof App !== 'undefined' && typeof App.handleToggleAutoNotes === 'function') {
          App.handleToggleAutoNotes();
        } else {
          Game.toggleAutoNotes();
        }
      });
    }

    const hintPrevBtn = document.getElementById('btn-hint-prev');
    if (hintPrevBtn) {
      hintPrevBtn.addEventListener('click', () => {
        if (typeof Game !== 'undefined' && typeof Game.prevHintStep === 'function') {
          if (Game.prevHintStep()) _vibrate('tap');
        }
      });
    }

    const hintNextBtn = document.getElementById('btn-hint-next');
    if (hintNextBtn) {
      hintNextBtn.addEventListener('click', () => {
        if (typeof Game !== 'undefined' && typeof Game.nextHintStep === 'function') {
          if (Game.nextHintStep()) _vibrate('tap');
        }
      });
    }

    const closeBannerBtn = document.getElementById('btn-close-hint-banner');
    if (closeBannerBtn) {
      closeBannerBtn.addEventListener('click', () => {
        _vibrate('tap');
        if (typeof Game !== 'undefined' && typeof Game.clearHintOverlay === 'function') {
          Game.clearHintOverlay();
        } else {
          const st = (typeof Game !== 'undefined' && typeof Game.getState === 'function') ? Game.getState() : null;
          if (st) {
            st.hintExplanation = null;
            st.hintOverlay = null;
            if (typeof UIBoard !== 'undefined' && typeof UIBoard.render === 'function') {
              UIBoard.render(st);
            }
          }
        }
        const banner = document.getElementById('hint-explanation-banner');
        if (banner) banner.classList.add('hidden');
      });
    }

    const hintBtn = document.getElementById('btn-hint');
    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        const st = Game.getState();
        if (!st || st.isFinished || st.isPaused || (st.mistakes || 0) >= 3) return;
        if (st.hints > 0) {
          Game.useHint();
          if (!st.isFinished) _vibrate('tap');
        } else if (typeof App !== 'undefined' && typeof App.showBuyHintModal === 'function') {
          _vibrate('tap');
          App.showBuyHintModal();
        }
      });
    }

    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => Game.togglePause());
    }
    const resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => Game.togglePause());
    }
    const printBtn = document.getElementById('btn-print-board');
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        if (typeof App !== 'undefined' && typeof App.printBoard === 'function') {
          App.printBoard();
        } else if (typeof window !== 'undefined' && typeof window.print === 'function') {
          window.print();
        }
      });
    }
  }

  /* ---- streak milestone glow & pop (Task P1-03 Option 2) ---- */
  function _triggerStreakPop(streak) {
    const streakEl = document.getElementById('info-streak');
    if (!streakEl) return;

    let iconName = '';
    let popText = '';
    let normalText = '';

    if (streak === 11) {
      iconName = 'flame-kindling';
      popText = 'COMBO! x1.2';
      normalText = 'x1.2';
    } else if (streak === 21) {
      iconName = 'comet';
      popText = 'SUPER! x1.5';
      normalText = 'x1.5';
    } else if (streak === 31) {
      iconName = 'biceps-flexed';
      popText = 'ULTRA! x1.7';
      normalText = 'x1.7';
    } else if (streak >= 51) {
      iconName = 'meteor';
      popText = 'LEGEND! x2.5';
      normalText = 'x2.5';
    } else if (streak >= 41) {
      iconName = 'brain-circuit';
      popText = 'MASTER! x2.0';
      normalText = 'x2.0';
    } else {
      return;
    }

    const iconSvg = typeof Icons !== 'undefined' ? Icons.get(iconName, { size: 13 }) : '';
    streakEl.innerHTML = `${iconSvg}<span>${popText}</span>`;

    // Restart pop animation
    streakEl.classList.remove('streak-pop-flash');
    void streakEl.offsetWidth;
    streakEl.classList.add('streak-pop-flash');

    if (comboTimer) clearTimeout(comboTimer);
    comboTimer = setTimeout(() => {
      comboTimer = null;
      const curEl = document.getElementById('info-streak');
      if (!curEl) return;
      curEl.classList.remove('streak-pop-flash');
      const curState = (typeof Game !== 'undefined' && typeof Game.getState === 'function') ? Game.getState() : null;
      if (!curState || (curState.correctStreak || 0) < 11) {
        curEl.className = 'streak-badge hidden';
        return;
      }
      curEl.innerHTML = `${iconSvg}<span>${normalText}</span>`;
    }, 1200);
  }

  /* ---- structured timer rendering with Lucide pause indicator (no layout shift) ---- */
  function _renderTimer(state) {
    if (!state) return;
    const timerEl = document.getElementById('info-timer');
    if (!timerEl) return;

    const isPaused = !!(state.isPaused && !state.isFinished);
    const timeStr = Game.formatTime(state.timer || 0);

    if (typeof timerEl.querySelector === 'function') {
      let iconEl = timerEl.querySelector('.timer-pause-icon');
      let digitsEl = timerEl.querySelector('.timer-digits');
      if (!iconEl || !digitsEl) {
        const pauseSvg = (typeof Icons !== 'undefined' && typeof Icons.get === 'function')
          ? Icons.get('circle-pause', { size: 13 })
          : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="10" x2="10" y1="15" y2="9"/><line x1="14" x2="14" y1="15" y2="9"/></svg>';
        timerEl.innerHTML = `<span class="timer-pause-icon" aria-hidden="true">${pauseSvg}</span><span class="timer-digits"></span>`;
        digitsEl = timerEl.querySelector('.timer-digits');
      }
      if (digitsEl) digitsEl.textContent = timeStr;
      else timerEl.textContent = timeStr;
    } else {
      timerEl.textContent = timeStr;
    }

    timerEl.classList.toggle('timer-paused', isPaused);
    timerEl.classList.toggle('is-paused', isPaused);
  }

  /* ---- update ---- */
  function update(state) {
    if (!state) return;

    const effectivelyPaused = !!(state.isPaused && !state.isFinished);

    // Controls panel paused state lock
    const controlsPanel = document.querySelector('.controls-panel');
    if (controlsPanel) {
      controlsPanel.classList.toggle('controls-paused', effectivelyPaused);
    }

    // Info bar
    const diffEl = document.getElementById('info-difficulty');
    if (diffEl) {
      diffEl.textContent = (typeof I18n !== 'undefined' ? I18n.t('diff_' + state.difficulty) : ((Game.DIFF_LABELS && Game.DIFF_LABELS[state.difficulty]) || state.difficulty));
    }
    const scoreEl = document.getElementById('info-score');
    if (scoreEl) {
      scoreEl.textContent = Math.max(0, state.score ?? state.rawScore ?? 0);
    }

    const debtEl = document.getElementById('info-debt');
    if (debtEl) {
      const rawScore = (state.rawScore !== undefined && state.rawScore !== null) ? Number(state.rawScore) : 0;
      if (rawScore < 0) {
        const lang = (typeof I18n !== 'undefined' && I18n.getLanguage) ? I18n.getLanguage() : 'vi';
        const loc = lang === 'en' ? 'en-US' : 'vi-VN';
        const amountStr = Math.abs(rawScore).toLocaleString(loc);
        debtEl.textContent = (typeof I18n !== 'undefined' && I18n.t)
          ? I18n.t('game_score_debt', { amount: amountStr })
          : `Đang nợ: ${amountStr}`;
        debtEl.classList.remove('hidden');
      } else {
        debtEl.textContent = '';
        debtEl.classList.add('hidden');
      }
    }

    const streakEl = document.getElementById('info-streak');
    const streak = state.correctStreak || 0;
    if (streakEl) {
      if (streak >= 51) {
        streakEl.className = 'streak-badge tier-5';
        if (!comboTimer) {
          const icon = typeof Icons !== 'undefined' ? Icons.get('meteor', { size: 13 }) : '';
          streakEl.innerHTML = `${icon}<span>x2.5</span>`;
        }
      } else if (streak >= 41) {
        streakEl.className = 'streak-badge tier-4';
        if (!comboTimer) {
          const icon = typeof Icons !== 'undefined' ? Icons.get('brain-circuit', { size: 13 }) : '';
          streakEl.innerHTML = `${icon}<span>x2.0</span>`;
        }
      } else if (streak >= 31) {
        streakEl.className = 'streak-badge tier-3';
        if (!comboTimer) {
          const icon = typeof Icons !== 'undefined' ? Icons.get('biceps-flexed', { size: 13 }) : '';
          streakEl.innerHTML = `${icon}<span>x1.7</span>`;
        }
      } else if (streak >= 21) {
        streakEl.className = 'streak-badge tier-2';
        if (!comboTimer) {
          const icon = typeof Icons !== 'undefined' ? Icons.get('comet', { size: 13 }) : '';
          streakEl.innerHTML = `${icon}<span>x1.5</span>`;
        }
      } else if (streak >= 11) {
        streakEl.className = 'streak-badge tier-1';
        if (!comboTimer) {
          const icon = typeof Icons !== 'undefined' ? Icons.get('flame-kindling', { size: 13 }) : '';
          streakEl.innerHTML = `${icon}<span>x1.2</span>`;
        }
      } else {
        streakEl.className = 'streak-badge hidden';
        if (comboTimer) {
          clearTimeout(comboTimer);
          comboTimer = null;
          streakEl.classList.remove('streak-pop-flash');
        }
      }
    }

    // Trigger visual streak pop & glow on crossing tier thresholds
    if (!effectivelyPaused && streak !== lastRenderedStreak) {
      if (streak === 11 || streak === 21 || streak === 31 ||
          (streak === 41 && lastRenderedStreak < 41) ||
          (streak === 51 && lastRenderedStreak < 51)) {
        _triggerStreakPop(streak);
      }
    }
    lastRenderedStreak = streak;

    _renderTimer(state);

    const mistakesEl = document.getElementById('info-mistakes');
    if (mistakesEl) {
      mistakesEl.textContent = `${state.mistakes || 0}/3`;
      mistakesEl.classList.toggle('mistake-warning', state.mistakes === 2);
      mistakesEl.classList.toggle('mistake-danger', state.mistakes >= 3);
    }

    // Pause icon toggle & dynamic shortcut tooltip
    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      const kb = _getActiveKeybindings();
      const pauseKeyLabel = formatKeyLabel(kb.pause);
      if (effectivelyPaused) {
        pauseBtn.innerHTML = typeof Icons !== 'undefined' ? Icons.get('circle-play', { size: 18 }) : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg>';
        const resumeTitle = `${_t('btn_resume', 'Tiếp tục')} [${pauseKeyLabel}]`;
        pauseBtn.title = resumeTitle;
        if (typeof pauseBtn.setAttribute === 'function') pauseBtn.setAttribute('aria-label', resumeTitle);
      } else {
        pauseBtn.innerHTML = typeof Icons !== 'undefined' ? Icons.get('circle-pause', { size: 18 }) : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="10" x2="10" y1="15" y2="9"/><line x1="14" x2="14" y1="15" y2="9"/></svg>';
        const pauseTitle = `${_t('game_paused_title', 'Tạm dừng')} [${pauseKeyLabel}]`;
        pauseBtn.title = pauseTitle;
        if (typeof pauseBtn.setAttribute === 'function') pauseBtn.setAttribute('aria-label', pauseTitle);
      }
    }

    // Notes badge
    const notesBtn = document.getElementById('btn-notes');
    const notesBadge = document.getElementById('notes-badge');
    if (notesBtn && notesBadge) {
      if (state.notesMode) {
        notesBadge.textContent = 'ON';
        notesBadge.className = 'tool-badge badge-count';
        notesBtn.classList.add('active');
      } else {
        notesBadge.textContent = 'OFF';
        notesBadge.className = 'tool-badge badge-off';
        notesBtn.classList.remove('active');
      }
    }

    // Auto Notes badge & button state
    const autoNotesBtn = document.getElementById('btn-auto-notes');
    const autoNotesBadge = document.getElementById('auto-notes-badge');
    if (autoNotesBtn && autoNotesBadge) {
      if (state.autoNotesMode) {
        autoNotesBadge.textContent = 'ON';
        autoNotesBadge.className = 'tool-badge badge-count';
        autoNotesBtn.classList.add('active');
      } else {
        autoNotesBadge.textContent = 'OFF';
        autoNotesBadge.className = 'tool-badge badge-off';
        autoNotesBtn.classList.remove('active');
      }
    }

    // Fast-Fill badge & button state
    const ffBtn = document.getElementById('btn-fast-fill');
    const ffBadge = document.getElementById('fast-fill-badge');
    if (ffBtn && ffBadge) {
      if (state.fastFillMode) {
        ffBadge.textContent = 'ON';
        ffBadge.className = 'tool-badge badge-count';
        ffBtn.classList.add('active');
      } else {
        ffBadge.textContent = 'OFF';
        ffBadge.className = 'tool-badge badge-off';
        ffBtn.classList.remove('active');
      }
    }

    // Hint badge
    const hintBadge = document.getElementById('hint-badge');
    if (hintBadge) hintBadge.textContent = state.hints;

    // Hint Explanation Banner (Step-by-Step Hint Stepper, compact 2-row layout)
    const hintBanner = document.getElementById('hint-explanation-banner');
    const hintText = document.getElementById('hint-explanation-text');
    const hintStepBadge = document.getElementById('hint-step-badge');
    const hintStepper = document.getElementById('hint-stepper');
    const hintStepCounter = document.getElementById('hint-step-counter');
    const hintPrevBtn = document.getElementById('btn-hint-prev');
    const hintNextBtn = document.getElementById('btn-hint-next');

    if (hintBanner && hintText) {
      const hasHint = Boolean(state.hintExplanation || state.hintOverlay);
      if (hasHint && !effectivelyPaused) {
        const isEn = typeof I18n !== 'undefined' && I18n.getLanguage() === 'en';
        const overlay = state.hintOverlay || null;
        const steps = (overlay && Array.isArray(overlay.steps) && overlay.steps.length > 0)
          ? overlay.steps
          : ((overlay && Array.isArray(overlay.layers) && overlay.layers.length > 0) ? overlay.layers : []);
        const totalSteps = steps.length;
        const rawIdx = (overlay && Number.isInteger(overlay.activeStep)) ? overlay.activeStep : 0;
        const activeIdx = totalSteps > 0 ? Math.max(0, Math.min(totalSteps - 1, rawIdx)) : 0;
        const currentStep = totalSteps > 0 ? steps[activeIdx] : null;

        let badgeText = '';
        let reasonText = '';

        if (currentStep) {
          badgeText = isEn
            ? (currentStep.techniqueEn || currentStep.technique || '')
            : (currentStep.techniqueVi || currentStep.technique || '');
          reasonText = isEn
            ? (currentStep.reasonEn || currentStep.reasonVi || '')
            : (currentStep.reasonVi || currentStep.reasonEn || '');
        } else if (state.hintExplanation) {
          badgeText = state.hintExplanation.technique || (isEn ? 'Direct Placement' : 'Điền trực tiếp');
          if (!isEn && badgeText === 'Direct Placement') badgeText = 'Điền trực tiếp';
          reasonText = isEn
            ? (state.hintExplanation.reasonEn || state.hintExplanation.reasonVi || '')
            : (state.hintExplanation.reasonVi || state.hintExplanation.reasonEn || '');
        }

        if (hintStepBadge) {
          hintStepBadge.textContent = badgeText;
        }
        hintText.textContent = reasonText;

        if (hintStepper) {
          if (totalSteps <= 1) {
            hintStepper.classList.add('hidden');
          } else {
            hintStepper.classList.remove('hidden');
            if (hintStepCounter) {
              hintStepCounter.textContent = `${activeIdx + 1} / ${totalSteps}`;
            }
            if (hintPrevBtn) {
              hintPrevBtn.disabled = activeIdx <= 0;
            }
            if (hintNextBtn) {
              hintNextBtn.disabled = activeIdx >= totalSteps - 1;
            }
          }
        }

        hintBanner.classList.remove('hidden');
      } else {
        hintBanner.classList.add('hidden');
      }
    }

    // Numpad remaining counts & Fast-Fill highlight/dimming
    for (let n = 1; n <= 9; n++) {
      const rem = Game.getRemaining(n);
      const remEl = document.getElementById(`rem-${n}`);
      if (!remEl || !remEl.parentElement) continue;
      const keyEl = remEl.parentElement;
      remEl.textContent = rem;
      const isCompleted = rem === 0;
      keyEl.classList.toggle('completed', isCompleted);

      if (state.fastFillMode && state.fastFillDigit) {
        if (n === state.fastFillDigit) {
          keyEl.classList.add('locked-digit');
          keyEl.classList.remove('dimmed');
        } else {
          keyEl.classList.remove('locked-digit');
          if (!isCompleted) {
            keyEl.classList.add('dimmed');
          } else {
            keyEl.classList.remove('dimmed');
          }
        }
      } else {
        keyEl.classList.remove('locked-digit');
        keyEl.classList.remove('dimmed');
      }
    }
  }

  /* ---- lightweight timer-only update (avoids full DOM traversal on 1s tick) ---- */
  function updateTimer(state) {
    _renderTimer(state);
  }

  return { init, update, updateTimer, formatKeyLabel, syncShortcutTooltips };
})();

