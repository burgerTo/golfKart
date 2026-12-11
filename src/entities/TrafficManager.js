import * as THREE from 'three';
import { HALF_ROAD } from '../world/Track.js';
import {
  createFastCarPaintMaterial,
  createToyMaterial,
  createFastGlassMaterial,
  createChromeMaterial,
  createRoundedBoxGeometry,
  mergeStaticChildren,
} from '../graphics/StylizedMaterials.js';

function createComicBubbleTexture(label, bg = '#fff7ed', border = '#ea580c', textColor = '#9a3412') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  // Rounded speech pill with little bottom tail
  const x = 18;
  const y = 16;
  const w = 220;
  const h = 76;
  const r = 34;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(148, y + h);
  ctx.lineTo(128, y + h + 24);
  ctx.lineTo(110, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '900 42px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, y + h / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const NPC_STYLES = [
  { name: 'Sportwagen', color: 0xef4444, w: 2.02, h: 1.24, l: 4.15, cruiseKmh: 72, hornPitch: 1.15, isVan: false },
  { name: 'SUV', color: 0x253247, w: 2.18, h: 1.78, l: 4.45, cruiseKmh: 68, hornPitch: 0.78, isVan: false },
  { name: 'Lieferwagen', color: 0xf8fafc, w: 2.22, h: 2.22, l: 4.85, cruiseKmh: 63, hornPitch: 0.65, isVan: true },
  { name: 'Flitzer', color: 0x2563eb, w: 1.94, h: 1.38, l: 3.85, cruiseKmh: 70, hornPitch: 1.05, isVan: false },
  { name: 'Kombi', color: 0xf97316, w: 2.04, h: 1.48, l: 4.35, cruiseKmh: 66, hornPitch: 0.92, isVan: false },
  { name: 'Limousine', color: 0x16a34a, w: 2.04, h: 1.42, l: 4.40, cruiseKmh: 69, hornPitch: 0.88, isVan: false },
];

const ONCOMING_STYLES = [
  { name: 'Gegen-Kombi', color: 0x8b5cf6, w: 2.02, h: 1.46, l: 4.25, cruiseKmh: 52, hornPitch: 1.02, isVan: false },
  { name: 'Post-Bulli', color: 0xfacc15, w: 2.18, h: 2.05, l: 4.65, cruiseKmh: 48, hornPitch: 0.72, isVan: true },
  { name: 'Gegen-Flitzer', color: 0x06b6d4, w: 1.96, h: 1.34, l: 3.95, cruiseKmh: 56, hornPitch: 1.12, isVan: false },
  { name: 'Handwerker-Bus', color: 0xe2e8f0, w: 2.20, h: 2.12, l: 4.75, cruiseKmh: 50, hornPitch: 0.68, isVan: true },
  { name: 'Kleinwagen', color: 0xec4899, w: 1.90, h: 1.38, l: 3.75, cruiseKmh: 54, hornPitch: 1.18, isVan: false },
  { name: 'Land-Kombi', color: 0x10b981, w: 2.04, h: 1.48, l: 4.30, cruiseKmh: 51, hornPitch: 0.90, isVan: false },
];

export class TrafficManager {
  constructor(scene, track) {
    this.scene = scene;
    this.track = track;
    this.cars = [];
    this.oncomingCars = [];

    this.rageTex = createComicBubbleTexture('💢 PLATZ!', '#fef2f2', '#dc2626', '#991b1b');
    this.honkTex = createComicBubbleTexture('📢 HUP!', '#fefce8', '#eab308', '#854d0e');

    this.tireMat = createToyMaterial(0x18181b, { roughness: 0.85 });
    this.rimMat = createChromeMaterial();
    this.darkTrimMat = createToyMaterial(0x1f2937, { roughness: 0.75 });
    this.glassMat = createFastGlassMaterial(0x1d3f5e, 0.86);

    // Shared geometries across all 12 NPC vehicles
    this.wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
    this.rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.30, 10);
    this.mirrorGeo = new THREE.SphereGeometry(0.11, 8, 6);
    this.headlightGeo = createRoundedBoxGeometry(0.38, 0.20, 0.10, 0.06, 2);
    this.taillightGeo = createRoundedBoxGeometry(0.42, 0.20, 0.10, 0.06, 2);

    // Reusable scratch objects (zero per-frame allocations)
    this._sampleFrame = {
      s: 0,
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      curvature: 0,
    };
    this._ordered = [];

    for (let i = 0; i < NPC_STYLES.length; i++) {
      const style = NPC_STYLES[i];
      const car = this.createNpcCar(style, i, false);
      this.cars.push(car);
      this._ordered.push(car);
      this.scene.add(car.mesh);
    }

    for (let i = 0; i < ONCOMING_STYLES.length; i++) {
      const style = ONCOMING_STYLES[i];
      const car = this.createNpcCar(style, 100 + i, true);
      this.oncomingCars.push(car);
      this.scene.add(car.mesh);
    }

    this.reset(0);
  }

  createNpcCar(style, index, isOncoming = false) {
    const mesh = new THREE.Group();
    const wheels = [];

    const bodyMat = createFastCarPaintMaterial(style.color, {
      metalness: style.isVan ? 0.15 : 0.34,
      roughness: style.isVan ? 0.34 : 0.22,
    });

    // Rounded lower body tub
    const lowerH = style.h * 0.48;
    const lower = new THREE.Mesh(
      createRoundedBoxGeometry(style.w, lowerH, style.l, 0.18, 4),
      bodyMat
    );
    lower.position.y = lowerH * 0.5 + 0.34;
    lower.castShadow = true;
    lower.receiveShadow = true;
    mesh.add(lower);

    // Lower bumper trim
    const bumper = new THREE.Mesh(
      createRoundedBoxGeometry(style.w + 0.04, 0.18, style.l + 0.04, 0.07, 2),
      this.darkTrimMat
    );
    bumper.position.y = 0.34;
    mesh.add(bumper);

    // Rounded cabin greenhouse
    const cabinL = style.isVan ? style.l * 0.82 : style.l * 0.54;
    const cabinH = style.h * 0.48;
    const cabinZ = style.isVan ? -0.14 : -0.18;
    const cabin = new THREE.Mesh(
      createRoundedBoxGeometry(style.w * 0.86, cabinH, cabinL, 0.18, 4),
      bodyMat
    );
    cabin.position.set(0, lowerH + cabinH * 0.44 + 0.28, cabinZ);
    cabin.castShadow = true;
    mesh.add(cabin);

    // Curved front & rear glass
    const wind = new THREE.Mesh(
      createRoundedBoxGeometry(style.w * 0.74, cabinH * 0.68, 0.08, 0.03, 2),
      this.glassMat
    );
    wind.position.set(0, cabin.position.y + 0.02, cabinZ + cabinL / 2 - 0.01);
    wind.rotation.x = style.isVan ? -0.18 : -0.35;
    mesh.add(wind);

    const rearGlass = new THREE.Mesh(
      createRoundedBoxGeometry(style.w * 0.72, cabinH * 0.62, 0.08, 0.03, 2),
      this.glassMat
    );
    rearGlass.position.set(0, cabin.position.y + 0.02, cabinZ - cabinL / 2 + 0.01);
    rearGlass.rotation.x = style.isVan ? 0.08 : 0.3;
    mesh.add(rearGlass);

    // Side windows & cute rounded side mirrors
    for (const sx of [-1, 1]) {
      const sWin = new THREE.Mesh(
        createRoundedBoxGeometry(0.08, cabinH * 0.58, cabinL * 0.74, 0.03, 2),
        this.glassMat
      );
      sWin.position.set(sx * (style.w * 0.42), cabin.position.y + 0.02, cabinZ);
      mesh.add(sWin);

      const mirror = new THREE.Mesh(this.mirrorGeo, bodyMat);
      mirror.scale.set(1.25, 0.8, 0.9);
      mirror.position.set(sx * (style.w * 0.54), lowerH + 0.32, cabinZ + cabinL * 0.42);
      mesh.add(mirror);
    }

    // Chunky rounded spinning wheels with bright alloy rims (shared geometries)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wGroup = new THREE.Group();
        wGroup.position.set(sx * (style.w * 0.49), 0.38, sz * (style.l * 0.31));
        const tire = new THREE.Mesh(this.wheelGeo, this.tireMat);
        tire.rotation.z = Math.PI / 2;
        const rim = new THREE.Mesh(this.rimGeo, this.rimMat);
        rim.rotation.z = Math.PI / 2;
        wGroup.add(tire, rim);
        mesh.add(wGroup);
        wheels.push(wGroup);
      }
    }

    // Front grille
    const grille = new THREE.Mesh(
      createRoundedBoxGeometry(style.w * 0.46, 0.20, 0.08, 0.04, 2),
      this.darkTrimMat
    );
    grille.position.set(0, 0.66, style.l / 2 + 0.01);
    mesh.add(grille);

    // Flashing high-beam rounded headlights (+Z front)
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff8b0,
      emissiveIntensity: 0.75,
      roughness: 0.15,
    });
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(this.headlightGeo, headMat);
      hl.position.set(sx * (style.w * 0.33), 0.74, style.l / 2 + 0.01);
      mesh.add(hl);
    }

    // Rounded brake lights (-Z rear)
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(this.taillightGeo, tailMat);
      tl.position.set(sx * (style.w * 0.33), 0.74, -style.l / 2 - 0.01);
      mesh.add(tl);
    }

    // Merge static body/trim/glass/light sub-meshes by material (14+ meshes -> 5 draw calls per NPC car!)
    mergeStaticChildren(mesh, new Set(wheels));

    // Floating comic speech bubble above roof ("HUP!" / "💢 PLATZ!")
    const spriteMat = new THREE.SpriteMaterial({ map: this.rageTex, transparent: true, opacity: 0 });
    const rageSprite = new THREE.Sprite(spriteMat);
    rageSprite.scale.set(2.4, 1.2, 1);
    rageSprite.position.set(0, style.h + 1.35, 0);
    rageSprite.visible = false;
    mesh.add(rageSprite);

    return {
      id: index,
      isOncoming,
      style,
      mesh,
      wheels,
      headMat,
      tailMat,
      rageSprite,
      s: 0,
      d: 0,
      targetD: 0,
      speedKmh: style.cruiseKmh * 0.7,
      isBlocked: false,
      isFlashing: false,
      honkCooldown: 1 + index * 0.4,
      laneSwitchTimer: 1.5,
      blockAwardCooldown: 0,
      overtakeAwardCooldown: 0,
      wasBehind: true,
      bumpCooldown: 0,
      nearMissCooldown: 0,
      wasAhead: false,
      rage: 0,
    };
  }

  reset(playerS) {
    this.cars.forEach((car, i) => {
      car.s = this.track.wrapS(playerS - (16 + i * 13));
      // Pursuing traffic cruises in the right lane (German Rechtsfahrgebot)
      car.d = 2.6 + (i % 2) * 0.7;
      car.targetD = car.d;
      car.speedKmh = car.style.cruiseKmh * 0.75;
      car.isBlocked = false;
      car.isFlashing = false;
      car.honkCooldown = 1.0 + i * 0.45;
      car.laneSwitchTimer = 1.5;
      car.blockAwardCooldown = 0;
      car.overtakeAwardCooldown = 0;
      car.wasBehind = true;
      car.rage = 0;
      this.syncMesh(car);
    });

    // Space 6 oncoming cars around the track in the left lane (Gegenverkehr!)
    const seg = this.track.length / this.oncomingCars.length;
    this.oncomingCars.forEach((car, i) => {
      car.s = this.track.wrapS(playerS + 95 + i * seg + (i % 2 === 0 ? 0 : 18));
      car.d = -3.65;
      car.targetD = -3.65;
      car.speedKmh = car.style.cruiseKmh;
      car.isBlocked = false;
      car.isFlashing = false;
      car.honkCooldown = 0;
      car.bumpCooldown = 0;
      car.nearMissCooldown = 0;
      car.wasAhead = true;
      car.rage = 0;
      this.syncMesh(car);
    });
  }

  isLeftLaneClearForNpc(npcS, lookAhead = 78, lookBehind = 10) {
    for (const oc of this.oncomingCars) {
      const distAhead = this.track.signedDistanceS(npcS, oc.s);
      if (distAhead > -lookBehind && distAhead < lookAhead) {
        return false;
      }
    }
    return true;
  }

  findSafeRespawnS(playerS, excludeCar, minBehind = 46) {
    // Pick a respawn spot behind the player that never overlaps any existing pursuing NPC
    let furthestBehind = minBehind;
    for (const other of this.cars) {
      if (other === excludeCar) continue;
      const distBehind = this.track.signedDistanceS(other.s, playerS);
      if (distBehind > 0 && distBehind < 120) {
        furthestBehind = Math.max(furthestBehind, distBehind + 10.5);
      }
    }
    return this.track.wrapS(playerS - (furthestBehind + Math.random() * 6));
  }

  syncMesh(car) {
    const frame = this.track.sampleAt(car.s, this._sampleFrame);
    car.mesh.position.set(
      frame.pos.x + frame.right.x * car.d,
      0,
      frame.pos.z + frame.right.z * car.d
    );
    const baseYaw = Math.atan2(frame.tangent.x, frame.tangent.z);
    car.mesh.rotation.y = car.isOncoming ? baseYaw + Math.PI : baseYaw;
  }

  update(dt, player, callbacks) {
    let trappedCount = 0;
    let closestBehindDist = Infinity;
    const now = performance.now();

    // 1. Update Gegenverkehr (Oncoming Traffic in left lane)
    for (const car of this.oncomingCars) {
      if (car.honkCooldown > 0) car.honkCooldown -= dt;
      if (car.bumpCooldown > 0) car.bumpCooldown -= dt;
      if (car.nearMissCooldown > 0) car.nearMissCooldown -= dt;

      const prevDistAhead = this.track.signedDistanceS(player.s, car.s);

      // Keep oncoming cars from ever catching up & overlapping each other in the left lane
      let oncomingSpeed = car.style.cruiseKmh;
      for (const other of this.oncomingCars) {
        if (other === car) continue;
        // Since oncoming cars move in -s direction, "other" is ahead of "car" when signedDistanceS(other.s, car.s) > 0
        const gapAhead = this.track.signedDistanceS(other.s, car.s);
        if (gapAhead > 0 && gapAhead < 14) {
          oncomingSpeed = Math.min(oncomingSpeed, Math.max(25, other.speedKmh - (14 - gapAhead) * 2.5));
        }
      }
      car.speedKmh = THREE.MathUtils.lerp(car.speedKmh, oncomingSpeed, Math.min(1, dt * 6));

      // Drive in opposite direction along the track spline
      car.s = this.track.wrapS(car.s - (car.speedKmh / 3.6) * dt);

      // Hard separation for oncoming cars
      for (const other of this.oncomingCars) {
        if (other === car) continue;
        const gapAhead = this.track.signedDistanceS(other.s, car.s);
        const minGap = (car.style.l + other.style.l) * 0.5 + 4.5;
        if (gapAhead >= 0 && gapAhead < minGap) {
          car.s = this.track.wrapS(other.s + minGap);
          car.speedKmh = Math.min(car.speedKmh, other.speedKmh);
        }
      }

      const spin = (car.speedKmh / 3.6) * dt * 2.4;
      for (const w of car.wheels) w.rotation.x += spin;

      const curDistAhead = this.track.signedDistanceS(player.s, car.s);
      const lateralGap = Math.abs(player.d - car.d);

      // Flash high beams & honk if player is in/near the oncoming lane ahead!
      car.isFlashing = curDistAhead > 4 && curDistAhead < 44 && lateralGap < 3.4;
      if (car.isFlashing) {
        car.rage = Math.min(1, car.rage + dt * 1.4);
        if (car.honkCooldown <= 0 && curDistAhead < 28) {
          car.honkCooldown = 2.6;
          if (callbacks?.onNpcHonk) callbacks.onNpcHonk(car);
        }
      } else {
        car.rage = Math.max(0, car.rage - dt * 1.2);
      }

      // Cartoon Bump collision check!
      if (Math.abs(curDistAhead) < 3.7 && lateralGap < 2.25 && car.bumpCooldown <= 0) {
        car.bumpCooldown = 2.4;
        car.nearMissCooldown = 2.4;
        car.rage = 1;
        if (callbacks?.onOncomingBump) callbacks.onOncomingBump(car);
      } else if (
        prevDistAhead > 0 &&
        curDistAhead <= 0 &&
        prevDistAhead < 22 &&
        car.bumpCooldown <= 0 &&
        car.nearMissCooldown <= 0 &&
        lateralGap < 3.85 &&
        player.speedKmh > 6
      ) {
        // Last-second dodge from Mittelspur / left lane -> Near-Miss Bonus!
        car.nearMissCooldown = 3.0;
        if (callbacks?.onOncomingNearMiss) callbacks.onOncomingNearMiss(car);
      }

      const flashPulse = Math.sin(now * 0.026 + car.id) > 0;
      car.headMat.emissiveIntensity = car.isFlashing && flashPulse ? 5.0 : 2.1;
      car.tailMat.emissiveIntensity = 0.55;

      if (car.rage > 0.3) {
        car.rageSprite.visible = true;
        car.rageSprite.material.opacity = Math.min(1, car.rage);
        car.rageSprite.material.map = this.honkTex;
        car.rageSprite.position.y = car.style.h + 1.35 + Math.sin(now * 0.014 + car.id) * 0.16;
      } else {
        car.rageSprite.visible = false;
      }

      this.syncMesh(car);
    }

    // 2. Update Pursuing NPC Traffic ("Genervte Hinterherfahrer")
    const hazardActive = (player.hazardFeverTimer || 0) > 0;
    const blockWidth = hazardActive ? 4.25 : 2.95;

    for (const car of this.cars) {
      if (car.honkCooldown > 0) car.honkCooldown -= dt;
      if (car.blockAwardCooldown > 0) car.blockAwardCooldown -= dt;
      if (car.overtakeAwardCooldown > 0) car.overtakeAwardCooldown -= dt;
      if (car.laneSwitchTimer > 0) car.laneSwitchTimer -= dt;

      // Signed distance from car to player: positive means player is AHEAD of car
      const distToPlayer = this.track.signedDistanceS(car.s, player.s);

      // If car escaped far ahead of player, respawn safely behind the queue in the right lane
      if (distToPlayer < -55) {
        car.s = this.findSafeRespawnS(player.s, car, 46);
        car.d = 2.6 + Math.random() * 0.9;
        car.targetD = car.d;
        car.speedKmh = car.style.cruiseKmh * 0.85;
        car.rage = 0;
        car.wasBehind = true;
      }

      // If car fell way too far behind, pull it gently closer without overlapping
      if (distToPlayer > 115) {
        car.s = this.findSafeRespawnS(player.s, car, 56);
        car.d = 3.0;
        car.targetD = 3.0;
        car.speedKmh = car.style.cruiseKmh;
        car.wasBehind = true;
      }

      let desiredSpeed = car.style.cruiseKmh;
      car.isBlocked = false;
      car.isFlashing = false;

      const leftClearToStart = this.isLeftLaneClearForNpc(car.s, 78, 10);
      const leftClearUrgent = this.isLeftLaneClearForNpc(car.s, 52, 6);

      // Check interaction with player when approaching from behind (0 < distToPlayer < 34m)
      if (distToPlayer > 0 && distToPlayer < 34) {
        car.wasBehind = true;
        const lateralGap = Math.abs(car.d - player.d);
        const roomLeft = player.d - (-HALF_ROAD + 1.5);
        const playerFarLeft = player.d < -2.4;

        // Overtaking decision: German Landstraße rules!
        // NPCs overtake on the LEFT ONLY when the oncoming lane is clear (no Gegenverkehr).
        // If Gegenverkehr is coming, they abort and stay stuck behind the Golf Plus!
        if (!leftClearUrgent && car.targetD < 0.5) {
          // Emergency abort: oncoming car closing in -> pull back behind player in right lane!
          car.targetD = Math.max(1.8, Math.min(HALF_ROAD - 2.0, player.d + 0.5));
          car.laneSwitchTimer = 1.2;
        } else if (car.laneSwitchTimer <= 0 && distToPlayer < 24) {
          if (playerFarLeft) {
            // Player drove all the way into the oncoming lane -> sneak past on the right
            car.targetD = HALF_ROAD - 2.1;
          } else if (leftClearToStart && roomLeft > 3.1) {
            // Oncoming lane is free & left side has space -> swing left to overtake!
            car.targetD = -3.45;
          } else {
            // Blocked by Gegenverkehr or center-line Golf Plus -> stay queued behind in right lane
            car.targetD = Math.max(1.8, Math.min(HALF_ROAD - 2.0, player.d));
          }
          car.laneSwitchTimer = 1.4 + Math.random() * 1.0;
        }

        // Are we blocked by the player's Golf Plus OR forced to wait for Gegenverkehr?
        const waitingForOncoming = !leftClearToStart && !playerFarLeft && distToPlayer < 16 && car.d > -1.2;
        if ((distToPlayer < 14 && lateralGap < blockWidth) || waitingForOncoming) {
          car.isBlocked = true;
          car.isFlashing = true;
          car.rage = Math.min(1, car.rage + dt * 0.9);
          const gapError = distToPlayer - 6.2;
          desiredSpeed = Math.max(0, player.speedKmh + gapError * 5.5);

          if (car.honkCooldown <= 0) {
            car.honkCooldown = 2.0 + Math.random() * 1.8;
            if (callbacks?.onNpcHonk) callbacks.onNpcHonk(car);
          }

          if (car.blockAwardCooldown <= 0 && Math.abs(player.steerInput) > 0.25 && distToPlayer < 11) {
            car.blockAwardCooldown = 3.2;
            if (callbacks?.onPlayerBlockedNpc) callbacks.onPlayerBlockedNpc(car);
          }
        } else if (distToPlayer < 6.5 && lateralGap < blockWidth + 0.25) {
          desiredSpeed = Math.min(desiredSpeed, player.speedKmh);
          car.isBlocked = true;
        }
      } else {
        car.rage = Math.max(0, car.rage - dt * 0.5);
        // Once past the player (or cruising far behind), return safely to the right lane!
        if (distToPlayer < -4 || distToPlayer >= 34) {
          car.targetD = 3.1;
        }
      }

      // Safety check: if still in the left lane while Gegenverkehr is dangerously close, tuck right & brake
      if (car.d < 0.2 && !leftClearUrgent) {
        car.targetD = 3.2;
        if (distToPlayer > 0 && distToPlayer < 18) {
          desiredSpeed = Math.min(desiredSpeed, Math.max(0, player.speedKmh - 6));
          car.isBlocked = true;
        }
      }

      // Also avoid overlapping other NPC cars ahead in the same lane (smooth braking queue)
      for (const other of this.cars) {
        if (other === car) continue;
        const gap = this.track.signedDistanceS(car.s, other.s);
        if (gap > 0 && gap < 14.5 && Math.abs(car.d - other.d) < 2.6) {
          desiredSpeed = Math.min(desiredSpeed, Math.max(0, other.speedKmh + (gap - 7.4) * 5.2));
          if (gap < 10.5 && other.isBlocked) {
            car.isBlocked = true;
            car.rage = Math.min(1, car.rage + dt * 0.55);
          }
        }
      }

      const accelRate = desiredSpeed < car.speedKmh ? 62 : 22;
      car.speedKmh += THREE.MathUtils.clamp(desiredSpeed - car.speedKmh, -accelRate * dt, accelRate * dt);
      car.speedKmh = Math.max(0, car.speedKmh);

      car.s = this.track.wrapS(car.s + (car.speedKmh / 3.6) * dt);

      const laneRate = 2.4 + Math.min(car.speedKmh / 25, 2.0);
      car.d = THREE.MathUtils.lerp(car.d, car.targetD, Math.min(1, dt * laneRate * 0.7));
      car.d = THREE.MathUtils.clamp(car.d, -HALF_ROAD + 1.6, HALF_ROAD - 1.6);

      // Spin NPC wheels
      const spin = (car.speedKmh / 3.6) * dt * 2.4;
      for (const w of car.wheels) w.rotation.x += spin;
    }

    // 3. Hard Anti-Overlap Separation Pass (guarantees crisp bumper-to-bumper Stau with ZERO overlapping!)
    // Sort pursuing cars from front-most (smallest signed dist behind player) to rear-most
    for (const car of this.cars) {
      car._sortDist = this.track.signedDistanceS(car.s, player.s);
    }
    const ordered = this._ordered;
    ordered.sort((a, b) => a._sortDist - b._sortDist);

    // First, prevent any NPC from clipping into the player's Golf Plus rear bumper
    for (const car of ordered) {
      const distBehindPlayer = this.track.signedDistanceS(car.s, player.s);
      const minPlayerGap = car.style.l * 0.5 + 3.4;
      if (distBehindPlayer > 0 && distBehindPlayer < minPlayerGap && Math.abs(car.d - player.d) < 2.45) {
        car.s = this.track.wrapS(player.s - minPlayerGap);
        car.speedKmh = Math.min(car.speedKmh, Math.max(0, player.speedKmh));
        car.isBlocked = true;
      }
    }

    // Second, enforce strict bumper-to-bumper separation between every pair of pursuing NPCs
    for (let i = 0; i < ordered.length; i++) {
      const front = ordered[i];
      for (let j = i + 1; j < ordered.length; j++) {
        const back = ordered[j];
        if (Math.abs(front.d - back.d) >= 2.45) continue;
        const gap = this.track.signedDistanceS(back.s, front.s);
        const minSpacing = (front.style.l + back.style.l) * 0.5 + 1.85;
        if (gap >= -1.0 && gap < minSpacing) {
          back.s = this.track.wrapS(front.s - minSpacing);
          back.speedKmh = Math.min(back.speedKmh, front.speedKmh);
          if (front.isBlocked) back.isBlocked = true;
        }
      }
    }

    // 4. Sync visuals, detect overtakes, and compute Stau count & total jam length (meters)
    let stauLengthMeters = 0;
    for (const car of this.cars) {
      const updatedDist = this.track.signedDistanceS(car.s, player.s);

      // Detect when a pursuing NPC successfully overtakes the player!
      if (car.wasBehind && updatedDist < -2.2 && updatedDist > -20 && car.overtakeAwardCooldown <= 0) {
        car.wasBehind = false;
        car.overtakeAwardCooldown = 6.0;
        if (callbacks?.onNpcOvertookPlayer) callbacks.onNpcOvertookPlayer(car);
      }

      if (updatedDist > 2.5 && updatedDist < 62) {
        trappedCount++;
        if (updatedDist < closestBehindDist) closestBehindDist = updatedDist;
        if (updatedDist > stauLengthMeters) stauLengthMeters = updatedDist;
      }

      const flashPulse = Math.sin(now * 0.022 + car.id) > 0;
      car.headMat.emissiveIntensity = car.isFlashing && flashPulse ? 4.4 : 0.75;
      car.tailMat.emissiveIntensity = car.isBlocked ? 2.6 : 0.45;

      if (car.rage > 0.25) {
        car.rageSprite.visible = true;
        car.rageSprite.material.opacity = Math.min(1, car.rage);
        car.rageSprite.material.map = car.honkCooldown > 1.4 ? this.honkTex : this.rageTex;
        car.rageSprite.position.y = car.style.h + 1.35 + Math.sin(now * 0.012 + car.id) * 0.16;
      } else {
        car.rageSprite.visible = false;
      }

      this.syncMesh(car);
    }

    return { trappedCount, closestBehindDist, stauLengthMeters: Math.round(stauLengthMeters) };
  }

  triggerShockHonkNear(playerS) {
    let shockedAny = false;
    for (const car of this.cars) {
      const dist = this.track.signedDistanceS(car.s, playerS);
      if (dist > 2 && dist < 17) {
        car.rage = 1;
        car.isFlashing = true;
        car.honkCooldown = 1.6;
        car.speedKmh = Math.max(0, car.speedKmh * 0.45);
        shockedAny = true;
      }
    }
    return shockedAny;
  }
}
