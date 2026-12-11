export class TouchControls {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;

    this.state = {
      left: false,
      right: false,
      gas: false,
      brake: false,
      umbrella: false,
      autoGas: true,
    };

    // Track active pointer IDs per action so multi-touch never conflicts
    this.pointers = {
      left: new Set(),
      right: new Set(),
      gas: new Set(),
      brake: new Set(),
      umbrella: new Set(),
    };

    this.root = document.getElementById('touch-controls');
    this.btnLeft = document.getElementById('touch-left');
    this.btnRight = document.getElementById('touch-right');
    this.btnGas = document.getElementById('touch-gas');
    this.btnBrake = document.getElementById('touch-brake');
    this.btnUmbrella = document.getElementById('touch-umbrella');
    this.btnBlinkLeft = document.getElementById('touch-blink-left');
    this.btnBlinkRight = document.getElementById('touch-blink-right');
    this.btnAutoGas = document.getElementById('touch-autogas');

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
          this.updateAutoGasUi();
        },
        { once: true, passive: true }
      );
    }

    this.bindControls();
    this.updateAutoGasUi();
  }

  detectTouchDevice() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return coarse || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  bindHoldButton(el, key, onPress = null) {
    if (!el) return;

    const release = (e) => {
      if (this.pointers[key].has(e.pointerId)) {
        this.pointers[key].delete(e.pointerId);
        if (this.pointers[key].size === 0) {
          this.state[key] = false;
          el.classList.remove('pressed');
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
      const wasDown = this.state[key];
      this.pointers[key].add(e.pointerId);
      this.state[key] = true;
      el.classList.add('pressed');
      if (!wasDown && onPress) onPress();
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
      onTap();
    });
    const clear = () => el.classList.remove('pressed');
    el.addEventListener('pointerup', clear);
    el.addEventListener('pointercancel', clear);
  }

  bindControls() {
    this.bindHoldButton(this.btnLeft, 'left');
    this.bindHoldButton(this.btnRight, 'right');
    this.bindHoldButton(this.btnGas, 'gas');
    this.bindHoldButton(this.btnBrake, 'brake');
    this.bindHoldButton(this.btnUmbrella, 'umbrella', () => {
      if (this.callbacks.onUmbrellaPressed) this.callbacks.onUmbrellaPressed();
    });

    this.bindTapButton(this.btnBlinkLeft, () => {
      if (this.callbacks.onToggleBlinker) this.callbacks.onToggleBlinker('left');
    });
    this.bindTapButton(this.btnBlinkRight, () => {
      if (this.callbacks.onToggleBlinker) this.callbacks.onToggleBlinker('right');
    });

    if (this.btnAutoGas) {
      this.btnAutoGas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.state.autoGas = !this.state.autoGas;
        this.updateAutoGasUi();
      });
    }

    if (this.btnDismissRotate && this.rotateOverlay) {
      this.btnDismissRotate.addEventListener('click', () => {
        document.body.classList.add('allow-portrait');
      });
    }

    // Clear stuck touches if tab loses focus
    window.addEventListener('blur', () => this.resetAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetAll();
    });
  }

  updateAutoGasUi() {
    if (!this.btnAutoGas) return;
    this.btnAutoGas.textContent = this.state.autoGas ? '⚡ Auto-Gas: AN' : '⚡ Auto-Gas: AUS';
    this.btnAutoGas.classList.toggle('active', this.state.autoGas);
    if (this.btnGas) {
      this.btnGas.classList.toggle('autogas-dim', this.state.autoGas);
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

  resetAll() {
    for (const key of Object.keys(this.pointers)) {
      this.pointers[key].clear();
      this.state[key] = false;
    }
    [this.btnLeft, this.btnRight, this.btnGas, this.btnBrake, this.btnUmbrella].forEach((el) => {
      if (el) el.classList.remove('pressed');
    });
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
