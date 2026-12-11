const NOTE_FREQ = {
  F1: 43.65, G1: 49.00, A1: 55.00,
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00,
};

// 8-bar cheerful German "Sonntagsfahrer" Schlager-Polka progression (1 bar = 8 eighth-note steps)
const BARS = [
  { bass1: 'C2', bass2: 'G1', chord: ['C4', 'E4', 'G4'] },
  { bass1: 'C2', bass2: 'G1', chord: ['C4', 'E4', 'G4'] },
  { bass1: 'G1', bass2: 'D2', chord: ['B3', 'D4', 'F4', 'G4'] },
  { bass1: 'G1', bass2: 'D2', chord: ['B3', 'D4', 'F4', 'G4'] },
  { bass1: 'F2', bass2: 'C2', chord: ['C4', 'F4', 'A4'] },
  { bass1: 'C2', bass2: 'G1', chord: ['C4', 'E4', 'G4'] },
  { bass1: 'G1', bass2: 'D2', chord: ['B3', 'D4', 'F4', 'G4'] },
  { bass1: 'C2', bass2: 'G1', chord: ['C4', 'E4', 'G4'] },
];

// 64 eighth-note steps of sunny accordion / brass Schlager melody
const MELODY = [
  // Bar 1 (C): bouncy pickup & cheer
  'G4', null, 'E4', 'G4', 'C5', null, 'G4', null,
  // Bar 2 (C): playful climb
  'A4', 'G4', 'E4', 'C4', 'E4', null, 'G4', null,
  // Bar 3 (G7): classic Schlager turn
  'F4', null, 'D4', 'F4', 'B4', null, 'G4', null,
  // Bar 4 (G7): bouncy answer
  'A4', 'G4', 'F4', 'D4', 'G4', null, null, null,
  // Bar 5 (F): sunny chorus lift!
  'A4', null, 'C5', 'A4', 'F4', null, 'A4', null,
  // Bar 6 (C): carefree cruising
  'G4', null, 'C5', 'G4', 'E4', null, 'G4', null,
  // Bar 7 (G7): cheeky polka cadence
  'F4', 'E4', 'D4', 'F4', 'A4', 'G4', 'F4', 'D4',
  // Bar 8 (C): triumphant Sunday-driver resolution!
  'C4', null, 'E4', 'G4', 'C5', null, null, null,
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.running = false;

    // Golf Plus "Radio Sonntagshausen" Schlager-Polka music state
    this.musicGain = null;
    this.musicPlaying = false;
    this.musicTimer = null;
    this.nextStepTime = 0;
    this.currentStep = 0;
    this.noiseBuffer = null;
    this.whooshBuffer = null;

    // Persistent bus filters (reused across all music notes to avoid GC/node churn)
    this.tubaFilter = null;
    this.chordFilter = null;
    this.leadFilter = null;
    this.snareFilter = null;

    // Engine parameter throttle cache
    this._lastEngineActive = null;
    this._lastEngineSpeed = -999;
    this._lastEngineUpdateMs = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    // Gentle Golf Plus 1.6 FSI engine hum
    this.engineOsc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();

    // Master bus for Golf Plus driving music
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0;
    this.musicGain.connect(this.ctx.destination);

    // Persistent shared instrument filters (eliminates ~25 BiquadFilterNode allocations/sec)
    this.tubaFilter = this.ctx.createBiquadFilter();
    this.tubaFilter.type = 'lowpass';
    this.tubaFilter.frequency.value = 210;
    this.tubaFilter.connect(this.musicGain);

    this.chordFilter = this.ctx.createBiquadFilter();
    this.chordFilter.type = 'lowpass';
    this.chordFilter.frequency.value = 1650;
    this.chordFilter.connect(this.musicGain);

    this.leadFilter = this.ctx.createBiquadFilter();
    this.leadFilter.type = 'lowpass';
    this.leadFilter.frequency.value = 2200;
    this.leadFilter.Q.value = 1.2;
    this.leadFilter.connect(this.musicGain);

    this.snareFilter = this.ctx.createBiquadFilter();
    this.snareFilter.type = 'highpass';
    this.snareFilter.frequency.value = 2600;
    this.snareFilter.connect(this.musicGain);

    // Pre-generate short white noise buffer for brushed snare / tambourine
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }

    // Pre-generate umbrella whoosh noise buffer once (avoids allocating 13k samples on every Space press)
    const wLen = Math.floor(this.ctx.sampleRate * 0.28);
    this.whooshBuffer = this.ctx.createBuffer(1, wLen, this.ctx.sampleRate);
    const wData = this.whooshBuffer.getChannelData(0);
    for (let i = 0; i < wLen; i++) {
      wData[i] = (Math.random() * 2 - 1) * (1 - i / wLen);
    }
  }

  setMuted(mute) {
    this.muted = mute;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      }
      if (this.musicGain) {
        this.musicGain.gain.setTargetAtTime(
          this.muted || !this.musicPlaying ? 0 : 0.34,
          now,
          0.06
        );
      }
    }
  }

  startMusic() {
    this.init();
    if (!this.ctx || !this.musicGain) return;
    if (this.musicPlaying) return;

    this.musicPlaying = true;
    this.currentStep = 0;
    this.nextStepTime = this.ctx.currentTime + 0.06;

    const targetVol = this.muted ? 0 : 0.34;
    this.musicGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.18);

    const stepDur = 60 / 122 / 2; // 122 BPM eighth notes
    this.musicTimer = setInterval(() => {
      if (!this.ctx || !this.musicPlaying) return;
      while (this.nextStepTime < this.ctx.currentTime + 0.16) {
        this.scheduleMusicStep(this.currentStep, this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.currentStep = (this.currentStep + 1) % MELODY.length;
      }
    }, 45);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
  }

  scheduleMusicStep(step, t, stepDur) {
    if (this.muted || !this.ctx || !this.musicGain) return;
    const barIdx = Math.floor(step / 8);
    const beatStep = step % 8; // 0..7 eighth-note slots per bar
    const bar = BARS[barIdx];

    // 1. Tuba Oom-Pah bass on beats 1 (0) and 3 (4)
    if (beatStep === 0 || beatStep === 4) {
      const freq = NOTE_FREQ[beatStep === 0 ? bar.bass1 : bar.bass2];
      this.playTubaNote(freq, t, stepDur * 1.45);
      this.playKick(t);
    }

    // 2. Cheerful Accordion offbeat chord stabs ("-ta-ta") on beats 2 (2) and 4 (6)
    if (beatStep === 2 || beatStep === 6) {
      this.playAccordionChord(bar.chord, t, stepDur * 0.82);
      this.playBrushSnare(t);
    }

    // 3. Sunny Schlager Accordion/Brass lead melody
    const noteName = MELODY[step];
    if (noteName && NOTE_FREQ[noteName]) {
      // Sustain slightly longer if the next slot is a rest
      const nextIsRest = MELODY[(step + 1) % MELODY.length] === null;
      const dur = nextIsRest ? stepDur * 1.7 : stepDur * 0.9;
      this.playAccordionLead(NOTE_FREQ[noteName], t, dur);
    }
  }

  playTubaNote(freq, t, dur) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(gain);
    gain.connect(this.tubaFilter);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playAccordionChord(notes, t, dur) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.075, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    gain.connect(this.chordFilter);

    for (const n of notes) {
      const f = NOTE_FREQ[n];
      if (!f) continue;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  playAccordionLead(freq, t, dur) {
    // Classic German Musette/Accordion sound: two slightly detuned reeds through shared warm lowpass bus
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
    gain.gain.setValueAtTime(0.095, t + Math.max(0.03, dur - 0.05));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    gain.connect(this.leadFilter);

    for (const detuneCents of [-7, 7]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime(detuneCents, t);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  playKick(t) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playBrushSnare(t) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    src.connect(gain);
    gain.connect(this.snareFilter);
    src.start(t);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateEngine(speedKmh, active) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const isActive = !this.muted && active;
    const nowMs = performance.now();

    // Only queue Web Audio parameter ramps when state or speed meaningfully changes (max ~20 Hz)
    if (
      isActive === this._lastEngineActive &&
      (!isActive || (Math.abs(speedKmh - this._lastEngineSpeed) < 0.45 && nowMs - this._lastEngineUpdateMs < 80))
    ) {
      return;
    }

    this._lastEngineActive = isActive;
    this._lastEngineSpeed = speedKmh;
    this._lastEngineUpdateMs = nowMs;

    const now = this.ctx.currentTime;
    if (!isActive) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const targetFreq = 48 + Math.min(speedKmh, 70) * 1.45;
    const targetVol = 0.025 + Math.min(speedKmh / 60, 1) * 0.032;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.06);
  }

  playBlinkerTick(high = true) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 1150 : 860, now);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playHorn(pitchScale = 1.0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 0.24 + Math.random() * 0.14;
    // Classic European dual-tone car horn (major third)
    const freqs = [395 * pitchScale, 495 * pitchScale];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'bandpass';
      filter.frequency.value = f * 2;
      filter.Q.value = 1.8;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
      gain.gain.setValueAtTime(0.055, now + dur - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  playUmbrellaWhoosh() {
    if (this.muted || !this.ctx || !this.whooshBuffer) return;
    const now = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.whooshBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.26);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  playBonus(type = 'small') {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes =
      type === 'big'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'medium'
        ? [587.33, 880.0]
        : [783.99, 987.77];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playCountdown(go = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(go ? 880 : 440, now);
    const dur = go ? 0.42 : 0.18;
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playPenalty() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [330, 247];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.1;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, t + 0.12);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  playCartoonBump() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Low bouncy thud + cartoon boing
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(175, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    thudGain.gain.setValueAtTime(0.24, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    thud.connect(thudGain);
    thudGain.connect(this.ctx.destination);
    thud.start(now);
    thud.stop(now + 0.24);

    const boing = this.ctx.createOscillator();
    const boingGain = this.ctx.createGain();
    boing.type = 'triangle';
    boing.frequency.setValueAtTime(220, now + 0.04);
    boing.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    boing.frequency.exponentialRampToValueAtTime(190, now + 0.28);
    boingGain.gain.setValueAtTime(0.12, now + 0.04);
    boingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    boing.connect(boingGain);
    boingGain.connect(this.ctx.destination);
    boing.start(now + 0.04);
    boing.stop(now + 0.32);
  }

  playNearMiss() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.11);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playPickup(kind = 'broetchen') {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const seq =
      kind === 'warnblinker'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : kind === 'kaffee'
        ? [440, 554.37, 659.25, 880]
        : [659.25, 880, 1174.66];

    seq.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }
}
