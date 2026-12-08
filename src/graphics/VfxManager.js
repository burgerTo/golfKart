import * as THREE from 'three';

/**
 * Playful Mario-Kart-style 3D particle VFX:
 * - Cute cartoon exhaust puffs
 * - Umbrella airbrake wind streaks
 * - Brake dust puffs
 * - Golden bonus sparkles when scoring points
 */
export class VfxManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];

    this.puffGeo = new THREE.SphereGeometry(0.18, 8, 8);
    this.sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
    this.streakGeo = new THREE.CapsuleGeometry(0.035, 0.75, 4, 6);
    this.streakGeo.rotateX(Math.PI / 2);

    this.exhaustTimer = 0;
    this.windTimer = 0;
    this.brakeTimer = 0;
  }

  spawnParticle(geo, color, pos, vel, { life = 0.7, startScale = 0.6, endScale = 1.8, opacity = 0.85, rotY = 0 } = {}) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.7,
      metalness: 0.0,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.rotation.y = rotY;
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);

    this.particles.push({
      mesh,
      mat,
      vel: vel.clone(),
      age: 0,
      life,
      startScale,
      endScale,
      baseOpacity: opacity,
    });
  }

  spawnBonusBurst(worldPos, count = 10) {
    const colors = [0xffd426, 0xfff3a1, 0x38bdf8, 0x4ade80];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 2.6 + Math.random() * 2.4;
      const pos = worldPos.clone().add(new THREE.Vector3(0, 2.2, 0));
      const vel = new THREE.Vector3(Math.cos(ang) * spd, 3.2 + Math.random() * 2.6, Math.sin(ang) * spd);
      this.spawnParticle(this.sparkGeo, colors[i % colors.length], pos, vel, {
        life: 0.65 + Math.random() * 0.25,
        startScale: 1.1,
        endScale: 0.1,
        opacity: 0.95,
      });
    }
  }

  update(dt, kartRoot, player) {
    // Emit exhaust puffs
    this.exhaustTimer -= dt;
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(kartRoot.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(kartRoot.quaternion);

    if (this.exhaustTimer <= 0) {
      this.exhaustTimer = player.speedKmh > 12 ? 0.11 : 0.28;
      const exhaustPos = kartRoot.position
        .clone()
        .addScaledVector(forward, -2.25)
        .addScaledVector(right, -0.68)
        .add(new THREE.Vector3(0, 0.34, 0));
      const vel = forward.clone().multiplyScalar(-1.6).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.9, (Math.random() - 0.5) * 0.5));
      this.spawnParticle(this.puffGeo, 0xf1f5f9, exhaustPos, vel, {
        life: 0.55,
        startScale: 0.45,
        endScale: 1.65,
        opacity: 0.62,
      });
    }

    // Emit wind streaks when Yellow Umbrella Airbrake is active!
    if (player.umbrellaActive && player.speedKmh > 6) {
      this.windTimer -= dt;
      if (this.windTimer <= 0) {
        this.windTimer = 0.045;
        const sideOff = (Math.random() - 0.5) * 2.6;
        const heightOff = 2.0 + Math.random() * 1.4;
        const pos = kartRoot.position
          .clone()
          .addScaledVector(forward, 1.4)
          .addScaledVector(right, sideOff)
          .add(new THREE.Vector3(0, heightOff, 0));
        const vel = forward.clone().multiplyScalar(-(8 + player.speedKmh * 0.18));
        this.spawnParticle(this.streakGeo, 0xffffff, pos, vel, {
          life: 0.32,
          startScale: 0.9,
          endScale: 0.4,
          opacity: 0.78,
          rotY: kartRoot.rotation.y,
        });
      }
    }

    // Brake dust puffs when braking sharply
    if ((player.isBraking || player.umbrellaActive) && player.speedKmh > 14) {
      this.brakeTimer -= dt;
      if (this.brakeTimer <= 0) {
        this.brakeTimer = 0.08;
        for (const side of [-1, 1]) {
          const pos = kartRoot.position
            .clone()
            .addScaledVector(forward, -1.25)
            .addScaledVector(right, side * 1.05)
            .add(new THREE.Vector3(0, 0.22, 0));
          const vel = new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.85, (Math.random() - 0.5) * 1.1);
          this.spawnParticle(this.puffGeo, 0xe2e8f0, pos, vel, {
            life: 0.42,
            startScale: 0.55,
            endScale: 1.45,
            opacity: 0.55,
          });
        }
      }
    }

    // Advance & recycle particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.95);
      p.mesh.rotation.x += dt * 2.5;
      p.mesh.rotation.z += dt * 1.8;

      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(s);
      p.mat.opacity = p.baseOpacity * (1 - t);
    }
  }
}
