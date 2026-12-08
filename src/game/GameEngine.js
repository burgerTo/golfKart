import * as THREE from 'three';
import { Track, HALF_ROAD } from '../world/Track.js';
import { GolfPlusKart } from '../entities/GolfPlusKart.js';
import { TrafficManager } from '../entities/TrafficManager.js';
import { SoundEngine } from '../audio/SoundEngine.js';
import { HudController } from '../ui/HudController.js';
import { TouchControls } from '../ui/TouchControls.js';
import { createSunnyEnvMap, createSkyDome } from '../graphics/StylizedMaterials.js';
import { VfxManager } from '../graphics/VfxManager.js';

const ROUND_DURATION = 120; // 2-minute Sonntagsfahrt

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.isMobile =
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isMobile || window.devicePixelRatio < 2,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMobile ? 1.5 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6cc4ff);
    this.scene.fog = new THREE.Fog(0xb5e6ff, 155, 430);
    this.scene.environment = createSunnyEnvMap(this.renderer);

    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(aspect < 1 ? 74 : 62, aspect, 0.2, 750);
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();

    this.setupLights();

    this.track = new Track(this.scene);
    this.kart = new GolfPlusKart(this.scene);
    this.traffic = new TrafficManager(this.scene, this.track);
    this.vfx = new VfxManager(this.scene);
    this.sound = new SoundEngine();
    this.hud = new HudController();
    this.touch = new TouchControls({
      onToggleBlinker: (side) => {
        if (this.mode === 'playing') this.toggleBlinker(side);
      },
      onUmbrellaPressed: () => {
        if (this.mode === 'playing') this.onUmbrellaPressed();
      },
    });

    this.keys = new Set();
    this.mode = 'title'; // 'title' | 'countdown' | 'playing' | 'results'
    this.titleAngle = 0;

    this.resetRunState();
    this.bindEvents();

    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setupLights() {
    // Soft Nintendo sunlit hemisphere + warm golden sun + cool sky rim fill
    const hemi = new THREE.HemisphereLight(0xdff4ff, 0x56b847, 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff3cc, 1.6);
    sun.position.set(85, 135, 65);
    sun.castShadow = true;
    const shadowSize = this.isMobile ? 1024 : 2048;
    sun.shadow.mapSize.width = shadowSize;
    sun.shadow.mapSize.height = shadowSize;
    sun.shadow.bias = -0.0005;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 360;
    const d = 140;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    // Subtle cool sky rim-light from opposite side for chunky rounded Mario-Kart pop!
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-90, 65, -80);
    this.scene.add(rim);
  }

  resetRunState() {
    this.player = {
      s: 0,
      d: 0, // Start right on the Mittelspur!
      speedKmh: 0,
      steerInput: 0,
      isBraking: false,
      umbrellaActive: false,
      blinker: null, // null | 'left' | 'right'
      blinkerDuration: 0,
      blinkerTickTimer: 0,
      blinkPhaseOn: false,
      wrongBlinkHold: 0,
      wrongBlinkCooldown: 0,
      dauerblinkerCooldown: 0,
      centerLineTimer: 0,
      umbrellaShockCooldown: 0,
      greenWaitTimer: 0,
      snailZoneId: null,
      snailZoneProgress: 0,
      snailZoneAwardedId: null,
    };

    this.score = 0;
    this.multiplier = 1;
    this.trappedCount = 0;
    this.timeLeft = ROUND_DURATION;
    this.countdownTimer = 0;
    this.lastCountdownInt = 4;

    this.stats = {
      maxStau: 0,
      blocks: 0,
      redLights: 0,
      greenWaits: 0,
      snailCorners: 0,
      umbrellaShocks: 0,
    };

    this.traffic.reset(this.player.s);
    this.syncKartTransform();
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(h, 1);
    this.camera.fov = aspect < 1 ? 74 : 62;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.handleResize(), 120);
    });

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);

      if (!wasDown) {
        if (e.code === 'KeyM') {
          const muted = this.sound.toggleMute();
          this.hud.setMuteLabel(muted);
        }
        if (this.mode === 'playing') {
          if (e.code === 'KeyQ') this.toggleBlinker('left');
          if (e.code === 'KeyE') this.toggleBlinker('right');
          if (e.code === 'Space') this.onUmbrellaPressed();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.hud.btnStart.addEventListener('click', () => this.startGame());
    this.hud.btnRestart.addEventListener('click', () => this.startGame());
    this.hud.btnMute.addEventListener('click', () => {
      this.sound.init();
      const muted = this.sound.toggleMute();
      this.hud.setMuteLabel(muted);
    });

    // Make HUD dash blinkers clickable / tappable too
    this.hud.elBlinkLeft.addEventListener('click', () => {
      if (this.mode === 'playing') this.toggleBlinker('left');
    });
    this.hud.elBlinkRight.addEventListener('click', () => {
      if (this.mode === 'playing') this.toggleBlinker('right');
    });
  }

  toggleBlinker(side) {
    if (this.player.blinker === side) {
      this.player.blinker = null;
      this.player.blinkerDuration = 0;
      this.player.blinkPhaseOn = false;
    } else {
      this.player.blinker = side;
      this.player.blinkerDuration = 0;
      this.player.blinkerTickTimer = 0;
      this.player.blinkPhaseOn = true;
      this.sound.playBlinkerTick(true);
    }
  }

  onUmbrellaPressed() {
    this.sound.playUmbrellaWhoosh();
    if (this.player.speedKmh > 16 && this.player.umbrellaShockCooldown <= 0) {
      const shocked = this.traffic.triggerShockHonkNear(this.player.s);
      if (shocked) {
        this.player.umbrellaShockCooldown = 3.5;
        this.stats.umbrellaShocks++;
        this.sound.playHorn(0.95);
        this.awardPoints(150, 'BREMS-SCHOCK!', 'blue', '☂️', 'big');
      }
    }
  }

  startGame() {
    this.sound.init();
    this.sound.stopMusic();
    this.touch.resetAll();
    this.touch.requestImmersiveLandscape();
    this.resetRunState();
    this.mode = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownInt = 4;
    this.hud.showHud();
    this.hud.setZoneBanner('');

    // Snap camera directly behind Golf Plus
    const frame = this.track.sampleAt(this.player.s);
    const kPos = this.kart.root.position;
    this.camPos.copy(kPos).addScaledVector(frame.tangent, -10).add(new THREE.Vector3(0, 4.8, 0));
    this.camLook.copy(kPos).addScaledVector(frame.tangent, 12).add(new THREE.Vector3(0, 1.5, 0));
  }

  awardPoints(basePts, label, colorClass = '', mood = '😏', soundType = 'small') {
    const pts = Math.round(basePts * this.multiplier);
    this.score += pts;
    this.hud.addPopup(`+${pts} ${label}`, colorClass, mood);
    this.kart.triggerSmugGlance();
    this.vfx.spawnBonusBurst(this.kart.root.position, soundType === 'big' ? 14 : 7);
    this.sound.playBonus(soundType);
  }

  syncKartTransform() {
    const frame = this.track.sampleAt(this.player.s);
    const pos = frame.pos.clone().addScaledVector(frame.right, this.player.d);
    this.kart.root.position.set(pos.x, 0, pos.z);

    // Slight visual yaw when steering laterally
    const baseYaw = Math.atan2(frame.tangent.x, frame.tangent.z);
    const steerYaw = -this.player.steerInput * Math.min(this.player.speedKmh / 35, 1) * 0.2;
    this.kart.root.rotation.y = baseYaw + steerYaw;
  }

  updatePlayerControls(dt) {
    const p = this.player;
    const t = this.touch.state;
    const autoGas = this.touch.isTouchDevice && t.autoGas && !t.brake && !t.umbrella;
    const gas = this.keys.has('ArrowUp') || this.keys.has('KeyW') || t.gas || autoGas;
    const brake = this.keys.has('ArrowDown') || this.keys.has('KeyS') || t.brake;
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA') || t.left;
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD') || t.right;
    const umbrella = this.keys.has('Space') || t.umbrella;

    p.steerInput = (right ? 1 : 0) - (left ? 1 : 0);
    p.isBraking = brake;
    p.umbrellaActive = umbrella;

    const maxSpeed = 56; // Cozy Golf Plus top speed (km/h)

    if (umbrella) {
      // Dramatic Umbrella Airbrake!
      p.speedKmh = Math.max(0, p.speedKmh - 64 * dt);
    } else if (gas) {
      p.speedKmh = Math.min(maxSpeed, p.speedKmh + 28 * dt);
    } else if (brake) {
      p.speedKmh = Math.max(-10, p.speedKmh - 42 * dt);
    } else {
      // Gentle Sunday-driver coasting
      if (p.speedKmh > 0) p.speedKmh = Math.max(0, p.speedKmh - 11 * dt);
      else if (p.speedKmh < 0) p.speedKmh = Math.min(0, p.speedKmh + 18 * dt);
    }

    // Advance along track
    const prevS = p.s;
    p.s = this.track.wrapS(p.s + (p.speedKmh / 3.6) * dt);

    // Lateral steering (responsive even at slow speed so you can block cleanly!)
    const steerSpeed = 6.2 + Math.min(Math.abs(p.speedKmh) / 14, 4.0);
    p.d += p.steerInput * steerSpeed * dt;
    p.d = THREE.MathUtils.clamp(p.d, -HALF_ROAD + 1.35, HALF_ROAD - 1.35);

    this.syncKartTransform();
    return prevS;
  }

  updateMechanics(dt, prevS) {
    const p = this.player;

    // 1. Traffic Jam Multiplier & Passive Stau Points
    const trafficInfo = this.traffic.update(dt, p, {
      onNpcHonk: (car) => {
        this.sound.playHorn(car.style.hornPitch);
      },
      onPlayerBlockedNpc: () => {
        this.stats.blocks++;
        this.awardPoints(75, 'ÜBERHOLER BLOCKIERT!', '', '😂', 'medium');
      },
    });

    this.trappedCount = trafficInfo.trappedCount;
    if (this.trappedCount > this.stats.maxStau) this.stats.maxStau = this.trappedCount;

    if (this.trappedCount === 0) this.multiplier = 1;
    else if (this.trappedCount <= 2) this.multiplier = 2;
    else if (this.trappedCount === 3) this.multiplier = 3;
    else if (this.trappedCount === 4) this.multiplier = 4;
    else this.multiplier = 5;

    if (this.trappedCount > 0) {
      this.score += this.trappedCount * 14 * this.multiplier * dt;
    }

    // 2. Inverted Traffic Lights (Wait at GREEN, Drive through RED!)
    let bannerText = '';
    for (const tl of this.track.trafficLights) {
      const prevDist = this.track.signedDistanceS(prevS, tl.s);
      const curDist = this.track.signedDistanceS(p.s, tl.s);

      // Approaching stop zone (0..22m before light)
      if (curDist > 0 && curDist < 22) {
        if (tl.state === 'green') {
          bannerText = '🟢 GRÜNE AMPEL — ANHALTEN FÜR BONUS!';
          if (curDist < 15 && p.speedKmh < 12) {
            p.greenWaitTimer += dt;
            if (p.greenWaitTimer >= 1.25) {
              p.greenWaitTimer = 0;
              this.stats.greenWaits++;
              this.awardPoints(45, 'GRÜN-WARTER!', 'green', '😌', 'small');
            }
          }
        } else if (tl.state === 'red') {
          bannerText = '🔴 ROTE AMPEL — EINFACH DURCHFAHREN!';
        } else {
          bannerText = '🟡 GELBE AMPEL — GLEICH ROT!';
        }
      }

      // Crossed the traffic light line!
      if (prevDist >= 0 && curDist < 0 && prevDist < 15 && tl.lastCrossedCooldown <= 0) {
        tl.lastCrossedCooldown = 5.0;
        if (tl.state === 'red' && p.speedKmh > 10) {
          this.stats.redLights++;
          this.awardPoints(250, 'ROT-BONUS!', 'red', '😎', 'big');
        }
      }
    }

    // 3. Snail Cornering ("Schleich-Kurve")
    const snailZone = this.track.isInSnailZone(p.s);
    if (snailZone) {
      if (!bannerText) {
        bannerText = `🐌 ${snailZone.name.toUpperCase()} — UNTER 15 KM/H SCHLEICHEN!`;
      }
      if (p.snailZoneId !== snailZone.id) {
        p.snailZoneId = snailZone.id;
        p.snailZoneProgress = 0;
      }
      if (p.speedKmh < 16 && p.speedKmh > 0.8 && p.snailZoneAwardedId !== snailZone.id) {
        p.snailZoneProgress += dt;
        if (p.snailZoneProgress >= 1.45) {
          p.snailZoneAwardedId = snailZone.id;
          this.stats.snailCorners++;
          this.awardPoints(200, 'SCHLEICH-KURVE!', '', '🐌', 'big');
        }
      }
    } else {
      p.snailZoneId = null;
      p.snailZoneProgress = 0;
      p.snailZoneAwardedId = null;
    }

    this.hud.setZoneBanner(bannerText);

    // 4. Umbrella Shock Cooldown
    if (p.umbrellaShockCooldown > 0) p.umbrellaShockCooldown -= dt;

    // 5. Blinker (Dauerblinker & Falschblinker)
    if (p.wrongBlinkCooldown > 0) p.wrongBlinkCooldown -= dt;
    if (p.dauerblinkerCooldown > 0) p.dauerblinkerCooldown -= dt;

    if (p.blinker) {
      p.blinkerDuration += dt;
      p.blinkerTickTimer += dt;
      if (p.blinkerTickTimer >= 0.42) {
        p.blinkerTickTimer = 0;
        p.blinkPhaseOn = !p.blinkPhaseOn;
        this.sound.playBlinkerTick(p.blinkPhaseOn);
      }

      // Dauerblinker passive bonus after 6 seconds
      if (p.blinkerDuration >= 6.0 && p.dauerblinkerCooldown <= 0 && p.speedKmh > 4) {
        p.dauerblinkerCooldown = 3.6;
        this.awardPoints(45, 'DAUERBLINKER!', '', '💡', 'small');
      }

      // Falschblinker: steering opposite to active blinker!
      const isWrongWay =
        (p.blinker === 'left' && p.steerInput > 0.3) ||
        (p.blinker === 'right' && p.steerInput < -0.3);
      if (isWrongWay && p.speedKmh > 6) {
        p.wrongBlinkHold += dt;
        if (p.wrongBlinkHold >= 0.48 && p.wrongBlinkCooldown <= 0) {
          p.wrongBlinkHold = 0;
          p.wrongBlinkCooldown = 3.5;
          this.awardPoints(100, 'FALSCHBLINKER!', 'blue', '😜', 'medium');
        }
      } else {
        p.wrongBlinkHold = Math.max(0, p.wrongBlinkHold - dt * 2);
      }
    } else {
      p.blinkPhaseOn = false;
      p.wrongBlinkHold = 0;
    }

    // 6. Center-Line Straddling ("Mittelspur-Schleicher")
    const isCenterLine = Math.abs(p.d) < 1.35 && p.speedKmh > 8;
    if (isCenterLine) {
      p.centerLineTimer += dt;
      if (p.centerLineTimer >= 2.2) {
        p.centerLineTimer = 0;
        this.awardPoints(25, 'MITTELSPUR-SCHLEICHER!', '', '😏', 'small');
      }
    } else {
      p.centerLineTimer = Math.max(0, p.centerLineTimer - dt);
    }
  }

  updateCamera(dt) {
    if (this.mode === 'title' || this.mode === 'results') {
      // Celebratory orbit around the VW Golf Plus & yellow umbrella!
      this.titleAngle += dt * 0.42;
      const center = this.kart.root.position;
      const dist = 8.4;
      this.camera.position.set(
        center.x + Math.sin(this.titleAngle) * dist,
        center.y + 3.4,
        center.z + Math.cos(this.titleAngle) * dist
      );
      this.camera.lookAt(center.x, center.y + 1.6, center.z);
      return;
    }

    // Classic Mario Kart chase camera behind the Golf Plus
    const frame = this.track.sampleAt(this.player.s);
    const kPos = this.kart.root.position;

    const desiredPos = kPos
      .clone()
      .addScaledVector(frame.tangent, -9.6)
      .addScaledVector(frame.right, -this.player.steerInput * 0.7)
      .add(new THREE.Vector3(0, 4.6, 0));

    const desiredLook = kPos
      .clone()
      .addScaledVector(frame.tangent, 12)
      .add(new THREE.Vector3(0, 1.5, 0));

    const smooth = Math.min(1, dt * 7.5);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, smooth);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.track.update(dt);

    if (this.mode === 'countdown') {
      this.countdownTimer -= dt;
      const cInt = Math.ceil(this.countdownTimer);
      if (cInt !== this.lastCountdownInt && cInt > 0) {
        this.lastCountdownInt = cInt;
        this.hud.showCountdown(String(cInt));
        this.sound.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.mode = 'playing';
        this.hud.showCountdown('LOS SCHLEICHEN!');
        this.sound.playCountdown(true);
        this.sound.startMusic();
        setTimeout(() => this.hud.showCountdown(''), 750);
      }
    } else if (this.mode === 'playing') {
      this.timeLeft -= dt;
      const prevS = this.updatePlayerControls(dt);
      this.updateMechanics(dt, prevS);

      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.mode = 'results';
        this.touch.resetAll();
        this.sound.stopMusic();
        this.sound.updateEngine(0, false);
        this.sound.playBonus('big');
        this.hud.setZoneBanner('');
        this.hud.showResults(this.score, this.stats);
      }
    }

    // Update Kart Visuals, Playful VFX & Engine Audio
    this.kart.updateVisuals(dt, this.player);
    this.vfx.update(dt, this.kart.root, this.player);
    this.sound.updateEngine(this.player.speedKmh, this.mode === 'playing');

    // Update HUD while playing / countdown
    if (this.mode === 'playing' || this.mode === 'countdown') {
      this.hud.update(dt, {
        score: this.score,
        multiplier: this.multiplier,
        trappedCount: this.trappedCount,
        timeLeft: this.timeLeft,
        speedKmh: Math.abs(this.player.speedKmh),
        blinker: this.player.blinker,
        blinkPhaseOn: this.player.blinkPhaseOn,
        umbrellaActive: this.player.umbrellaActive,
        isCenterLine: Math.abs(this.player.d) < 1.35 && this.player.speedKmh > 8,
        isDauerblinker: this.player.blinker !== null && this.player.blinkerDuration >= 6.0,
        inSnailZone: this.track.isInSnailZone(this.player.s) !== null,
        player: this.player,
        trafficCars: this.traffic.cars,
        track: this.track,
      });
      this.touch.syncBlinkerVisuals(this.player.blinker, this.player.blinkPhaseOn);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
