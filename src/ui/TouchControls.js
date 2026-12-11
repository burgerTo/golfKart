export const MAX_TEMPOMAT_KMH = 56;
export const DEFAULT_TEMPOMAT_KMH = 40;

export class TouchControls {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;

    this.state = {
      steer: 0, // Analog steering in [-1, 1]
      targetSpeedKmh: DEFAULT_TEMPOMAT_KMH, // Tempomat target speed in [0, 56]
      umbrella: false,
    };

    // Independent active pointer tracking so multi-touch never conflicts
    this.steerPointerId = null;
    this.tempomatPointerId = null;
    this.umbrellaPointers = new Set();
    this._lastTempomatZone = this.getTempomatZone(DEFAULT_TEMPOMAT_KMH);

    this.root = document.getElementById('touch-controls');
    this.steerPad = document.getElementById('touch-steer-pad');
    this.steerKnob = document.getElementById('touch-steer-knob');

    this.tempomatWrap = document.querySelector('.touch-tempomat-wrap');
    this.tempomatTrack = document.getElementById('touch-tempomat');
    this.tempomatFill = document.getElementById('touch-tempomat-fill');
    this.tempomatThumb = document.getElementById('touch-tempomat-thumb');
    this.tempomatVal = document.getElementById('touch-tempomat-val');

    this.btnUmbrella = document.getElementById('touch-umbrella');
    this.btnBlinkLeft = document.getElementById('touch-blink-left');
    this.btnBlinkRight = document.getElementById('touch-blink-right');

    this.rotateOverlay = document.getElementById('rotate-overlay');
    this.btnDismissRotate = document.getElementById('btn-dismiss-rotate');

    this.isTouchDevice = this.detectTouchDevice();
    if (this.isTouchDevice) {
      document.body.classList.add('touch-device');
    } else {
      // Enable touch UI dynamically if user touches a hybrid touchscreen device
      window.addEventListener(
        'touchstart',
        () => {
          this.isTouchDevice = true;
          document.body.classList.add('touch-device');
          this.updateTempomatUi();
        },
        { once: true, passive: true }
      );
    }

    this.bindControls();
    this.updateSteerUi();
    this.updateTempomatUi();
  }

  detectTouchDevice() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return coarse || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  vibrate(pattern) {
    if (!this.isTouchDevice) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore browser vibration restrictions
      }
    }
  }

  getTempomatZone(kmh) {
    if (kmh < 2.5) return 0; // STOP
    if (kmh < 16) return 1; // SCHLEICH (<15 km/h)
    if (kmh < 42) return 2; // STAU
    return 3; // VOLLGAS
  }

  bindSteerPad() {
    if (!this.steerPad) return;

    const updateFromClientX = (clientX) => {
      const rect = this.steerPad.getBoundingClientRect();
      if (rect.width <= 0) return;
      const half = rect.width * 0.5;
      // Leave a small inset so reaching full lock doesn't require touching the exact outer pixel
      const usableHalf = Math.max(half - 18, 20);
      const raw = (clientX - (rect.left + half)) / usableHalf;
      const clamped = Math.max(-1, Math.min(1, raw));

      // Small center deadzone (6%) for effortless straight-line driving
      const deadzone = 0.06;
      if (Math.abs(clamped) < deadzone) {
        this.state.steer = 0;
      } else {
        const sign = Math.sign(clamped);
        this.state.steer = sign * ((Math.abs(clamped) - deadzone) / (1 - deadzone));
      }
      this.updateSteerUi();
    };

    const release = (e) => {
      if (e.pointerId !== this.steerPointerId) return;
      this.steerPointerId = null;
      this.state.steer = 0;
      this.steerPad.classList.remove('active');
      this.updateSteerUi();
    };

    this.steerPad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.steerPointerId !== null) return;
      this.steerPointerId = e.pointerId;
      if (this.steerPad.setPointerCapture) {
        try {
          this.steerPad.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failures
        }
      }
      this.steerPad.classList.add('active');
      updateFromClientX(e.clientX);
    });

    this.steerPad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.steerPointerId) return;
      e.preventDefault();
      updateFromClientX(e.clientX);
    });

    this.steerPad.addEventListener('pointerup', release);
    this.steerPad.addEventListener('pointercancel', release);
    this.steerPad.addEventListener('lostpointercapture', release);
  }

  bindTempomatSlider() {
    if (!this.tempomatTrack) return;

    const updateFromClientY = (clientY) => {
      const rect = this.tempomatTrack.getBoundingClientRect();
      if (rect.height <= 0) return;
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const clampedRatio = Math.max(0, Math.min(1, ratio));
      let kmh = clampedRatio * MAX_TEMPOMAT_KMH;
      // Snap cleanly to 0 at the very bottom so stopping at green lights is effortless
      if (kmh < 2.2) kmh = 0;
      else if (kmh > MAX_TEMPOMAT_KMH - 1.5) kmh = MAX_TEMPOMAT_KMH;

      this.state.targetSpeedKmh = kmh;

      const zone = this.getTempomatZone(kmh);
      if (zone !== this._lastTempomatZone) {
        this._lastTempomatZone = zone;
        this.vibrate(zone === 0 ? 16 : 9);
      }

      this.updateTempomatUi();
    };

    const release = (e) => {
      if (e.pointerId !== this.tempomatPointerId) return;
      this.tempomatPointerId = null;
      this.tempomatTrack.classList.remove('dragging');
    };

    this.tempomatTrack.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.tempomatPointerId !== null) return;
      this.tempomatPointerId = e.pointerId;
      if (this.tempomatTrack.setPointerCapture) {
        try {
          this.tempomatTrack.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failures
        }
      }
      this.tempomatTrack.classList.add('dragging');
      updateFromClientY(e.clientY);
    });

    this.tempomatTrack.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.tempomatPointerId) return;
      e.preventDefault();
      updateFromClientY(e.clientY);
    });

    this.tempomatTrack.addEventListener('pointerup', release);
    this.tempomatTrack.addEventListener('pointercancel', release);
    this.tempomatTrack.addEventListener('lostpointercapture', release);
  }

  bindUmbrellaButton() {
    const el = this.btnUmbrella;
    if (!el) return;

    const release = (e) => {
      if (this.umbrellaPointers.has(e.pointerId)) {
        this.umbrellaPointers.delete(e.pointerId);
        if (this.umbrellaPointers.size === 0) {
          this.state.umbrella = false;
          el.classList.remove('pressed');
          if (this.tempomatWrap) this.tempomatWrap.classList.remove('overridden');
        }
      }
    };

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (el.setPointerCapture) {
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failures
        }
      }
      const wasDown = this.state.umbrella;
      this.umbrellaPointers.add(e.pointerId);
      this.state.umbrella = true;
      el.classList.add('pressed');
      if (this.tempomatWrap) this.tempomatWrap.classList.add('overridden');
      if (!wasDown) {
        this.vibrate(22);
        if (this.callbacks.onUmbrellaPressed) this.callbacks.onUmbrellaPressed();
      }
    });

    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
  }

  bindTapButton(el, onTap) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.classList.add('pressed');
      this.vibrate(8);
      onTap();
    });
    const clear = () => el.classList.remove('pressed');
    el.addEventListener('pointerup', clear);
    el.addEventListener('pointercancel', clear);
  }

  bindControls() {
    this.bindSteerPad();
    this.bindTempomatSlider();
    this.bindUmbrellaButton();

    this.bindTapButton(this.btnBlinkLeft, () => {
      if (this.callbacks.onToggleBlinker) this.callbacks.onToggleBlinker('left');
    });
    this.bindTapButton(this.btnBlinkRight, () => {
      if (this.callbacks.onToggleBlinker) this.callbacks.onToggleBlinker('right');
    });

    if (this.btnDismissRotate && this.rotateOverlay) {
      this.btnDismissRotate.addEventListener('click', () => {
        document.body.classList.add('allow-portrait');
      });
    }

    // Clear stuck touches if tab loses focus
    window.addEventListener('blur', () => this.resetActiveTouches());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetActiveTouches();
    });
  }

  updateSteerUi() {
    if (!this.steerKnob || !this.steerPad) return;
    const padWidth = this.steerPad.clientWidth || 168;
    const knobWidth = this.steerKnob.offsetWidth || 50;
    const maxOffset = Math.max(0, (padWidth - knobWidth) * 0.5 - 6);
    const offsetPx = this.state.steer * maxOffset;
    this.steerKnob.style.transform = `translate3d(${offsetPx.toFixed(1)}px, 0, 0)`;
    this.steerPad.setAttribute('aria-valuenow', String(Math.round(this.state.steer * 100)));
  }

  updateTempomatUi() {
    const kmh = this.state.targetSpeedKmh;
    const ratio = Math.max(0, Math.min(1, kmh / MAX_TEMPOMAT_KMH));
    const rounded = Math.round(kmh);

    if (this.tempomatFill) {
      this.tempomatFill.style.transform = `scaleY(${ratio.toFixed(4)})`;
    }
    if (this.tempomatThumb) {
      this.tempomatThumb.style.bottom = `${(ratio * 100).toFixed(2)}%`;
    }
    if (this.tempomatVal) {
      this.tempomatVal.textContent = rounded === 0 ? 'STOP' : `${rounded}`;
    }
    if (this.tempomatTrack) {
      this.tempomatTrack.setAttribute('aria-valuenow', String(rounded));
      const zone = this.getTempomatZone(kmh);
      this.tempomatTrack.dataset.zone = String(zone);
    }
  }

  syncBlinkerVisuals(blinker, blinkPhaseOn) {
    if (!this.isTouchDevice) return;
    if (blinker === this._lastBlinker && blinkPhaseOn === this._lastBlinkPhase) return;
    this._lastBlinker = blinker;
    this._lastBlinkPhase = blinkPhaseOn;

    if (this.btnBlinkLeft) {
      this.btnBlinkLeft.classList.toggle('lit', blinker === 'left' && blinkPhaseOn);
      this.btnBlinkLeft.classList.toggle('armed', blinker === 'left');
    }
    if (this.btnBlinkRight) {
      this.btnBlinkRight.classList.toggle('lit', blinker === 'right' && blinkPhaseOn);
      this.btnBlinkRight.classList.toggle('armed', blinker === 'right');
    }
  }

  resetActiveTouches() {
    this.steerPointerId = null;
    this.tempomatPointerId = null;
    this.umbrellaPointers.clear();
    this.state.steer = 0;
    this.state.umbrella = false;

    if (this.steerPad) this.steerPad.classList.remove('active');
    if (this.tempomatTrack) this.tempomatTrack.classList.remove('dragging');
    if (this.tempomatWrap) this.tempomatWrap.classList.remove('overridden');
    if (this.btnUmbrella) this.btnUmbrella.classList.remove('pressed');
    this.updateSteerUi();
  }

  resetForNewRun(initialTempomatKmh = DEFAULT_TEMPOMAT_KMH) {
    this.resetActiveTouches();
    this.state.targetSpeedKmh = initialTempomatKmh;
    this._lastTempomatZone = this.getTempomatZone(initialTempomatKmh);
    this.updateTempomatUi();
  }

  async requestImmersiveLandscape() {
    if (!this.isTouchDevice) return;
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // iOS Safari and some browsers do not allow fullscreen API
    }
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch {
      // Orientation lock not supported on all devices
    }
  }
}
