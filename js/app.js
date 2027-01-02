/* =========================================================
   app.js - Main router, screen manager, event wiring
   ========================================================= */
const App = (() => {

  /* ---- i18n helper ---- */
  const t = (key, fallback = '') => {
    if (typeof I18n === 'undefined') return fallback || key;
    const val = I18n.t(key);
    return (val === key && fallback) ? fallback : val;
  };

  const isEn = () =>
    typeof I18n !== 'undefined' && I18n.getLanguage() === 'en';

  /* ---- screen management ---- */
  let isInteractionLocked = false;
  function _setInteractionLock(locked) {
    isInteractionLocked = locked;
    const gameScreen = document.getElementById('screen-game');
    if (gameScreen) {
      gameScreen.classList.toggle('interaction-locked', locked);
    }
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-' + id).classList.add('active');
    if (document.body) {
      document.body.dataset.screen = id;
    }
  }

  function showTab(tab) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    document.querySelector(`.nav-item[data-tab="${tab}"]`).classList.add('active');

    if (tab === 'home') {
      _renderHomeWhisper();
      const lobbyScreen = document.getElementById('screen-lobby');
      if (lobbyScreen && lobbyScreen.classList.contains('active')) {
        _checkAriesMidnightReset();
      }
    }
    if (tab === 'profile') Profile.render();
    if (tab === 'daily') _renderDailyCalendar(dailyCurrentYear, dailyCurrentMonth);
  }

  /* ---- modals ---- */
  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }
  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  /* ---- toast ---- */
  let toastTimer = null;
  let toastHideTimer = null;
  function showToast(msg, type = 'info', duration = 2500) {
    const el = document.getElementById('toast');
    if (!el) return;
    const msgEl = document.getElementById('toast-message');
    const iconEl = el.querySelector('.toast-icon');

    if (msgEl) msgEl.textContent = msg;
    if (iconEl) {
      iconEl.classList.remove('success', 'error', 'warning');
      if (type && type !== 'info') iconEl.classList.add(type);
    }

    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (toastHideTimer) {
      clearTimeout(toastHideTimer);
      toastHideTimer = null;
    }
    el.classList.remove('hidden', 'hiding');
    toastTimer = setTimeout(() => {
      toastTimer = null;
      el.classList.add('hiding');
      toastHideTimer = setTimeout(() => {
        toastHideTimer = null;
        el.classList.add('hidden');
        el.classList.remove('hiding');
      }, 350);
    }, duration);
  }

  /* ---- safe undo with warning ---- */
  function handleUndo() {
    const state = Game.getState();
    if (state && !state.isPaused && !state.isFinished && (state.mistakes || 0) < 3 && state.undoStack && state.undoStack.length > 0) {
      const lastAction = state.undoStack[state.undoStack.length - 1];
      if (lastAction && lastAction.type === 'value' && !lastAction.error) {
        const msg = typeof I18n !== 'undefined'
          ? I18n.t('toast_undo_penalty')
          : 'Hoàn tác sẽ trừ điểm combo hiện tại!';
        showToast(msg, 'warning', 2000);
      }
    }
    Game.undo();
  }

  /* ---- centralized Fast Notes toggle & single-source speed cap toast ---- */
  function handleToggleAutoNotes() {
    const state = Game.getState();
    if (!state || state.isPaused || state.isFinished || (state.mistakes || 0) >= 3) return null;
    const res = Game.toggleAutoNotes();
    if (res && res.capJustApplied) {
      const msg = (typeof I18n !== 'undefined' && typeof I18n.t === 'function')
        ? I18n.t('toast_auto_notes_cap')
        : 'Bút chì nhanh: hệ số tốc độ tối đa x1.50';
      showToast(msg, 'warning');
    }
    return res;
  }

  /* ---- clear pause UI artifacts cleanly ---- */
  function _clearPauseUIState(state) {
    const pauseOverlay = document.getElementById('pause-overlay');
    if (pauseOverlay) pauseOverlay.classList.add('hidden');
    const controlsPanel = document.querySelector('.controls-panel');
    if (controlsPanel) controlsPanel.classList.remove('controls-paused');
    const timerEl = document.getElementById('info-timer');
    if (timerEl) {
      timerEl.classList.remove('timer-paused', 'is-paused');
    }
    if (state && typeof UIControls !== 'undefined' && typeof UIControls.updateTimer === 'function') {
      UIControls.updateTimer({ ...state, isPaused: false });
    }
    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      pauseBtn.innerHTML = _renderIcon('circle-pause', 18)
        || '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="10" x2="10" y1="15" y2="9"/><line x1="14" x2="14" y1="15" y2="9"/></svg>';
      pauseBtn.title = t('btn_pause_tooltip', 'Tạm dừng [Space]');
    }
    _syncShortcutTooltips();
  }

  /* ---- confirm & info dialogs ---- */
  let confirmResolve = null;

  function _renderIcon(name, size = 28) {
    if (typeof Icons !== 'undefined' && typeof Icons.get === 'function') {
      return Icons.get(name, { size });
    }
    return '';
  }

  function _resetConfirmModalState() {
    const modalEl = document.getElementById('modal-confirm');
    const boxEl = modalEl ? modalEl.querySelector('.modal-box') : null;
    const iconEl = document.getElementById('confirm-icon');
    const msgEl = document.getElementById('confirm-message');
    const cancelBtn = document.getElementById('btn-confirm-cancel');
    const okBtn = document.getElementById('btn-confirm-ok');

    if (boxEl) boxEl.classList.remove('info-mode');
    if (msgEl) msgEl.classList.remove('is-list');
    if (iconEl) iconEl.innerHTML = _renderIcon('triangle-alert', 28);
    if (cancelBtn) {
      cancelBtn.classList.remove('hidden');
      cancelBtn.style.display = '';
      cancelBtn.textContent = t('btn_cancel', isEn() ? 'Cancel' : 'Hủy');
    }
    if (okBtn) {
      okBtn.classList.add('btn-danger');
      okBtn.textContent = t('btn_confirm', isEn() ? 'Confirm' : 'Xác nhận');
    }
  }

  function _closeConfirmModal(result) {
    closeModal('modal-confirm');
    _resetConfirmModalState();
    if (confirmResolve) {
      const resolveFn = confirmResolve;
      confirmResolve = null;
      resolveFn(result);
    }
  }

  function confirm(title, message) {
    if (confirmResolve) {
      const prev = confirmResolve;
      confirmResolve = null;
      prev(false);
    }
    return new Promise(resolve => {
      _resetConfirmModalState();
      confirmResolve = resolve;
      document.getElementById('confirm-title').textContent = title;
      const msgEl = document.getElementById('confirm-message');
      if (msgEl) {
        msgEl.textContent = message;
        msgEl.classList.toggle('is-list', typeof message === 'string' && message.includes('\n'));
      }
      openModal('modal-confirm');
    });
  }

  function showInfoModal(title, message) {
    if (confirmResolve) {
      const prev = confirmResolve;
      confirmResolve = null;
      prev(false);
    }
    return new Promise(resolve => {
      confirmResolve = resolve;
      const modalEl = document.getElementById('modal-confirm');
      const boxEl = modalEl ? modalEl.querySelector('.modal-box') : null;
      const iconEl = document.getElementById('confirm-icon');
      const cancelBtn = document.getElementById('btn-confirm-cancel');
      const okBtn = document.getElementById('btn-confirm-ok');

      if (boxEl) boxEl.classList.add('info-mode');
      if (iconEl) iconEl.innerHTML = _renderIcon('info', 28);
      if (cancelBtn) cancelBtn.classList.add('hidden');
      if (okBtn) {
        okBtn.classList.remove('btn-danger');
        okBtn.textContent = t('btn_got_it', isEn() ? 'Got it' : 'Đã hiểu');
      }
      document.getElementById('confirm-title').textContent = title;
      const msgEl = document.getElementById('confirm-message');
      if (msgEl) {
        msgEl.textContent = message;
        msgEl.classList.toggle('is-list', typeof message === 'string' && message.includes('\n'));
      }
      openModal('modal-confirm');
    });
  }

  /* ---- game over & zodiac easter celebration ---- */
  let lastGameOverContext = { isDaily: false, dailyDateStr: null, isWin: false };
  let pendingZodiacUnlock = null;
  let pendingUnlockNextAction = null;
  let currentUnlockSign = null;
  let diffUnlockToastTimer = null;

  /* ---- storage fallback warning (once per session) ---- */
  let hasWarnedStorageFallback = false;

  function _warnStorageFallbackOnce() {
    if (hasWarnedStorageFallback) return;
    hasWarnedStorageFallback = true;
    showToast(
      t('toast_storage_fallback', isEn()
        ? 'Browser storage is blocked or full - progress is kept in memory.'
        : 'Trình duyệt đang chặn hoặc đầy bộ nhớ - tiến trình tạm lưu trên RAM.'),
      'warning',
      4200
    );
  }

  /* ---- customizable keyboard shortcuts ---- */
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

  const SHORTCUT_GROUPS = {
    move: ['moveUp', 'moveDown', 'moveLeft', 'moveRight'],
    tools: ['notes', 'autoNotes', 'fastFill', 'hint', 'erase', 'undo', 'pause', 'hintPrev', 'hintNext']
  };

  const NAMED_ALLOWED_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Backspace', 'Delete', 'Space',
    'Home', 'End', 'PageUp', 'PageDown',
    'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'
  ]);

  const CODE_PUNCTUATION_MAP = {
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

  let listeningShortcutAction = null;

  function _getKeybindings() {
    if (typeof Storage !== 'undefined' && typeof Storage.getKeybindings === 'function') {
      return Storage.getKeybindings();
    }
    return { ...FALLBACK_KEYBINDINGS };
  }

  function _formatKeyLabel(token) {
    if (typeof UIControls !== 'undefined' && typeof UIControls.formatKeyLabel === 'function') {
      return UIControls.formatKeyLabel(token);
    }
    if (!token) return '';
    const map = {
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      Space: 'Space',
      Backspace: 'Backspace',
      Delete: 'Del'
    };
    if (map[token]) return map[token];
    if (token.startsWith('Ctrl+')) {
      return 'Ctrl+' + token.slice(5).toUpperCase();
    }
    return token.length === 1 ? token.toUpperCase() : token;
  }

  function _syncShortcutTooltips() {
    if (typeof UIControls !== 'undefined' && typeof UIControls.syncShortcutTooltips === 'function') {
      UIControls.syncShortcutTooltips();
    }
  }

  function _eventToKeyToken(e, allowCtrl = false) {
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
      } else if (CODE_PUNCTUATION_MAP[code]) {
        key = CODE_PUNCTUATION_MAP[code];
      } else if (NAMED_ALLOWED_KEYS.has(code)) {
        key = code;
      }
    }

    if (['Shift', 'Control', 'Alt', 'Meta', 'OS', 'CapsLock', 'NumLock', 'ScrollLock'].includes(key)) {
      return null;
    }

    if (e.altKey) return null;

    let base = null;
    if (NAMED_ALLOWED_KEYS.has(key)) {
      base = key;
    } else if (key.length === 1 && !/\s/.test(key)) {
      base = key.toLowerCase();
    } else {
      return null;
    }

    if (/^[0-9]$/.test(base) || ['Escape', 'Tab', 'Enter'].includes(base)) {
      return null;
    }

    const hasCtrlOrMeta = Boolean(e.ctrlKey || e.metaKey);
    if (hasCtrlOrMeta) {
      if (!allowCtrl || e.shiftKey) return null;
      return `Ctrl+${base}`;
    }

    return base;
  }

  function _closeShortcutsModal() {
    listeningShortcutAction = null;
    closeModal('modal-shortcuts');
  }

  function _renderShortcutsModal() {
    const kb = _getKeybindings();
    const renderList = (containerId, actions) => {
      const el = document.getElementById(containerId);
      if (!el) return;
      el.innerHTML = '';
      actions.forEach(actionId => {
        const row = document.createElement('div');
        row.className = 'shortcut-row';

        const label = document.createElement('span');
        label.className = 'shortcut-label';
        label.textContent = t('sc_' + actionId, actionId);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shortcut-key-btn';
        btn.dataset.action = actionId;
        const isListening = (listeningShortcutAction === actionId);
        if (isListening) {
          btn.classList.add('is-listening');
          btn.textContent = t('shortcuts_listening', isEn() ? 'Press a key...' : 'Nhấn phím...');
        } else {
          btn.textContent = _formatKeyLabel(kb[actionId]);
        }

        btn.addEventListener('click', () => {
          if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
          listeningShortcutAction = (listeningShortcutAction === actionId) ? null : actionId;
          _renderShortcutsModal();
        });

        row.appendChild(label);
        row.appendChild(btn);
        el.appendChild(row);
      });
    };

    renderList('shortcuts-list-move', SHORTCUT_GROUPS.move);
    renderList('shortcuts-list-tools', SHORTCUT_GROUPS.tools);
  }

  function _populateZodiacUnlockModal(signObj) {
    if (!signObj) return;
    const previewEl = document.getElementById('zodiac-unlock-preview');
    const constellationEl = document.getElementById('zodiac-unlock-constellation');
    const avatarEl = document.getElementById('zodiac-unlock-avatar');
    const signNameEl = document.getElementById('zodiac-unlock-sign-name');
    const signDatesEl = document.getElementById('zodiac-unlock-sign-dates');
    const titleEl = document.getElementById('zodiac-unlock-title');
    const descEl = document.getElementById('zodiac-unlock-desc');

    const signName = (typeof I18n !== 'undefined' && I18n.t)
      ? I18n.t(signObj.nameKey || ('zodiac_' + signObj.id))
      : signObj.id;

    if (previewEl) {
      previewEl.style.background = signObj.cardGrad || '';
      previewEl.style.setProperty('--unlock-accent', signObj.accent || '#3B82F6');
    }
    if (constellationEl) {
      constellationEl.innerHTML = (typeof Zodiac !== 'undefined' && Zodiac.renderConstellationSVG)
        ? Zodiac.renderConstellationSVG(signObj.id)
        : '';
    }
    if (avatarEl) {
      avatarEl.innerHTML = (typeof Zodiac !== 'undefined' && Zodiac.renderAvatarSVG)
        ? Zodiac.renderAvatarSVG(signObj.id, 30)
        : '';
      avatarEl.style.color = signObj.accent || '#3B82F6';
    }
    if (signNameEl) signNameEl.textContent = signName;
    if (signDatesEl) signDatesEl.textContent = signObj.dates || '';
    if (titleEl) {
      titleEl.textContent = (typeof I18n !== 'undefined' && I18n.t)
        ? I18n.t('zodiac_unlock_title', { name: signName })
        : `Bạn đã đánh thức chòm sao ${signName}!`;
    }
    if (descEl) {
      descEl.textContent = (typeof I18n !== 'undefined' && I18n.t)
        ? I18n.t('zodiac_unlock_desc', { name: signName })
        : `Thẻ Hồ sơ và bảng màu ${signName} đã được mở khóa cho toàn bộ 4 sảnh.`;
    }
  }

  function showZodiacUnlockModal(signObj, onDone) {
    let resolvedSign = signObj;
    if (typeof resolvedSign === 'string' && typeof Zodiac !== 'undefined' && Zodiac.getById) {
      resolvedSign = Zodiac.getById(resolvedSign);
    }
    if (!resolvedSign) {
      if (typeof onDone === 'function') onDone();
      return;
    }

    currentUnlockSign = resolvedSign;
    pendingUnlockNextAction = (typeof onDone === 'function') ? onDone : null;
    _populateZodiacUnlockModal(resolvedSign);
    openModal('modal-zodiac-unlock');
    if (typeof Sound !== 'undefined') {
      if (Sound.playZodiacUnlock) Sound.playZodiacUnlock();
      else if (Sound.playWin) Sound.playWin();
    }
  }

  function _closeZodiacUnlockModal(applySign) {
    const sign = currentUnlockSign;
    const nextFn = pendingUnlockNextAction;
    currentUnlockSign = null;
    pendingUnlockNextAction = null;
    closeModal('modal-zodiac-unlock');

    if (applySign && sign) {
      if (typeof Storage !== 'undefined') {
        if (Storage.setZodiacAuto) Storage.setZodiacAuto(false);
        if (Storage.setZodiac) Storage.setZodiac(sign.id);
      }
      if (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) {
        Zodiac.applyTheme(sign.id);
      }
      if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
      if (typeof I18n !== 'undefined' && I18n.t) {
        const signName = I18n.t(sign.nameKey || ('zodiac_' + sign.id));
        showToast(I18n.t('toast_zodiac_changed', { name: signName }));
      }
    } else if (typeof Sound !== 'undefined' && Sound.playTap) {
      Sound.playTap();
    }

    if (typeof Profile !== 'undefined' && Profile.render) Profile.render();
    _renderHomeWhisper();

    if (typeof nextFn === 'function') {
      nextFn();
    }
  }

  function _consumePendingUnlockThen(nextAction, navigateInBackgroundFirst = false) {
    const sign = pendingZodiacUnlock;
    pendingZodiacUnlock = null;
    if (!sign) {
      if (typeof nextAction === 'function') nextAction();
      return;
    }
    if (navigateInBackgroundFirst) {
      if (typeof nextAction === 'function') nextAction();
      showZodiacUnlockModal(sign, null);
    } else {
      showZodiacUnlockModal(sign, nextAction);
    }
  }

  function showAchievementPopup(achResult, options = {}) {
    const stack = document.getElementById('achievement-popup-stack');
    if (!stack || !achResult || !Array.isArray(achResult.newlyUnlocked) || achResult.newlyUnlocked.length === 0) {
      return;
    }

    if (!options.silent && typeof Sound !== 'undefined' && Sound.playAchievement) {
      const delayMs = Number(options.soundDelayMs) || 0;
      if (delayMs > 0) {
        setTimeout(() => {
          if (typeof Sound !== 'undefined' && Sound.playAchievement) {
            Sound.playAchievement();
          }
        }, delayMs);
      } else {
        Sound.playAchievement();
      }
    }

    const items = achResult.newlyUnlocked;
    const loc = isEn() ? 'en-US' : 'vi-VN';
    const profilePtsSuffix = t('ach_profile_pts_suffix', isEn() ? ' Profile pts' : 'đ Hồ sơ');

    const appendCard = (opts) => {
      const card = document.createElement('div');
      card.className = `achievement-popup tier-${opts.tierKey || 'gold'}`;
      card.style.setProperty('--tier-color', opts.tierColor || '#EAB308');
      card.setAttribute('role', 'status');

      const iconWrap = document.createElement('span');
      iconWrap.className = 'ach-popup-icon';
      iconWrap.innerHTML = _renderIcon(opts.iconName || 'trophy', 20);

      const body = document.createElement('div');
      body.className = 'ach-popup-body';

      const kicker = document.createElement('span');
      kicker.className = 'ach-popup-kicker';
      kicker.textContent = opts.kicker;

      const title = document.createElement('span');
      title.className = 'ach-popup-title';
      title.textContent = opts.title;

      const bonus = document.createElement('span');
      bonus.className = 'ach-popup-bonus';
      bonus.textContent = opts.bonus;

      body.appendChild(kicker);
      body.appendChild(title);
      body.appendChild(bonus);
      card.appendChild(iconWrap);
      card.appendChild(body);

      let dismissed = false;
      let hideTimer = null;
      const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
        card.classList.add('is-leaving');
        setTimeout(() => {
          if (card.parentNode) card.parentNode.removeChild(card);
        }, 320);
      };

      card.addEventListener('click', dismiss);
      stack.appendChild(card);
      hideTimer = setTimeout(dismiss, 4500);
    };

    if (items.length >= 3) {
      const tierRank = { locked: 0, bronze: 1, silver: 2, gold: 3, emerald: 4, special: 4, diamond: 5 };
      let best = items[0];
      let totalBonus = 0;
      for (let i = 0; i < items.length; i++) {
        totalBonus += Number(items[i].reward) || 0;
        const r = tierRank[items[i].tierKey] || 0;
        const bestR = tierRank[best.tierKey] || 0;
        if (r > bestR) best = items[i];
      }
      const totalPts = (Number(achResult.totalBonusEarned) || totalBonus).toLocaleString(loc);
      appendCard({
        tierKey: best.tierKey || 'gold',
        tierColor: best.tierColor || '#EAB308',
        iconName: 'rosette',
        kicker: t('ach_popup_unlocked', isEn() ? 'Achievement unlocked' : 'Mở khóa thành tựu'),
        title: (typeof I18n !== 'undefined' && I18n.t)
          ? I18n.t('ach_popup_merged_title', { count: items.length })
          : `Mở khóa ${items.length} thành tựu`,
        bonus: (typeof I18n !== 'undefined' && I18n.t)
          ? I18n.t('ach_popup_merged_bonus', { pts: totalPts })
          : `+${totalPts}${profilePtsSuffix}`
      });
      return;
    }

    items.forEach(item => {
      const rewardStr = Math.max(0, Number(item.reward) || 0).toLocaleString(loc);
      appendCard({
        tierKey: item.tierKey || 'gold',
        tierColor: item.tierColor || '#EAB308',
        iconName: item.slotIcon || 'trophy',
        kicker: item.isUpgrade
          ? t('ach_popup_upgraded', isEn() ? 'Achievement upgraded!' : 'Thăng cấp thành tựu!')
          : t('ach_popup_unlocked', isEn() ? 'Achievement unlocked' : 'Mở khóa thành tựu'),
        title: isEn() ? (item.nameEn || item.nameVi || item.id) : (item.nameVi || item.nameEn || item.id),
        bonus: `+${rewardStr}${profilePtsSuffix}`
      });
    });
  }

  function showGameOver(reason, state, breakdown, zodiacResult, achResult) {
    // Ensure auxiliary gameplay modals & pause overlay never remain stuck behind Game Over
    const buyHintModal = document.getElementById('modal-buy-hint');
    if (buyHintModal) buyHintModal.classList.add('hidden');
    const reviveModal = document.getElementById('modal-revive');
    if (reviveModal) reviveModal.classList.add('hidden');
    _clearPauseUIState(state);
    _setInteractionLock(false);

    if (!breakdown && typeof Game !== 'undefined' && Game.getScoreBreakdown) {
      breakdown = Game.getScoreBreakdown(state);
    }
    if (!breakdown) {
      breakdown = {
        diffLabel: state ? state.difficulty : 'easy',
        cellPts: 10,
        correctCount: 0,
        baseScore: 0,
        comboBonus: 0,
        rawScore: (state && state.score) || 0,
        maxStreak: 0,
        timer: (state && state.timer) || 0,
        formattedTime: '00:00',
        timeMultiplier: 1.0,
        finalScore: (state && state.score) || 0,
        mistakes: (state && state.mistakes) || 0
      };
    }

    const isWin = (reason === 'win' || reason === true);
    const isDaily = !!(state && state.isDaily);
    const dailyDate = (state && (state.dailyDateStr || state.dailyDate)) || dailySelectedDateStr || _getTodayStr();
    lastGameOverContext = { isDaily, dailyDateStr: dailyDate, isWin };

    const modalEl = document.getElementById('modal-gameover');
    const innerModal = modalEl ? modalEl.querySelector('.modal-gameover') : null;
    if (modalEl) modalEl.classList.remove('win', 'lose', 'give-up');
    if (innerModal) innerModal.classList.remove('win', 'lose', 'give-up');

    let icon, title, subtitle;
    if (isWin) {
      if (typeof Sound !== 'undefined' && Sound.playWin) Sound.playWin();
      if (modalEl) modalEl.classList.add('win');
      if (innerModal) innerModal.classList.add('win');
      icon = 'party-popper';
      title = t('gameover_win_title', 'Chiến thắng!');
      subtitle = t('gameover_win_subtitle', 'Chúc mừng bạn đã hoàn thành trọn vẹn ván cờ Sudoku!');
    } else if (reason === 'give_up') {
      if (modalEl) modalEl.classList.add('give-up');
      if (innerModal) innerModal.classList.add('give-up');
      icon = 'flag';
      title = t('gameover_giveup_title', 'Đã bỏ cuộc');
      subtitle = t('gameover_giveup_subtitle', 'Ván đấu đã kết thúc. Dưới đây là bảng điểm chi tiết bạn đã tích lũy:');
    } else if (reason === 'total_mistakes_over' || reason === 'consecutive_streak_over' || reason === 'streak_over') {
      if (typeof Sound !== 'undefined' && Sound.playGameOver) Sound.playGameOver();
      if (modalEl) modalEl.classList.add('lose');
      if (innerModal) innerModal.classList.add('lose');
      icon = 'heart-crack';
      title = t('gameover_mistakes_title', 'Hết 3 cơ hội sai!');
      subtitle = t('gameover_mistakes_subtitle', 'Bạn đã phạm tối đa 3 lỗi sai cho phép và dừng ván đấu!');
    } else {
      if (typeof Sound !== 'undefined' && Sound.playGameOver) Sound.playGameOver();
      if (modalEl) modalEl.classList.add('lose');
      if (innerModal) innerModal.classList.add('lose');
      icon = 'heart-crack';
      title = t('gameover_lose_title', 'Kết thúc trận đấu');
      subtitle = t('gameover_lose_subtitle', 'Ván đấu đã dừng lại. Hãy xem lại bảng điểm và thử lại nhé!');
    }

    // Update static elements in modal without rebuilding HTML
    const iconEl = document.getElementById('gameover-icon');
    const titleEl = document.getElementById('gameover-title');
    const subtitleEl = document.getElementById('gameover-subtitle');
    const labelEl = document.getElementById('gameover-score-label');
    const valEl = document.getElementById('gameover-score-val');
    const timeLabelEl = document.getElementById('gameover-time-label');
    const timeValEl = document.getElementById('gameover-time-val');
    const btnNew = document.getElementById('btn-go-new');
    const btnLobby = document.getElementById('btn-go-lobby');

    if (iconEl) {
      const iconColor = isWin ? '#10B981' : (reason === 'give_up' ? '#64748B' : '#EF4444');
      iconEl.innerHTML = typeof Icons !== 'undefined' ? Icons.get(icon, { size: 56, color: iconColor }) : icon;
    }
    if (titleEl) titleEl.textContent = title;
    if (subtitleEl) subtitleEl.textContent = subtitle;
    const loc = isEn() ? 'en-US' : 'vi-VN';
    const safeFinalScore = Math.max(0, Number(breakdown.finalScore) || 0);
    if (labelEl) labelEl.textContent = t('breakdown_final_score', 'TỔNG ĐIỂM ĐẠT ĐƯỢC').toUpperCase();
    if (valEl) valEl.textContent = safeFinalScore.toLocaleString(loc);
    if (timeLabelEl) timeLabelEl.textContent = t('gameover_time_label', isEn() ? 'Time' : 'Thời gian');
    if (timeValEl) {
      const fallbackTime = (typeof Game !== 'undefined' && typeof Game.formatTime === 'function')
        ? Game.formatTime((state && state.timer) || 0)
        : '00:00';
      timeValEl.textContent = breakdown.formattedTime || fallbackTime;
    }
    if (btnNew) {
      if (isDaily) {
        btnNew.textContent = isWin
          ? t('btn_back_to_daily', isEn() ? 'Back to calendar' : 'Về lịch thử thách')
          : t('btn_retry_daily', isEn() ? 'Retry this day' : 'Thử lại ngày này');
      } else {
        btnNew.textContent = t('btn_play_again', 'Ván mới');
      }
    }
    if (btnLobby) {
      if (isDaily && isWin) {
        btnLobby.style.display = 'none';
      } else if (isDaily) {
        btnLobby.style.display = '';
        btnLobby.textContent = t('btn_back_to_daily', isEn() ? 'Back to calendar' : 'Về lịch thử thách');
      } else {
        btnLobby.style.display = '';
        btnLobby.textContent = t('btn_back_lobby', 'Về sảnh chính');
      }
    }

    if (diffUnlockToastTimer) {
      clearTimeout(diffUnlockToastTimer);
      diffUnlockToastTimer = null;
    }

    pendingZodiacUnlock = null;
    if (isWin && zodiacResult && zodiacResult.unlockedNow && zodiacResult.unlockedSign) {
      pendingZodiacUnlock = zodiacResult.unlockedSign;
    }

    if (isWin && breakdown.newlyUnlockedDifficulties && breakdown.newlyUnlockedDifficulties.length > 0) {
      _updateDifficultyLockUI();
      const names = breakdown.newlyUnlockedDifficulties.map(d => t('diff_' + d, d)).join(', ');
      const unlockMsg = (typeof I18n !== 'undefined' && I18n.t)
        ? I18n.t('toast_diff_unlocked', { name: names })
        : `Đã mở khóa độ khó mới: ${names}!`;
      showToast(unlockMsg, 'success', 3500);
    }

    const resolvedAch = achResult || (breakdown && breakdown.achievementResult) || null;
    if (isWin && resolvedAch && Array.isArray(resolvedAch.newlyUnlocked) && resolvedAch.newlyUnlocked.length > 0) {
      showAchievementPopup(resolvedAch, { soundDelayMs: 850 });
      if (typeof Profile !== 'undefined' && typeof Profile.render === 'function') {
        Profile.render();
      }
    }

    openModal('modal-gameover');
  }

  function _isDiffUnlocked(diff) {
    if (typeof Storage !== 'undefined' && typeof Storage.isDifficultyUnlocked === 'function') {
      return Boolean(Storage.isDifficultyUnlocked(diff));
    }
    return diff === 'easy' || diff === 'medium';
  }

  function _updateDifficultyLockUI() {
    document.querySelectorAll('.quick-play-card[data-difficulty]').forEach(card => {
      const diff = card.dataset.difficulty;
      const unlocked = _isDiffUnlocked(diff);
      card.classList.toggle('is-locked', !unlocked);
      card.setAttribute('aria-disabled', unlocked ? 'false' : 'true');
      const actionEl = card.querySelector('.quick-card-action');
      if (actionEl) {
        actionEl.innerHTML = _renderIcon(unlocked ? 'play' : 'lock', 14);
      }
      const noteEl = card.querySelector('.quick-card-lock-note');
      if (noteEl) {
        if (unlocked) {
          noteEl.textContent = '';
          noteEl.classList.add('hidden');
        } else {
          noteEl.textContent = t('diff_lock_' + diff, '');
          noteEl.classList.remove('hidden');
        }
      }
    });

    document.querySelectorAll('.diff-card[data-difficulty]').forEach(card => {
      const diff = card.dataset.difficulty;
      const unlocked = _isDiffUnlocked(diff);
      card.classList.toggle('is-locked', !unlocked);
      card.setAttribute('aria-disabled', unlocked ? 'false' : 'true');
      const noteEl = card.querySelector('.diff-card-lock-note');
      if (noteEl) {
        if (unlocked) {
          noteEl.textContent = '';
          noteEl.classList.add('hidden');
        } else {
          noteEl.textContent = t('diff_lock_' + diff, '');
          noteEl.classList.remove('hidden');
        }
      }
    });
  }

  function _checkAriesMidnightReset() {
    if (typeof Zodiac === 'undefined' || typeof Zodiac.consumeAriesMidnightReset !== 'function') return;
    const res = Zodiac.consumeAriesMidnightReset();
    if (res && res.reset) {
      _renderHomeWhisper();
    }
  }

  function _renderHomeWhisper() {
    const wrapEl = document.getElementById('home-zodiac-whisper');
    if (!wrapEl) return;

    const data = (typeof Zodiac !== 'undefined' && Zodiac.getWhisperData)
      ? Zodiac.getWhisperData()
      : null;

    if (!data || !data.visible) {
      wrapEl.classList.add('hidden');
      return;
    }

    const iconEl = document.getElementById('home-whisper-icon');
    const textEl = document.getElementById('home-whisper-text');

    wrapEl.classList.remove('hidden');

    if (iconEl) {
      iconEl.innerHTML = (typeof Icons !== 'undefined' && Icons.get)
        ? Icons.get('sparkles', { size: 14 })
        : '';
    }
    if (textEl) {
      textEl.textContent = t(data.whisperKey || ('zodiac_whisper_' + data.signId));
    }

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const accentColor = isDark ? (data.accentDark || data.accent) : (data.accent || data.accentDark);
    const infusion = Math.max(0, Math.min(1, Number(data.infusion) || 0));

    if (accentColor) {
      wrapEl.style.setProperty('--whisper-accent', accentColor);
    } else {
      wrapEl.style.removeProperty('--whisper-accent');
    }

    if (infusion > 0) {
      const bgPct = isDark ? Math.round(10 + infusion * 26) : Math.round(8 + infusion * 24);
      const borderPct = isDark ? Math.round(24 + infusion * 64) : Math.round(22 + infusion * 63);
      const glowPct = isDark ? Math.round(16 + infusion * 40) : Math.round(12 + infusion * 36);
      wrapEl.classList.add('has-progress');
      wrapEl.style.setProperty('--whisper-bg-pct', `${bgPct}%`);
      wrapEl.style.setProperty('--whisper-border-pct', `${borderPct}%`);
      wrapEl.style.setProperty('--whisper-glow-pct', `${glowPct}%`);
    } else {
      wrapEl.classList.remove('has-progress');
      wrapEl.style.removeProperty('--whisper-bg-pct');
      wrapEl.style.removeProperty('--whisper-border-pct');
      wrapEl.style.removeProperty('--whisper-glow-pct');
    }
  }

  /* ---- lobby home update ---- */
  function _updateHomeActions() {
    const hasGame = Storage.hasActiveGame();
    const contSection = document.getElementById('continue-section');
    const quickPlaySection = document.querySelector('.quick-play-section');

    if (hasGame) {
      if (contSection) contSection.classList.remove('hidden');
      if (quickPlaySection) quickPlaySection.classList.add('hidden');
      const saved = Storage.loadGame();
      if (saved) {
        const timeStr = Game.formatTime(saved.timer || 0);
        const infoEl = document.getElementById('continue-info');
        const savedDailyDate = saved.dailyDateStr || saved.dailyDate;
        if (infoEl) {
          if (saved.isDaily && savedDailyDate) {
            const parts = String(savedDailyDate).split('-');
            const ddmm = parts.length === 3 ? `${parts[2]}/${parts[1]}` : savedDailyDate;
            const prefix = t('daily_continue_prefix', isEn() ? 'Daily' : 'Thử thách');
            infoEl.textContent = `${prefix} ${ddmm} - ${timeStr}`;
          } else {
            const diffLabel = t('diff_' + saved.difficulty, (Game.DIFF_LABELS && Game.DIFF_LABELS[saved.difficulty]) || saved.difficulty);
            infoEl.textContent = `${diffLabel} - ${timeStr}`;
          }
        }
      }
    } else {
      if (contSection) contSection.classList.add('hidden');
      if (quickPlaySection) quickPlaySection.classList.remove('hidden');
    }

    _updateDifficultyLockUI();
    _renderHomeWhisper();
  }

  function _goToLobby(opts = {}) {
    _cancelPendingStart();
    _clearPauseUIState(null);
    _updateHomeActions();
    showScreen('lobby');
    showTab('home');
    if (typeof Storage !== 'undefined' && typeof Storage.getStorageStatus === 'function') {
      const stStatus = Storage.getStorageStatus();
      if (stStatus && (stStatus.available === false || stStatus.writeFailed === true)) {
        _warnStorageFallbackOnce();
      }
    }
    if (!opts.skipAutoTour && typeof Tutorial !== 'undefined' && typeof Tutorial.startIfFirstVisit === 'function') {
      if (typeof Storage !== 'undefined' && typeof Storage.isOnboardingCompleted === 'function' &&
          !Storage.isOnboardingCompleted() && !Storage.hasActiveGame()) {
        Tutorial.startIfFirstVisit();
      }
    }
  }

  function _goToDailyTabForDate(dateStr) {
    _cancelPendingStart();
    _clearPauseUIState(null);
    const targetDate = dateStr || _getTodayStr();
    dailySelectedDateStr = targetDate;
    const parts = String(targetDate).split('-');
    if (parts.length === 3) {
      dailyCurrentYear = parseInt(parts[0], 10) || new Date().getFullYear();
      dailyCurrentMonth = parseInt(parts[1], 10) || (new Date().getMonth() + 1);
    }
    _updateHomeActions();
    showScreen('lobby');
    showTab('daily');
  }

  /* ---- revive & buy hint modals ---- */
  let isBuyingHint = false;

  function showReviveModal(state) {
    if (!state) return;
    const cost = Game.getReviveCost();
    const can = Game.canRevive();
    const loc = isEn() ? 'en-US' : 'vi-VN';
    const curScoreEl = document.getElementById('revive-current-score');
    const costEl = document.getElementById('revive-cost-value');
    const remScoreEl = document.getElementById('revive-remaining-score');
    const noticeEl = document.getElementById('revive-insufficient-notice');
    const contBtn = document.getElementById('btn-revive-continue');

    const currentRealScore = Math.max(
      0,
      (state.rawScore !== undefined && state.rawScore !== null) ? state.rawScore : (state.score || 0)
    );
    if (curScoreEl) curScoreEl.textContent = currentRealScore.toLocaleString(loc);
    if (costEl) costEl.textContent = `-${cost.toLocaleString(loc)}`;
    if (remScoreEl) remScoreEl.textContent = Math.max(0, currentRealScore - cost).toLocaleString(loc);

    if (noticeEl) {
      noticeEl.classList.toggle('hidden', can);
    }
    if (contBtn) {
      contBtn.disabled = !can;
      contBtn.style.opacity = can ? '1' : '0.45';
      contBtn.style.cursor = can ? 'pointer' : 'not-allowed';
    }

    openModal('modal-revive');
  }

  function showBuyHintModal() {
    if (isInteractionLocked) return;
    const state = Game.getState();
    if (!state || state.isFinished || state.isGameOver || (state.mistakes || 0) >= 3) return;
    if (Array.isArray(state.current) && Array.isArray(state.solution) &&
        state.current.every((v, i) => v === state.solution[i])) {
      return;
    }
    if (!state.isPaused) Game.togglePause();

    isBuyingHint = false;
    const cost = Game.getHintPermanentCost(state.difficulty);
    const totalPermanent = Storage.getTotalPermanentScore();
    const can = totalPermanent >= cost;
    const loc = isEn() ? 'en-US' : 'vi-VN';

    const curPointsEl = document.getElementById('buy-hint-current-points');
    const costEl = document.getElementById('buy-hint-cost-value');
    const remPointsEl = document.getElementById('buy-hint-remaining-points');
    const noticeEl = document.getElementById('buy-hint-insufficient-notice');
    const confirmBtn = document.getElementById('btn-buy-hint-confirm');

    if (curPointsEl) curPointsEl.textContent = totalPermanent.toLocaleString(loc);
    if (costEl) costEl.textContent = `-${cost.toLocaleString(loc)}`;
    if (remPointsEl) remPointsEl.textContent = Math.max(0, totalPermanent - cost).toLocaleString(loc);

    if (noticeEl) {
      noticeEl.classList.toggle('hidden', can);
    }
    if (confirmBtn) {
      confirmBtn.disabled = !can;
      confirmBtn.style.opacity = can ? '1' : '0.45';
      confirmBtn.style.cursor = can ? 'pointer' : 'not-allowed';
    }

    openModal('modal-buy-hint');
  }

  function closeBuyHintModal() {
    const modalEl = document.getElementById('modal-buy-hint');
    const wasOpen = modalEl && !modalEl.classList.contains('hidden');
    closeModal('modal-buy-hint');
    if (typeof Game !== 'undefined' && Game.getState) {
      const st = Game.getState();
      if (st && (st.isFinished || st.isGameOver)) {
        _clearPauseUIState(st);
      } else if (wasOpen && st && st.isPaused && (st.mistakes || 0) < 3) {
        Game.togglePause();
      }
    }
  }

  function resumeGame() {
    if (typeof Game !== 'undefined' && Game.getState) {
      const st = Game.getState();
      if (st && st.isPaused && !st.isFinished && !st.isGameOver && (st.mistakes || 0) < 3) {
        Game.togglePause();
      }
    }
  }

  /* ---- start game (guarded against rapid double-click & mid-intro cancellation) ---- */
  let isStartingGame = false;
  let startGameSeq = 0;
  let startGameTimer = null;
  let isPromptingStart = false;

  function _cancelPendingStart() {
    startGameSeq++;
    if (startGameTimer) {
      clearTimeout(startGameTimer);
      startGameTimer = null;
    }
    isStartingGame = false;
    _setInteractionLock(false);
  }

  function _bindGameCallbacks() {
    Game.setCallbacks(
      (state, source) => {
        if (source === 'timer') {
          UIControls.updateTimer(state);
          return;
        }
        UIBoard.render(state);
        UIControls.update(state);
        if (typeof Tutorial !== 'undefined' && typeof Tutorial.isActive === 'function' &&
            Tutorial.isActive() && typeof Tutorial.onGameUpdate === 'function') {
          Tutorial.onGameUpdate(state, source);
        }
      },
      (...args) => {
        if (args[0] === 'tutorial_win') {
          if (typeof Tutorial !== 'undefined' && typeof Tutorial.onTutorialWin === 'function') {
            Tutorial.onTutorialWin(args[1]);
          }
          return;
        }
        showGameOver.apply(null, args);
      },
      (state) => {
        if (state && state.isTutorial) return;
        showReviveModal(state);
      }
    );
  }

  function _startTutorialMatch(puzzle, solution) {
    _cancelPendingStart();
    _clearPauseUIState(null);
    _setInteractionLock(false);
    showScreen('game');
    UIBoard.init();
    UIControls.init();
    _bindGameCallbacks();
    if (typeof Game !== 'undefined' && typeof Game.startTutorial === 'function') {
      return Game.startTutorial(puzzle, solution);
    }
    return false;
  }

  function _renderBoardLoading(message) {
    const board = document.getElementById('sudoku-board');
    if (!board) return;
    board.innerHTML = '';
    const loadingEl = document.createElement('div');
    loadingEl.className = 'board-loading';
    loadingEl.textContent = message;
    board.appendChild(loadingEl);
  }

  function _startGame(difficulty) {
    if (isStartingGame) return;
    isStartingGame = true;
    const seq = ++startGameSeq;
    if (startGameTimer) {
      clearTimeout(startGameTimer);
      startGameTimer = null;
    }

    _clearPauseUIState(null);
    _setInteractionLock(true);
    showScreen('game');
    UIBoard.init();
    UIControls.init();
    _bindGameCallbacks();

    _renderBoardLoading(t('game_loading_puzzle', 'Đang tạo đề...'));

    startGameTimer = setTimeout(() => {
      startGameTimer = null;
      if (seq !== startGameSeq) return;
      try {
        Game.start(difficulty);
        // Stop timer immediately so intro animation time is NOT counted towards gameplay
        if (typeof Game.stopTimer === 'function') Game.stopTimer();

        UIBoard.init();
        UIBoard.render(Game.getState());
        UIControls.update(Game.getState());

        UIBoard.playIntroAnimation(Game.getState(), () => {
          if (seq !== startGameSeq) return;
          isStartingGame = false;
          _setInteractionLock(false);
          if (typeof Game.startTimer === 'function') Game.startTimer();
        });
      } catch (err) {
        console.error('Failed to start game:', err);
        isStartingGame = false;
        _setInteractionLock(false);
      }
    }, 50);
  }

  function _resumeGame() {
    _cancelPendingStart();
    _clearPauseUIState(null);
    showScreen('game');
    UIBoard.init();
    UIControls.init();
    _bindGameCallbacks();
    Game.resume();
  }

  /* ---- Daily Challenge & Monthly Calendar View ---- */
  let dailySelectedDateStr = null;
  let dailyCurrentYear = new Date().getFullYear();
  let dailyCurrentMonth = new Date().getMonth() + 1;
  let dailyInitialized = false;

  const DAILY_TROPHY_FALLBACKS = {
    vi: {
      none: 'Tinh thể chờ đánh thức',
      bronze: 'Cúp khiên đồng nguyệt quế',
      silver: 'Bình bạc đôi cánh tinh anh',
      gold: 'Tháp ba ngôi sao hoàng kim',
      platinum: 'Vương miện pha lê bạch kim'
    },
    en: {
      none: 'Dormant crystal',
      bronze: 'Bronze laurel chalice',
      silver: 'Silver winged amphora',
      gold: 'Golden triple-star spire',
      platinum: 'Platinum crystal crown'
    }
  };

  function _getDailySeasonConfig(month) {
    const m = Number(month) || 1;
    if (m >= 2 && m <= 4) {
      return {
        key: 'spring',
        i18nKey: 'daily_season_spring',
        fallbackVi: 'Dấu ấn mùa xuân',
        fallbackEn: 'Spring blossom crest',
        accent: '#F472B6',
        emblem: '<circle cx="80" cy="68" r="6" fill="#FCE7F3"/><circle cx="80" cy="59" r="4" fill="#F9A8D4"/><circle cx="88" cy="65" r="4" fill="#F9A8D4"/><circle cx="85" cy="74" r="4" fill="#F9A8D4"/><circle cx="75" cy="74" r="4" fill="#F9A8D4"/><circle cx="72" cy="65" r="4" fill="#F9A8D4"/>'
      };
    }
    if (m >= 5 && m <= 7) {
      return {
        key: 'summer',
        i18nKey: 'daily_season_summer',
        fallbackVi: 'Dấu ấn mùa hạ',
        fallbackEn: 'Summer sun crest',
        accent: '#FBBF24',
        emblem: '<circle cx="80" cy="68" r="7" fill="#FEF08A"/><path d="M80 55v4M80 77v4M67 68h4M89 68h4M71 59l3 3M86 74l3 3M89 59l-3 3M74 74l-3 3" stroke="#FEF08A" stroke-width="2" stroke-linecap="round"/>'
      };
    }
    if (m >= 8 && m <= 10) {
      return {
        key: 'autumn',
        i18nKey: 'daily_season_autumn',
        fallbackVi: 'Dấu ấn mùa thu',
        fallbackEn: 'Autumn leaf crest',
        accent: '#FB923C',
        emblem: '<path d="M80 56 L84 64 L92 64 L86 70 L88 78 L80 73 L72 78 L74 70 L68 64 L76 64 Z" fill="#FED7AA"/>'
      };
    }
    return {
      key: 'winter',
      i18nKey: 'daily_season_winter',
      fallbackVi: 'Dấu ấn mùa đông',
      fallbackEn: 'Winter crystal crest',
      accent: '#38BDF8',
      emblem: '<path d="M80 56v24M68 68h24M72 60l16 16M88 60L72 76" stroke="#E0F2FE" stroke-width="2.2" stroke-linecap="round"/><circle cx="80" cy="68" r="3.5" fill="#FFFFFF"/>'
    };
  }

  function _getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function _formatDateDisplay(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function _renderDailyTrophy(tier, month = dailyCurrentMonth) {
    const safeTier = ['none', 'bronze', 'silver', 'gold', 'platinum'].includes(tier) ? tier : 'none';
    const season = _getDailySeasonConfig(month);

    const leftPanel = document.querySelector('#tab-daily .daily-left-panel');
    if (leftPanel) {
      leftPanel.setAttribute('data-tier', safeTier);
      leftPanel.setAttribute('data-season', season.key);
    }

    const tierLabelEl = document.getElementById('daily-trophy-tier-label');
    if (tierLabelEl) {
      const lang = isEn() ? 'en' : 'vi';
      const fallbackTierName = DAILY_TROPHY_FALLBACKS[lang][safeTier];
      const tierI18nMap = {
        none: t('daily_trophy_tier_none', fallbackTierName),
        bronze: t('daily_trophy_tier_bronze', fallbackTierName),
        silver: t('daily_trophy_tier_silver', fallbackTierName),
        gold: t('daily_trophy_tier_gold', fallbackTierName),
        platinum: t('daily_trophy_tier_platinum', fallbackTierName)
      };
      tierLabelEl.textContent = tierI18nMap[safeTier];
    }

    const seasonLabelEl = document.getElementById('daily-season-label');
    if (seasonLabelEl) {
      const fallbackSeason = isEn() ? season.fallbackEn : season.fallbackVi;
      seasonLabelEl.textContent = t(season.i18nKey, fallbackSeason);
    }

    const backdrop = `
      <circle class="daily-trophy-aura" cx="80" cy="76" r="52" fill="${season.accent}" opacity="0.12"/>
      <g class="daily-orbit-ring">
        <circle class="daily-orbit-stroke" cx="80" cy="76" r="56" fill="none" stroke-width="1.1" stroke-dasharray="3.5 5.5"/>
        <circle cx="80" cy="20" r="2.6" fill="${season.accent}" opacity="0.92"/>
      </g>
      <circle class="daily-inner-ring" cx="80" cy="76" r="44" fill="none" stroke-width="1"/>
      <path d="M28 34 L30 39 L35 41 L30 43 L28 48 L26 43 L21 41 L26 39 Z" class="daily-star-accent daily-star-twinkle"/>
      <path d="M132 42 L133.5 46 L137.5 47.5 L133.5 49 L132 53 L130.5 49 L126.5 47.5 L130.5 46 Z" class="daily-star-secondary daily-star-twinkle-delay"/>
      <path d="M26 106 L27.2 109 L30.2 110.2 L27.2 111.4 L26 114.4 L24.8 111.4 L21.8 110.2 L24.8 109 Z" fill="${season.accent}" opacity="0.85" class="daily-star-twinkle-delay"/>
      <ellipse class="daily-pedestal-shadow" cx="80" cy="142" rx="46" ry="7"/>
    `;

    let svgMarkup = '';
    if (safeTier === 'none') {
      svgMarkup = `<svg class="daily-big-trophy-svg" viewBox="0 0 160 156" data-tier="none" data-season="${season.key}" aria-hidden="true">
        ${backdrop}
        <defs>
          <linearGradient id="gDailyNone" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E2E8F0" stop-opacity="0.9"/>
            <stop offset="52%" stop-color="#94A3B8" stop-opacity="0.76"/>
            <stop offset="100%" stop-color="#64748B" stop-opacity="0.85"/>
          </linearGradient>
          <linearGradient id="gDailyNoneLight" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E2E8F0" stop-opacity="0.95"/>
            <stop offset="50%" stop-color="#94A3B8" stop-opacity="0.84"/>
            <stop offset="100%" stop-color="#64748B" stop-opacity="0.92"/>
          </linearGradient>
          <linearGradient id="gDailyNoneSpec" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.06"/>
          </linearGradient>
        </defs>
        <rect class="daily-crystal-base" x="46" y="126" width="68" height="14" rx="4" stroke="rgba(148,163,184,0.42)" stroke-width="1.2"/>
        <rect x="54" y="129" width="52" height="3" rx="1.5" fill="rgba(255,255,255,0.28)"/>
        <polygon class="daily-crystal-shell" points="80,24 110,48 104,96 80,118 56,96 50,48" fill="url(#gDailyNone)" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="80,24 95,48 80,62 65,48" fill="url(#gDailyNoneSpec)"/>
        <polygon points="80,24 96,52 80,118 64,52" fill="rgba(255,255,255,0.22)"/>
        <polygon points="96,52 110,48 104,96 80,118" fill="rgba(15,23,42,0.14)"/>
        <line x1="50" y1="48" x2="110" y2="48" stroke="rgba(255,255,255,0.42)" stroke-width="1"/>
        <path class="daily-crystal-star" d="M80 56 L83 65 L92 65 L85 70 L87.5 79 L80 73.5 L72.5 79 L75 70 L68 65 L77 65 Z" fill="none" stroke-width="1.7" stroke-linejoin="round"/>
      </svg>`;
    } else if (safeTier === 'bronze') {
      svgMarkup = `<svg class="daily-big-trophy-svg" viewBox="0 0 160 156" data-tier="bronze" data-season="${season.key}" aria-hidden="true">
        ${backdrop}
        <defs>
          <linearGradient id="gDailyBrz" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#7C2D12"/>
            <stop offset="32%" stop-color="#FDBA74"/>
            <stop offset="66%" stop-color="#EA580C"/>
            <stop offset="100%" stop-color="#7C2D12"/>
          </linearGradient>
        </defs>
        <path d="M44 48 L24 48 L28 78 L48 86" fill="none" stroke="url(#gDailyBrz)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M116 48 L136 48 L132 78 L112 86" fill="none" stroke="url(#gDailyBrz)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
        <rect x="40" y="128" width="80" height="15" rx="4" fill="#3B1E10" stroke="rgba(253,186,116,0.36)" stroke-width="1"/>
        <rect x="54" y="131" width="52" height="9" rx="2" fill="url(#gDailyBrz)"/>
        <rect x="52" y="116" width="56" height="12" rx="3" fill="url(#gDailyBrz)" stroke="#9A3412" stroke-opacity="0.38" stroke-width="0.9"/>
        <path d="M72 98 L88 98 L85 117 L75 117 Z" fill="url(#gDailyBrz)"/>
        <path d="M40 36 L120 36 L114 76 C110 94 96 102 80 104 C64 102 50 94 46 76 Z" fill="url(#gDailyBrz)" stroke="#9A3412" stroke-opacity="0.45" stroke-width="1.1"/>
        <path d="M51 40 L63 40 L60 88 C55 83 52 75 51 64 Z" fill="rgba(255,255,255,0.22)"/>
        <ellipse cx="80" cy="36" rx="40" ry="4.2" fill="#FED7AA" stroke="#C2410C" stroke-opacity="0.4" stroke-width="1"/>
        <path d="M63 82 C55 72 57 56 67 49 M97 82 C105 72 103 56 93 49" fill="none" stroke="#FEF3C7" stroke-width="2.6" stroke-linecap="round"/>
        <polygon points="80,52 83.5,62 94,62 85.5,68 88.5,78 80,72 71.5,78 74.5,68 66,62 76.5,62" fill="#FFF7ED" stroke="#9A3412" stroke-opacity="0.45" stroke-width="0.9" stroke-linejoin="round"/>
      </svg>`;
    } else if (safeTier === 'silver') {
      svgMarkup = `<svg class="daily-big-trophy-svg" viewBox="0 0 160 156" data-tier="silver" data-season="${season.key}" aria-hidden="true">
        ${backdrop}
        <defs>
          <linearGradient id="gDailySlv" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#475569"/>
            <stop offset="28%" stop-color="#E2E8F0"/>
            <stop offset="46%" stop-color="#FFFFFF"/>
            <stop offset="72%" stop-color="#94A3B8"/>
            <stop offset="100%" stop-color="#334155"/>
          </linearGradient>
        </defs>
        <path d="M50 58 C24 48 16 26 30 22 C36 34 44 40 52 46" fill="url(#gDailySlv)" stroke="#475569" stroke-opacity="0.42" stroke-width="1"/>
        <path d="M48 70 C24 64 18 46 28 40 C35 50 42 54 50 60" fill="url(#gDailySlv)" opacity="0.92" stroke="#475569" stroke-opacity="0.38" stroke-width="1"/>
        <path d="M110 58 C136 48 144 26 130 22 C124 34 116 40 108 46" fill="url(#gDailySlv)" stroke="#475569" stroke-opacity="0.42" stroke-width="1"/>
        <path d="M112 70 C136 64 142 46 132 40 C125 50 118 54 110 60" fill="url(#gDailySlv)" opacity="0.92" stroke="#475569" stroke-opacity="0.38" stroke-width="1"/>
        <rect x="42" y="128" width="76" height="15" rx="5" fill="#1E293B" stroke="rgba(203,213,225,0.42)" stroke-width="1"/>
        <rect x="56" y="131" width="48" height="9" rx="2" fill="url(#gDailySlv)"/>
        <rect x="54" y="117" width="52" height="11" rx="4" fill="url(#gDailySlv)" stroke="#475569" stroke-opacity="0.4" stroke-width="0.9"/>
        <path d="M74 96 L86 96 L83 118 L77 118 Z" fill="url(#gDailySlv)"/>
        <path d="M50 30 L110 30 C112 68 98 98 80 98 C62 98 48 68 50 30 Z" fill="url(#gDailySlv)" stroke="#475569" stroke-opacity="0.48" stroke-width="1.1"/>
        <ellipse cx="80" cy="30" rx="30" ry="5.5" fill="#F1F5F9" stroke="#64748B" stroke-width="1.1"/>
        <polygon points="80,47 91,62 80,77 69,62" fill="#0284C7" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>
        <polygon points="80,50 86,62 80,66" fill="#BAE6FD"/>
        <polygon points="80,66 86,62 80,74 74,62" fill="#0369A1" opacity="0.5"/>
      </svg>`;
    } else if (safeTier === 'gold') {
      svgMarkup = `<svg class="daily-big-trophy-svg" viewBox="0 0 160 156" data-tier="gold" data-season="${season.key}" aria-hidden="true">
        ${backdrop}
        <defs>
          <linearGradient id="gDailyGld" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="32%" stop-color="#FBBF24"/>
            <stop offset="68%" stop-color="#D97706"/>
            <stop offset="100%" stop-color="#92400E"/>
          </linearGradient>
        </defs>
        <rect x="38" y="126" width="84" height="17" rx="5" fill="#27201A" stroke="rgba(253,224,71,0.38)" stroke-width="1"/>
        <rect x="50" y="130" width="60" height="9" rx="2" fill="url(#gDailyGld)"/>
        <path d="M52 114 L108 114 L114 126 L46 126 Z" fill="url(#gDailyGld)" stroke="#B45309" stroke-opacity="0.42" stroke-width="1"/>
        <path d="M80 114 C62 96 58 72 68 46" fill="none" stroke="url(#gDailyGld)" stroke-width="7" stroke-linecap="round"/>
        <path d="M80 114 C96 98 102 82 96 62" fill="none" stroke="url(#gDailyGld)" stroke-width="6" stroke-linecap="round"/>
        <polygon points="80,82 84,91 94,91 86,97 89,106 80,100 71,106 74,97 66,91 76,91" fill="url(#gDailyGld)" stroke="#B45309" stroke-opacity="0.55" stroke-width="1.1" stroke-linejoin="round"/>
        <polygon points="98,52 103,63 115,63 105,70 109,81 98,74 87,81 91,70 81,63 93,63" fill="url(#gDailyGld)" stroke="#B45309" stroke-opacity="0.55" stroke-width="1.2" stroke-linejoin="round"/>
        <polygon points="66,22 73,38 90,38 76,48 81,64 66,54 51,64 56,48 42,38 59,38" fill="url(#gDailyGld)" stroke="#B45309" stroke-opacity="0.5" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="66,25 71,38 84,38 73,45" fill="#FEF9C3" opacity="0.72"/>
      </svg>`;
    } else {
      svgMarkup = `<svg class="daily-big-trophy-svg" viewBox="0 0 160 156" data-tier="platinum" data-season="${season.key}" aria-hidden="true">
        ${backdrop}
        <defs>
          <linearGradient id="gDailyPlat" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E0F2FE"/>
            <stop offset="36%" stop-color="#38BDF8"/>
            <stop offset="76%" stop-color="#0284C7"/>
            <stop offset="100%" stop-color="#1E3A8A"/>
          </linearGradient>
          <linearGradient id="gDailyCrown" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#0284C7"/>
            <stop offset="28%" stop-color="#BAE6FD"/>
            <stop offset="50%" stop-color="#FFFFFF"/>
            <stop offset="74%" stop-color="#38BDF8"/>
            <stop offset="100%" stop-color="#0369A1"/>
          </linearGradient>
        </defs>
        <rect x="36" y="128" width="88" height="16" rx="5" fill="#0F172A" stroke="rgba(125,211,252,0.52)" stroke-width="1.1"/>
        <rect x="50" y="132" width="60" height="8" rx="2" fill="url(#gDailyCrown)"/>
        <path d="M50 116 L110 116 L116 128 L44 128 Z" fill="url(#gDailyPlat)" stroke="#0369A1" stroke-opacity="0.45" stroke-width="1"/>
        <polygon points="73,94 87,94 92,116 68,116" fill="url(#gDailyPlat)"/>
        <polygon points="44,48 116,48 104,88 80,98 56,88" fill="url(#gDailyPlat)" stroke="#7DD3FC" stroke-width="1.2" stroke-linejoin="round"/>
        <polygon points="62,48 98,48 90,92 80,98 70,92" fill="rgba(255,255,255,0.24)"/>
        <path d="M42 48 L36 26 L56 38 L66 22 L80 34 L80 16 L80 34 L94 22 L104 38 L124 26 L118 48 Z" fill="url(#gDailyCrown)" stroke="#0284C7" stroke-opacity="0.55" stroke-width="1.2" stroke-linejoin="round"/>
        <circle cx="36" cy="24" r="2.8" fill="#F0F9FF" stroke="#0284C7" stroke-width="0.9"/>
        <circle cx="66" cy="20" r="2.6" fill="#E0F2FE" stroke="#0284C7" stroke-width="0.9"/>
        <circle cx="80" cy="14" r="3.8" fill="#FDE047" stroke="#D97706" stroke-width="0.9"/>
        <circle cx="94" cy="20" r="2.6" fill="#E0F2FE" stroke="#0284C7" stroke-width="0.9"/>
        <circle cx="124" cy="24" r="2.8" fill="#F0F9FF" stroke="#0284C7" stroke-width="0.9"/>
        ${season.emblem}
      </svg>`;
    }

    const container = document.getElementById('daily-big-trophy-container');
    if (container) {
      container.innerHTML = svgMarkup;
    }
    return svgMarkup;
  }

  function _renderDailyCalendar(year, month) {
    const now = new Date();
    const realYear = now.getFullYear();
    const realMonth = now.getMonth() + 1;

    // Enforce calendar bounds: [2020-01 .. current real month]
    if (year > realYear || (year === realYear && month > realMonth)) {
      year = realYear;
      month = realMonth;
    }
    if (year < 2020 || (year === 2020 && month < 1)) {
      year = 2020;
      month = 1;
    }

    dailyCurrentYear = year;
    dailyCurrentMonth = month;

    const prevBtn = document.getElementById('btn-daily-prev-month');
    const nextBtn = document.getElementById('btn-daily-next-month');
    const atMinMonth = (year < 2020) || (year === 2020 && month <= 1);
    const atMaxMonth = (year > realYear) || (year === realYear && month >= realMonth);

    if (prevBtn) {
      prevBtn.disabled = atMinMonth;
      prevBtn.classList.toggle('disabled', atMinMonth);
    }
    if (nextBtn) {
      nextBtn.disabled = atMaxMonth;
      nextBtn.classList.toggle('disabled', atMaxMonth);
    }

    const todayStr = _getTodayStr();
    const summary = (typeof Storage !== 'undefined' && Storage.getDailyMonthSummary)
      ? Storage.getDailyMonthSummary(year, month)
      : { wonCount: 0, results: {} };
    const daysInMonth = summary.daysInMonth || new Date(year, month, 0).getDate();
    const firstDayIndex = new Date(year, month - 1, 1).getDay(); // Sunday = 0
    const wonCount = summary.wonCount || 0;

    // Synchronize selected date across month/leap-year boundaries or clock adjustments
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
    const selectedDayNum = (dailySelectedDateStr && dailySelectedDateStr.startsWith(monthPrefix))
      ? parseInt(dailySelectedDateStr.slice(8, 10), 10)
      : NaN;
    const isInvalidSelection = !dailySelectedDateStr
      || !dailySelectedDateStr.startsWith(monthPrefix)
      || isNaN(selectedDayNum)
      || selectedDayNum < 1
      || selectedDayNum > daysInMonth
      || dailySelectedDateStr > todayStr;

    if (isInvalidSelection) {
      if (year === realYear && month === realMonth) {
        dailySelectedDateStr = todayStr;
      } else {
        let candidateDate = null;
        for (let d = daysInMonth; d >= 1; d--) {
          const dStr = `${monthPrefix}${String(d).padStart(2, '0')}`;
          if (dStr > todayStr) continue;
          const item = (summary.results && summary.results[dStr])
            || ((typeof Storage !== 'undefined' && Storage.getDailyResult) ? Storage.getDailyResult(dStr) : null);
          const won = !!(item && (item.result === 'win' || item.status === 'win'));
          if (!won) {
            candidateDate = dStr;
            break;
          }
        }
        dailySelectedDateStr = candidateDate || `${monthPrefix}${String(daysInMonth).padStart(2, '0')}`;
      }
    }

    // Header labels
    const yearLabel = document.getElementById('daily-year-label');
    const monthTitle = document.getElementById('daily-month-title');
    const badgeText = document.getElementById('daily-month-badge-text');

    if (yearLabel) yearLabel.textContent = String(year);
    if (monthTitle) {
      monthTitle.textContent = `${t('daily_month_prefix', isEn() ? 'Month ' : 'Tháng ')}${month}`;
    }
    if (badgeText) {
      badgeText.textContent = `${wonCount}/${daysInMonth}`;
    }

    // Determine highest trophy tier achieved
    let highestTier = 'none';
    if (wonCount >= daysInMonth) highestTier = 'platinum';
    else if (wonCount >= 21) highestTier = 'gold';
    else if (wonCount >= 14) highestTier = 'silver';
    else if (wonCount >= 7) highestTier = 'bronze';

    _renderDailyTrophy(highestTier, month);

    // Milestones track progress based on daysInMonth
    const fillEl = document.getElementById('daily-milestone-fill');
    if (fillEl) {
      const pct = Math.min(100, Math.round((wonCount / daysInMonth) * 100));
      fillEl.style.width = `${pct}%`;
    }

    const milestones = [
      { id: '7', target: 7, tier: 'bronze', label: '7' },
      { id: '14', target: 14, tier: 'silver', label: '14' },
      { id: '21', target: 21, tier: 'gold', label: '21' },
      { id: 'end', target: daysInMonth, tier: 'platinum', label: String(daysInMonth) }
    ];

    milestones.forEach(m => {
      const nodeEl = document.getElementById(`milestone-node-${m.id}`);
      const badgeEl = document.getElementById(`milestone-badge-${m.id}`);
      const isReached = wonCount >= m.target;
      const leftPct = Math.min(100, (m.target / daysInMonth) * 100);

      if (nodeEl) {
        nodeEl.style.left = `${leftPct}%`;
        nodeEl.classList.toggle('completed', isReached);
        if (typeof I18n !== 'undefined' && typeof I18n.t === 'function') {
          nodeEl.title = I18n.t(isReached ? 'daily_milestone_reached' : 'daily_milestone_target', { count: m.target });
        } else {
          nodeEl.title = isReached ? `Đã đạt: ${m.target} ngày` : `Mục tiêu: ${m.target} ngày`;
        }
      }
      if (badgeEl) {
        badgeEl.classList.toggle('achieved', isReached);
        if (isReached) {
          badgeEl.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
        } else {
          badgeEl.textContent = m.label;
        }
      }
    });

    // Calendar Days Grid
    const gridEl = document.getElementById('daily-grid');
    if (gridEl) {
      gridEl.innerHTML = '';

      // Empty padding cells before first day
      for (let i = 0; i < firstDayIndex; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'daily-cell daily-day-cell empty';
        gridEl.appendChild(emptyCell);
      }

      // Day cells
      for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const itemResult = (summary.results && summary.results[dateStr])
          || ((typeof Storage !== 'undefined' && Storage.getDailyResult) ? Storage.getDailyResult(dateStr) : null);
        const isWon = !!(itemResult && (itemResult.result === 'win' || itemResult.status === 'win'));
        const isToday = (dateStr === todayStr);
        const isFuture = (dateStr > todayStr);
        const isSelected = (dateStr === dailySelectedDateStr);

        const cell = document.createElement('div');
        cell.className = 'daily-cell daily-day-cell';
        if (isWon) cell.classList.add('won');
        if (isSelected) cell.classList.add('selected');
        if (isFuture) cell.classList.add('future');
        if (isToday && !isWon) cell.classList.add('today-unplayed');

        if (isWon) {
          cell.innerHTML = `
            <div class="daily-coin">
              <svg viewBox="0 0 24 24">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
            </div>
          `;
        } else {
          cell.innerHTML = `<span>${day}</span>`;
        }

        cell.addEventListener('click', () => {
          if (isFuture) return;
          dailySelectedDateStr = dateStr;
          document.querySelectorAll('.daily-cell').forEach(c => c.classList.remove('selected'));
          cell.classList.add('selected');
          _updateDailyDetailCard(dateStr);
        });

        gridEl.appendChild(cell);
      }
    }

    _updateDailyDetailCard(dailySelectedDateStr);
  }

  function _updateDailyDetailCard(dateStr) {
    if (!dateStr) dateStr = _getTodayStr();
    const todayStr = _getTodayStr();
    const isFuture = dateStr > todayStr;
    const unlocked = (typeof Storage !== 'undefined' && typeof Storage.getUnlockedDifficulties === 'function')
      ? Storage.getUnlockedDifficulties()
      : undefined;
    const diff = (typeof SudokuEngine !== 'undefined' && SudokuEngine.getDailyDifficulty)
      ? SudokuEngine.getDailyDifficulty(dateStr, unlocked)
      : 'medium';
    const result = (typeof Storage !== 'undefined' && Storage.getDailyResult)
      ? Storage.getDailyResult(dateStr)
      : null;
    const isWon = !!(result && (result.result === 'win' || result.status === 'win'));

    const dateEl = document.getElementById('daily-detail-date');
    const diffEl = document.getElementById('daily-detail-diff');
    const scoreEl = document.getElementById('daily-detail-score');
    const timeEl = document.getElementById('daily-detail-time');
    const playBtn = document.getElementById('btn-daily-play');
    const completedBadge = document.getElementById('daily-completed-badge');

    if (dateEl) dateEl.textContent = _formatDateDisplay(dateStr);
    if (diffEl) {
      const activeDiff = (isWon && result.difficulty) ? result.difficulty : diff;
      diffEl.textContent = t('diff_' + activeDiff, activeDiff);
      diffEl.dataset.diff = activeDiff;
    }

    if (isWon) {
      const loc = isEn() ? 'en-US' : 'vi-VN';
      if (scoreEl) scoreEl.textContent = (result.score || 0).toLocaleString(loc);
      if (timeEl) timeEl.textContent = (typeof Game !== 'undefined' && Game.formatTime) ? Game.formatTime(result.time || 0) : String(result.time);
      if (completedBadge) completedBadge.classList.remove('hidden');
      if (playBtn) playBtn.classList.add('hidden');
    } else {
      if (scoreEl) scoreEl.textContent = '-';
      if (timeEl) timeEl.textContent = '-';
      if (completedBadge) completedBadge.classList.add('hidden');
      if (playBtn) {
        playBtn.classList.remove('hidden');
        if (isFuture) {
          playBtn.disabled = true;
          const span = playBtn.querySelector('span');
          if (span) span.textContent = t('daily_not_unlocked', 'Chưa mở');
        } else {
          playBtn.disabled = false;
          const span = playBtn.querySelector('span');
          if (span) span.textContent = t('daily_btn_play', 'Chơi');
        }
      }
    }
  }

  function _startDailyGame(dateStr) {
    if (isStartingGame) return;
    if (!dateStr) dateStr = _getTodayStr();
    const unlocked = (typeof Storage !== 'undefined' && typeof Storage.getUnlockedDifficulties === 'function')
      ? Storage.getUnlockedDifficulties()
      : undefined;
    const diff = (typeof SudokuEngine !== 'undefined' && SudokuEngine.getDailyDifficulty)
      ? SudokuEngine.getDailyDifficulty(dateStr, unlocked)
      : 'medium';

    isStartingGame = true;
    const seq = ++startGameSeq;
    if (startGameTimer) {
      clearTimeout(startGameTimer);
      startGameTimer = null;
    }

    _clearPauseUIState(null);
    _setInteractionLock(true);
    showScreen('game');
    UIBoard.init();
    UIControls.init();
    _bindGameCallbacks();

    _renderBoardLoading(t('game_loading_daily', 'Đang tạo đề thử thách...'));

    startGameTimer = setTimeout(() => {
      startGameTimer = null;
      if (seq !== startGameSeq) return;
      try {
        const { puzzle, solution } = SudokuEngine.generateFromSeed(dateStr, diff);
        Game.startFromPuzzle(puzzle, solution, diff, { isDaily: true, dateStr });
        if (typeof Game.stopTimer === 'function') Game.stopTimer();

        UIBoard.init();
        UIBoard.render(Game.getState());
        UIControls.update(Game.getState());

        UIBoard.playIntroAnimation(Game.getState(), () => {
          if (seq !== startGameSeq) return;
          isStartingGame = false;
          _setInteractionLock(false);
          if (typeof Game.startTimer === 'function') Game.startTimer();
        });
      } catch (err) {
        console.error('Failed to start daily game:', err);
        isStartingGame = false;
        _setInteractionLock(false);
      }
    }, 50);
  }

  function _initDailyChallenge() {
    dailyInitialized = true;

    // 1. Month navigation buttons
    const prevBtn = document.getElementById('btn-daily-prev-month');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (prevBtn.disabled) return;
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        let y = dailyCurrentYear;
        let m = dailyCurrentMonth - 1;
        if (m < 1) { m = 12; y--; }
        _renderDailyCalendar(y, m);
      });
    }

    const nextBtn = document.getElementById('btn-daily-next-month');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (nextBtn.disabled) return;
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        let y = dailyCurrentYear;
        let m = dailyCurrentMonth + 1;
        if (m > 12) { m = 1; y++; }
        _renderDailyCalendar(y, m);
      });
    }

    // 2. Info / Rules button (single-button info modal)
    const infoBtn = document.getElementById('btn-daily-info');
    if (infoBtn) {
      infoBtn.addEventListener('click', () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        const dict = (typeof I18n !== 'undefined' && I18n.translations)
          ? I18n.translations[I18n.getLanguage()]
          : null;
        const rulesMsg = (dict && dict.daily_rules_body) ? dict.daily_rules_body : t('daily_info_content');
        showInfoModal(t('daily_info_title'), rulesMsg);
      });
    }

    // 3. Play button
    const playBtn = document.getElementById('btn-daily-play');
    if (playBtn) {
      playBtn.addEventListener('click', async () => {
        if (isStartingGame || isPromptingStart || playBtn.disabled) return;
        const targetDate = dailySelectedDateStr || _getTodayStr();
        if (targetDate > _getTodayStr()) return;
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        if (Storage.hasActiveGame()) {
          isPromptingStart = true;
          try {
            const title = t('home_abandon_confirm_title', 'Bỏ cuộc');
            const msg = t('home_abandon_confirm_msg', 'Ván đang chơi sẽ bị xóa. Bạn có chắc chắn muốn bỏ cuộc?');
            const ok = await confirm(title, msg);
            if (!ok) return;
            if (typeof Game !== 'undefined' && typeof Game.abandonSaved === 'function') Game.abandonSaved();
          } finally {
            isPromptingStart = false;
          }
        }
        _startDailyGame(targetDate);
      });
    }
  }

  function onLanguageChange() {
    _updateHomeActions();
    _updateDifficultyLockUI();
    const dailyTab = document.getElementById('tab-daily');
    if (dailyTab && (dailyTab.classList.contains('active') || dailyInitialized)) {
      _renderDailyCalendar(dailyCurrentYear, dailyCurrentMonth);
    }
    const gameScreen = document.getElementById('screen-game');
    if (gameScreen && gameScreen.classList.contains('active') && typeof Game !== 'undefined' && Game.getState) {
      const st = Game.getState();
      if (st && typeof UIControls !== 'undefined' && typeof UIControls.update === 'function') {
        UIControls.update(st);
      }
    }
    if (typeof Tutorial !== 'undefined' && typeof Tutorial.updateLanguage === 'function') {
      Tutorial.updateLanguage();
    }
    const profileTab = document.getElementById('tab-profile');
    if (profileTab && profileTab.classList.contains('active')) {
      if (typeof Profile !== 'undefined' && typeof Profile.render === 'function') {
        Profile.render();
      }
    }
    const achModal = document.getElementById('modal-achievements');
    if (achModal && !achModal.classList.contains('hidden')) {
      if (typeof Profile !== 'undefined' && typeof Profile.renderAchievementsModal === 'function') {
        Profile.renderAchievementsModal();
      }
    }
    const zodiacModal = document.getElementById('modal-zodiac');
    if (zodiacModal && !zodiacModal.classList.contains('hidden')) {
      if (typeof Profile !== 'undefined' && Profile.renderZodiacPicker) {
        Profile.renderZodiacPicker();
      }
    }
    const zodiacUnlockModal = document.getElementById('modal-zodiac-unlock');
    if (zodiacUnlockModal && !zodiacUnlockModal.classList.contains('hidden') && currentUnlockSign) {
      _populateZodiacUnlockModal(currentUnlockSign);
    }
    const shortcutsModal = document.getElementById('modal-shortcuts');
    if (shortcutsModal && !shortcutsModal.classList.contains('hidden')) {
      _renderShortcutsModal();
    }
    _syncMobileAudioSettingsUI();
    _syncShortcutTooltips();
  }

  /* ---- A4 Print View (Original Puzzle Only) ---- */
  let printPopulatedPausedBoard = false;

  function _populatePrintView() {
    const metaEl = document.getElementById('print-meta');
    const st = (typeof Game !== 'undefined' && typeof Game.getState === 'function') ? Game.getState() : null;

    if (metaEl) {
      const todayFormatted = _formatDateDisplay(_getTodayStr());
      const printDateLabel = t('print_date_label', isEn() ? 'Printed' : 'Ngày in');
      if (st) {
        const diffLabel = t('diff_' + st.difficulty, (Game.DIFF_LABELS && Game.DIFF_LABELS[st.difficulty]) || st.difficulty || '');
        if (st.isDaily) {
          const dailyDate = _formatDateDisplay(st.dailyDateStr || st.dailyDate || _getTodayStr());
          const dailyPrefix = t('print_daily_prefix', isEn() ? 'Daily Challenge' : 'Thử thách ngày');
          metaEl.textContent = `${dailyPrefix} ${dailyDate} - ${diffLabel} - ${printDateLabel}: ${todayFormatted}`;
        } else {
          const diffTitle = t('print_diff_label', isEn() ? 'Difficulty' : 'Độ khó');
          metaEl.textContent = `${diffTitle}: ${diffLabel} - ${printDateLabel}: ${todayFormatted}`;
        }
      } else {
        metaEl.textContent = `${printDateLabel}: ${todayFormatted}`;
      }
    }

    // While paused, UIBoard hides cell text for anti-cheat; temporarily fill given clues for print
    if (st && st.isPaused && !st.isFinished && Array.isArray(st.puzzle) && Array.isArray(st.given)) {
      const board = document.getElementById('sudoku-board');
      if (board) {
        const cellNodes = board.querySelectorAll('.cell');
        if (cellNodes.length === 81) {
          for (let i = 0; i < 81; i++) {
            const valSpan = cellNodes[i].querySelector('.cell-value');
            if (!valSpan) continue;
            if (st.given[i] && st.puzzle[i]) {
              valSpan.textContent = String(st.puzzle[i]);
              valSpan.style.display = '';
            } else {
              valSpan.textContent = '';
            }
          }
          printPopulatedPausedBoard = true;
        }
      }
    }
  }

  function _restoreAfterPrint() {
    if (!printPopulatedPausedBoard) return;
    printPopulatedPausedBoard = false;
    const st = (typeof Game !== 'undefined' && typeof Game.getState === 'function') ? Game.getState() : null;
    if (st && typeof UIBoard !== 'undefined' && typeof UIBoard.render === 'function') {
      UIBoard.render(st);
    }
  }

  function printBoard() {
    if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
    _populatePrintView();
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }


  /* ---- Mobile Audio Volume & Haptic Settings Sync ---- */
  function _syncMobileVolumeControl(vol) {
    const control = document.getElementById('control-mobile-volume');
    if (!control) return;
    const normalized = (vol === 'low' || vol === 'medium' || vol === 'high') ? vol : 'medium';
    const btns = control.querySelectorAll('.seg-btn');
    let activeIdx = 1;
    btns.forEach((btn, idx) => {
      const isActive = btn.dataset.volume === normalized;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      if (isActive) activeIdx = idx;
    });
    control.dataset.activeIndex = String(activeIdx);
  }

  function _syncMobileAudioSettingsUI() {
    const isMuted = (typeof Sound !== 'undefined' && typeof Sound.isMuted === 'function')
      ? Sound.isMuted()
      : false;
    const volRow = document.getElementById('setting-row-mobile-volume');
    if (volRow) {
      volRow.classList.toggle('is-disabled', isMuted);
    }

    const curSettings = (typeof Storage !== 'undefined' && typeof Storage.getSettings === 'function')
      ? Storage.getSettings()
      : {};
    const curVol = curSettings.mobileVolume ||
      ((typeof Sound !== 'undefined' && typeof Sound.getMobileVolume === 'function') ? Sound.getMobileVolume() : 'medium');
    _syncMobileVolumeControl(curVol);

    const hapticRow = document.getElementById('setting-row-haptic');
    const hapticSupported = (typeof Sound !== 'undefined' && typeof Sound.isHapticSupported === 'function')
      ? Sound.isHapticSupported()
      : false;
    if (hapticRow) {
      hapticRow.classList.toggle('hidden', !hapticSupported);
    }

    const hapticToggle = document.getElementById('setting-toggle-haptic');
    if (hapticToggle) {
      hapticToggle.checked = curSettings.hapticEnabled !== false;
    }
  }

  /* ---- Shared In-Game Give Up Handler (Header on PC + Pause Overlay on Mobile) ---- */
  async function _handleGiveUpClick() {
    if (isInteractionLocked || isStartingGame || !Game.isActive()) return;
    const st = Game.getState();
    if (!st || st.isFinished || (st.mistakes || 0) >= 3) return;
    const title = t('in_game_give_up_confirm_title', 'Bỏ cuộc');
    const msg = t('in_game_give_up_confirm_msg', 'Ván này sẽ được tính là thua. Bạn có chắc chắn?');
    const ok = await confirm(title, msg);
    if (ok && Game.isActive()) {
      Game.giveUp();
    }
  }

  /* ---- Settings Modal & Controls ---- */
  function initSettings() {
    // Current stored settings
    const lang = Storage.getLanguage();
    const theme = Storage.getTheme();
    const settings = Storage.getSettings();

    // 1. Language segmented buttons
    const langBtns = document.querySelectorAll('#control-language .seg-btn');
    langBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
      btn.addEventListener('click', () => {
        langBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        I18n.setLanguage(btn.dataset.lang);
      });
    });

    // 2. Theme segmented buttons
    const themeBtns = document.querySelectorAll('#control-theme .seg-btn');
    themeBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === theme);
      btn.addEventListener('click', () => {
        themeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const newTheme = btn.dataset.theme;
        Storage.setTheme(newTheme);
        document.documentElement.setAttribute('data-theme', newTheme);
        _renderHomeWhisper();
      });
    });

    // 2b. Zodiac theme picker entry from Settings modal
    const openZodiacFromSettingsBtn = document.getElementById('btn-settings-open-zodiac');
    if (openZodiacFromSettingsBtn) {
      openZodiacFromSettingsBtn.addEventListener('click', () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        closeModal('modal-settings');
        if (typeof Profile !== 'undefined' && Profile.openZodiacModal) {
          Profile.openZodiacModal();
        }
      });
    }

    // 3. Audio toggle
    const soundToggle = document.getElementById('setting-toggle-sound');
    if (soundToggle) {
      soundToggle.checked = !Sound.isMuted();
      soundToggle.addEventListener('change', () => {
        Sound.toggle();
        _syncMobileAudioSettingsUI();
      });
    }

    // 3b. Mobile speaker volume segmented control (Low / Medium / High)
    const mobileVolBtns = document.querySelectorAll('#control-mobile-volume .seg-btn');
    mobileVolBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const vol = btn.dataset.volume;
        if (!vol) return;
        _syncMobileVolumeControl(vol);
        if (typeof Storage !== 'undefined' && typeof Storage.updateSetting === 'function') {
          Storage.updateSetting('mobileVolume', vol);
        }
        if (typeof Sound !== 'undefined') {
          if (typeof Sound.setMobileVolume === 'function') {
            Sound.setMobileVolume(vol);
          }
          if (typeof Sound.isMuted === 'function' && !Sound.isMuted() && typeof Sound.playTap === 'function') {
            Sound.playTap();
          }
        }
      });
    });

    // 3c. Mobile haptic feedback toggle (independent of sound mute)
    const hapticToggle = document.getElementById('setting-toggle-haptic');
    if (hapticToggle) {
      hapticToggle.checked = settings.hapticEnabled !== false;
      hapticToggle.addEventListener('change', () => {
        const enabled = hapticToggle.checked;
        if (typeof Storage !== 'undefined' && typeof Storage.updateSetting === 'function') {
          Storage.updateSetting('hapticEnabled', enabled);
        }
        if (enabled && typeof Sound !== 'undefined' && typeof Sound.vibrate === 'function') {
          Sound.vibrate('tap');
        }
      });
    }

    _syncMobileAudioSettingsUI();

    // 4. Gameplay helper toggles
    const autoclearToggle = document.getElementById('setting-toggle-autoclear');
    if (autoclearToggle) {
      autoclearToggle.checked = settings.autoClearNotes !== false;
      autoclearToggle.addEventListener('change', () => {
        Storage.updateSetting('autoClearNotes', autoclearToggle.checked);
      });
    }

    const sameNumToggle = document.getElementById('setting-toggle-same-num');
    if (sameNumToggle) {
      sameNumToggle.checked = settings.highlightSame !== false;
      sameNumToggle.addEventListener('change', () => {
        Storage.updateSetting('highlightSame', sameNumToggle.checked);
        if (Game.isActive()) UIBoard.render(Game.getState());
      });
    }

    const mistakesToggle = document.getElementById('setting-toggle-mistakes');
    if (mistakesToggle) {
      mistakesToggle.checked = settings.highlightMistakes !== false;
      mistakesToggle.addEventListener('change', () => {
        Storage.updateSetting('highlightMistakes', mistakesToggle.checked);
        if (Game.isActive()) UIBoard.render(Game.getState());
      });
    }

    const fastfillToggle = document.getElementById('setting-toggle-fastfill');
    if (fastfillToggle) {
      fastfillToggle.checked = settings.fastFillDefault === true;
      fastfillToggle.addEventListener('change', () => {
        Storage.updateSetting('fastFillDefault', fastfillToggle.checked);
      });
    }

    // 4b. Keyboard shortcuts modal entry & reset button
    const openShortcutsBtn = document.getElementById('btn-settings-open-shortcuts');
    if (openShortcutsBtn) {
      openShortcutsBtn.addEventListener('click', () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        closeModal('modal-settings');
        listeningShortcutAction = null;
        _renderShortcutsModal();
        openModal('modal-shortcuts');
      });
    }

    const resetShortcutsBtn = document.getElementById('btn-shortcuts-reset');
    if (resetShortcutsBtn) {
      resetShortcutsBtn.addEventListener('click', () => {
        listeningShortcutAction = null;
        if (typeof Storage !== 'undefined' && typeof Storage.resetKeybindings === 'function') {
          Storage.resetKeybindings();
        }
        _renderShortcutsModal();
        _syncShortcutTooltips();
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        showToast(t('shortcuts_toast_reset', isEn() ? 'Shortcuts reset to defaults!' : 'Đã khôi phục phím tắt mặc định!'));
      });
    }

    // 5. Gear button in profile header
    const gearBtn = document.getElementById('btn-settings-profile');
    if (gearBtn) {
      gearBtn.addEventListener('click', () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        // Sync toggles state right before showing modal
        if (soundToggle) soundToggle.checked = !Sound.isMuted();
        const curSettings = Storage.getSettings();
        if (autoclearToggle) autoclearToggle.checked = curSettings.autoClearNotes !== false;
        if (sameNumToggle) sameNumToggle.checked = curSettings.highlightSame !== false;
        if (mistakesToggle) mistakesToggle.checked = curSettings.highlightMistakes !== false;
        if (fastfillToggle) fastfillToggle.checked = curSettings.fastFillDefault === true;
        _syncMobileAudioSettingsUI();
        if (typeof Profile !== 'undefined' && Profile.render) Profile.render();
        openModal('modal-settings');
      });
    }

    // 6. Reset data inside settings modal
    const resetBtn = document.getElementById('btn-settings-reset-data');
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        const title = t('settings_reset_confirm_title', 'Xóa dữ liệu');
        const msg = t('settings_reset_confirm_msg', 'Bạn có chắc chắn muốn xóa toàn bộ lịch sử đấu, thời gian chơi và đưa game về trạng thái ban đầu?');
        const ok = await confirm(title, msg);
        if (ok) {
          _cancelPendingStart();
          if (typeof Game !== 'undefined' && typeof Game.isActive === 'function' && Game.isActive() && typeof Game.destroy === 'function') {
            Game.destroy();
          }
          Storage.resetAllData();
          if (typeof Sound !== 'undefined' && Sound.syncWithStorage) {
            Sound.syncWithStorage();
          }
          _syncMobileAudioSettingsUI();
          if (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) {
            Zodiac.applyTheme();
          }
          if (typeof Profile !== 'undefined') {
            if (Profile.render) Profile.render();
            if (Profile.renderZodiacPicker) Profile.renderZodiacPicker();
          }
          closeModal('modal-settings');
          _updateHomeActions();
          _updateDifficultyLockUI();
          showToast(t('toast_data_reset', 'Đã xóa toàn bộ dữ liệu thành công!'));
        }
      });
    }

    // 7. Export data (Backup)
    const exportBtn = document.getElementById('btn-settings-export-data');
    if (exportBtn) {
      exportBtn.addEventListener('click', async () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        const res = await Storage.exportData();
        if (res && res.success) {
          showToast(t('toast_export_success', 'Đã xuất dữ liệu sao lưu thành công!'));
        } else if (res && res.aborted) {
          // User cancelled Save As dialog - do nothing
        } else {
          showToast(t('toast_export_failed', 'Có lỗi khi tạo tệp sao lưu!'));
        }
      });
    }

    // 8. Import data (Transfer / Restore)
    const importBtn = document.getElementById('btn-settings-import-data');
    const importInput = document.getElementById('input-import-file');
    if (importBtn && importInput) {
      importBtn.addEventListener('click', () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        importInput.value = '';
        importInput.click();
      });

      importInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const title = t('settings_import_confirm_title', 'Khôi phục dữ liệu');
        const msg = t('settings_import_confirm_msg', 'Nhập dữ liệu từ tệp này sẽ ghi đè toàn bộ tiến trình, lịch sử đấu và cài đặt hiện tại trên máy. Bạn có chắc chắn muốn tiếp tục?');
        const ok = await confirm(title, msg);
        if (!ok) {
          importInput.value = '';
          return;
        }

        // Safely save & stop any running RAM match before overwriting storage
        if (typeof Game !== 'undefined' && typeof Game.isActive === 'function' && Game.isActive() && typeof Game.destroy === 'function') {
          Game.destroy();
        }

        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const raw = event.target.result;
            const res = Storage.importData(raw);
            if (res && res.success) {
              // 1. Language & Theme synchronization
              const newLang = Storage.getLanguage();
              const newTheme = Storage.getTheme();
              if (typeof I18n !== 'undefined' && I18n.setLanguage) {
                I18n.setLanguage(newLang);
              }
              document.documentElement.setAttribute('data-theme', newTheme);
              if (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) {
                Zodiac.applyTheme();
              }

              // 2. Segmented buttons state
              const curLangBtns = document.querySelectorAll('#control-language .seg-btn');
              curLangBtns.forEach(b => b.classList.toggle('active', b.dataset.lang === newLang));
              const curThemeBtns = document.querySelectorAll('#control-theme .seg-btn');
              curThemeBtns.forEach(b => b.classList.toggle('active', b.dataset.theme === newTheme));

              // 3. Audio synchronization
              if (typeof Sound !== 'undefined' && Sound.syncWithStorage) {
                Sound.syncWithStorage();
              }
              if (soundToggle) soundToggle.checked = Storage.isSoundEnabled();
              _syncMobileAudioSettingsUI();

              // 4. Gameplay toggles & shortcuts sync
              const curSettings = Storage.getSettings();
              if (autoclearToggle) autoclearToggle.checked = curSettings.autoClearNotes !== false;
              if (sameNumToggle) sameNumToggle.checked = curSettings.highlightSame !== false;
              if (mistakesToggle) mistakesToggle.checked = curSettings.highlightMistakes !== false;
              if (fastfillToggle) fastfillToggle.checked = curSettings.fastFillDefault === true;
              _syncShortcutTooltips();
              const shortcutsModal = document.getElementById('modal-shortcuts');
              if (shortcutsModal && !shortcutsModal.classList.contains('hidden')) {
                _renderShortcutsModal();
              }

              // 5. Update Profile UI
              if (typeof Profile !== 'undefined') {
                if (Profile.render) Profile.render();
                if (Profile.renderZodiacPicker) Profile.renderZodiacPicker();
              }

              // 6. Update Lobby Continue card & Difficulty lock UI
              _updateHomeActions();
              _updateDifficultyLockUI();

              // 7. Audio & Toast feedback
              if (typeof Sound !== 'undefined' && Sound.playCorrect) Sound.playCorrect();
              showToast(t('toast_import_success', 'Đã khôi phục dữ liệu thành công!'));
            } else if (res && res.code === 'invalid_signature') {
              showToast(t('toast_import_tampered', isEn() ? 'Backup file is invalid or has been modified!' : 'Tệp sao lưu không hợp lệ hoặc đã bị chỉnh sửa!'), 'error', 3200);
            } else {
              showToast(t('toast_import_invalid', 'Tệp dữ liệu không hợp lệ hoặc bị lỗi định dạng!'), 'error', 3000);
            }
          } catch (err) {
            console.error('Import reading error:', err);
            showToast(t('toast_import_failed', 'Lỗi khi đọc tệp sao lưu!'));
          } finally {
            importInput.value = '';
          }
        };

        reader.onerror = () => {
          showToast(t('toast_import_failed', 'Lỗi khi đọc tệp sao lưu!'));
          importInput.value = '';
        };

        reader.readAsText(file);
      });
    }
  }

  /* ---- wire everything ---- */
  function init() {
    // Initialize Theme & Language on boot
    if (typeof I18n !== 'undefined' && I18n.init) I18n.init();
    if (typeof Storage !== 'undefined' && Storage.getTheme) {
      document.documentElement.setAttribute('data-theme', Storage.getTheme());
    }
    if (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) {
      Zodiac.applyTheme();
    }
    initSettings();

    // Splash → Lobby navigation
    const splashEl = document.getElementById('screen-splash');
    const exploreBtn = document.getElementById('btn-explore');

    let isNavigatingToLobby = false;
    const navigateToLobby = (e) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (isNavigatingToLobby) return;
      isNavigatingToLobby = true;
      _goToLobby();
      setTimeout(() => { isNavigatingToLobby = false; }, 400);
    };

    if (exploreBtn) {
      exploreBtn.addEventListener('click', navigateToLobby);
    }

    // Persist active match safely on page unload / hide without destroying RAM state
    const persistActiveGame = () => {
      if (typeof Game !== 'undefined' && Game.isActive()) {
        if (typeof Game.save === 'function') Game.save();
      }
    };
    window.addEventListener('beforeunload', persistActiveGame);
    window.addEventListener('pagehide', persistActiveGame);
    window.addEventListener('storagefallback', () => {
      _warnStorageFallbackOnce();
    });

    // Auto-pause active match when tab becomes hidden; stay paused on return
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      const gameScreen = document.getElementById('screen-game');
      if (!gameScreen || !gameScreen.classList.contains('active')) return;
      if (isInteractionLocked || isStartingGame) return;
      if (typeof Game === 'undefined' || !Game.isActive()) return;
      const st = Game.getState();
      if (!st || st.isTutorial || st.isFinished || st.isGameOver || st.isPaused || (st.mistakes || 0) >= 3) return;
      const buyHintModal = document.getElementById('modal-buy-hint');
      const gameoverModal = document.getElementById('modal-gameover');
      const reviveModal = document.getElementById('modal-revive');
      if ((buyHintModal && !buyHintModal.classList.contains('hidden')) ||
          (gameoverModal && !gameoverModal.classList.contains('hidden')) ||
          (reviveModal && !reviveModal.classList.contains('hidden'))) {
        return;
      }
      if (typeof Game.pause === 'function') {
        Game.pause();
      } else {
        Game.togglePause();
      }
    });

    // Navbar tabs
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        showTab(item.dataset.tab);
      });
    });

    // How to play
    document.getElementById('btn-how-to-play').addEventListener('click', () => {
      if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
      Tutorial.show();
    });

    // Continue game
    document.getElementById('btn-continue').addEventListener('click', () => _resumeGame());

    // Abandon saved game
    document.getElementById('btn-abandon').addEventListener('click', async () => {
      const title = t('home_abandon_confirm_title', 'Bỏ cuộc');
      const msg = t('home_abandon_confirm_msg', 'Ván đang chơi sẽ bị xóa. Bạn có chắc chắn muốn bỏ cuộc?');
      const ok = await confirm(title, msg);
      if (ok) {
        Game.abandonSaved();
        _updateHomeActions();
      }
    });

    // Difficulty selection
    document.querySelectorAll('.diff-card').forEach(card => {
      card.addEventListener('click', () => {
        if (isStartingGame) return;
        const diff = card.dataset.difficulty;
        if (!_isDiffUnlocked(diff)) {
          if (typeof Sound !== 'undefined') {
            if (typeof Sound.playError === 'function') Sound.playError();
            else if (typeof Sound.playTap === 'function') Sound.playTap();
          }
          const req = t('diff_lock_' + diff, '');
          const name = t('diff_' + diff, diff);
          const msg = (typeof I18n !== 'undefined' && I18n.t)
            ? I18n.t('toast_diff_locked', { req, name })
            : `${req} để mở khóa ${name}.`;
          showToast(msg, 'warning', 2800);
          return;
        }
        closeModal('modal-difficulty');
        if (Storage.hasActiveGame() && typeof Game !== 'undefined' && typeof Game.abandonSaved === 'function') {
          Game.abandonSaved();
        }
        _startGame(diff);
      });
    });

    // Quick play difficulty cards
    document.querySelectorAll('.quick-play-card').forEach(card => {
      card.addEventListener('click', async () => {
        if (isStartingGame || isPromptingStart) return;
        const diff = card.dataset.difficulty;
        if (!_isDiffUnlocked(diff)) {
          if (typeof Sound !== 'undefined') {
            if (typeof Sound.playError === 'function') Sound.playError();
            else if (typeof Sound.playTap === 'function') Sound.playTap();
          }
          const req = t('diff_lock_' + diff, '');
          const name = t('diff_' + diff, diff);
          const msg = (typeof I18n !== 'undefined' && I18n.t)
            ? I18n.t('toast_diff_locked', { req, name })
            : `${req} để mở khóa ${name}.`;
          showToast(msg, 'warning', 2800);
          return;
        }
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        if (Storage.hasActiveGame()) {
          isPromptingStart = true;
          try {
            const title = t('home_abandon_confirm_title', 'Bỏ cuộc');
            const msg = t('home_abandon_confirm_msg', 'Ván đang chơi sẽ bị xóa. Bạn có chắc chắn muốn bỏ cuộc?');
            const ok = await confirm(title, msg);
            if (!ok) return;
            if (typeof Game !== 'undefined' && typeof Game.abandonSaved === 'function') Game.abandonSaved();
          } finally {
            isPromptingStart = false;
          }
        }
        _startGame(diff);
      });
    });

    // Back to lobby (auto-save; also cancels pending start/intro cleanly)
    document.getElementById('btn-back').addEventListener('click', () => {
      const reviveModal = document.getElementById('modal-revive');
      if (reviveModal && !reviveModal.classList.contains('hidden')) return;
      _cancelPendingStart();
      Game.destroy();
      _goToLobby();
    });

    // Give up in-game (Header button on PC + Pause Overlay button on Mobile)
    const giveUpHeaderBtn = document.getElementById('btn-give-up-header');
    if (giveUpHeaderBtn) {
      giveUpHeaderBtn.addEventListener('click', _handleGiveUpClick);
    }
    const giveUpPauseBtn = document.getElementById('btn-give-up-pause');
    if (giveUpPauseBtn) {
      giveUpPauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        _handleGiveUpClick();
      });
    }

    // Confirm dialog buttons
    document.getElementById('btn-confirm-ok').addEventListener('click', () => {
      _closeConfirmModal(true);
    });
    document.getElementById('btn-confirm-cancel').addEventListener('click', () => {
      _closeConfirmModal(false);
    });

    // Revive Modal buttons (3 Mistakes)
    const reviveContBtn = document.getElementById('btn-revive-continue');
    if (reviveContBtn) {
      reviveContBtn.addEventListener('click', () => {
        const modalEl = document.getElementById('modal-revive');
        if (!modalEl || modalEl.classList.contains('hidden')) return;
        if (Game.canRevive()) {
          closeModal('modal-revive');
          const revived = Game.revive();
          if (revived !== false) {
            if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
            showToast(t('toast_revived', 'Tiếp tục ván đấu! Lỗi giảm về 2/3.'));
          }
        }
      });
    }

    const reviveGiveupBtn = document.getElementById('btn-revive-giveup');
    if (reviveGiveupBtn) {
      reviveGiveupBtn.addEventListener('click', () => {
        const modalEl = document.getElementById('modal-revive');
        if (!modalEl || modalEl.classList.contains('hidden')) return;
        closeModal('modal-revive');
        Game.giveUpFromMistakes();
      });
    }

    // Buy Hint Modal buttons (Mastery Points) - guarded against rapid double-click
    const buyHintConfirmBtn = document.getElementById('btn-buy-hint-confirm');
    if (buyHintConfirmBtn) {
      buyHintConfirmBtn.addEventListener('click', () => {
        if (isBuyingHint) return;
        const modalEl = document.getElementById('modal-buy-hint');
        if (!modalEl || modalEl.classList.contains('hidden')) return;

        isBuyingHint = true;
        buyHintConfirmBtn.disabled = true;
        try {
          closeModal('modal-buy-hint');
          const ok = Game.buyExtraHint();
          const st = (typeof Game !== 'undefined' && Game.getState) ? Game.getState() : null;
          if (st && (st.isFinished || st.isGameOver)) {
            _clearPauseUIState(st);
          } else {
            if (st && st.isPaused && (st.mistakes || 0) < 3) {
              Game.togglePause();
            }
            if (ok) {
              showToast(t('toast_hint_bought', 'Đã đổi thêm 1 gợi ý!'));
            }
          }
        } finally {
          isBuyingHint = false;
        }
      });
    }

    const buyHintCancelBtn = document.getElementById('btn-buy-hint-cancel');
    if (buyHintCancelBtn) {
      buyHintCancelBtn.addEventListener('click', () => {
        closeBuyHintModal();
      });
    }

    // Game Over Modal buttons
    const btnGoNew = document.getElementById('btn-go-new');
    if (btnGoNew) {
      btnGoNew.addEventListener('click', () => {
        closeModal('modal-gameover');
        if (lastGameOverContext.isDaily) {
          if (lastGameOverContext.isWin) {
            _consumePendingUnlockThen(() => {
              Game.destroy();
              _goToDailyTabForDate(lastGameOverContext.dailyDateStr);
            }, true);
          } else {
            _startDailyGame(lastGameOverContext.dailyDateStr);
          }
        } else {
          _consumePendingUnlockThen(() => {
            _updateDifficultyLockUI();
            openModal('modal-difficulty');
          }, false);
        }
      });
    }

    const btnGoLobby = document.getElementById('btn-go-lobby');
    if (btnGoLobby) {
      btnGoLobby.addEventListener('click', () => {
        closeModal('modal-gameover');
        _consumePendingUnlockThen(() => {
          Game.destroy();
          if (lastGameOverContext.isDaily) {
            _goToDailyTabForDate(lastGameOverContext.dailyDateStr);
          } else {
            _goToLobby();
          }
        }, true);
      });
    }

    // Zodiac Secret Unlock Celebration Modal buttons
    const btnZodiacUnlockApply = document.getElementById('btn-zodiac-unlock-apply');
    if (btnZodiacUnlockApply) {
      btnZodiacUnlockApply.addEventListener('click', () => {
        _closeZodiacUnlockModal(true);
      });
    }

    const btnZodiacUnlockLater = document.getElementById('btn-zodiac-unlock-later');
    if (btnZodiacUnlockLater) {
      btnZodiacUnlockLater.addEventListener('click', () => {
        _closeZodiacUnlockModal(false);
      });
    }

    const _handleDismissDifficultyModal = () => {
      closeModal('modal-difficulty');
      const gameScreen = document.getElementById('screen-game');
      const onGameScreen = gameScreen && gameScreen.classList.contains('active');
      if (onGameScreen && !isStartingGame && !Game.isActive()) {
        if (Game.getState()) Game.destroy();
        _goToLobby();
      }
    };

    // Modal close buttons
    document.querySelectorAll('.btn-modal-close').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.close;
        if (targetId === 'modal-difficulty') {
          _handleDismissDifficultyModal();
        } else if (targetId === 'modal-buy-hint') {
          closeBuyHintModal();
        } else if (targetId === 'modal-zodiac-unlock') {
          _closeZodiacUnlockModal(false);
        } else if (targetId === 'modal-shortcuts') {
          _closeShortcutsModal();
        } else if (targetId) {
          closeModal(targetId);
        }
      });
    });

    // Pause overlay click to resume safely
    const pauseOverlayEl = document.getElementById('pause-overlay');
    if (pauseOverlayEl) {
      pauseOverlayEl.addEventListener('click', (e) => {
        if (e.target === pauseOverlayEl) {
          resumeGame();
        }
      });
    }

    // Close modals on overlay click (protect critical game-state modals)
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target !== overlay) return;
        if (overlay.id === 'modal-revive' || overlay.id === 'modal-gameover') {
          return;
        }
        if (overlay.id === 'modal-buy-hint') {
          closeBuyHintModal();
          return;
        }
        if (overlay.id === 'modal-difficulty') {
          _handleDismissDifficultyModal();
          return;
        }
        if (overlay.id === 'modal-confirm') {
          _closeConfirmModal(false);
          return;
        }
        if (overlay.id === 'modal-zodiac-unlock') {
          _closeZodiacUnlockModal(false);
          return;
        }
        if (overlay.id === 'modal-shortcuts') {
          _closeShortcutsModal();
          return;
        }
        overlay.classList.add('hidden');
      });
    });

    // Keyboard support for splash, modals & gameplay
    document.addEventListener('keydown', (e) => {
      // Key-capture mode inside #modal-shortcuts (handled BEFORE normal modal Escape)
      if (listeningShortcutAction) {
        const shortcutsModal = document.getElementById('modal-shortcuts');
        if (!shortcutsModal || shortcutsModal.classList.contains('hidden')) {
          listeningShortcutAction = null;
        } else {
          e.preventDefault();
          e.stopPropagation();

          // Ignore bare modifier presses so player can press Ctrl then Z for Undo
          if (['Shift', 'Control', 'Alt', 'Meta', 'OS'].includes(e.key)) {
            return;
          }

          if (e.key === 'Escape') {
            listeningShortcutAction = null;
            _renderShortcutsModal();
            return;
          }

          const actionId = listeningShortcutAction;
          const allowCtrl = (actionId === 'undo');
          let token = _eventToKeyToken(e, allowCtrl);
          if (token && typeof Storage !== 'undefined' && typeof Storage.normalizeKeyToken === 'function') {
            token = Storage.normalizeKeyToken(token, allowCtrl);
          }

          if (!token) {
            listeningShortcutAction = null;
            _renderShortcutsModal();
            showToast(
              t('shortcuts_toast_forbidden', isEn()
                ? 'This key cannot be assigned (1-9, Esc, Enter, Tab are reserved).'
                : 'Không thể gán phím này (1-9, Esc, Enter, Tab được bảo vệ).'),
              'warning',
              2600
            );
            return;
          }

          const currentKb = _getKeybindings();
          const allActions = [...SHORTCUT_GROUPS.move, ...SHORTCUT_GROUPS.tools];
          let conflictAction = null;
          for (const act of allActions) {
            if (act !== actionId && currentKb[act] === token) {
              conflictAction = act;
              break;
            }
          }

          if (conflictAction) {
            listeningShortcutAction = null;
            _renderShortcutsModal();
            const keyLabel = _formatKeyLabel(token);
            const actionLabel = t('sc_' + conflictAction, conflictAction);
            const conflictMsg = (typeof I18n !== 'undefined' && typeof I18n.t === 'function')
              ? I18n.t('shortcuts_toast_conflict', { key: keyLabel, action: actionLabel })
              : `Phím ${keyLabel} đang dùng cho ${actionLabel}.`;
            showToast(conflictMsg, 'warning', 2800);
            return;
          }

          const updated = { ...currentKb, [actionId]: token };
          if (typeof Storage !== 'undefined' && typeof Storage.saveKeybindings === 'function') {
            Storage.saveKeybindings(updated);
          }
          listeningShortcutAction = null;
          _renderShortcutsModal();
          _syncShortcutTooltips();
          if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
          showToast(t('shortcuts_toast_saved', isEn() ? 'Shortcut updated!' : 'Đã cập nhật phím tắt!'), 'success', 2000);
          return;
        }
      }

      // Interactive Spotlight Onboarding Tour keyboard guard
      if (typeof Tutorial !== 'undefined' && typeof Tutorial.isActive === 'function' && Tutorial.isActive()) {
        if (typeof Tutorial.handleKeydown === 'function' && Tutorial.handleKeydown(e)) {
          return;
        }
      }

      // Escape key handling with critical modal protection
      if (e.key === 'Escape') {
        const reviveModal = document.getElementById('modal-revive');
        const gameoverModal = document.getElementById('modal-gameover');
        if ((reviveModal && !reviveModal.classList.contains('hidden')) ||
            (gameoverModal && !gameoverModal.classList.contains('hidden'))) {
          e.preventDefault();
          return;
        }
        const buyHintModal = document.getElementById('modal-buy-hint');
        if (buyHintModal && !buyHintModal.classList.contains('hidden')) {
          e.preventDefault();
          closeBuyHintModal();
          return;
        }
        const confirmModal = document.getElementById('modal-confirm');
        if (confirmModal && !confirmModal.classList.contains('hidden')) {
          e.preventDefault();
          _closeConfirmModal(false);
          return;
        }
        const zodiacUnlockModal = document.getElementById('modal-zodiac-unlock');
        if (zodiacUnlockModal && !zodiacUnlockModal.classList.contains('hidden')) {
          e.preventDefault();
          _closeZodiacUnlockModal(false);
          return;
        }
        const openDismissable = document.querySelector('.modal-overlay:not(.hidden)');
        if (openDismissable) {
          e.preventDefault();
          if (openDismissable.id === 'modal-difficulty') {
            _handleDismissDifficultyModal();
          } else if (openDismissable.id === 'modal-shortcuts') {
            _closeShortcutsModal();
          } else {
            openDismissable.classList.add('hidden');
          }
          return;
        }
      }

      const activeEl = document.activeElement;
      const isTyping = !!(activeEl && (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName) || activeEl.isContentEditable));
      const reviveEl = document.getElementById('modal-revive');
      const gameoverEl = document.getElementById('modal-gameover');
      const buyHintEl = document.getElementById('modal-buy-hint');
      const reviveOpen = !!(reviveEl && !reviveEl.classList.contains('hidden'));
      const gameoverOpen = !!(gameoverEl && !gameoverEl.classList.contains('hidden'));
      const buyHintOpen = !!(buyHintEl && !buyHintEl.classList.contains('hidden'));
      const hasOpenModal = reviveOpen || gameoverOpen || buyHintOpen || !!document.querySelector('.modal-overlay:not(.hidden)');

      const splashScreen = document.getElementById('screen-splash');
      if (splashScreen && splashScreen.classList.contains('active')) {
        if (!hasOpenModal && (e.key === 'Enter' || e.key === ' ')) {
          navigateToLobby(e);
          return;
        }
      }

      if (isInteractionLocked || isStartingGame) return;

      const gameScreen = document.getElementById('screen-game');
      const isGameplay = !!(gameScreen && gameScreen.classList.contains('active'));
      if (!isGameplay) return;

      // Block Space from triggering focused buttons on critical modals (even if Game is finished)
      if ((e.key === ' ' || e.code === 'Space') && !isTyping) {
        const curState = Game.getState();
        const isBlockedState = !curState || curState.isFinished || curState.isGameOver || (curState.mistakes || 0) >= 3;
        if (hasOpenModal || isBlockedState) {
          if (reviveOpen || gameoverOpen || buyHintOpen || isBlockedState) {
            e.preventDefault();
          }
          return;
        }
      }

      // Never execute gameplay shortcuts while any modal is open or user is typing
      // (Interactive Tour keyboard pass-through is already filtered by Tutorial.handleKeydown above)
      if (hasOpenModal || isTyping) return;
      if (!Game.isActive()) return;

      const state = Game.getState();
      if (!state || state.isFinished || state.isGameOver || (state.mistakes || 0) >= 3) return;

      const kb = _getKeybindings();
      const eventToken = _eventToKeyToken(e, true);

      // Dynamic Pause shortcut (works while paused or unpaused, blocked on 3/3 or finished)
      if (eventToken && eventToken === kb.pause) {
        if (e.repeat) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        if (activeEl && typeof activeEl.blur === 'function') {
          activeEl.blur();
        }
        Game.togglePause();
        return;
      }

      if (state.isPaused) return;

      const key = e.key;
      const hasModifier = e.ctrlKey || e.metaKey || e.altKey;

      if (state.hintOverlay || state.hintExplanation) {
        if (!hasModifier && key === 'Escape') {
          e.preventDefault();
          if (typeof Game.clearHintOverlay === 'function') Game.clearHintOverlay();
          return;
        }
        if (state.hintOverlay) {
          if (eventToken && eventToken === kb.hintPrev) {
            e.preventDefault();
            if (typeof Game.prevHintStep === 'function') Game.prevHintStep();
            return;
          }
          if (eventToken && eventToken === kb.hintNext) {
            e.preventDefault();
            if (typeof Game.nextHintStep === 'function') Game.nextHintStep();
            return;
          }
        }
      }

      // Protected digits 1-9 (top row & Numpad1-9 with NumLock, plus e.code fallback for Vietnamese IME)
      if (!hasModifier) {
        let digitNum = null;
        if (key && key.length === 1 && key >= '1' && key <= '9') {
          digitNum = parseInt(key, 10);
        } else {
          const code = e.code || '';
          const isImeOrEmptyKey = !key || key === 'Process' || key === 'Unidentified' || key === 'Dead' ||
            (key.length === 1 && key.charCodeAt(0) > 127);
          const isBoundToken = Boolean(eventToken && Object.values(kb).includes(eventToken));
          if (/^Digit[1-9]$/.test(code) && (isImeOrEmptyKey || (!e.shiftKey && !isBoundToken))) {
            digitNum = parseInt(code.slice(5), 10);
          } else if (/^Numpad[1-9]$/.test(code) && isImeOrEmptyKey) {
            digitNum = parseInt(code.slice(6), 10);
          }
        }
        if (digitNum !== null) {
          if (state.fastFillMode) {
            Game.selectFastFillDigit(digitNum);
          } else {
            Game.placeNumber(digitNum);
          }
          return;
        }
      }

      // Dynamic gameplay tools
      const isEraseAlias = (
        kb.erase === 'Backspace' &&
        eventToken === 'Delete' &&
        !Object.values(kb).includes('Delete')
      );
      if (eventToken && (eventToken === kb.erase || isEraseAlias)) {
        e.preventDefault();
        Game.erase();
        return;
      }
      if (eventToken && eventToken === kb.undo) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (eventToken && !e.repeat && eventToken === kb.notes) {
        e.preventDefault();
        Game.toggleNotes();
        return;
      }
      if (eventToken && !e.repeat && eventToken === kb.autoNotes) {
        e.preventDefault();
        handleToggleAutoNotes();
        return;
      }
      if (eventToken && !e.repeat && eventToken === kb.fastFill) {
        e.preventDefault();
        Game.toggleFastFill();
        return;
      }
      if (eventToken && !e.repeat && eventToken === kb.hint) {
        e.preventDefault();
        if ((state.hints || 0) > 0) {
          Game.useHint();
        } else {
          showBuyHintModal();
        }
        return;
      }

      // Dynamic 4-way navigation (strictly preserves selectedCell guard; never auto-focuses (4, 4))
      if (eventToken && state.selectedCell) {
        let dr = 0;
        let dc = 0;
        if (eventToken === kb.moveUp) dr = -1;
        else if (eventToken === kb.moveDown) dr = 1;
        else if (eventToken === kb.moveLeft) dc = -1;
        else if (eventToken === kb.moveRight) dc = 1;

        if (dr !== 0 || dc !== 0) {
          e.preventDefault();
          const row = Math.max(0, Math.min(8, state.selectedCell.row + dr));
          const col = Math.max(0, Math.min(8, state.selectedCell.col + dc));
          if (state.fastFillMode) {
            Game.moveSelection(row, col);
          } else {
            Game.selectCell(row, col);
          }
        }
      }
    });

    // Initialize sub-modules
    if (typeof Sound !== 'undefined' && Sound.init) Sound.init();
    _syncMobileAudioSettingsUI();
    Tutorial.bindEvents();
    Profile.bindEvents();
    Variants.init();
    _initDailyChallenge();

    // Sync A4 Print View metadata & paused board clues on Ctrl+P or button click
    window.addEventListener('beforeprint', _populatePrintView);
    window.addEventListener('afterprint', _restoreAfterPrint);
    if (typeof window.matchMedia === 'function') {
      const printMql = window.matchMedia('print');
      const onPrintMqlChange = (mql) => {
        if (mql.matches) _populatePrintView();
        else _restoreAfterPrint();
      };
      if (typeof printMql.addEventListener === 'function') {
        printMql.addEventListener('change', onPrintMqlChange);
      } else if (typeof printMql.addListener === 'function') {
        printMql.addListener(onPrintMqlChange);
      }
    }

    // Reset via URL query param ?reset=1
    if (typeof window !== 'undefined' && window.location && window.location.search && window.location.search.includes('reset=1')) {
      Storage.resetAllData();
      if (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) {
        Zodiac.applyTheme();
      }
      try { window.history.replaceState({}, document.title, window.location.pathname); } catch (_) {}
    }

    // Always show Splash screen on load; pre-populate lobby actions in background
    _updateHomeActions();
  }

  function refreshZodiacUI() {
    if (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) {
      Zodiac.applyTheme();
    }
    if (typeof Profile !== 'undefined') {
      if (Profile.render) Profile.render();
      const achModal = document.getElementById('modal-achievements');
      if (achModal && !achModal.classList.contains('hidden') && Profile.renderAchievementsModal) {
        Profile.renderAchievementsModal();
      }
      const zodiacModal = document.getElementById('modal-zodiac');
      if (zodiacModal && !zodiacModal.classList.contains('hidden') && Profile.renderZodiacPicker) {
        Profile.renderZodiacPicker();
      }
    }
    _renderHomeWhisper();
  }

  function onZodiacStreakReset(res) {
    if (res && res.reset) {
      _renderHomeWhisper();
    }
  }

  return {
    init,
    showScreen,
    showTab,
    showToast,
    toast: showToast,
    handleUndo,
    handleToggleAutoNotes,
    confirm,
    showInfoModal,
    goToLobby: _goToLobby,
    startTutorialMatch: _startTutorialMatch,
    showReviveModal,
    showBuyHintModal,
    closeBuyHintModal,
    resumeGame,
    onLanguageChange,
    printBoard,
    renderDailyTrophy: _renderDailyTrophy,
    refreshZodiacUI,
    onZodiacStreakReset,
    showZodiacUnlockModal,
    showAchievementPopup
  };
})();

// ---- Bootstrap with reliable DOM-ready check ----
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => App.init());
} else {
  App.init();
}

