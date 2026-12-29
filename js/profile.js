/* =========================================================
   profile.js - Profile header, stats charts, stat cards & rank
   ========================================================= */
const Profile = (() => {

  const VALID_DIFFS = ['easy', 'medium', 'hard', 'expert', 'legend'];
  let currentDiff = 'easy';
  let selectedAchSlotId = 'total_wins';

  function render() {
    _renderProfile();
    _renderRank();
    _renderAchievementsCard();
    _renderStats(currentDiff);
    if (typeof Sound !== 'undefined' && Sound.updateUI) Sound.updateUI();
  }

  function _escapeAttr(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function _renderAchievementsCard() {
    if (typeof Achievements === 'undefined' || typeof Achievements.getSnapshot !== 'function') return;
    const lang = typeof I18n !== 'undefined' ? I18n.getLanguage() : 'vi';
    const loc = lang === 'en' ? 'en-US' : 'vi-VN';
    const snap = Achievements.getSnapshot(lang);
    if (!snap) return;

    const countEl = document.getElementById('profile-ach-count');
    if (countEl) countEl.textContent = `${snap.unlockedCount || 0}/${snap.totalMilestones || 59}`;

    const bonusEl = document.getElementById('profile-ach-bonus');
    if (bonusEl) {
      const ptsStr = Math.max(0, Number(snap.bonusScore) || 0).toLocaleString(loc);
      bonusEl.textContent = typeof I18n !== 'undefined'
        ? I18n.t('profile_ach_bonus', { pts: ptsStr })
        : `+${ptsStr}đ Hồ sơ`;
    }

    const barFillEl = document.getElementById('profile-ach-bar-fill');
    if (barFillEl) {
      const total = snap.totalMilestones || 59;
      const pct = total > 0 ? Math.min(100, Math.round(((snap.unlockedCount || 0) / total) * 100)) : 0;
      barFillEl.style.width = `${pct}%`;
    }

    const showcaseEl = document.getElementById('profile-ach-showcase');
    if (!showcaseEl) return;
    const showcase = Array.isArray(snap.showcase) ? snap.showcase.slice(0, 5) : [];
    const lockIcon = (typeof Icons !== 'undefined' && Icons.get) ? Icons.get('lock', { size: 13 }) : '';
    const emptyParts = [];

    for (let i = 0; i < 5; i++) {
      const slot = showcase[i];
      if (slot && slot.tierMeta) {
        const tierKey = slot.tierMeta.key || 'locked';
        const tierColor = slot.tierMeta.color || '#94A3B8';
        const iconHtml = (typeof Icons !== 'undefined' && Icons.get)
          ? Icons.get(slot.icon, { size: 17 })
          : '';
        const title = _escapeAttr(slot.groupName || slot.id);
        emptyParts.push(
          `<span class="ach-showcase-badge tier-${tierKey}" style="--tier-color: ${tierColor};" title="${title}">${iconHtml}</span>`
        );
      } else {
        emptyParts.push(
          `<span class="ach-showcase-badge tier-locked">${lockIcon}</span>`
        );
      }
    }
    showcaseEl.innerHTML = emptyParts.join('');
  }

  function renderAchievementsModal(slotId) {
    if (typeof Achievements === 'undefined' || typeof Achievements.getSnapshot !== 'function') return;
    const lang = typeof I18n !== 'undefined' ? I18n.getLanguage() : 'vi';
    const loc = lang === 'en' ? 'en-US' : 'vi-VN';
    const snap = Achievements.getSnapshot(lang);
    if (!snap) return;

    if (slotId) {
      selectedAchSlotId = slotId;
    }
    const slots = Array.isArray(snap.slots) ? snap.slots : [];
    if (!slots.some(s => s.id === selectedAchSlotId) && slots.length > 0) {
      selectedAchSlotId = slots[0].id;
    }

    const countEl = document.getElementById('ach-modal-count');
    if (countEl) countEl.textContent = `${snap.unlockedCount || 0}/${snap.totalMilestones || 59}`;

    const bonusEl = document.getElementById('ach-modal-bonus');
    if (bonusEl) {
      const ptsStr = Math.max(0, Number(snap.bonusScore) || 0).toLocaleString(loc);
      bonusEl.textContent = typeof I18n !== 'undefined'
        ? I18n.t('profile_ach_bonus', { pts: ptsStr })
        : `+${ptsStr}đ Hồ sơ`;
    }

    const gridEl = document.getElementById('ach-modal-grid');
    if (gridEl) {
      gridEl.innerHTML = '';
      const checkSvg = (typeof Icons !== 'undefined' && Icons.get) ? Icons.get('check', { size: 11 }) : '';

      slots.forEach(slot => {
        const tierKey = (slot.tierMeta && slot.tierMeta.key) ? slot.tierMeta.key : 'locked';
        const tierColor = (slot.tierMeta && slot.tierMeta.color) ? slot.tierMeta.color : '#94A3B8';
        const isSelected = slot.id === selectedAchSlotId;
        const isCompleted = Boolean(slot.isCompleted);

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `ach-slot-tile tier-${tierKey}`
          + (isSelected ? ' is-selected' : '')
          + (isCompleted ? ' is-completed' : '');
        tile.dataset.slotId = slot.id;
        tile.style.setProperty('--tier-color', tierColor);
        tile.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

        const iconHtml = (typeof Icons !== 'undefined' && Icons.get)
          ? Icons.get(slot.icon, { size: 22 })
          : '';
        const badgeContent = isCompleted
          ? `${checkSvg}<span>${slot.unlockedCount}/${slot.totalCount}</span>`
          : `${slot.unlockedCount}/${slot.totalCount}`;

        tile.innerHTML = `
          <span class="ach-slot-icon" aria-hidden="true">${iconHtml}</span>
          <span class="ach-slot-name">${_escapeAttr(slot.groupName || slot.id)}</span>
          <span class="ach-slot-counter">${badgeContent}</span>
        `;

        tile.addEventListener('click', () => {
          if (selectedAchSlotId === slot.id) return;
          selectedAchSlotId = slot.id;
          if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
          renderAchievementsModal(slot.id);
        });

        gridEl.appendChild(tile);
      });
    }

    const detailEl = document.getElementById('ach-detail-panel');
    if (!detailEl) return;
    const detail = (typeof Achievements.getSlotDetail === 'function')
      ? Achievements.getSlotDetail(selectedAchSlotId, lang)
      : slots.find(s => s.id === selectedAchSlotId);
    if (!detail) {
      detailEl.innerHTML = '';
      return;
    }

    const dTierKey = (detail.tierMeta && detail.tierMeta.key) ? detail.tierMeta.key : 'locked';
    const dTierColor = (detail.tierMeta && detail.tierMeta.color) ? detail.tierMeta.color : '#94A3B8';
    const dIcon = (typeof Icons !== 'undefined' && Icons.get) ? Icons.get(detail.icon, { size: 24 }) : '';
    const tierLabel = typeof I18n !== 'undefined' ? I18n.t('ach_tier_' + dTierKey) : dTierKey;
    const ptsSuffix = typeof I18n !== 'undefined' ? I18n.t('ach_pts_suffix') : 'đ';
    const groupBonusLabel = typeof I18n !== 'undefined' ? I18n.t('ach_group_bonus') : 'Thưởng nhóm:';
    const doneText = typeof I18n !== 'undefined' ? I18n.t('ach_progress_done') : 'Đã hoàn thành';
    const checkIcon = (typeof Icons !== 'undefined' && Icons.get) ? Icons.get('check', { size: 14 }) : '';
    const lockIcon = (typeof Icons !== 'undefined' && Icons.get) ? Icons.get('lock', { size: 13 }) : '';

    const earnedStr = Math.max(0, Number(detail.earnedBonus) || 0).toLocaleString(loc);
    const maxStr = Math.max(0, Number(detail.maxBonus) || 0).toLocaleString(loc);

    const milestones = Array.isArray(detail.milestones) ? detail.milestones : [];
    const itemsHtml = milestones.map(m => {
      const mTierKey = (m.tierMeta && m.tierMeta.key) ? m.tierMeta.key : (m.unlocked ? dTierKey : 'locked');
      const mTierColor = (m.tierMeta && m.tierMeta.color) ? m.tierMeta.color : (m.unlocked ? dTierColor : '#94A3B8');
      const rewardStr = Math.max(0, Number(m.reward) || 0).toLocaleString(loc);
      const progressText = m.unlocked ? doneText : (m.progressLabel || `${m.current || 0}/${m.target || 1}`);
      const statusIcon = m.unlocked ? checkIcon : lockIcon;

      return `
        <div class="ach-milestone-item tier-${mTierKey}${m.unlocked ? ' is-unlocked' : ' is-locked'}" style="--tier-color: ${mTierColor};">
          <span class="ach-milestone-status" aria-hidden="true">${statusIcon}</span>
          <div class="ach-milestone-info">
            <div class="ach-milestone-top">
              <span class="ach-milestone-name">${_escapeAttr(m.name || m.id)}</span>
              <span class="ach-milestone-reward">+${rewardStr}${ptsSuffix}</span>
            </div>
            <div class="ach-milestone-desc">${_escapeAttr(m.desc || '')}</div>
            <div class="ach-milestone-progress">${_escapeAttr(progressText)}</div>
          </div>
        </div>
      `;
    }).join('');

    detailEl.innerHTML = `
      <div class="ach-detail-header">
        <span class="ach-detail-badge tier-${dTierKey}" style="--tier-color: ${dTierColor};" aria-hidden="true">${dIcon}</span>
        <div class="ach-detail-heading">
          <h3 class="ach-detail-title">${_escapeAttr(detail.groupName || detail.id)}</h3>
          <div class="ach-detail-meta">
            <span class="ach-detail-tier-pill tier-${dTierKey}" style="--tier-color: ${dTierColor};">${_escapeAttr(tierLabel)}</span>
            <span class="ach-detail-bonus">${_escapeAttr(groupBonusLabel)} <strong>+${earnedStr} / ${maxStr}${ptsSuffix}</strong></span>
          </div>
        </div>
      </div>
      <div class="ach-milestone-list">${itemsHtml}</div>
    `;
  }

  function openAchievementsModal(slotId) {
    if (typeof Achievements === 'undefined' || typeof Achievements.getSnapshot !== 'function') return;
    renderAchievementsModal(slotId || selectedAchSlotId);
    const modal = document.getElementById('modal-achievements');
    if (modal) modal.classList.remove('hidden');
  }

  function _getZodiacDisplayName(activeId) {
    if (typeof Zodiac === 'undefined' || !activeId || activeId === 'default') {
      return typeof I18n !== 'undefined' ? I18n.t('zodiac_default_short') : 'Mặc định';
    }
    const z = Zodiac.getById ? Zodiac.getById(activeId) : null;
    const key = (z && z.nameKey) ? z.nameKey : ('zodiac_' + activeId);
    return typeof I18n !== 'undefined' ? I18n.t(key) : activeId;
  }

  function _renderProfile() {
    const p = Storage.getProfile();
    const defaultName = typeof I18n !== 'undefined' ? I18n.t('profile_default_name') : 'Kỳ thủ Sudoku';
    const profileNameEl = document.getElementById('profile-name');
    if (profileNameEl) profileNameEl.textContent = p.name || defaultName;

    const timeLabel = typeof I18n !== 'undefined' ? I18n.t('profile_total_time') : 'Tổng thời gian: ';
    const totalTimeEl = document.getElementById('total-play-time');
    if (totalTimeEl) totalTimeEl.textContent = timeLabel + _formatHMS(p.totalPlayTime || 0);

    // 12-Zodiac profile visuals and global theme sync
    const activeId = (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) ? Zodiac.applyTheme() : 'default';

    const constellationBgEl = document.getElementById('profile-constellation-bg');
    if (constellationBgEl && typeof Zodiac !== 'undefined' && Zodiac.renderConstellationSVG) {
      constellationBgEl.innerHTML = Zodiac.renderConstellationSVG(activeId);
    }

    const avatarContentEl = document.getElementById('profile-avatar-content');
    if (avatarContentEl && typeof Zodiac !== 'undefined' && Zodiac.renderAvatarSVG) {
      avatarContentEl.innerHTML = Zodiac.renderAvatarSVG(activeId, 32);
    }

    const zObj = (typeof Zodiac !== 'undefined' && Zodiac.getById) ? Zodiac.getById(activeId) : null;
    const signName = _getZodiacDisplayName(activeId);
    const pillText = (activeId !== 'default' && zObj && zObj.dates)
      ? `${signName} • ${zObj.dates}`
      : signName;

    const pillLabelEl = document.getElementById('profile-zodiac-label');
    if (pillLabelEl) pillLabelEl.textContent = pillText;

    const settingsChipEl = document.getElementById('settings-zodiac-current');
    if (settingsChipEl) settingsChipEl.textContent = signName;

    const hasAny = (typeof Zodiac !== 'undefined' && Zodiac.hasAnyUnlocked) ? Zodiac.hasAnyUnlocked() : true;

    const pickerBtn = document.getElementById('btn-zodiac-picker');
    if (pickerBtn) pickerBtn.classList.toggle('hidden', !hasAny);

    if (zodiacPillElRef()) zodiacPillElRef().classList.toggle('hidden', !hasAny);

    const settingsRowZodiac = document.getElementById('settings-row-zodiac');
    if (settingsRowZodiac) settingsRowZodiac.classList.toggle('hidden', !hasAny);

    const avatarBtn = document.getElementById('profile-avatar-btn');
    if (avatarBtn) {
      avatarBtn.classList.toggle('zodiac-locked-avatar', !hasAny);
      if (!hasAny) {
        avatarBtn.setAttribute('aria-disabled', 'true');
        avatarBtn.setAttribute('tabindex', '-1');
        avatarBtn.removeAttribute('title');
        avatarBtn.removeAttribute('aria-label');
      } else {
        avatarBtn.removeAttribute('aria-disabled');
        avatarBtn.removeAttribute('tabindex');
        const zodiacTitle = typeof I18n !== 'undefined' ? I18n.t('profile_btn_zodiac') : 'Chủ đề cung hoàng đạo';
        avatarBtn.setAttribute('title', zodiacTitle);
        avatarBtn.setAttribute('aria-label', zodiacTitle);
      }
    }
  }

  function zodiacPillElRef() {
    return document.getElementById('profile-zodiac-pill');
  }

  function renderZodiacPicker() {
    if (typeof Zodiac === 'undefined') return;
    const isAuto = (typeof Storage !== 'undefined' && Storage.isZodiacAuto) ? Storage.isZodiacAuto() : false;
    const activeId = Zodiac.getActiveId ? Zodiac.getActiveId() : 'default';

    const autoToggle = document.getElementById('toggle-zodiac-auto');
    if (autoToggle) autoToggle.checked = Boolean(isAuto);

    const defaultBtn = document.getElementById('btn-zodiac-default');
    if (defaultBtn) {
      const isDefaultActive = activeId === 'default' && !isAuto;
      defaultBtn.classList.toggle('active', isDefaultActive);
      defaultBtn.setAttribute('aria-pressed', isDefaultActive ? 'true' : 'false');
    }

    const grid = document.getElementById('zodiac-picker-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const signs = Zodiac.getAll ? Zodiac.getAll() : [];
    const unlockedCount = Zodiac.getUnlockedCount ? Zodiac.getUnlockedCount() : signs.length;
    const unlockedBadgeEl = document.getElementById('zodiac-unlocked-badge');
    if (unlockedBadgeEl) {
      unlockedBadgeEl.textContent = typeof I18n !== 'undefined'
        ? I18n.t('zodiac_unlocked_count', { count: unlockedCount })
        : `Đã mở khóa ${unlockedCount}/12`;
    }

    const checkIconHtml = (typeof Icons !== 'undefined' && Icons.get)
      ? Icons.get('check', { size: 12 })
      : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
    const lockIconHtml = ((typeof Icons !== 'undefined' && Icons.get) ? Icons.get('lock', { size: 20 }) : '')
      || '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

    const lockedName = typeof I18n !== 'undefined' ? I18n.t('zodiac_locked_name') : '???';
    const lockedHint = typeof I18n !== 'undefined' ? I18n.t('zodiac_locked_hint') : 'Bí ẩn chưa thức tỉnh';

    signs.forEach((z) => {
      const unlocked = Zodiac.isUnlocked ? Zodiac.isUnlocked(z.id) : true;

      if (!unlocked) {
        const lockedCard = document.createElement('button');
        lockedCard.type = 'button';
        lockedCard.className = 'zodiac-card zodiac-card-locked';
        lockedCard.disabled = true;
        lockedCard.setAttribute('aria-disabled', 'true');
        lockedCard.innerHTML = `
          <div class="zodiac-card-banner">
            <div class="zodiac-card-lock-badge" aria-hidden="true">${lockIconHtml}</div>
          </div>
          <div class="zodiac-card-body">
            <span class="zodiac-card-name">${lockedName}</span>
            <span class="zodiac-card-hint">${lockedHint}</span>
          </div>
        `;
        grid.appendChild(lockedCard);
        return;
      }

      const isActive = activeId === z.id;
      const nameKey = z.nameKey || ('zodiac_' + z.id);
      const signName = typeof I18n !== 'undefined' ? I18n.t(nameKey) : z.id;
      const elKey = z.elementKey || ('zodiac_el_' + z.element);
      const elementLabel = typeof I18n !== 'undefined' ? I18n.t(elKey) : (z.element || '');
      const constellationSvg = Zodiac.renderConstellationSVG ? Zodiac.renderConstellationSVG(z.id) : '';
      const avatarSvg = Zodiac.renderAvatarSVG ? Zodiac.renderAvatarSVG(z.id, 22) : '';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'zodiac-card' + (isActive ? ' active' : '');
      card.dataset.zodiacId = z.id;
      card.setAttribute('aria-pressed', isActive ? 'true' : 'false');

      card.innerHTML = `
        <div class="zodiac-card-banner" style="background: ${z.cardGrad || ''};">
          <div class="zodiac-card-constellation" aria-hidden="true">${constellationSvg}</div>
          <div class="zodiac-card-avatar" style="color: ${z.accent || '#3B82F6'};">${avatarSvg}</div>
          ${isActive ? `<span class="zodiac-check-badge" aria-hidden="true">${checkIconHtml}</span>` : ''}
        </div>
        <div class="zodiac-card-body">
          <span class="zodiac-card-name">${signName}</span>
          <span class="zodiac-card-dates">${z.dates || ''}</span>
          <span class="zodiac-card-element zodiac-el-${z.element || ''}">${elementLabel}</span>
        </div>
      `;

      card.addEventListener('click', () => {
        if (typeof Storage !== 'undefined') {
          if (Storage.setZodiacAuto) Storage.setZodiacAuto(false);
          if (Storage.setZodiac) Storage.setZodiac(z.id);
        }
        if (Zodiac.applyTheme) Zodiac.applyTheme(z.id);
        _renderProfile();
        renderZodiacPicker();
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        if (typeof App !== 'undefined' && App.showToast) {
          const msg = typeof I18n !== 'undefined'
            ? I18n.t('toast_zodiac_changed', { name: signName })
            : `Đã áp dụng chủ đề: ${signName}`;
          App.showToast(msg);
        }
      });

      grid.appendChild(card);
    });
  }

  function openZodiacModal() {
    if (typeof Zodiac !== 'undefined' && Zodiac.hasAnyUnlocked && !Zodiac.hasAnyUnlocked()) return;
    renderZodiacPicker();
    const modal = document.getElementById('modal-zodiac');
    if (modal) modal.classList.remove('hidden');
  }

  const RANKS = [
    { level: 1, key: 'profile_rank_1', icon: 'feather', minScore: 0, nextScore: 5000 },
    { level: 2, key: 'profile_rank_2', icon: 'compass', minScore: 5000, nextScore: 15000 },
    { level: 3, key: 'profile_rank_3', icon: 'shield-half', minScore: 15000, nextScore: 40000 },
    { level: 4, key: 'profile_rank_4', icon: 'eye', minScore: 40000, nextScore: 100000 },
    { level: 5, key: 'profile_rank_5', icon: 'swords', minScore: 100000, nextScore: 250000 },
    { level: 6, key: 'profile_rank_6', icon: 'orbit', minScore: 250000, nextScore: 650000 },
    { level: 7, key: 'profile_rank_7', icon: 'chess-knight', minScore: 650000, nextScore: 1500000 },
    { level: 8, key: 'profile_rank_8', icon: 'laurel-wreath', minScore: 1500000, nextScore: 3000000 },
    { level: 9, key: 'profile_rank_9', icon: 'chess-queen', minScore: 3000000, nextScore: null }
  ];

  function _renderRank() {
    let rawTotal = 0;
    if (typeof Storage !== 'undefined' && typeof Storage.getTotalPermanentScore === 'function') {
      rawTotal = Storage.getTotalPermanentScore();
    } else if (typeof Storage !== 'undefined' && typeof Storage.getStats === 'function') {
      const stats = Storage.getStats();
      rawTotal = VALID_DIFFS.reduce((sum, d) => sum + ((stats[d] && stats[d].totalScore) || 0), 0);
    }
    const totalScore = Math.max(0, Number(rawTotal) || 0);

    let currentRank = RANKS[0];
    for (let i = RANKS.length - 1; i >= 0; i--) {
      if (totalScore >= RANKS[i].minScore) {
        currentRank = RANKS[i];
        break;
      }
    }

    const rankIconEl = document.getElementById('profile-rank-icon');
    const rankNameEl = document.getElementById('profile-rank-name');
    const rankFillEl = document.getElementById('profile-rank-fill');
    const rankExpEl = document.getElementById('profile-rank-exp');
    const rankNextEl = document.getElementById('profile-rank-next');
    const rankCardEl = document.querySelector('.profile-rank-card');

    if (rankIconEl) {
      rankIconEl.innerHTML = typeof Icons !== 'undefined' ? Icons.get(currentRank.icon, { size: 28 }) : currentRank.icon;
    }
    if (rankNameEl) {
      rankNameEl.textContent = typeof I18n !== 'undefined' ? I18n.t(currentRank.key) : 'Nhập môn';
    }

    const lang = typeof I18n !== 'undefined' ? I18n.getLanguage() : 'vi';
    const loc = lang === 'en' ? 'en-US' : 'vi-VN';
    const scoreFormatted = totalScore.toLocaleString(loc);
    const isMax = currentRank.nextScore === null;
    const ptsLabel = typeof I18n !== 'undefined' ? I18n.t('profile_rank_pts') : 'điểm';

    if (isMax) {
      if (rankFillEl) {
        rankFillEl.style.width = '100%';
        rankFillEl.classList.add('rank-max');
      }
      if (rankCardEl) rankCardEl.classList.add('rank-max');
      if (rankExpEl) rankExpEl.textContent = `${scoreFormatted} ${ptsLabel}`;
      if (rankNextEl) {
        rankNextEl.textContent = typeof I18n !== 'undefined' ? I18n.t('profile_rank_max') : 'Đỉnh cao danh vọng • Đạt cấp tối đa';
      }
    } else {
      if (rankCardEl) rankCardEl.classList.remove('rank-max');
      if (rankFillEl) rankFillEl.classList.remove('rank-max');
      const range = currentRank.nextScore - currentRank.minScore;
      const progress = Math.max(0, totalScore - currentRank.minScore);
      const exactPct = range > 0 ? Math.min(100, (progress / range) * 100) : 0;
      const displayPct = range > 0 ? Math.min(100, Math.floor((progress / range) * 100)) : 0;
      if (rankFillEl) rankFillEl.style.width = exactPct.toFixed(2) + '%';

      const nextFormatted = currentRank.nextScore.toLocaleString(loc);
      if (rankExpEl) {
        rankExpEl.textContent = `${scoreFormatted} / ${nextFormatted} ${ptsLabel}`;
      }
      if (rankNextEl) {
        rankNextEl.textContent = `${displayPct}%`;
      }
    }
  }

  function _renderStats(diff) {
    const stats = Storage.getStats();
    const s = stats[diff] || {
      played: 0,
      won: 0,
      perfectWins: 0,
      currentStreak: 0,
      bestStreak: 0,
      bestTime: 0,
      totalWinTime: 0,
      bestScore: 0
    };

    // Donut chart (Tỉ lệ thắng)
    const circumference = 2 * Math.PI * 54; // r=54 (~339.29)
    const winRate = s.played > 0 ? (s.won / s.played) : 0;

    const donutWin = document.getElementById('donut-win');
    const donutPct = document.getElementById('donut-pct');

    if (donutWin) {
      donutWin.style.strokeDashoffset = circumference * (1 - winRate);
    }
    if (donutPct) {
      donutPct.textContent = Math.round(winRate * 100) + '%';
    }

    // Top overview rectangle: Số trận đã thắng & Số trận đã chơi
    const overviewWon = document.getElementById('overview-won');
    const overviewPlayed = document.getElementById('overview-played');
    if (overviewWon) overviewWon.textContent = s.won;
    if (overviewPlayed) overviewPlayed.textContent = s.played;

    const wonIconEl = document.getElementById('overview-won-icon');
    const playedIconEl = document.getElementById('overview-played-icon');
    if (wonIconEl && typeof Icons !== 'undefined') {
      wonIconEl.innerHTML = Icons.get('award', { size: 18 });
    }
    if (playedIconEl && typeof Icons !== 'undefined') {
      playedIconEl.innerHTML = Icons.get('gamepad-2', { size: 18 });
    }

    // Stat cards grouped into 2 distinct visual cards ('Chiến tích thi đấu' and 'Kỷ lục thời gian')
    const avgTime = s.won > 0 ? Math.round(s.totalWinTime / s.won) : 0;
    const grid = document.getElementById('stats-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const lang = typeof I18n !== 'undefined' ? I18n.getLanguage() : 'vi';
    const loc = lang === 'en' ? 'en-US' : 'vi-VN';

    const titleAchievements = typeof I18n !== 'undefined' ? I18n.t('profile_group_achievements') : 'Chiến tích thi đấu';
    const titleTime = typeof I18n !== 'undefined' ? I18n.t('profile_group_time') : 'Kỷ lục thời gian';

    const achievementCards = [
      {
        icon: 'podium',
        label: typeof I18n !== 'undefined' ? I18n.t('stat_best_score') : 'Điểm cao nhất',
        value: s.bestScore ? s.bestScore.toLocaleString(loc) : 0,
        highlight: true
      },
      {
        icon: 'shield-check',
        label: typeof I18n !== 'undefined' ? I18n.t('stat_perfect_wins') : 'Thắng hoàn hảo',
        value: s.perfectWins || 0,
        highlight: true
      },
      {
        icon: 'trending-up',
        label: typeof I18n !== 'undefined' ? I18n.t('stat_current_streak') : 'Chuỗi thắng hiện tại',
        value: s.currentStreak || 0
      },
      {
        icon: 'goal',
        label: typeof I18n !== 'undefined' ? I18n.t('stat_best_streak') : 'Chuỗi thắng tốt nhất',
        value: s.bestStreak || 0,
        highlight: true
      }
    ];

    const timeCards = [
      {
        icon: 'alarm-clock-check',
        label: typeof I18n !== 'undefined' ? I18n.t('stat_best_time') : 'Thời gian nhanh nhất',
        value: s.bestTime > 0 ? (typeof Game !== 'undefined' ? Game.formatTime(s.bestTime) : s.bestTime) : '-'
      },
      {
        icon: 'clock',
        label: typeof I18n !== 'undefined' ? I18n.t('stat_avg_time') : 'Thời gian trung bình',
        value: avgTime > 0 ? (typeof Game !== 'undefined' ? Game.formatTime(avgTime) : avgTime) : '-'
      }
    ];

    // Card 1: Chiến tích thi đấu
    const cardAchievements = document.createElement('div');
    cardAchievements.className = 'stats-group-card';
    const iconTrophy = typeof Icons !== 'undefined' ? Icons.get('medal', { size: 18 }) : '';
    cardAchievements.innerHTML = `
      <div class="stats-group-header">
        <span class="stats-group-icon">${iconTrophy}</span>
        <h3 class="stats-group-title">${titleAchievements}</h3>
      </div>
      <div class="stats-group-grid stats-grid-achievements"></div>
    `;
    const achGrid = cardAchievements.querySelector('.stats-grid-achievements');
    achievementCards.forEach(c => {
      const card = document.createElement('div');
      card.className = 'stat-card' + (c.highlight ? ' highlight' : '');
      const iconHtml = typeof Icons !== 'undefined' ? Icons.get(c.icon, { size: 20 }) : c.icon;
      card.innerHTML = `
        <span class="stat-icon">${iconHtml}</span>
        <span class="stat-value">${c.value}</span>
        <span class="stat-label">${c.label}</span>
      `;
      achGrid.appendChild(card);
    });
    grid.appendChild(cardAchievements);

    // Card 2: Kỷ lục thời gian
    const cardTime = document.createElement('div');
    cardTime.className = 'stats-group-card';
    const iconClock = typeof Icons !== 'undefined' ? Icons.get('hourglass', { size: 18 }) : '';
    cardTime.innerHTML = `
      <div class="stats-group-header">
        <span class="stats-group-icon">${iconClock}</span>
        <h3 class="stats-group-title">${titleTime}</h3>
      </div>
      <div class="stats-group-grid stats-grid-time"></div>
    `;
    const timeGrid = cardTime.querySelector('.stats-grid-time');
    timeCards.forEach(c => {
      const card = document.createElement('div');
      card.className = 'stat-card';
      const iconHtml = typeof Icons !== 'undefined' ? Icons.get(c.icon, { size: 20 }) : c.icon;
      card.innerHTML = `
        <span class="stat-icon">${iconHtml}</span>
        <span class="stat-value">${c.value}</span>
        <span class="stat-label">${c.label}</span>
      `;
      timeGrid.appendChild(card);
    });
    grid.appendChild(cardTime);
  }

  function setDifficulty(diff) {
    currentDiff = VALID_DIFFS.includes(diff) ? diff : 'easy';
    _renderStats(currentDiff);
  }

  function _formatHMS(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return String(h).padStart(2, '0') + ':' +
           String(m).padStart(2, '0') + ':' +
           String(s).padStart(2, '0');
  }

  function bindEvents() {
    document.querySelectorAll('#profile-diff-tabs .diff-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#profile-diff-tabs .diff-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        setDifficulty(tab.dataset.diff);
      });
    });

    // Edit name button
    const editBtn = document.getElementById('btn-edit-name');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        const section = document.getElementById('name-edit-section');
        const input = document.getElementById('name-input');
        if (!section || !input) return;
        const profile = Storage.getProfile();
        input.value = profile.name || '';
        section.classList.remove('hidden');
        input.focus();
      });
    }

    const saveNameBtn = document.getElementById('btn-save-name');
    if (saveNameBtn) {
      saveNameBtn.addEventListener('click', () => {
        const input = document.getElementById('name-input');
        const section = document.getElementById('name-edit-section');
        const nameEl = document.getElementById('profile-name');
        const name = input ? input.value.trim() : '';
        if (name.length > 0) {
          const p = Storage.getProfile();
          p.name = name;
          Storage.saveProfile(p);
          if (nameEl) nameEl.textContent = name;
          if (typeof App !== 'undefined' && App.showToast) {
            App.showToast(typeof I18n !== 'undefined' ? I18n.t('toast_name_saved') : 'Đổi tên thành công!');
          }
        }
        if (section) section.classList.add('hidden');
      });
    }

    const cancelNameBtn = document.getElementById('btn-cancel-name');
    if (cancelNameBtn) {
      cancelNameBtn.addEventListener('click', () => {
        const section = document.getElementById('name-edit-section');
        if (section) section.classList.add('hidden');
      });
    }

    const nameInput = document.getElementById('name-input');
    if (nameInput) {
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const saveBtn = document.getElementById('btn-save-name');
          if (saveBtn) saveBtn.click();
        } else if (e.key === 'Escape') {
          const section = document.getElementById('name-edit-section');
          if (section) section.classList.add('hidden');
        }
      });
    }

    // Achievements card trigger
    const openAchBtn = document.getElementById('btn-open-achievements');
    if (openAchBtn) {
      openAchBtn.addEventListener('click', () => {
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        openAchievementsModal();
      });
    }

    // Zodiac theme picker triggers & modal controls
    const zodiacBtn = document.getElementById('btn-zodiac-picker');
    if (zodiacBtn) {
      zodiacBtn.addEventListener('click', () => {
        if (typeof Zodiac !== 'undefined' && Zodiac.hasAnyUnlocked && !Zodiac.hasAnyUnlocked()) return;
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        openZodiacModal();
      });
    }

    const avatarBtn = document.getElementById('profile-avatar-btn');
    if (avatarBtn) {
      avatarBtn.addEventListener('click', () => {
        if (typeof Zodiac !== 'undefined' && Zodiac.hasAnyUnlocked && !Zodiac.hasAnyUnlocked()) return;
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        openZodiacModal();
      });
    }

    const defaultZodiacBtn = document.getElementById('btn-zodiac-default');
    if (defaultZodiacBtn) {
      defaultZodiacBtn.addEventListener('click', () => {
        if (typeof Storage !== 'undefined') {
          if (Storage.setZodiacAuto) Storage.setZodiacAuto(false);
          if (Storage.setZodiac) Storage.setZodiac('default');
        }
        if (typeof Zodiac !== 'undefined' && Zodiac.applyTheme) {
          Zodiac.applyTheme('default');
        }
        _renderProfile();
        renderZodiacPicker();
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        if (typeof App !== 'undefined' && App.showToast) {
          const defaultLabel = typeof I18n !== 'undefined'
            ? I18n.t('zodiac_default_name')
            : 'Mặc định (Serene Sky)';
          const msg = typeof I18n !== 'undefined'
            ? I18n.t('toast_zodiac_changed', { name: defaultLabel })
            : `Đã áp dụng chủ đề: ${defaultLabel}`;
          App.showToast(msg);
        }
      });
    }

    const autoZodiacToggle = document.getElementById('toggle-zodiac-auto');
    if (autoZodiacToggle) {
      autoZodiacToggle.addEventListener('change', () => {
        const isChecked = autoZodiacToggle.checked;
        if (typeof Storage !== 'undefined' && Storage.setZodiacAuto) {
          Storage.setZodiacAuto(isChecked);
        }
        const monthSignId = (typeof Zodiac !== 'undefined' && Zodiac.getZodiacForDate)
          ? Zodiac.getZodiacForDate()
          : 'default';
        const isPendingLocked = isChecked
          && typeof Zodiac !== 'undefined'
          && Zodiac.isUnlocked
          && !Zodiac.isUnlocked(monthSignId);

        const activeId = (typeof Zodiac !== 'undefined' && Zodiac.applyTheme)
          ? Zodiac.applyTheme()
          : 'default';
        _renderProfile();
        renderZodiacPicker();
        if (typeof Sound !== 'undefined' && Sound.playTap) Sound.playTap();
        if (typeof App !== 'undefined' && App.showToast) {
          if (isPendingLocked) {
            const pendingMsg = typeof I18n !== 'undefined'
              ? I18n.t('toast_zodiac_auto_pending')
              : 'Đã bật tự động: sẽ áp dụng khi bạn mở khóa cung tháng này';
            App.showToast(pendingMsg);
          } else {
            const displayName = _getZodiacDisplayName(activeId);
            const msg = typeof I18n !== 'undefined'
              ? I18n.t('toast_zodiac_changed', { name: displayName })
              : `Đã áp dụng chủ đề: ${displayName}`;
            App.showToast(msg);
          }
        }
      });
    }
  }

  return {
    render,
    bindEvents,
    setDifficulty,
    openZodiacModal,
    renderZodiacPicker,
    openAchievementsModal,
    renderAchievementsModal
  };
})();
