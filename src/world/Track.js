import * as THREE from 'three';
import {
  createToyMaterial,
  createRoundedBoxGeometry,
} from '../graphics/StylizedMaterials.js';

export const ROAD_WIDTH = 14;
export const HALF_ROAD = ROAD_WIDTH / 2;

function createGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Vibrant Mario-Kart sunny meadow base
  ctx.fillStyle = '#5bc94d';
  ctx.fillRect(0, 0, 512, 512);

  // Soft alternating sunlit meadow bands
  ctx.fillStyle = 'rgba(255, 245, 160, 0.08)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 512, 32);
  }

  // Cheerful dappled grass tufts & tiny meadow wildflowers
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(134, 239, 102, 0.45)' : 'rgba(56, 152, 50, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.anisotropy = 4;
  return tex;
}

function createRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Asphalt base
  ctx.fillStyle = '#383e47';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 45 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer white road edge lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(22, 0, 14, 512);
  ctx.fillRect(476, 0, 14, 512);

  // Dashed center line (Mittelspur target!)
  ctx.fillStyle = '#f8fafc';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(249, y, 14, 72);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createSignTexture(title, subtitle, bg = '#ffd426', fg = '#111827', border = '#111827') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(title, 256, subtitle ? 92 : 114);
  if (subtitle) {
    ctx.font = '800 30px sans-serif';
    ctx.fillText(subtitle, 256, 148);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createSpeedSignTexture(num) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 26;
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = '900 112px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 128, 134);

  return new THREE.CanvasTexture(c);
}

function freezeStaticTree(root) {
  root.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });
}

export class Track {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.cloudTimeUniform = { value: 0 };

    // Closed-loop German Dorf & Landstraße circuit (~980m)
    const waypoints = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -95),
      new THREE.Vector3(24, 0, -175),
      new THREE.Vector3(105, 0, -210),
      new THREE.Vector3(195, 0, -175),
      new THREE.Vector3(235, 0, -95),
      new THREE.Vector3(210, 0, -15),
      new THREE.Vector3(145, 0, 35),
      new THREE.Vector3(155, 0, 115),
      new THREE.Vector3(110, 0, 185),
      new THREE.Vector3(25, 0, 180),
      new THREE.Vector3(-25, 0, 110),
    ];

    this.curve = new THREE.CatmullRomCurve3(waypoints, true, 'catmullrom', 0.5);
    this.length = this.curve.getLength();

    // Pre-sample lookup table for ultra-fast queries
    this.sampleCount = 600;
    this.samples = [];
    for (let i = 0; i < this.sampleCount; i++) {
      const u = i / this.sampleCount;
      const pos = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      this.samples.push({ s: u * this.length, pos, tangent, right });
    }

    // Compute approximate curvature at each sample
    for (let i = 0; i < this.sampleCount; i++) {
      const prev = this.samples[(i - 4 + this.sampleCount) % this.sampleCount].tangent;
      const next = this.samples[(i + 4) % this.sampleCount].tangent;
      const dot = THREE.MathUtils.clamp(prev.dot(next), -1, 1);
      this.samples[i].curvature = Math.acos(dot);
    }

    // Define 4 Snail Corner Zones (normalized track fractions)
    this.snailZones = [
      { id: 0, startU: 0.14, endU: 0.23, name: 'Bäckerei-Kurve' },
      { id: 1, startU: 0.37, endU: 0.46, name: 'Landstraßen-Kehre' },
      { id: 2, startU: 0.62, endU: 0.72, name: 'Hügel-Kurve' },
      { id: 3, startU: 0.83, endU: 0.91, name: 'Dorf-Einfahrt' },
    ].map((z) => ({
      ...z,
      startS: z.startU * this.length,
      endS: z.endU * this.length,
    }));

    // Define 4 Traffic Light Intersections on straighter segments
    this.trafficLights = [];
    const lightSpecs = [
      { u: 0.08, initialOffset: 0.0 },
      { u: 0.30, initialOffset: 5.5 },
      { u: 0.54, initialOffset: 10.5 },
      { u: 0.78, initialOffset: 3.0 },
    ];

    this.buildTerrain();
    this.buildRoadMesh();
    this.buildStartArch();
    this.buildSnailCornerMarkers();
    this.buildTrafficLights(lightSpecs);
    this.buildVillageAndScenery();
    this.buildClouds();

    // Freeze static world matrices so Three.js skips traversing/recomputing static transforms every frame
    freezeStaticTree(this.group);
  }

  wrapS(s) {
    return ((s % this.length) + this.length) % this.length;
  }

  /**
   * Samples track frame at arc-length `s`.
   * Pass a reusable `out` object ({ pos, tangent, right }) to avoid per-frame allocations.
   */
  sampleAt(s, out = null) {
    const ws = this.wrapS(s);
    const f = (ws / this.length) * this.sampleCount;
    const i0 = Math.floor(f) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const alpha = f - Math.floor(f);

    const a = this.samples[i0];
    const b = this.samples[i1];

    const target = out || {
      s: 0,
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      curvature: 0,
    };

    target.s = ws;
    target.pos.lerpVectors(a.pos, b.pos, alpha);
    target.tangent.lerpVectors(a.tangent, b.tangent, alpha).normalize();
    target.right.set(-target.tangent.z, 0, target.tangent.x).normalize();
    target.curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, alpha);

    return target;
  }

  worldPositionAt(s, d = 0, y = 0) {
    const frame = this.sampleAt(s);
    return frame.pos.clone().addScaledVector(frame.right, d).setY(y);
  }

  signedDistanceS(fromS, toS) {
    let diff = this.wrapS(toS) - this.wrapS(fromS);
    if (diff > this.length / 2) diff -= this.length;
    if (diff < -this.length / 2) diff += this.length;
    return diff;
  }

  isInSnailZone(s) {
    const ws = this.wrapS(s);
    for (const z of this.snailZones) {
      if (ws >= z.startS && ws <= z.endS) return z;
    }
    return null;
  }

  buildTerrain() {
    // Lush painted Mario-Kart sunny meadow ground (Lambert is fast & bright)
    const groundGeo = new THREE.CircleGeometry(480, 48);
    const groundMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: createGrassTexture(),
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(100, -0.08, 0);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Smooth rounded Nintendo-style rolling dome hills (instanced into 1 draw call!)
    const hillGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const hillMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const hillColors = [
      new THREE.Color(0x4cb842),
      new THREE.Color(0x6ad457),
      new THREE.Color(0x3ea63e),
    ];

    const hillPositions = [
      [-165, -145, 95, 34],
      [60, -345, 130, 48],
      [345, -245, 115, 42],
      [375, 65, 135, 50],
      [245, 315, 110, 38],
      [-145, 275, 120, 40],
      [-225, 45, 100, 32],
      [195, -310, 95, 34],
      [-60, -290, 90, 30],
    ];
    const hillsInst = new THREE.InstancedMesh(hillGeo, hillMat, hillPositions.length);
    const dummy = new THREE.Object3D();
    hillPositions.forEach(([x, z, r, h], idx) => {
      dummy.position.set(x, -2.5, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(r, h, r);
      dummy.updateMatrix();
      hillsInst.setMatrixAt(idx, dummy.matrix);
      hillsInst.setColorAt(idx, hillColors[idx % hillColors.length]);
    });
    hillsInst.instanceMatrix.needsUpdate = true;
    if (hillsInst.instanceColor) hillsInst.instanceColor.needsUpdate = true;
    this.group.add(hillsInst);
  }

  buildRoadMesh() {
    const segments = 320;
    const roadTex = createRoadTexture();
    roadTex.repeat.set(1, this.length / 18);

    const positions = [];
    const uvs = [];
    const indices = [];

    const curbPositions = [];
    const curbColors = [];
    const curbIndices = [];

    const curbWidth = 1.2;
    const redCol = new THREE.Color(0xe11d48);
    const whiteCol = new THREE.Color(0xf8fafc);

    for (let i = 0; i <= segments; i++) {
      const s = (i / segments) * this.length;
      const { pos, right } = this.sampleAt(s);
      const v = i / segments;

      const leftEdge = pos.clone().addScaledVector(right, -HALF_ROAD);
      const rightEdge = pos.clone().addScaledVector(right, HALF_ROAD);

      positions.push(leftEdge.x, 0.02, leftEdge.z);
      positions.push(rightEdge.x, 0.02, rightEdge.z);
      uvs.push(0, v, 1, v);

      // Left & right curbs (alternating red/white Mario Kart style)
      const col = Math.floor(i / 2) % 2 === 0 ? redCol : whiteCol;

      const leftOuter = pos.clone().addScaledVector(right, -(HALF_ROAD + curbWidth));
      const rightOuter = pos.clone().addScaledVector(right, HALF_ROAD + curbWidth);

      // 4 verts per ring: leftOuter, leftInner, rightInner, rightOuter
      curbPositions.push(
        leftOuter.x, 0.03, leftOuter.z,
        leftEdge.x, 0.06, leftEdge.z,
        rightEdge.x, 0.06, rightEdge.z,
        rightOuter.x, 0.03, rightOuter.z
      );
      for (let k = 0; k < 4; k++) curbColors.push(col.r, col.g, col.b);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);

        const cb = i * 4;
        curbIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
        curbIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshLambertMaterial({ map: roadTex })
    );
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);

    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
    curbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbColors, 3));
    curbGeo.setIndex(curbIndices);
    curbGeo.computeVertexNormals();

    const curbMesh = new THREE.Mesh(
      curbGeo,
      new THREE.MeshLambertMaterial({ vertexColors: true })
    );
    curbMesh.receiveShadow = true;
    this.group.add(curbMesh);
  }

  buildStartArch() {
    const frame = this.sampleAt(18);
    const arch = new THREE.Group();
    arch.position.copy(frame.pos);
    arch.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);

    const pillarMat = createToyMaterial(0xf8fafc, { roughness: 0.45 });
    const accentMat = createToyMaterial(0xffd426, { roughness: 0.35 });
    const pillarGeo = new THREE.CylinderGeometry(0.48, 0.56, 8.6, 14);
    const capGeo = new THREE.SphereGeometry(0.68, 12, 10);

    for (const side of [-1, 1]) {
      const px = side * (HALF_ROAD + 1.5);
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, 4.3, 0);
      pillar.castShadow = true;
      arch.add(pillar);

      const cap = new THREE.Mesh(capGeo, accentMat);
      cap.position.set(px, 8.9, 0);
      arch.add(cap);
    }

    const bannerTex = createSignTexture('SONNTAGSHAUSEN', 'GOLF PLUS KART • 30 km/h', '#ffd426', '#111827', '#1e293b');
    const bannerFrame = new THREE.Mesh(
      createRoundedBoxGeometry(ROAD_WIDTH + 3.8, 2.7, 0.72, 0.22, 2),
      createToyMaterial(0x1e293b, { roughness: 0.45 })
    );
    bannerFrame.position.set(0, 7.8, 0);
    bannerFrame.castShadow = true;
    arch.add(bannerFrame);

    const faceGeo = new THREE.PlaneGeometry(ROAD_WIDTH + 3.2, 2.3);
    const faceMat = new THREE.MeshLambertMaterial({ map: bannerTex });
    for (const sz of [-0.37, 0.37]) {
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.position.set(0, 7.8, sz);
      if (sz < 0) face.rotation.y = Math.PI;
      arch.add(face);
    }

    this.group.add(arch);
  }

  buildSnailCornerMarkers() {
    const signTex = createSignTexture('SCHLEICH-KURVE', 'UNTER 15 KM/H!', '#ffd426', '#111827', '#dc2626');
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const boardMat = new THREE.MeshLambertMaterial({ map: signTex });
    const chevronMat = new THREE.MeshLambertMaterial({ color: 0xffd426 });
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffd426, transparent: true, opacity: 0.32 });

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.14, 4.2, 8);
    const boardGeo = new THREE.BoxGeometry(4.6, 1.8, 0.2);

    const steps = 10;
    const padMatrices = [];
    const postMatrices = [];
    const dummy = new THREE.Object3D();

    for (const zone of this.snailZones) {
      // Entry sign
      const entry = this.sampleAt(zone.startS);
      const signGroup = new THREE.Group();
      signGroup.position.copy(entry.pos).addScaledVector(entry.right, HALF_ROAD + 2.6);
      signGroup.rotation.y = Math.atan2(-entry.tangent.x, -entry.tangent.z);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.1;
      const board = new THREE.Mesh(boardGeo, boardMat);
      board.position.y = 4.2;
      signGroup.add(pole, board);
      this.group.add(signGroup);

      // Collect instanced road pads & yellow posts
      for (let i = 0; i <= steps; i++) {
        const s = THREE.MathUtils.lerp(zone.startS, zone.endS, i / steps);
        const f = this.sampleAt(s);

        dummy.position.set(f.pos.x, 0.04, f.pos.z);
        dummy.rotation.set(-Math.PI / 2, 0, -Math.atan2(f.tangent.x, f.tangent.z));
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        padMatrices.push(dummy.matrix.clone());

        if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const wp = f.pos.clone().addScaledVector(f.right, side * (HALF_ROAD + 1.8));
            dummy.position.set(wp.x, 0.8, wp.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            postMatrices.push(dummy.matrix.clone());
          }
        }
      }
    }

    // 1 draw call for all 44 road pads
    const padGeo = new THREE.PlaneGeometry(ROAD_WIDTH - 1.5, 2.2);
    const padInst = new THREE.InstancedMesh(padGeo, stripMat, padMatrices.length);
    padMatrices.forEach((m, i) => padInst.setMatrixAt(i, m));
    padInst.instanceMatrix.needsUpdate = true;
    this.group.add(padInst);

    // 1 draw call for all 48 roadside posts
    const postGeo = new THREE.BoxGeometry(0.45, 1.6, 0.45);
    const postInst = new THREE.InstancedMesh(postGeo, chevronMat, postMatrices.length);
    postMatrices.forEach((m, i) => postInst.setMatrixAt(i, m));
    postInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst);
  }

  buildTrafficLights(lightSpecs) {
    // Shared geometries & materials across all 4 traffic light gantries
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const housingMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const stopMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    const poleGeo = new THREE.CylinderGeometry(0.24, 0.28, 7.6, 8);
    const beamGeo = new THREE.BoxGeometry(ROAD_WIDTH + 3.4, 0.45, 0.45);
    const housingGeo = createRoundedBoxGeometry(1.48, 3.55, 1.04, 0.22, 2);
    const bulbGeo = new THREE.SphereGeometry(0.42, 10, 8);
    const stopLineGeo = new THREE.PlaneGeometry(ROAD_WIDTH - 0.8, 0.9);
    const stripeGeo = new THREE.PlaneGeometry(1.1, 3.6);

    lightSpecs.forEach((spec, id) => {
      const s = spec.u * this.length;
      const frame = this.sampleAt(s);

      const gantry = new THREE.Group();
      gantry.position.copy(frame.pos);
      gantry.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);

      const leftPole = new THREE.Mesh(poleGeo, metalMat);
      leftPole.position.set(-HALF_ROAD - 1.4, 3.8, 0);

      const rightPole = new THREE.Mesh(poleGeo, metalMat);
      rightPole.position.set(HALF_ROAD + 1.4, 3.8, 0);

      const beam = new THREE.Mesh(beamGeo, metalMat);
      beam.position.set(0, 7.4, 0);

      // Share 1 material per lamp color per gantry (instead of 2 duplicates per gantry)
      const colors = [
        { key: 'red', y: 7.2, on: 0xff2222, off: 0x3a0d0d },
        { key: 'yellow', y: 6.2, on: 0xffd426, off: 0x3d3006 },
        { key: 'green', y: 5.2, on: 0x22ff55, off: 0x0a3817 },
      ];
      const lampMats = {};
      for (const c of colors) {
        lampMats[c.key] = {
          mat: new THREE.MeshStandardMaterial({
            color: c.off,
            emissive: c.off,
            emissiveIntensity: 0.2,
            roughness: 0.3,
          }),
          onColor: c.on,
          offColor: c.off,
        };
      }

      for (const xOff of [-3.0, 3.0]) {
        const box = new THREE.Mesh(housingGeo, housingMat);
        box.position.set(xOff, 6.2, 0);
        gantry.add(box);

        for (const c of colors) {
          const bulb = new THREE.Mesh(bulbGeo, lampMats[c.key].mat);
          bulb.position.set(xOff, c.y, -0.45);
          gantry.add(bulb);
        }
      }

      const stopLine = new THREE.Mesh(stopLineGeo, stopMat);
      stopLine.rotation.x = -Math.PI / 2;
      stopLine.position.set(0, 0.05, -2.5);
      gantry.add(stopLine);

      for (let x = -5.5; x <= 5.5; x += 2.2) {
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(x, 0.045, 1.2);
        gantry.add(stripe);
      }

      gantry.add(leftPole, rightPole, beam);
      this.group.add(gantry);

      // Cycle: 6.5s GREEN -> 1.8s YELLOW -> 6.5s RED (total 14.8s)
      const cycleDuration = 14.8;
      const tl = {
        id,
        s,
        cycleTime: spec.initialOffset % cycleDuration,
        cycleDuration,
        state: null,
        lampMats,
        lastCrossedCooldown: 0,
        update(dt) {
          this.cycleTime = (this.cycleTime + dt) % this.cycleDuration;
          if (this.lastCrossedCooldown > 0) this.lastCrossedCooldown -= dt;

          let newState = 'green';
          if (this.cycleTime < 6.5) newState = 'green';
          else if (this.cycleTime < 8.3) newState = 'yellow';
          else newState = 'red';

          // Only touch material uniforms when the light actually changes state!
          if (newState === this.state) return;
          this.state = newState;

          for (const key of ['red', 'yellow', 'green']) {
            const active = key === newState;
            const lamp = this.lampMats[key];
            lamp.mat.color.setHex(active ? lamp.onColor : lamp.offColor);
            lamp.mat.emissive.setHex(active ? lamp.onColor : lamp.offColor);
            lamp.mat.emissiveIntensity = active ? 2.4 : 0.1;
          }
        },
      };
      tl.update(0);
      this.trafficLights.push(tl);
    });
  }

  buildVillageAndScenery() {
    // Landmark German village shops placed alongside the track
    const shops = [
      { u: 0.05, side: 1, name: 'BÄCKEREI', sub: 'Sonntags-Brötchen', wall: 0xfff3d6, roof: 0xc2410c, signBg: '#fef08a' },
      { u: 0.11, side: -1, name: 'APOTHEKE', sub: 'Rentner-Rabatt', wall: 0xf1f5f9, roof: 0xb91c1c, signBg: '#ffffff' },
      { u: 0.28, side: 1, name: 'SPARKASSE', sub: 'Filiale Dorfmitte', wall: 0xf8fafc, roof: 0x991b1b, signBg: '#ef4444' },
      { u: 0.52, side: -1, name: 'GASTHOF', sub: 'Zur Langsamen Kurve', wall: 0xfde68a, roof: 0x9a3412, signBg: '#fde047' },
      { u: 0.76, side: 1, name: 'VW SERVICE', sub: 'Golf Plus Spezialist', wall: 0xe2e8f0, roof: 0x1d4ed8, signBg: '#38bdf8' },
      { u: 0.94, side: -1, name: 'METZGEREI', sub: 'Frische Wurst', wall: 0xfef3c7, roof: 0xb45309, signBg: '#fca5a5' },
    ];

    const housePlacements = [];
    const pineTrees = [];
    const leafTrees = [];
    const speedSigns = [];

    for (const sh of shops) {
      const f = this.sampleAt(sh.u * this.length);
      const pos = f.pos.clone().addScaledVector(f.right, sh.side * (HALF_ROAD + 11));
      const rotY = Math.atan2(f.right.x * -sh.side, f.right.z * -sh.side);
      housePlacements.push({
        x: pos.x,
        z: pos.z,
        rotY,
        scale: 1,
        wallColor: sh.wall,
        roofColor: sh.roof,
        shopTitle: sh.name,
        shopSub: sh.sub,
        signBg: sh.signBg,
      });
    }

    // Additional village houses & trees scattered along both sides
    const wallPalette = [0xfef3c7, 0xffe4e6, 0xe0f2fe, 0xf1f5f9, 0xfde68a];
    const roofPalette = [0xb91c1c, 0xc2410c, 0x7c2d12, 0x991b1b];

    for (let i = 0; i < 95; i++) {
      const u = i / 95;
      const f = this.sampleAt(u * this.length);

      for (const side of [-1, 1]) {
        const seed = (i * 37 + (side > 0 ? 13 : 5)) % 100;
        const dist = HALF_ROAD + 8 + (seed % 18);
        const p = f.pos.clone().addScaledVector(f.right, side * dist);

        // Keep clear of other track segments
        if (this.isNearRoad(p, HALF_ROAD + 5.5)) continue;

        if (seed < 16 && (u < 0.2 || (u > 0.48 && u < 0.6) || u > 0.85)) {
          housePlacements.push({
            x: p.x,
            z: p.z,
            rotY: Math.atan2(f.right.x * -side, f.right.z * -side),
            scale: 0.85 + (seed % 4) * 0.1,
            wallColor: wallPalette[seed % wallPalette.length],
            roofColor: roofPalette[seed % roofPalette.length],
            shopTitle: null,
          });
        } else {
          const entry = { x: p.x, z: p.z, scale: 0.8 + (seed % 6) * 0.12 };
          if (seed % 2 === 0) pineTrees.push(entry);
          else leafTrees.push(entry);
        }
      }

      // Speed limit signs every ~12 steps
      if (i % 12 === 3) {
        const spPos = f.pos.clone().addScaledVector(f.right, HALF_ROAD + 2.2);
        speedSigns.push({
          x: spPos.x,
          z: spPos.z,
          rotY: Math.atan2(-f.tangent.x, -f.tangent.z),
          is30: i % 24 === 3,
        });
      }
    }

    this.buildInstancedHouses(housePlacements);
    this.buildInstancedTrees(pineTrees, leafTrees);
    this.buildSpeedSigns(speedSigns);
  }

  buildInstancedHouses(placements) {
    const count = placements.length;
    if (count === 0) return;

    const w = 9.2;
    const h = 6.2;
    const d = 7.6;

    // Shared geometries for all houses (GPU instanced -> ~12 draw calls total instead of ~630!)
    const bodyGeo = createRoundedBoxGeometry(w, h, d, 0.22, 2);
    const plinthGeo = createRoundedBoxGeometry(w + 0.24, 0.75, d + 0.24, 0.12, 1);
    const hBeamGeo = new THREE.BoxGeometry(w + 0.18, 0.32, d + 0.18);
    const vBeamGeo = new THREE.BoxGeometry(0.28, h * 0.45, 0.16);
    const chimneyGeo = new THREE.BoxGeometry(0.95, 1.8, 0.95);
    const frameGeo = new THREE.BoxGeometry(1.5, 1.5, 0.16);
    const paneGeo = new THREE.BoxGeometry(1.22, 1.22, 0.18);
    const fBoxGeo = new THREE.BoxGeometry(1.55, 0.34, 0.36);
    const bloomGeo = new THREE.SphereGeometry(0.22, 7, 6);
    const doorGeo = new THREE.BoxGeometry(1.65, 2.45, 0.22);
    const knobGeo = new THREE.SphereGeometry(0.11, 6, 6);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-w * 0.58, 0);
    roofShape.lineTo(0, 3.8);
    roofShape.lineTo(w * 0.58, 0);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: d + 1.0,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 2,
    });
    roofGeo.translate(0, 0, -(d + 1.0) / 2);

    // Lightweight Lambert materials (using instanceColor for varied walls & roofs)
    const whiteLambert = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const plinthMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const beamMat = new THREE.MeshLambertMaterial({ color: 0x643c20 });
    const chimneyMat = new THREE.MeshLambertMaterial({ color: 0x7c2d12 });
    const frameMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.2,
      envMapIntensity: 0.9,
    });
    const boxMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const flowerMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
    const doorMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const knobMat = new THREE.MeshLambertMaterial({ color: 0xffd426 });

    const bodyInst = new THREE.InstancedMesh(bodyGeo, whiteLambert, count);
    bodyInst.receiveShadow = true;
    const roofInst = new THREE.InstancedMesh(roofGeo, whiteLambert, count);
    const plinthInst = new THREE.InstancedMesh(plinthGeo, plinthMat, count);
    const hBeamInst = new THREE.InstancedMesh(hBeamGeo, beamMat, count);
    const vBeamInst = new THREE.InstancedMesh(vBeamGeo, beamMat, count * 3);
    const chimneyInst = new THREE.InstancedMesh(chimneyGeo, chimneyMat, count);
    const frameInst = new THREE.InstancedMesh(frameGeo, frameMat, count * 3);
    const paneInst = new THREE.InstancedMesh(paneGeo, winMat, count * 3);
    const fBoxInst = new THREE.InstancedMesh(fBoxGeo, boxMat, count * 3);
    const bloomInst = new THREE.InstancedMesh(bloomGeo, flowerMat, count * 9);
    const doorInst = new THREE.InstancedMesh(doorGeo, doorMat, count);
    const knobInst = new THREE.InstancedMesh(knobGeo, knobMat, count);

    const houseMat4 = new THREE.Matrix4();
    const localMat4 = new THREE.Matrix4();
    const finalMat4 = new THREE.Matrix4();
    const houseObj = new THREE.Object3D();
    const col = new THREE.Color();

    const setPart = (inst, idx, lx, ly, lz) => {
      localMat4.makeTranslation(lx, ly, lz);
      finalMat4.multiplyMatrices(houseMat4, localMat4);
      inst.setMatrixAt(idx, finalMat4);
    };

    // Shared shop sign board geometry/material
    const signBoardGeo = new THREE.BoxGeometry(7.4, 1.8, 0.28);
    const signBoardMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const signFaceGeo = new THREE.PlaneGeometry(7.0, 1.5);

    const vBeamXs = [-w / 2 + 0.25, 0, w / 2 - 0.25];
    const winXs = [-2.5, 0, 2.5];
    const bloomXs = [-0.42, 0, 0.42];

    let vIdx = 0;
    let wIdx = 0;
    let bIdx = 0;

    for (let i = 0; i < count; i++) {
      const hp = placements[i];
      houseObj.position.set(hp.x, 0, hp.z);
      houseObj.rotation.set(0, hp.rotY, 0);
      houseObj.scale.setScalar(hp.scale);
      houseObj.updateMatrix();
      houseMat4.copy(houseObj.matrix);

      setPart(bodyInst, i, 0, h / 2, 0);
      bodyInst.setColorAt(i, col.setHex(hp.wallColor));

      setPart(roofInst, i, 0, h - 0.15, 0);
      roofInst.setColorAt(i, col.setHex(hp.roofColor));

      setPart(plinthInst, i, 0, 0.36, 0);
      setPart(hBeamInst, i, 0, h * 0.54, 0);
      setPart(chimneyInst, i, 2.2, h + 2.5, -1.2);
      setPart(doorInst, i, 0, 1.35, d / 2 + 0.05);
      setPart(knobInst, i, 0.52, 1.35, d / 2 + 0.2);

      for (const bx of vBeamXs) {
        setPart(vBeamInst, vIdx++, bx, h * 0.76, d / 2 + 0.04);
      }

      for (const wx of winXs) {
        setPart(frameInst, wIdx, wx, 4.35, d / 2 + 0.04);
        setPart(paneInst, wIdx, wx, 4.35, d / 2 + 0.06);
        setPart(fBoxInst, wIdx, wx, 3.48, d / 2 + 0.2);
        wIdx++;

        for (const fx of bloomXs) {
          setPart(bloomInst, bIdx++, wx + fx, 3.74, d / 2 + 0.24);
        }
      }

      // Unique landmark shop sign (only 6 total)
      if (hp.shopTitle) {
        const fg = hp.signBg === '#ef4444' ? '#ffffff' : '#111827';
        const tex = createSignTexture(hp.shopTitle, hp.shopSub, hp.signBg, fg, '#1e293b');
        const signGroup = new THREE.Group();
        signGroup.position.set(hp.x, 0, hp.z);
        signGroup.rotation.y = hp.rotY;
        signGroup.scale.setScalar(hp.scale);

        const board = new THREE.Mesh(signBoardGeo, signBoardMat);
        board.position.set(0, 5.95, d / 2 + 0.22);
        const signFace = new THREE.Mesh(signFaceGeo, new THREE.MeshLambertMaterial({ map: tex }));
        signFace.position.set(0, 5.95, d / 2 + 0.37);
        signGroup.add(board, signFace);
        this.group.add(signGroup);
      }
    }

    const allInst = [
      bodyInst, roofInst, plinthInst, hBeamInst, vBeamInst,
      chimneyInst, frameInst, paneInst, fBoxInst, bloomInst,
      doorInst, knobInst,
    ];
    for (const inst of allInst) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.group.add(inst);
    }
  }

  buildInstancedTrees(pineTrees, leafTrees) {
    const totalTrees = pineTrees.length + leafTrees.length;
    if (totalTrees === 0) return;

    // 1. All trunks in 1 InstancedMesh
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 2.7, 8);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x824c24 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);

    const dummy = new THREE.Object3D();
    let tIdx = 0;

    // 2. Pine foliage (unit cone + tip sphere -> 3 InstancedMeshes for all pine trees!)
    const pineMat1 = new THREE.MeshLambertMaterial({ color: 0x219142 });
    const pineMat2 = new THREE.MeshLambertMaterial({ color: 0x2ba84f });
    const unitConeGeo = new THREE.ConeGeometry(1, 1, 10);
    const unitSphereGeo = new THREE.SphereGeometry(1, 10, 8);

    const pineCone1 = new THREE.InstancedMesh(unitConeGeo, pineMat1, pineTrees.length * 2);
    const pineCone2 = new THREE.InstancedMesh(unitConeGeo, pineMat2, pineTrees.length);
    const pineTips = new THREE.InstancedMesh(unitSphereGeo, pineMat2, pineTrees.length);

    let pc1 = 0;
    let pc2 = 0;
    let pt = 0;

    for (const tr of pineTrees) {
      const s = tr.scale;
      dummy.rotation.set(0, 0, 0);

      dummy.position.set(tr.x, 1.35 * s, tr.z);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(tIdx++, dummy.matrix);

      // Tier 1 (pineMat1)
      dummy.position.set(tr.x, 3.4 * s, tr.z);
      dummy.scale.set(2.35 * s, 2.7 * s, 2.35 * s);
      dummy.updateMatrix();
      pineCone1.setMatrixAt(pc1++, dummy.matrix);

      // Tier 2 (pineMat2)
      dummy.position.set(tr.x, 5.1 * s, tr.z);
      dummy.scale.set(1.85 * s, 2.4 * s, 1.85 * s);
      dummy.updateMatrix();
      pineCone2.setMatrixAt(pc2++, dummy.matrix);

      // Tier 3 (pineMat1)
      dummy.position.set(tr.x, 6.5 * s, tr.z);
      dummy.scale.set(1.25 * s, 2.0 * s, 1.25 * s);
      dummy.updateMatrix();
      pineCone1.setMatrixAt(pc1++, dummy.matrix);

      // Top tip
      dummy.position.set(tr.x, 7.45 * s, tr.z);
      dummy.scale.setScalar(0.45 * s);
      dummy.updateMatrix();
      pineTips.setMatrixAt(pt++, dummy.matrix);
    }

    // 3. Broadleaf foliage (6 puffs per tree -> just 2 InstancedMeshes total!)
    const leafMat1 = new THREE.MeshLambertMaterial({ color: 0x3ec64c });
    const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x57db58 });
    const leafInst1 = new THREE.InstancedMesh(unitSphereGeo, leafMat1, leafTrees.length * 3);
    const leafInst2 = new THREE.InstancedMesh(unitSphereGeo, leafMat2, leafTrees.length * 3);

    const puffs1 = [
      [0, 4.3, 0, 1.95],
      [1.15, 3.8, -0.45, 1.4],
      [-0.35, 3.85, -1.05, 1.35],
    ];
    const puffs2 = [
      [-1.15, 3.7, 0.55, 1.35],
      [0.3, 3.7, 1.1, 1.3],
      [0, 5.45, 0.1, 1.25],
    ];

    let l1 = 0;
    let l2 = 0;

    for (const tr of leafTrees) {
      const s = tr.scale;
      dummy.rotation.set(0, 0, 0);

      dummy.position.set(tr.x, 1.35 * s, tr.z);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(tIdx++, dummy.matrix);

      for (const [px, py, pz, r] of puffs1) {
        dummy.position.set(tr.x + px * s, py * s, tr.z + pz * s);
        dummy.scale.setScalar(r * s);
        dummy.updateMatrix();
        leafInst1.setMatrixAt(l1++, dummy.matrix);
      }
      for (const [px, py, pz, r] of puffs2) {
        dummy.position.set(tr.x + px * s, py * s, tr.z + pz * s);
        dummy.scale.setScalar(r * s);
        dummy.updateMatrix();
        leafInst2.setMatrixAt(l2++, dummy.matrix);
      }
    }

    const meshes = [trunkInst, pineCone1, pineCone2, pineTips, leafInst1, leafInst2];
    for (const m of meshes) {
      m.instanceMatrix.needsUpdate = true;
      this.group.add(m);
    }
  }

  buildSpeedSigns(speedSigns) {
    if (speedSigns.length === 0) return;

    const speed30Tex = createSpeedSignTexture(30);
    const speed50Tex = createSpeedSignTexture(50);
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const discGeo = new THREE.CircleGeometry(0.72, 16);
    const mat30 = new THREE.MeshBasicMaterial({ map: speed30Tex, side: THREE.DoubleSide });
    const mat50 = new THREE.MeshBasicMaterial({ map: speed50Tex, side: THREE.DoubleSide });

    for (const sp of speedSigns) {
      const sign = new THREE.Group();
      sign.position.set(sp.x, 0, sp.z);
      sign.rotation.y = sp.rotY;

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 1.6;
      const disc = new THREE.Mesh(discGeo, sp.is30 ? mat30 : mat50);
      disc.position.set(0, 3.2, 0.08);
      sign.add(pole, disc);
      this.group.add(sign);
    }
  }

  isNearRoad(point, minDist) {
    const minDistSq = minDist * minDist;
    for (let i = 0; i < this.sampleCount; i += 4) {
      const sPos = this.samples[i].pos;
      const dx = point.x - sPos.x;
      const dz = point.z - sPos.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  buildClouds() {
    // All 18 clouds × 5 puffs = 90 puffs in 1 single GPU-instanced draw call,
    // animated directly in the GPU vertex shader via `uTime` (zero CPU work per frame!).
    const cloudCount = 18;
    const puffSpecs = [
      [-6.5, -0.5, 0, 5.5],
      [0, 2.2, 0.5, 7.6],
      [6.8, -0.2, -0.4, 5.8],
      [-2.8, 0.8, -2.5, 5.2],
      [3.2, 0.6, 2.2, 5.0],
    ];
    const totalPuffs = cloudCount * puffSpecs.length;

    const geo = new THREE.SphereGeometry(1, 10, 8);
    const orbitData = new Float32Array(totalPuffs * 4);

    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0xfff8e7,
      emissiveIntensity: 0.22,
    });
    const timeUniform = this.cloudTimeUniform;
    cloudMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 aOrbit;
          uniform float uTime;`
        )
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
            float cAng = aOrbit.x + uTime * aOrbit.w;
            mvPosition.x += 100.0 + cos(cAng) * aOrbit.y;
            mvPosition.y += aOrbit.z;
            mvPosition.z += sin(cAng) * aOrbit.y;
          #endif
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`
        );
    };

    const inst = new THREE.InstancedMesh(geo, cloudMat, totalPuffs);
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < cloudCount; i++) {
      const angle = (i / cloudCount) * Math.PI * 2;
      const radius = 165 + (i % 3) * 75;
      const y = 56 + (i % 4) * 11;
      const speed = 0.008 + (i % 3) * 0.004;

      for (const [px, py, pz, pr] of puffSpecs) {
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(pr * 1.22, pr * 0.72, pr * 0.95);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);

        orbitData[idx * 4 + 0] = angle;
        orbitData[idx * 4 + 1] = radius;
        orbitData[idx * 4 + 2] = y;
        orbitData[idx * 4 + 3] = speed;
        idx++;
      }
    }

    geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitData, 4));
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
  }

  update(dt) {
    for (const tl of this.trafficLights) {
      tl.update(dt);
    }
    // Single uniform update drives all 90 cloud puffs on the GPU!
    this.cloudTimeUniform.value += dt;
  }
}
