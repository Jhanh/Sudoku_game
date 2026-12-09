/* =========================================================
   tutorial.js - Static 3-step Sudoku player tutorial
   3 visual static steps: Basic Rules (Row/Col/Box), Lightning Mode, Auto Notes
   ========================================================= */
const Tutorial = (() => {
  let currentStep = 0;
  const totalSteps = 3;

  function _t(key, fallback, params) {
    if (typeof I18n !== 'undefined' && typeof I18n.t === 'function') {
      const val = I18n.t(key, params || {});
      return (val === key && fallback !== undefined) ? fallback : val;
    }
    return fallback !== undefined ? fallback : key;
  }

  function _icon(name, size, className = '') {
    if (typeof Icons !== 'undefined' && typeof Icons.get === 'function') {
      return Icons.get(name, className ? { size, className } : { size });
    }
    return '';
  }

  function getSteps() {
    return [
      {
        title: _t('tut_step1_title', '1. Quy tắc cơ bản (hàng, cột & khối 3×3)'),
        desc: _t('tut_step1_desc', 'Mỗi <strong>hàng ngang</strong>, <strong>cột dọc</strong> và mỗi <strong>khối 3×3</strong> đều phải chứa đủ các chữ số từ 1 đến 9 mà <strong>không được trùng lặp</strong>.'),
        buildDemo: buildStep1
      },
      {
        title: _t('tut_step2_title', '2. Chế độ Tia chớp (Lightning)'),
        desc: _t('tut_step2_desc', 'Phím tắt <code>F</code>. Chọn 1 số để khóa, rồi nhấn liên tiếp vào các ô trống để điền nhanh.'),
        buildDemo: buildStep2
      },
      {
        title: _t('tut_step3_title', '3. Bút chì nhanh (Auto Notes)'),
        desc: _t('tut_step3_desc', 'Phím tắt <code>A</code>. Tự điền toàn bộ số khả dĩ vào các ô trống. Nhấn lại bất kỳ lúc nào để tắt và xóa ghi chú.'),
        buildDemo: buildStep3
      }
    ];
  }

  function show() {
    currentStep = 0;
    _render();
    const modal = document.getElementById('modal-tutorial');
    if (modal) modal.classList.remove('hidden');
  }

  function hide() {
    const modal = document.getElementById('modal-tutorial');
    if (modal) modal.classList.add('hidden');
  }

  function _render() {
    const carousel = document.getElementById('tutorial-carousel');
    if (!carousel) return;
    carousel.innerHTML = '';

    const step = getSteps()[currentStep];
    if (!step) return;

    const container = document.createElement('div');
    container.className = 'tutorial-step active';

    const demoDiv = document.createElement('div');
    demoDiv.className = 'tut-demo';
    step.buildDemo(demoDiv);

    const h3 = document.createElement('h3');
    h3.textContent = step.title;

    const p = document.createElement('p');
    p.innerHTML = step.desc;

    container.appendChild(demoDiv);
    container.appendChild(h3);
    container.appendChild(p);
    carousel.appendChild(container);

    // Dots (3 dots with click support)
    const dotsDiv = document.getElementById('tutorial-dots');
    if (dotsDiv) {
      dotsDiv.innerHTML = '';
      for (let i = 0; i < totalSteps; i++) {
        const dot = document.createElement('span');
        dot.className = 'dot' + (i === currentStep ? ' active' : '');
        const dotLabel = _t('tut_dot_title', `Trang ${i + 1}`, { n: i + 1 });
        dot.title = dotLabel;
        dot.setAttribute('aria-label', dotLabel);
        dot.addEventListener('click', () => {
          currentStep = i;
          _render();
        });
        dotsDiv.appendChild(dot);
      }
    }

    // Buttons
    const prevBtn = document.getElementById('btn-tut-prev');
    if (prevBtn) prevBtn.disabled = currentStep === 0;
    const nextBtn = document.getElementById('btn-tut-next');
    if (nextBtn) {
      const finishText = _t('tut_btn_start_play', 'Bắt đầu chơi!');
      const nextText = _t('btn_next', 'Tiếp theo');
      nextBtn.textContent = currentStep === totalSteps - 1 ? finishText : nextText;
    }
  }

  function next() {
    if (currentStep < totalSteps - 1) {
      currentStep++;
      _render();
    } else {
      hide();
    }
  }

  function prev() {
    if (currentStep > 0) {
      currentStep--;
      _render();
    }
  }

  /* ============ STEP 1: Basic Rules (Row, Column & 3x3 Box) ============ */
  function buildStep1(container) {
    const label = document.createElement('div');
    label.className = 'tut-label tut-label-row';
    const playSvg = _icon('play', 12, 'tut-play-icon');
    const labelHtml = _t(
      'tut_s1_label',
      '<strong>Hàng ngang</strong>, <strong>cột dọc</strong> &amp; <strong>khối 3×3</strong> giao nhau:'
    );
    label.innerHTML = `<span class="tut-label-icon" aria-hidden="true">${playSvg}</span><span>${labelHtml}</span>`;
    container.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'tut-mini-board';

    const targetRow = 3;
    const targetCol = 4;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'tut-cell tut-mini-cell';

        if (c === 2 || c === 5) cell.classList.add('is-box-right');
        else if (c === 8) cell.classList.add('is-last-col');

        if (r === 2 || r === 5) cell.classList.add('is-box-bottom');
        else if (r === 8) cell.classList.add('is-last-row');

        const inRow = r === targetRow;
        const inCol = c === targetCol;
        const inBox = (r >= 3 && r <= 5) && (c >= 3 && c <= 5);
        const isCenter = inRow && inCol;

        if (isCenter) {
          cell.textContent = '5';
          cell.classList.add('is-center');
        } else if (inBox) {
          cell.classList.add('is-box');
          if (r === 3 && c === 3) cell.textContent = '1';
          if (r === 3 && c === 5) cell.textContent = '3';
          if (r === 4 && c === 4) cell.textContent = '4';
          if (r === 5 && c === 3) cell.textContent = '7';
          if (r === 5 && c === 5) cell.textContent = '9';
        } else if (inRow) {
          cell.classList.add('is-row');
          if (c === 0) cell.textContent = '2';
          if (c === 1) cell.textContent = '6';
          if (c === 6) cell.textContent = '8';
          if (c === 7) cell.textContent = '9';
        } else if (inCol) {
          cell.classList.add('is-col');
          if (r === 1) cell.textContent = '2';
          if (r === 7) cell.textContent = '8';
          if (r === 8) cell.textContent = '1';
        } else {
          cell.classList.add('is-other');
          if (r === 0 && c === 0) cell.textContent = '1';
          if (r === 0 && c === 8) cell.textContent = '9';
          if (r === 1 && c === 2) cell.textContent = '7';
          if (r === 2 && c === 7) cell.textContent = '4';
          if (r === 4 && c === 0) cell.textContent = '4';
          if (r === 5 && c === 8) cell.textContent = '3';
          if (r === 6 && c === 1) cell.textContent = '3';
          if (r === 7 && c === 6) cell.textContent = '7';
          if (r === 8 && c === 0) cell.textContent = '7';
          if (r === 8 && c === 8) cell.textContent = '6';
        }

        grid.appendChild(cell);
      }
    }

    container.appendChild(grid);

    const legend = document.createElement('div');
    legend.className = 'tut-legend';
    legend.innerHTML = `
      <span class="tut-legend-item"><span class="tut-swatch swatch-row" aria-hidden="true"></span><span>${_t('tut_s1_row', 'Hàng ngang')}</span></span>
      <span class="tut-legend-item"><span class="tut-swatch swatch-col" aria-hidden="true"></span><span>${_t('tut_s1_col', 'Cột dọc')}</span></span>
      <span class="tut-legend-item"><span class="tut-swatch swatch-box" aria-hidden="true"></span><span>${_t('tut_s1_box', 'Khối 3×3')}</span></span>
      <span class="tut-legend-item"><span class="tut-swatch swatch-center" aria-hidden="true"></span><span>${_t('tut_s1_center', 'Giao điểm')}</span></span>
    `;
    container.appendChild(legend);
  }

  /* ============ STEP 2: Lightning Mode (Fast-Fill) ============ */
  function buildStep2(container) {
    const zapLg = _icon('zap', 22);
    const zapSm = _icon('zap', 15);
    const arrowSvg = _icon('circle-arrow-right', 18);

    const card = document.createElement('div');
    card.className = 'tut-card';
    card.innerHTML = `
      <div class="tut-flow">
        <div class="tut-flow-step">
          <div class="tut-tool-tile is-lightning">
            <span class="tut-tool-tile-icon" aria-hidden="true">${zapLg}</span>
            <span class="tut-tool-tile-label">${_t('tut_s2_tool_label', 'Tia chớp')}</span>
            <span class="tut-tool-tile-badge">ON</span>
          </div>
          <span class="tut-flow-caption">${_t('tut_s2_step1', '1. Bật Tia chớp')}</span>
        </div>

        <span class="tut-flow-arrow" aria-hidden="true">${arrowSvg}</span>

        <div class="tut-flow-step">
          <div class="tut-num-tile">
            <span class="tut-num-digit">5</span>
            <span class="tut-num-rem">${_t('tut_s2_remaining', 'còn 4')}</span>
          </div>
          <span class="tut-flow-caption">${_t('tut_s2_step2', '2. Chọn số 5')}</span>
        </div>

        <span class="tut-flow-arrow" aria-hidden="true">${arrowSvg}</span>

        <div class="tut-flow-step">
          <div class="tut-fill-pair">
            <div class="tut-fill-cell">5</div>
            <div class="tut-fill-cell">5</div>
          </div>
          <span class="tut-flow-caption">${_t('tut_s2_step3', '3. Nhấp điền liên tục')}</span>
        </div>
      </div>

      <div class="tut-callout is-success">
        <span class="tut-callout-icon" aria-hidden="true">${zapSm}</span>
        <span class="tut-callout-text">${_t('tut_s2_tip', '<strong>Tối ưu tốc độ:</strong> Giúp bạn điền nhanh toàn bộ vị trí của 1 con số trên khắp bàn cờ chỉ với một lần chọn phím, tiết kiệm tối đa thời gian thao tác.')}</span>
      </div>
    `;
    container.appendChild(card);
  }

  /* ============ STEP 3: Fast Notes (Auto Candidates) ============ */
  function buildStep3(container) {
    const pencilLg = _icon('pencil-sparkles', 22);
    const pencilSm = _icon('pencil-sparkles', 15);
    const arrowSvg = _icon('circle-arrow-right', 18);

    const card = document.createElement('div');
    card.className = 'tut-card';
    card.innerHTML = `
      <div class="tut-flow is-wide">
        <div class="tut-flow-step">
          <div class="tut-tool-tile is-notes">
            <span class="tut-tool-tile-icon" aria-hidden="true">${pencilLg}</span>
            <span class="tut-tool-tile-label">${_t('tut_s3_tool_label', 'Bút chì')}</span>
            <span class="tut-tool-tile-badge">ON</span>
          </div>
          <span class="tut-flow-caption">${_t('tut_s3_step1', 'Bật Bút chì nhanh')}</span>
        </div>

        <span class="tut-flow-arrow" aria-hidden="true">${arrowSvg}</span>

        <div class="tut-flow-step">
          <div class="tut-notes-preview">
            <span>1</span><span class="is-empty">2</span><span>3</span>
            <span class="is-empty">4</span><span>5</span><span class="is-empty">6</span>
            <span>7</span><span class="is-empty">8</span><span>9</span>
          </div>
          <span class="tut-flow-caption">${_t('tut_s3_step2', 'Tự động điền ứng viên')}</span>
        </div>
      </div>

      <div class="tut-callout is-info">
        <span class="tut-callout-icon" aria-hidden="true">${pencilSm}</span>
        <span class="tut-callout-text">${_t('tut_s3_tip', '<strong>Hỗ trợ suy luận:</strong> Tự động ghi chú các con số tiềm năng vào tất cả ô trống, giúp bạn phát hiện ngay các ô chỉ còn 1 ứng viên duy nhất.')}</span>
      </div>

      <div class="tut-footnote">
        ${_t('tut_s3_footnote', 'Bấm lại nút (hoặc phím tắt <kbd class="tut-kbd">A</kbd>) để tắt và xóa sạch ghi chú bất cứ khi nào bạn muốn bàn cờ thoáng đãng.')}
      </div>
    `;
    container.appendChild(card);
  }

  /* ---- bind events ---- */
  function bindEvents() {
    const nextBtn = document.getElementById('btn-tut-next');
    const prevBtn = document.getElementById('btn-tut-prev');
    if (nextBtn) nextBtn.addEventListener('click', next);
    if (prevBtn) prevBtn.addEventListener('click', prev);
  }

  function updateLanguage() {
    const modal = document.getElementById('modal-tutorial');
    if (modal && !modal.classList.contains('hidden')) {
      _render();
    }
  }

  return {
    show,
    hide,
    bindEvents,
    updateLanguage
  };
})();
