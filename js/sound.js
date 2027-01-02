/* =========================================================
   sound.js - Serene Porcelain Web Audio API sound effects engine
   Zero external audio files, zero latency, 100% synthesized
   11 balanced, warm, ear-friendly procedural SFX + Mobile Speaker
   Boost Profile & Independent Haptic Feedback
   ========================================================= */
const Sound = (() => {
  let ctx = null;
  let masterBus = null;
  let preGain = null;
  let compressor = null;
  let masterGain = null;
  let noiseBuffer = null;
  let isMuted = false;
  let initialized = false;
  let mobileVolume = 'medium';
  let lastAudioProfile = null;

  const MASTER_LEVEL = 0.78;
  const MOBILE_VOLUME_LEVELS = Object.freeze({
    low: 0.78,
    medium: 1.35,
    high: 1.85
  });
  const HAPTIC_PATTERNS = Object.freeze({
    tap: 8,
    note: 6,
    correct: 12,
    error: [20, 35, 20],
    complete: [15, 25, 18],
    win: [20, 40, 20, 40, 35]
  });

  // Musical note frequency constants (Hz)
  const NOTE = {
    C4: 261.63, Eb4: 311.13, E4: 329.63, F4: 349.23,
    G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46,
    G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98
  };

  /* ---------- Mobile Profile, Volume & Haptic Helpers ---------- */
  function isMobileAudioProfile() {
    try {
      return typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        Boolean(window.matchMedia('(hover: none) and (pointer: coarse)').matches);
    } catch (_) {
      return false;
    }
  }

  function _normalizeMobileVolume(level) {
    return (level === 'low' || level === 'medium' || level === 'high') ? level : 'medium';
  }

  function _loadMobileVolumeFromStorage() {
    try {
      if (typeof Storage !== 'undefined' && typeof Storage.getSettings === 'function') {
        const s = Storage.getSettings();
        if (s && typeof s.mobileVolume === 'string') {
          mobileVolume = _normalizeMobileVolume(s.mobileVolume);
          return mobileVolume;
        }
      }
    } catch (_) {}
    mobileVolume = _normalizeMobileVolume(mobileVolume);
    return mobileVolume;
  }

  function _syncAudioProfile(c) {
    if (!c || !masterGain) return;
    try {
      const now = c.currentTime;
      const mobile = isMobileAudioProfile();

      if (compressor) {
        if (mobile) {
          compressor.threshold.setValueAtTime(-10, now);
          compressor.knee.setValueAtTime(12, now);
          compressor.ratio.setValueAtTime(6, now);
          compressor.attack.setValueAtTime(0.003, now);
          compressor.release.setValueAtTime(0.1, now);
        } else {
          compressor.threshold.setValueAtTime(-14, now);
          compressor.knee.setValueAtTime(18, now);
          compressor.ratio.setValueAtTime(4, now);
          compressor.attack.setValueAtTime(0.005, now);
          compressor.release.setValueAtTime(0.12, now);
        }
      }

      if (preGain) {
        const mobileDrive = MOBILE_VOLUME_LEVELS[mobileVolume] || MOBILE_VOLUME_LEVELS.medium;
        preGain.gain.setValueAtTime(mobile ? (isMuted ? 0 : mobileDrive) : 1.0, now);
      }

      masterGain.gain.setValueAtTime(isMuted ? 0 : (mobile ? 1.0 : MASTER_LEVEL), now);
      lastAudioProfile = mobile;
    } catch (_) {}
  }

  function setMobileVolume(level) {
    mobileVolume = _normalizeMobileVolume(level);
    if (ctx) {
      _syncAudioProfile(ctx);
    }
    return mobileVolume;
  }

  function getMobileVolume() {
    return mobileVolume;
  }

  function isHapticSupported() {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  function _isHapticEnabled() {
    try {
      if (typeof Storage !== 'undefined' && typeof Storage.getSettings === 'function') {
        const s = Storage.getSettings();
        if (s && s.hapticEnabled === false) return false;
      }
    } catch (_) {}
    return true;
  }

  function vibrate(kind) {
    if (!isHapticSupported()) return false;
    if (!_isHapticEnabled()) return false;
    if (typeof kind !== 'string' || !Object.prototype.hasOwnProperty.call(HAPTIC_PATTERNS, kind)) {
      return false;
    }
    try {
      navigator.vibrate(HAPTIC_PATTERNS[kind]);
      return true;
    } catch (_) {
      return false;
    }
  }

  /* ---------- AudioContext Initializer & Unlocker ---------- */
  function _getAudioContext() {
    if (typeof window === 'undefined') return null;
    if (ctx && ctx.state === 'closed') {
      ctx = null;
      masterBus = null;
      preGain = null;
      compressor = null;
      masterGain = null;
      noiseBuffer = null;
      lastAudioProfile = null;
    }
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
        masterBus = ctx.createGain();
        masterBus.gain.setValueAtTime(1.0, ctx.currentTime);

        preGain = ctx.createGain();
        preGain.gain.setValueAtTime(1.0, ctx.currentTime);

        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(isMuted ? 0 : MASTER_LEVEL, ctx.currentTime);

        masterBus.connect(preGain);

        if (typeof ctx.createDynamicsCompressor === 'function') {
          compressor = ctx.createDynamicsCompressor();
          preGain.connect(compressor);
          compressor.connect(masterGain);
        } else {
          compressor = null;
          preGain.connect(masterGain);
        }

        masterGain.connect(ctx.destination);
        noiseBuffer = null;
        _syncAudioProfile(ctx);
      } catch (e) {
        ctx = null;
        masterBus = null;
        preGain = null;
        compressor = null;
        masterGain = null;
        noiseBuffer = null;
        lastAudioProfile = null;
        return null;
      }
    } else if (lastAudioProfile !== isMobileAudioProfile()) {
      _syncAudioProfile(ctx);
    }

    if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function _getNoiseBuffer(c) {
    if (noiseBuffer) return noiseBuffer;
    if (!c || typeof c.createBuffer !== 'function') return null;
    try {
      const sampleRate = c.sampleRate || 44100;
      const length = Math.max(1, Math.floor(sampleRate * 0.04));
      const buffer = c.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buffer;
      return noiseBuffer;
    } catch (e) {
      return null;
    }
  }

  function _unlock() {
    const c = _getAudioContext();
    if (c && (c.state === 'suspended' || c.state === 'interrupted')) {
      c.resume().catch(() => {});
    }
  }

  /* ---------- Helpers ---------- */
  function _canPlay() {
    return !isMuted && typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext);
  }

  function _playWarmTone(c, opts) {
    if (!c || !masterBus) return;
    try {
      const startTime = opts.time;
      const duration = opts.duration;
      const attack = opts.attack || 0.006;
      const peak = opts.gain;

      const osc = c.createOscillator();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();

      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq, startTime);
      if (opts.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(opts.endFreq, startTime + duration);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.cutoff || 1600, startTime);
      if (opts.endCutoff) {
        filter.frequency.exponentialRampToValueAtTime(opts.endCutoff, startTime + duration);
      }

      gain.gain.setValueAtTime(0.0008, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterBus);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.015);
    } catch (_) {}
  }

  /* ---------- 11 Balanced Procedural Synthesizers ---------- */

  /**
   * 1. playTap - Soft wooden/porcelain tap for cell selection, menu navigation, button clicks
   */
  function playTap() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    _playWarmTone(c, {
      type: 'sine',
      freq: 420,
      endFreq: 150,
      cutoff: 1000,
      gain: 0.12,
      attack: 0.003,
      duration: 0.04,
      time: now
    });

    if (isMobileAudioProfile()) {
      _playWarmTone(c, {
        type: 'sine',
        freq: 1180,
        endFreq: 820,
        cutoff: 2200,
        gain: 0.072,
        attack: 0.002,
        duration: 0.032,
        time: now
      });
    }
  }

  /**
   * 2. playCorrect - Calm fixed-pitch ceramic/woodblock tone for correct placements.
   * Accepts optional streak parameter for API compatibility without escalating pitch.
   */
  function playCorrect(_streak = 1) {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    // Warm mid-range fundamental (A4) - balanced with playTap, zero ear fatigue
    _playWarmTone(c, {
      type: 'sine',
      freq: NOTE.A4,
      cutoff: 1400,
      gain: 0.125,
      attack: 0.005,
      duration: 0.145,
      time: now
    });

    // Subtle fifth harmonic warmth (E5) with fast decay
    _playWarmTone(c, {
      type: 'sine',
      freq: NOTE.E5,
      cutoff: 1400,
      gain: 0.032,
      attack: 0.004,
      duration: 0.065,
      time: now
    });

    if (isMobileAudioProfile()) {
      _playWarmTone(c, {
        type: 'triangle',
        freq: NOTE.A5,
        cutoff: 2000,
        gain: 0.068,
        attack: 0.003,
        duration: 0.085,
        time: now
      });
      _playWarmTone(c, {
        type: 'sine',
        freq: NOTE.E6,
        cutoff: 2200,
        gain: 0.038,
        attack: 0.002,
        duration: 0.05,
        time: now
      });
    }
  }

  /**
   * 3. playDigitComplete - Gentle warm kalimba triad when all 9 instances of a digit are placed
   */
  function playDigitComplete() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;
    const mobile = isMobileAudioProfile();

    const notes = [NOTE.C5, NOTE.E5, NOTE.G5];
    const mobileOvertones = [NOTE.C6, NOTE.E6, NOTE.G6];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.065;
      _playWarmTone(c, {
        type: 'sine',
        freq,
        cutoff: 1600,
        gain: 0.125,
        attack: 0.006,
        duration: 0.28,
        time: t
      });
      if (mobile) {
        _playWarmTone(c, {
          type: 'sine',
          freq: mobileOvertones[idx],
          cutoff: 2200,
          gain: 0.055,
          attack: 0.004,
          duration: 0.12,
          time: t
        });
      }
    });
  }

  /**
   * 4. playError - Soft muted wooden thud for mistakes, conflicts, and locked taps (no sawtooth buzz)
   */
  function playError() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    _playWarmTone(c, {
      type: 'triangle',
      freq: 195,
      endFreq: 130,
      cutoff: 520,
      endCutoff: 240,
      gain: 0.22,
      attack: 0.004,
      duration: 0.155,
      time: now
    });

    _playWarmTone(c, {
      type: 'sine',
      freq: 110,
      endFreq: 78,
      cutoff: 320,
      endCutoff: 160,
      gain: 0.14,
      attack: 0.004,
      duration: 0.145,
      time: now
    });

    if (isMobileAudioProfile()) {
      _playWarmTone(c, {
        type: 'triangle',
        freq: 920,
        endFreq: 580,
        cutoff: 1500,
        endCutoff: 760,
        gain: 0.095,
        attack: 0.003,
        duration: 0.085,
        time: now
      });
      _playWarmTone(c, {
        type: 'sine',
        freq: 1240,
        endFreq: 840,
        cutoff: 1700,
        gain: 0.045,
        attack: 0.002,
        duration: 0.045,
        time: now
      });
    }
  }

  /**
   * 5. playNote - Crisp graphite pencil-on-paper tick for note placement / removal
   */
  function playNote() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c || !masterBus) return;
    try {
      const now = c.currentTime;

      // Tactile paper scratch via bandpass filtered noise burst
      const buf = _getNoiseBuffer(c);
      if (buf && typeof c.createBufferSource === 'function') {
        const src = c.createBufferSource();
        const filter = c.createBiquadFilter();
        const gain = c.createGain();

        src.buffer = buf;
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1800, now);
        if (filter.Q) filter.Q.setValueAtTime(1.2, now);

        gain.gain.setValueAtTime(0.0008, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.03);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterBus);

        src.start(now);
        src.stop(now + 0.035);
      }

      // Clear wooden pencil-tip click body
      _playWarmTone(c, {
        type: 'sine',
        freq: 420,
        endFreq: 280,
        cutoff: 1200,
        gain: 0.11,
        attack: 0.002,
        duration: 0.028,
        time: now
      });

      if (isMobileAudioProfile()) {
        _playWarmTone(c, {
          type: 'sine',
          freq: 1420,
          endFreq: 980,
          cutoff: 2200,
          gain: 0.062,
          attack: 0.002,
          duration: 0.026,
          time: now
        });
      }
    } catch (_) {}
  }

  /**
   * 6. playErase - Calm soft downward brush for erase and undo actions
   */
  function playErase() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    _playWarmTone(c, {
      type: 'triangle',
      freq: 360,
      endFreq: 140,
      cutoff: 680,
      endCutoff: 180,
      gain: 0.11,
      attack: 0.004,
      duration: 0.1,
      time: now
    });

    if (isMobileAudioProfile()) {
      _playWarmTone(c, {
        type: 'triangle',
        freq: 1120,
        endFreq: 800,
        cutoff: 1800,
        endCutoff: 950,
        gain: 0.068,
        attack: 0.003,
        duration: 0.075,
        time: now
      });
    }
  }

  /**
   * 7. playHint - Warm porcelain chime for smart hint reveal (no piercing high notes)
   */
  function playHint() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;
    const mobile = isMobileAudioProfile();

    const chimes = [NOTE.E5, NOTE.G5, NOTE.B5];
    const mobileOvertones = [NOTE.E6, NOTE.G6, 1760];
    chimes.forEach((freq, idx) => {
      const t = now + idx * 0.06;
      _playWarmTone(c, {
        type: 'sine',
        freq,
        cutoff: 1800,
        gain: 0.12,
        attack: 0.008,
        duration: 0.32,
        time: t
      });
      if (mobile) {
        _playWarmTone(c, {
          type: 'sine',
          freq: mobileOvertones[idx],
          cutoff: 2200,
          gain: 0.048,
          attack: 0.005,
          duration: 0.14,
          time: t
        });
      }
    });
  }

  /**
   * 8. playWin - Warm calm victory progression (serene electric-piano / kalimba chord)
   */
  function playWin() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    const notes = [
      { f: NOTE.C5, t: 0.00, d: 0.16, g: 0.13 },
      { f: NOTE.E5, t: 0.11, d: 0.16, g: 0.13 },
      { f: NOTE.G5, t: 0.22, d: 0.18, g: 0.135 },
      { f: NOTE.C6, t: 0.34, d: 0.24, g: 0.135 },
      { f: NOTE.G5, t: 0.52, d: 0.44, g: 0.105 },
      { f: NOTE.C6, t: 0.52, d: 0.46, g: 0.13 }
    ];

    notes.forEach(n => {
      _playWarmTone(c, {
        type: 'sine',
        freq: n.f,
        cutoff: 1750,
        gain: n.g,
        attack: 0.009,
        duration: n.d,
        time: now + n.t
      });
      _playWarmTone(c, {
        type: 'triangle',
        freq: n.f,
        cutoff: 1200,
        gain: n.g * 0.22,
        attack: 0.01,
        duration: n.d * 0.7,
        time: now + n.t
      });
    });
  }

  /**
   * 9. playGameOver - Gentle warm descending minor triad for match over
   */
  function playGameOver() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    const notes = [
      { f: NOTE.G4,  t: 0.00, d: 0.22 },
      { f: NOTE.Eb4, t: 0.19, d: 0.22 },
      { f: NOTE.C4,  t: 0.38, d: 0.46 }
    ];

    notes.forEach(n => {
      _playWarmTone(c, {
        type: 'sine',
        freq: n.f,
        cutoff: 1100,
        gain: 0.125,
        attack: 0.01,
        duration: n.d,
        time: now + n.t
      });
    });
  }

  /**
   * 10. playAchievement - Subtle celebratory two-note porcelain bell for achievement unlocks
   */
  function playAchievement() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    const notes = [NOTE.G5, NOTE.C6];
    notes.forEach((freq, idx) => {
      _playWarmTone(c, {
        type: 'sine',
        freq,
        cutoff: 1900,
        gain: 0.12,
        attack: 0.007,
        duration: idx === 0 ? 0.2 : 0.3,
        time: now + idx * 0.075
      });
    });
  }

  /**
   * 11. playZodiacUnlock - Ethereal celestial awakening chime for Zodiac unlocks
   */
  function playZodiacUnlock() {
    if (!_canPlay()) return;
    const c = _getAudioContext();
    if (!c) return;
    const now = c.currentTime;

    const notes = [NOTE.D5, NOTE.A5, NOTE.B5, NOTE.D6];
    notes.forEach((freq, idx) => {
      _playWarmTone(c, {
        type: 'sine',
        freq,
        cutoff: 2000,
        gain: 0.115,
        attack: 0.012,
        duration: idx === notes.length - 1 ? 0.52 : 0.34,
        time: now + idx * 0.075
      });
    });
  }

  /* ---------- Sound State & UI Controls ---------- */

  function _getSoundOnIcon() {
    return typeof Icons !== 'undefined' && Icons.has('volume-2')
      ? Icons.get('volume-2', { size: 18 })
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>';
  }

  function _getSoundOffIcon() {
    return typeof Icons !== 'undefined' && Icons.has('volume-x')
      ? Icons.get('volume-x', { size: 18 })
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>';
  }

  function updateToggleButtons() {
    if (typeof document === 'undefined') return;
    const buttons = document.querySelectorAll('.btn-sound-toggle');
    buttons.forEach(btn => {
      btn.innerHTML = isMuted ? _getSoundOffIcon() : _getSoundOnIcon();
      btn.title = isMuted
        ? (typeof I18n !== 'undefined' ? I18n.t('sound_unmute') : 'Bật âm thanh')
        : (typeof I18n !== 'undefined' ? I18n.t('sound_mute') : 'Tắt âm thanh');
      btn.setAttribute('aria-label', btn.title);
      btn.classList.toggle('muted', isMuted);
    });
    const st = document.getElementById('setting-toggle-sound');
    if (st) st.checked = !isMuted;
    const volRow = document.getElementById('setting-row-mobile-volume');
    if (volRow) volRow.classList.toggle('is-disabled', isMuted);
  }

  function toggle() {
    isMuted = !isMuted;
    if (typeof Storage !== 'undefined' && Storage.setSoundEnabled) {
      Storage.setSoundEnabled(!isMuted);
    }
    if (ctx) {
      _syncAudioProfile(ctx);
    }
    updateToggleButtons();

    if (!isMuted) {
      playTap();
      if (typeof App !== 'undefined' && App.showToast) {
        App.showToast(typeof I18n !== 'undefined' ? I18n.t('toast_sound_on') : 'Đã bật âm thanh');
      }
    } else {
      if (typeof App !== 'undefined' && App.showToast) {
        App.showToast(typeof I18n !== 'undefined' ? I18n.t('toast_sound_off') : 'Đã tắt âm thanh');
      }
    }
    return !isMuted;
  }

  function syncWithStorage() {
    if (typeof Storage !== 'undefined' && Storage.isSoundEnabled) {
      isMuted = !Storage.isSoundEnabled();
    }
    _loadMobileVolumeFromStorage();
    if (ctx) {
      _syncAudioProfile(ctx);
    }
    updateToggleButtons();
  }

  function init() {
    if (initialized || typeof window === 'undefined' || typeof document === 'undefined') return;
    initialized = true;

    if (typeof Storage !== 'undefined' && Storage.isSoundEnabled) {
      isMuted = !Storage.isSoundEnabled();
    } else {
      isMuted = false;
    }
    _loadMobileVolumeFromStorage();

    if (typeof window.addEventListener === 'function') {
      const unlockHandler = () => {
        if (isMuted && !ctx) return;
        if (ctx && ctx.state === 'running') return;
        _unlock();
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('touchstart', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
    }

    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !isMuted && ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
          ctx.resume().catch(() => {});
        }
      });
      document.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-sound-toggle');
        if (btn) {
          e.preventDefault();
          e.stopPropagation();
          toggle();
        }
      });
    }

    updateToggleButtons();
  }

  _loadMobileVolumeFromStorage();

  return {
    init,
    toggle,
    syncWithStorage,
    isMuted: () => isMuted,
    updateUI: updateToggleButtons,
    setMobileVolume,
    getMobileVolume,
    isMobileAudioProfile,
    isHapticSupported,
    vibrate,
    playTap,
    playCorrect,
    playDigitComplete,
    playError,
    playNote,
    playErase,
    playHint,
    playWin,
    playGameOver,
    playAchievement,
    playZodiacUnlock
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Sound;
}
