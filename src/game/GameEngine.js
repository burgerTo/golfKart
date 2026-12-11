import * as THREE from 'three';
import { Track, HALF_ROAD } from '../world/Track.js';
import { GolfPlusKart } from '../entities/GolfPlusKart.js';
import { TrafficManager } from '../entities/TrafficManager.js';
import { PickupManager } from '../entities/PickupManager.js';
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMobile ? 1.25 : 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.frameCounter = 0;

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

    // Reusable scratch objects to avoid per-frame GC allocations
    this._sampleFrame = {
      s: 0,
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      curvature: 0,
    };
    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    this._kartVisualState = {
      speedKmh: 0,
      steerInput: 0,
      isBraking: false,
      umbrellaActive: false,
      blinker: null,
      blinkPhaseOn: false,
      hazardActive: false,
      hazardFlashOn: false,
    };
    this._hudState = {};

    this.setupLights();

    this.track = new Track(this.scene);
    this.kart = new GolfPlusKart(this.scene);
    this.traffic = new TrafficManager(this.scene, this.track);
    this.pickups = new PickupManager(this.scene, this.track);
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
    sun.position.set(42, 68, 32);
    sun.castShadow = true;
    const shadowSize = this.isMobile ? 512 : 1024;
    sun.shadow.mapSize.width = shadowSize;
    sun.shadow.mapSize.height = shadowSize;
    sun.shadow.bias = -0.0005;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 170;
    const d = 52;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;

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
      hazardFeverTimer: 0,
      hazardFlashTimer: 0,
      hazardFlashOn: false,
      bumpPushTimer: 0,
      bumpPushVel: 0,
    };

    this.score = 0;
    this.multiplier = 1;
    this.trappedCount = 0;
    this.stauLengthMeters = 0;
    this.timeLeft = ROUND_DURATION;
    this.countdownTimer = 0;
    this.lastCountdownInt = 4;

    this.stats = {
      maxStau: 0,
      blocks: 0,
      overtaken: 0,
      redLights: 0,
      greenWaits: 0,
      snailCorners: 0,
      umbrellaShocks: 0,
      nearMisses: 0,
      bumps: 0,
      pickups: 0,
    };

    this.traffic.reset(this.player.s);
    this.pickups.reset();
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
        this.touch.vibrate([18, 25, 28]);
        this.awardPoints(150, 'BREMS-SCHOCK!', 'blue', '☂️', 'big');
      }
    }
  }

  startGame() {
    this.sound.init();
    this.sound.stopMusic();
    this.touch.resetForNewRun();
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

  getEffectiveMultiplier() {
    return this.multiplier * (this.player.hazardFeverTimer > 0 ? 2 : 1);
  }

  awardPoints(basePts, label, colorClass = '', mood = '😏', soundType = 'small', skipSound = false) {
    const pts = Math.round(basePts * this.getEffectiveMultiplier());
    this.score += pts;
    this.hud.addPopup(`+${pts} ${label}`, colorClass, mood);
    this.kart.triggerSmugGlance();
    this.vfx.spawnBonusBurst(this.kart.root.position, soundType === 'big' ? 14 : 7);
    if (!skipSound) this.sound.playBonus(soundType);
  }

  applyPenalty(pts, label, mood = '😬') {
    this.score = Math.max(0, this.score - pts);
    this.hud.addPopup(`-${pts} ${label}`, 'penalty', mood);
  }

  onPickupCollected(item) {
    this.stats.pickups++;
    this.sound.playPickup(item.type);
    if (item.type === 'broetchen') {
      this.awardPoints(150, 'SONNTAGS-BRÖTCHEN! 🥐', '', '😋', 'medium', true);
    } else if (item.type === 'warnblinker') {
      this.player.hazardFeverTimer = 8.0;
      this.player.hazardFlashTimer = 0;
      this.player.hazardFlashOn = true;
      this.awardPoints(100, 'WARNBLINKER-FIEBER! 2× ⚠️', '', '🤩', 'big', true);
    } else if (item.type === 'kaffee') {
      this.timeLeft += 5;
      this.awardPoints(100, 'KAFFEEPAUSE! +5s ☕', 'blue', '😌', 'big', true);
    }
  }

  syncKartTransform() {
    const frame = this.track.sampleAt(this.player.s, this._sampleFrame);
    this.kart.root.position.set(
      frame.pos.x + frame.right.x * this.player.d,
      0,
      frame.pos.z + frame.right.z * this.player.d
    );

    // Slight visual yaw when steering laterally
    const baseYaw = Math.atan2(frame.tangent.x, frame.tangent.z);
    const steerYaw = -this.player.steerInput * Math.min(this.player.speedKmh / 35, 1) * 0.2;
    this.kart.root.rotation.y = baseYaw + steerYaw;
  }

  updatePlayerControls(dt) {
    const p = this.player;
    const t = this.touch.state;
    const keyGas = this.keys.has('ArrowUp') || this.keys.has('KeyW');
    const keyBrake = this.keys.has('ArrowDown') || this.keys.has('KeyS');
    const keyLeft = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const keyRight = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const umbrella = this.keys.has('Space') || t.umbrella;

    const keySteer = (keyRight ? 1 : 0) - (keyLeft ? 1 : 0);
    p.steerInput = Math.abs(t.steer) > 0.001 ? t.steer : keySteer;
    p.umbrellaActive = umbrella;
    p.isBraking = keyBrake;

    const maxSpeed = 56; // Cozy Golf Plus top speed (km/h)

    if (umbrella) {
      // Dramatic Umbrella Airbrake! (Temporarily overrides Tempomat; auto-resumes on release)
      p.speedKmh = Math.max(0, p.speedKmh - 64 * dt);
    } else if (keyGas) {
      p.speedKmh = Math.min(maxSpeed, p.speedKmh + 28 * dt);
    } else if (keyBrake) {
      p.speedKmh = Math.max(-10, p.speedKmh - 42 * dt);
    } else if (this.touch.isTouchDevice) {
      // Mobile Tempomat: smoothly accelerate or brake toward target speed
      const target = Math.max(0, Math.min(maxSpeed, t.targetSpeedKmh));
      const diff = target - p.speedKmh;
      if (diff > 0.15) {
        p.speedKmh = Math.min(target, p.speedKmh + 28 * dt);
      } else if (diff < -0.15) {
        p.speedKmh = Math.max(target, p.speedKmh - 36 * dt);
        if (diff < -3.0) p.isBraking = true;
      } else {
        p.speedKmh = target;
      }
    } else {
      // Gentle Sunday-driver coasting (desktop)
      if (p.speedKmh > 0) p.speedKmh = Math.max(0, p.speedKmh - 11 * dt);
      else if (p.speedKmh < 0) p.speedKmh = Math.min(0, p.speedKmh + 18 * dt);
    }

    // Advance along track
    const prevS = p.s;
    p.s = this.track.wrapS(p.s + (p.speedKmh / 3.6) * dt);

    // Lateral steering (responsive even at slow speed so you can block cleanly!)
    const steerSpeed = 6.2 + Math.min(Math.abs(p.speedKmh) / 14, 4.0);
    p.d += p.steerInput * steerSpeed * dt;

    // Bouncy lateral nudge back toward right lane after a Gegenverkehr bump
    if (p.bumpPushTimer > 0) {
      p.bumpPushTimer = Math.max(0, p.bumpPushTimer - dt);
      p.d += p.bumpPushVel * dt;
    }

    p.d = THREE.MathUtils.clamp(p.d, -HALF_ROAD + 1.35, HALF_ROAD - 1.35);

    this.syncKartTransform();
    return prevS;
  }

  updateMechanics(dt, prevS) {
    const p = this.player;

    // 0. Warnblinker-Fieber timer & synchronized 4-corner hazard flash
    if (p.hazardFeverTimer > 0) {
      p.hazardFeverTimer = Math.max(0, p.hazardFeverTimer - dt);
      p.hazardFlashTimer += dt;
      if (p.hazardFlashTimer >= 0.26) {
        p.hazardFlashTimer = 0;
        p.hazardFlashOn = !p.hazardFlashOn;
      }
    } else {
      p.hazardFlashOn = false;
    }

    // 0b. Road Pickups (🥐 Brötchen, ⚠️ Warnblinker-Fieber, ☕ Kaffeepause)
    this.pickups.update(dt, p, (item) => this.onPickupCollected(item));

    // 1. Traffic Jam Multiplier, Overtake Sting & Gegenverkehr
    const trafficInfo = this.traffic.update(dt, p, {
      onNpcHonk: (car) => {
        this.sound.playHorn(car.style.hornPitch);
      },
      onPlayerBlockedNpc: () => {
        this.stats.blocks++;
        this.awardPoints(75, 'ÜBERHOLER BLOCKIERT!', '', '😂', 'medium');
      },
      onNpcOvertookPlayer: (car) => {
        this.stats.overtaken++;
        this.sound.playHorn(car.style.hornPitch * 1.08);
        this.sound.playPenalty();
        this.applyPenalty(75, 'ÜBERHOLT!', '😤');
      },
      onOncomingBump: (car) => {
        this.stats.bumps++;
        p.speedKmh = Math.min(p.speedKmh, 14);
        p.bumpPushTimer = 0.34;
        p.bumpPushVel = 13.5;
        this.kart.triggerBumpWobble();
        this.sound.playCartoonBump();
        this.sound.playHorn(car.style.hornPitch);
        this.touch.vibrate([35, 25, 45]);
        this.applyPenalty(150, 'BLECHSCHADEN!', '😵');
      },
      onOncomingNearMiss: () => {
        this.stats.nearMisses++;
        this.sound.playNearMiss();
        this.awardPoints(120, 'KNAPP DANEBEN!', 'blue', '😅', 'medium', true);
      },
    });

    this.trappedCount = trafficInfo.trappedCount;
    this.stauLengthMeters = trafficInfo.stauLengthMeters || 0;
    if (this.trappedCount > this.stats.maxStau) this.stats.maxStau = this.trappedCount;

    if (this.trappedCount === 0) this.multiplier = 1;
    else if (this.trappedCount <= 2) this.multiplier = 2;
    else if (this.trappedCount === 3) this.multiplier = 3;
    else if (this.trappedCount === 4) this.multiplier = 4;
    else this.multiplier = 5;

    if (this.trappedCount > 0) {
      this.score += this.trappedCount * 14 * this.getEffectiveMultiplier() * dt;
    }

    // 2. Inverted Traffic Lights (Wait at GREEN, Drive through RED!)
    let bannerText = '';
    let bannerProgress = null;
    let bannerBarClass = '';

    for (const tl of this.track.trafficLights) {
      const prevDist = this.track.signedDistanceS(prevS, tl.s);
      const curDist = this.track.signedDistanceS(p.s, tl.s);

      // Approaching stop zone (0..22m before light)
      if (curDist > 0 && curDist < 22) {
        if (tl.state === 'green') {
          bannerText = '🟢 GRÜNE AMPEL — ANHALTEN FÜR BONUS!';
          if (curDist < 15) {
            if (p.speedKmh < 12) {
              p.greenWaitTimer += dt;
              if (p.greenWaitTimer >= 1.25) {
                p.greenWaitTimer = 0;
                this.stats.greenWaits++;
                this.awardPoints(45, 'GRÜN-WARTER!', 'green', '😌', 'small');
              }
            } else {
              p.greenWaitTimer = Math.max(0, p.greenWaitTimer - dt * 1.5);
            }
            bannerProgress = p.greenWaitTimer / 1.25;
            bannerBarClass = 'green';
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
      if (p.snailZoneId !== snailZone.id) {
        p.snailZoneId = snailZone.id;
        p.snailZoneProgress = 0;
      }
      const alreadyAwarded = p.snailZoneAwardedId === snailZone.id;
      if (p.speedKmh < 16 && p.speedKmh > 0.8 && !alreadyAwarded) {
        p.snailZoneProgress += dt;
        if (p.snailZoneProgress >= 1.45) {
          p.snailZoneAwardedId = snailZone.id;
          this.stats.snailCorners++;
          this.awardPoints(200, 'SCHLEICH-KURVE!', '', '🐌', 'big');
        }
      }
      if (!bannerText) {
        const done = p.snailZoneAwardedId === snailZone.id;
        bannerText = done
          ? `🐌 ${snailZone.name.toUpperCase()} — GEMEISTERT! ✓`
          : `🐌 ${snailZone.name.toUpperCase()} — UNTER 15 KM/H SCHLEICHEN!`;
        bannerProgress = done ? 1 : p.snailZoneProgress / 1.45;
        bannerBarClass = done ? 'done' : '';
      }
    } else {
      p.snailZoneId = null;
      p.snailZoneProgress = 0;
      p.snailZoneAwardedId = null;
    }

    this.hud.setZoneBanner(bannerText, bannerProgress, bannerBarClass);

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
      // Celebratory close-up orbit showcasing the VW Golf Plus, driver likeness & yellow umbrella!
      this.titleAngle += dt * 0.42;
      const center = this.kart.root.position;
      const dist = 6.8;
      this.camera.position.set(
        center.x + Math.sin(this.titleAngle) * dist,
        center.y + 2.95,
        center.z + Math.cos(this.titleAngle) * dist
      );
      this.camera.lookAt(center.x, center.y + 1.78, center.z);
      return;
    }

    // Classic Mario Kart chase camera behind the Golf Plus
    const frame = this.track.sampleAt(this.player.s, this._sampleFrame);
    const kPos = this.kart.root.position;

    this._desiredPos
      .copy(kPos)
      .addScaledVector(frame.tangent, -9.6)
      .addScaledVector(frame.right, -this.player.steerInput * 0.7);
    this._desiredPos.y += 4.6;

    this._desiredLook
      .copy(kPos)
      .addScaledVector(frame.tangent, 12);
    this._desiredLook.y += 1.5;

    const smooth = Math.min(1, dt * 7.5);
    this.camPos.lerp(this._desiredPos, smooth);
    this.camLook.lerp(this._desiredLook, smooth);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    if (document.hidden) {
      this.lastTime = now;
      return;
    }

    // Cap to ~60 FPS in gameplay (prevents 120/144/240Hz displays burning 2-4x CPU)
    // and ~30 FPS on static Title / Results overlays.
    const isMenu = this.mode === 'title' || this.mode === 'results';
    const minFrameMs = isMenu ? 31 : 15.2;
    const elapsedMs = now - this.lastTime;
    if (elapsedMs < minFrameMs) return;

    const dt = Math.min(0.05, elapsedMs / 1000);
    this.lastTime = now;
    this.frameCounter++;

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
        this.touch.resetActiveTouches();
        this.sound.stopMusic();
        this.sound.updateEngine(0, false);
        this.sound.playBonus('big');
        this.hud.setZoneBanner('');
        this.hud.showResults(this.score, this.stats);
      }
    }

    // Update Kart Visuals, Playful VFX & Engine Audio (reusing state object)
    const p = this.player;
    const hazardActive = p.hazardFeverTimer > 0;
    const kv = this._kartVisualState;
    kv.speedKmh = p.speedKmh;
    kv.steerInput = p.steerInput;
    kv.isBraking = p.isBraking;
    kv.umbrellaActive = p.umbrellaActive;
    kv.blinker = p.blinker;
    kv.blinkPhaseOn = p.blinkPhaseOn;
    kv.hazardActive = hazardActive;
    kv.hazardFlashOn = p.hazardFlashOn;

    this.kart.updateVisuals(dt, kv);
    this.vfx.update(dt, this.kart.root, p);
    this.sound.updateEngine(p.speedKmh, this.mode === 'playing');

    // Keep tight directional shadow frustum centered on the player's Golf Plus
    // and update the shadow map at 30 Hz (every 2nd rendered frame) to halve shadow pass cost.
    if (this.sunLight && (this.frameCounter & 1) === 0) {
      const kp = this.kart.root.position;
      this.sunLight.target.position.set(kp.x, 0, kp.z);
      this.sunLight.position.set(kp.x + 42, 68, kp.z + 32);
      this.renderer.shadowMap.needsUpdate = true;
    }

    // Update HUD while playing / countdown
    if (this.mode === 'playing' || this.mode === 'countdown') {
      const hs = this._hudState;
      hs.score = this.score;
      hs.multiplier = this.multiplier;
      hs.effectiveMultiplier = this.getEffectiveMultiplier();
      hs.trappedCount = this.trappedCount;
      hs.stauLengthMeters = this.stauLengthMeters;
      hs.timeLeft = this.timeLeft;
      hs.speedKmh = Math.abs(p.speedKmh);
      hs.blinker = p.blinker;
      hs.blinkPhaseOn = p.blinkPhaseOn;
      hs.hazardActive = hazardActive;
      hs.hazardFlashOn = p.hazardFlashOn;
      hs.hazardFeverTimer = p.hazardFeverTimer;
      hs.umbrellaActive = p.umbrellaActive;
      hs.isCenterLine = Math.abs(p.d) < 1.35 && p.speedKmh > 8;
      hs.isDauerblinker = p.blinker !== null && p.blinkerDuration >= 6.0;
      hs.inSnailZone = this.track.isInSnailZone(p.s) !== null;
      hs.player = p;
      hs.trafficCars = this.traffic.cars;
      hs.track = this.track;

      this.hud.update(dt, hs);
      this.touch.syncBlinkerVisuals(p.blinker, p.blinkPhaseOn);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
