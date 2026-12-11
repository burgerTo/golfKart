import * as THREE from 'three';

/**
 * GPU-Instanced, zero-allocation particle VFX pool:
 * - Cute cartoon exhaust puffs
 * - Umbrella airbrake wind streaks
 * - Brake dust puffs
 * - Golden bonus sparkles when scoring points
 *
 * All particles are rendered via 3 pre-allocated InstancedMeshes (max 3 draw calls total)
 * with per-instance opacity handled directly on the GPU — no runtime material creation or GC churn.
 */

function createInstancedParticlePool(scene, geo, maxCount) {
  const opacityArray = new Float32Array(maxCount);
  const opacityAttr = new THREE.InstancedBufferAttribute(opacityArray, 1);
  opacityAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aInstOpacity', opacityAttr);

  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aInstOpacity;
        varying float vInstOpacity;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vInstOpacity = aInstOpacity;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vInstOpacity;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.a *= vInstOpacity;`
      );
  };

  const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Pre-initialize instanceColor buffer so Three.js binds it cleanly from frame 0
  const initColor = new THREE.Color(0xffffff);
  for (let i = 0; i < maxCount; i++) {
    mesh.setColorAt(i, initColor);
  }
  if (mesh.instanceColor) {
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.needsUpdate = true;
  }
  scene.add(mesh);

  const slots = [];
  for (let i = 0; i < maxCount; i++) {
    slots.push({
      px: 0, py: 0, pz: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      age: 0,
      life: 1,
      startScale: 1,
      endScale: 1,
      baseOpacity: 1,
      r: 1, g: 1, b: 1,
    });
  }

  return {
    mesh,
    opacityArray,
    opacityAttr,
    slots,
    activeCount: 0,
    maxCount,
  };
}

export class VfxManager {
  constructor(scene) {
    this.scene = scene;

    const puffGeo = new THREE.SphereGeometry(0.18, 7, 6);
    const sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
    const streakGeo = new THREE.CapsuleGeometry(0.035, 0.75, 4, 6);
    streakGeo.rotateX(Math.PI / 2);

    this.puffPool = createInstancedParticlePool(scene, puffGeo, 64);
    this.sparkPool = createInstancedParticlePool(scene, sparkGeo, 48);
    this.streakPool = createInstancedParticlePool(scene, streakGeo, 32);
    this.pools = [this.puffPool, this.sparkPool, this.streakPool];

    // Reusable scratch objects (zero per-frame allocations)
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this.exhaustTimer = 0;
    this.windTimer = 0;
    this.brakeTimer = 0;
  }

  spawnInPool(pool, colorHex, px, py, pz, vx, vy, vz, { life = 0.7, startScale = 0.6, endScale = 1.8, opacity = 0.85, rotY = 0 } = {}) {
    let idx = pool.activeCount;
    if (idx >= pool.maxCount) {
      // Overwrite oldest slot if pool is full
      idx = 0;
    } else {
      pool.activeCount++;
    }

    const s = pool.slots[idx];
    s.px = px; s.py = py; s.pz = pz;
    s.vx = vx; s.vy = vy; s.vz = vz;
    s.rx = 0; s.ry = rotY; s.rz = 0;
    s.age = 0;
    s.life = life;
    s.startScale = startScale;
    s.endScale = endScale;
    s.baseOpacity = opacity;

    this._color.setHex(colorHex);
    s.r = this._color.r;
    s.g = this._color.g;
    s.b = this._color.b;
  }

  spawnBonusBurst(worldPos, count = 10) {
    const colors = [0xffd426, 0xfff3a1, 0x38bdf8, 0x4ade80];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 2.6 + Math.random() * 2.4;
      this.spawnInPool(
        this.sparkPool,
        colors[i % colors.length],
        worldPos.x,
        worldPos.y + 2.2,
        worldPos.z,
        Math.cos(ang) * spd,
        3.2 + Math.random() * 2.6,
        Math.sin(ang) * spd,
        {
          life: 0.65 + Math.random() * 0.25,
          startScale: 1.1,
          endScale: 0.1,
          opacity: 0.95,
        }
      );
    }
  }

  update(dt, kartRoot, player) {
    this._forward.set(0, 0, 1).applyQuaternion(kartRoot.quaternion);
    this._right.set(1, 0, 0).applyQuaternion(kartRoot.quaternion);
    const kp = kartRoot.position;
    const fx = this._forward.x;
    const fz = this._forward.z;
    const rx = this._right.x;
    const rz = this._right.z;

    // Emit exhaust puffs
    this.exhaustTimer -= dt;
    if (this.exhaustTimer <= 0) {
      this.exhaustTimer = player.speedKmh > 12 ? 0.12 : 0.30;
      this.spawnInPool(
        this.puffPool,
        0xf1f5f9,
        kp.x - fx * 2.25 - rx * 0.68,
        kp.y + 0.34,
        kp.z - fz * 2.25 - rz * 0.68,
        -fx * 1.6 + (Math.random() - 0.5) * 0.5,
        0.9,
        -fz * 1.6 + (Math.random() - 0.5) * 0.5,
        {
          life: 0.55,
          startScale: 0.45,
          endScale: 1.65,
          opacity: 0.62,
        }
      );
    }

    // Emit wind streaks when Yellow Umbrella Airbrake is active!
    if (player.umbrellaActive && player.speedKmh > 6) {
      this.windTimer -= dt;
      if (this.windTimer <= 0) {
        this.windTimer = 0.05;
        const sideOff = (Math.random() - 0.5) * 2.6;
        const heightOff = 2.0 + Math.random() * 1.4;
        const windSpd = -(8 + player.speedKmh * 0.18);
        this.spawnInPool(
          this.streakPool,
          0xffffff,
          kp.x + fx * 1.4 + rx * sideOff,
          kp.y + heightOff,
          kp.z + fz * 1.4 + rz * sideOff,
          fx * windSpd,
          0,
          fz * windSpd,
          {
            life: 0.32,
            startScale: 0.9,
            endScale: 0.4,
            opacity: 0.78,
            rotY: kartRoot.rotation.y,
          }
        );
      }
    }

    // Brake dust puffs when braking sharply
    if ((player.isBraking || player.umbrellaActive) && player.speedKmh > 14) {
      this.brakeTimer -= dt;
      if (this.brakeTimer <= 0) {
        this.brakeTimer = 0.085;
        for (const side of [-1, 1]) {
          this.spawnInPool(
            this.puffPool,
            0xe2e8f0,
            kp.x - fx * 1.25 + rx * side * 1.05,
            kp.y + 0.22,
            kp.z - fz * 1.25 + rz * side * 1.05,
            (Math.random() - 0.5) * 1.1,
            0.85,
            (Math.random() - 0.5) * 1.1,
            {
              life: 0.42,
              startScale: 0.55,
              endScale: 1.45,
              opacity: 0.55,
            }
          );
        }
      }
    }

    // Advance & pack active particles in each GPU instanced pool
    const drag = Math.pow(0.95, dt * 60);
    const dummy = this._dummy;
    const col = this._color;

    for (const pool of this.pools) {
      let count = pool.activeCount;
      if (count === 0) {
        pool.mesh.count = 0;
        continue;
      }

      const slots = pool.slots;
      const opacities = pool.opacityArray;

      for (let i = count - 1; i >= 0; i--) {
        const p = slots[i];
        p.age += dt;
        if (p.age >= p.life) {
          // Swap-remove expired particle with last active slot
          count--;
          if (i !== count) {
            const tmp = slots[i];
            slots[i] = slots[count];
            slots[count] = tmp;
          }
          continue;
        }
      }

      pool.activeCount = count;
      pool.mesh.count = count;
      if (count === 0) continue;

      for (let i = 0; i < count; i++) {
        const p = slots[i];
        const t = p.age / p.life;

        p.px += p.vx * dt;
        p.py += p.vy * dt;
        p.pz += p.vz * dt;
        p.vx *= drag;
        p.vy *= drag;
        p.vz *= drag;
        p.rx += dt * 2.5;
        p.rz += dt * 1.8;

        const scale = p.startScale + (p.endScale - p.startScale) * t;
        dummy.position.set(p.px, p.py, p.pz);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        pool.mesh.setMatrixAt(i, dummy.matrix);

        col.setRGB(p.r, p.g, p.b);
        pool.mesh.setColorAt(i, col);
        opacities[i] = p.baseOpacity * (1 - t);
      }

      pool.mesh.instanceMatrix.needsUpdate = true;
      if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
      pool.opacityAttr.needsUpdate = true;
    }
  }
}
