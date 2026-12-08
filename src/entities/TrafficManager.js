import * as THREE from 'three';
import { HALF_ROAD } from '../world/Track.js';
import {
  createCarPaintMaterial,
  createToyMaterial,
  createGlassMaterial,
  createChromeMaterial,
  createRoundedBoxGeometry,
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

export class TrafficManager {
  constructor(scene, track) {
    this.scene = scene;
    this.track = track;
    this.cars = [];

    this.rageTex = createComicBubbleTexture('💢 PLATZ!', '#fef2f2', '#dc2626', '#991b1b');
    this.honkTex = createComicBubbleTexture('📢 HUP!', '#fefce8', '#eab308', '#854d0e');

    this.tireMat = createToyMaterial(0x18181b, { roughness: 0.85 });
    this.rimMat = createChromeMaterial();
    this.darkTrimMat = createToyMaterial(0x1f2937, { roughness: 0.75 });
    this.glassMat = createGlassMaterial(0x1d3f5e, 0.86);

    for (let i = 0; i < NPC_STYLES.length; i++) {
      const style = NPC_STYLES[i];
      const car = this.createNpcCar(style, i);
      this.cars.push(car);
      this.scene.add(car.mesh);
    }

    this.reset(0);
  }

  createNpcCar(style, index) {
    const mesh = new THREE.Group();
    const wheels = [];

    const bodyMat = createCarPaintMaterial(style.color, {
      metalness: style.isVan ? 0.15 : 0.38,
      roughness: style.isVan ? 0.34 : 0.22,
      clearcoat: 0.9,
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

      const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bodyMat);
      mirror.scale.set(1.25, 0.8, 0.9);
      mirror.position.set(sx * (style.w * 0.54), lowerH + 0.32, cabinZ + cabinL * 0.42);
      mesh.add(mirror);
    }

    // Chunky rounded spinning wheels with bright alloy rims
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.30, 14);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wGroup = new THREE.Group();
        wGroup.position.set(sx * (style.w * 0.49), 0.38, sz * (style.l * 0.31));
        const tire = new THREE.Mesh(wheelGeo, this.tireMat);
        tire.rotation.z = Math.PI / 2;
        tire.castShadow = true;
        const rim = new THREE.Mesh(rimGeo, this.rimMat);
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
      const hl = new THREE.Mesh(createRoundedBoxGeometry(0.38, 0.20, 0.10, 0.06, 2), headMat);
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
      const tl = new THREE.Mesh(createRoundedBoxGeometry(0.42, 0.20, 0.10, 0.06, 2), tailMat);
      tl.position.set(sx * (style.w * 0.33), 0.74, -style.l / 2 - 0.01);
      mesh.add(tl);
    }

    // Floating comic speech bubble above roof ("HUP!" / "💢 PLATZ!")
    const spriteMat = new THREE.SpriteMaterial({ map: this.rageTex, transparent: true, opacity: 0 });
    const rageSprite = new THREE.Sprite(spriteMat);
    rageSprite.scale.set(2.4, 1.2, 1);
    rageSprite.position.set(0, style.h + 1.35, 0);
    mesh.add(rageSprite);

    return {
      id: index,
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
      rage: 0,
    };
  }

  reset(playerS) {
    this.cars.forEach((car, i) => {
      car.s = this.track.wrapS(playerS - (16 + i * 13));
      car.d = i % 2 === 0 ? -3.0 : 3.0;
      car.targetD = car.d;
      car.speedKmh = car.style.cruiseKmh * 0.75;
      car.isBlocked = false;
      car.isFlashing = false;
      car.honkCooldown = 1.0 + i * 0.45;
      car.laneSwitchTimer = 1.5;
      car.blockAwardCooldown = 0;
      car.rage = 0;
      this.syncMesh(car);
    });
  }

  syncMesh(car) {
    const frame = this.track.sampleAt(car.s);
    const pos = frame.pos.clone().addScaledVector(frame.right, car.d);
    car.mesh.position.set(pos.x, 0, pos.z);
    car.mesh.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
  }

  update(dt, player, callbacks) {
    let trappedCount = 0;
    let closestBehindDist = Infinity;

    for (const car of this.cars) {
      if (car.honkCooldown > 0) car.honkCooldown -= dt;
      if (car.blockAwardCooldown > 0) car.blockAwardCooldown -= dt;
      if (car.laneSwitchTimer > 0) car.laneSwitchTimer -= dt;

      // Signed distance from car to player: positive means player is AHEAD of car
      const distToPlayer = this.track.signedDistanceS(car.s, player.s);

      // If car escaped far ahead of player, respawn behind player so the jam keeps flowing
      if (distToPlayer < -55) {
        car.s = this.track.wrapS(player.s - (42 + Math.random() * 25));
        car.d = Math.random() < 0.5 ? -3.2 : 3.2;
        car.targetD = car.d;
        car.speedKmh = car.style.cruiseKmh * 0.85;
        car.rage = 0;
      }

      // If car fell way too far behind, pull it gently closer
      if (distToPlayer > 95) {
        car.s = this.track.wrapS(player.s - 52);
        car.speedKmh = car.style.cruiseKmh;
      }

      let desiredSpeed = car.style.cruiseKmh;
      car.isBlocked = false;
      car.isFlashing = false;

      // Check interaction with player when approaching from behind (0 < distToPlayer < 34m)
      if (distToPlayer > 0 && distToPlayer < 34) {
        const lateralGap = Math.abs(car.d - player.d);

        // Try to pick the more open side of the road to overtake
        if (car.laneSwitchTimer <= 0 && distToPlayer < 22) {
          const roomLeft = player.d - (-HALF_ROAD + 1.5);
          const roomRight = (HALF_ROAD - 1.5) - player.d;
          if (roomLeft > roomRight + 0.5) {
            car.targetD = -HALF_ROAD + 2.2;
          } else if (roomRight > roomLeft + 0.5) {
            car.targetD = HALF_ROAD - 2.2;
          } else {
            car.targetD = car.d < 0 ? HALF_ROAD - 2.2 : -HALF_ROAD + 2.2;
          }
          car.laneSwitchTimer = 2.0 + Math.random() * 1.4;
        }

        // Are we blocked by the player's Golf Plus?
        if (distToPlayer < 14 && lateralGap < 2.95) {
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
        } else if (distToPlayer < 6.5 && lateralGap < 3.2) {
          desiredSpeed = Math.min(desiredSpeed, player.speedKmh);
          car.isBlocked = true;
        }
      } else {
        car.rage = Math.max(0, car.rage - dt * 0.5);
      }

      // Also avoid overlapping other NPC cars ahead in the same lane
      for (const other of this.cars) {
        if (other === car) continue;
        const gap = this.track.signedDistanceS(car.s, other.s);
        if (gap > 0 && gap < 10.5 && Math.abs(car.d - other.d) < 2.5) {
          desiredSpeed = Math.min(desiredSpeed, Math.max(0, other.speedKmh + (gap - 6.4) * 5));
          if (gap < 8.5 && other.isBlocked) {
            car.isBlocked = true;
            car.rage = Math.min(1, car.rage + dt * 0.5);
          }
        }
      }

      const accelRate = desiredSpeed < car.speedKmh ? 55 : 22;
      car.speedKmh += THREE.MathUtils.clamp(desiredSpeed - car.speedKmh, -accelRate * dt, accelRate * dt);
      car.speedKmh = Math.max(0, car.speedKmh);

      car.s = this.track.wrapS(car.s + (car.speedKmh / 3.6) * dt);

      const laneRate = 2.4 + Math.min(car.speedKmh / 25, 2.0);
      car.d = THREE.MathUtils.lerp(car.d, car.targetD, Math.min(1, dt * laneRate * 0.7));
      car.d = THREE.MathUtils.clamp(car.d, -HALF_ROAD + 1.6, HALF_ROAD - 1.6);

      // Spin NPC wheels
      const spin = (car.speedKmh / 3.6) * dt * 2.4;
      for (const w of car.wheels) w.rotation.x += spin;

      const updatedDist = this.track.signedDistanceS(car.s, player.s);
      if (updatedDist > 2.5 && updatedDist < 36) {
        trappedCount++;
        if (updatedDist < closestBehindDist) closestBehindDist = updatedDist;
      }

      const flashPulse = Math.sin(performance.now() * 0.022 + car.id) > 0;
      car.headMat.emissiveIntensity = car.isFlashing && flashPulse ? 4.4 : 0.75;
      car.tailMat.emissiveIntensity = car.isBlocked ? 2.6 : 0.45;

      if (car.rage > 0.25) {
        car.rageSprite.material.opacity = Math.min(1, car.rage);
        car.rageSprite.material.map = car.honkCooldown > 1.4 ? this.honkTex : this.rageTex;
        car.rageSprite.position.y = car.style.h + 1.35 + Math.sin(performance.now() * 0.012 + car.id) * 0.16;
      } else {
        car.rageSprite.material.opacity = 0;
      }

      this.syncMesh(car);
    }

    return { trappedCount, closestBehindDist };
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
