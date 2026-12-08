import * as THREE from 'three';
import {
  createToyMaterial,
  createGlassMaterial,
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
  tex.anisotropy = 8;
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

export class Track {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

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
    lightSpecs.forEach((spec, idx) => this.buildTrafficLight(idx, spec.u, spec.initialOffset));
    this.buildVillageAndScenery();
    this.buildClouds();
  }

  wrapS(s) {
    return ((s % this.length) + this.length) % this.length;
  }

  sampleAt(s) {
    const ws = this.wrapS(s);
    const f = (ws / this.length) * this.sampleCount;
    const i0 = Math.floor(f) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const alpha = f - Math.floor(f);

    const a = this.samples[i0];
    const b = this.samples[i1];

    const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, alpha);
    const tangent = new THREE.Vector3().lerpVectors(a.tangent, b.tangent, alpha).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, alpha);

    return { s: ws, pos, tangent, right, curvature };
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
    // Lush painted Mario-Kart sunny meadow ground
    const groundGeo = new THREE.CircleGeometry(480, 64);
    const groundMat = createToyMaterial(0xffffff, {
      map: createGrassTexture(),
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.25,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(100, -0.08, 0);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Smooth rounded Nintendo-style rolling dome hills (no harsh cones!)
    const hillMat1 = createToyMaterial(0x4cb842, { roughness: 0.88, envMapIntensity: 0.2 });
    const hillMat2 = createToyMaterial(0x6ad457, { roughness: 0.88, envMapIntensity: 0.2 });
    const hillMat3 = createToyMaterial(0x3ea63e, { roughness: 0.9, envMapIntensity: 0.2 });
    const hillMats = [hillMat1, hillMat2, hillMat3];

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
    hillPositions.forEach(([x, z, r, h], idx) => {
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hillMats[idx % hillMats.length]
      );
      hill.scale.set(1, h / r, 1);
      hill.position.set(x, -2.5, z);
      hill.receiveShadow = true;
      this.group.add(hill);
    });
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
      const isRed = Math.floor(i / 2) % 2 === 0;
      const col = isRed ? new THREE.Color(0xe11d48) : new THREE.Color(0xf8fafc);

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
        // Left curb quad
        curbIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
        // Right curb quad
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

    for (const side of [-1, 1]) {
      const px = side * (HALF_ROAD + 1.5);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 8.6, 16), pillarMat);
      pillar.position.set(px, 4.3, 0);
      pillar.castShadow = true;
      arch.add(pillar);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), accentMat);
      cap.position.set(px, 8.9, 0);
      arch.add(cap);
    }

    const bannerTex = createSignTexture('SONNTAGSHAUSEN', 'GOLF PLUS KART • 30 km/h', '#ffd426', '#111827', '#1e293b');
    const bannerFrame = new THREE.Mesh(
      createRoundedBoxGeometry(ROAD_WIDTH + 3.8, 2.7, 0.72, 0.22, 3),
      createToyMaterial(0x1e293b, { roughness: 0.45 })
    );
    bannerFrame.position.set(0, 7.8, 0);
    bannerFrame.castShadow = true;
    arch.add(bannerFrame);

    for (const sz of [-0.37, 0.37]) {
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_WIDTH + 3.2, 2.3),
        new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.4 })
      );
      face.position.set(0, 7.8, sz);
      if (sz < 0) face.rotation.y = Math.PI;
      arch.add(face);
    }

    this.group.add(arch);
  }

  buildSnailCornerMarkers() {
    const signTex = createSignTexture('SCHLEICH-KURVE', 'UNTER 15 KM/H!', '#ffd426', '#111827', '#dc2626');
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const chevronMat = new THREE.MeshLambertMaterial({ color: 0xffd426 });
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffd426, transparent: true, opacity: 0.32 });

    for (const zone of this.snailZones) {
      // Entry sign
      const entry = this.sampleAt(zone.startS);
      const signGroup = new THREE.Group();
      signGroup.position.copy(entry.pos).addScaledVector(entry.right, HALF_ROAD + 2.6);
      signGroup.rotation.y = Math.atan2(-entry.tangent.x, -entry.tangent.z);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 8), poleMat);
      pole.position.y = 2.1;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 1.8, 0.2),
        new THREE.MeshLambertMaterial({ map: signTex })
      );
      board.position.y = 4.2;
      signGroup.add(pole, board);
      this.group.add(signGroup);

      // Subtle yellow dashed zone markers along the curve so the player knows they are inside
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const s = THREE.MathUtils.lerp(zone.startS, zone.endS, i / steps);
        const f = this.sampleAt(s);

        const pad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH - 1.5, 2.2), stripMat);
        pad.rotation.x = -Math.PI / 2;
        pad.rotation.z = -Math.atan2(f.tangent.x, f.tangent.z);
        pad.position.set(f.pos.x, 0.04, f.pos.z);
        this.group.add(pad);

        // Roadside yellow posts on both sides
        if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.45), chevronMat);
            const wp = f.pos.clone().addScaledVector(f.right, side * (HALF_ROAD + 1.8));
            p.position.set(wp.x, 0.8, wp.z);
            this.group.add(p);
          }
        }
      }
    }
  }

  buildTrafficLight(id, u, initialOffset) {
    const s = u * this.length;
    const frame = this.sampleAt(s);

    const gantry = new THREE.Group();
    gantry.position.copy(frame.pos);
    gantry.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);

    const metalMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const leftPole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 7.6, 8), metalMat);
    leftPole.position.set(-HALF_ROAD - 1.4, 3.8, 0);
    leftPole.castShadow = true;

    const rightPole = leftPole.clone();
    rightPole.position.x = HALF_ROAD + 1.4;

    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.4, 0.45, 0.45), metalMat);
    beam.position.set(0, 7.4, 0);

    // Two overhead signal boxes (facing approaching player from -Z in local space)
    const housingMat = createToyMaterial(0x111827, { roughness: 0.45 });
    const lampMeshes = { red: [], yellow: [], green: [] };

    for (const xOff of [-3.0, 3.0]) {
      const box = new THREE.Mesh(createRoundedBoxGeometry(1.48, 3.55, 1.04, 0.22, 3), housingMat);
      box.position.set(xOff, 6.2, 0);
      gantry.add(box);

      const colors = [
        { key: 'red', y: 7.2, on: 0xff2222, off: 0x3a0d0d },
        { key: 'yellow', y: 6.2, on: 0xffd426, off: 0x3d3006 },
        { key: 'green', y: 5.2, on: 0x22ff55, off: 0x0a3817 },
      ];

      for (const c of colors) {
        const mat = new THREE.MeshStandardMaterial({
          color: c.off,
          emissive: c.off,
          emissiveIntensity: 0.2,
          roughness: 0.3,
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), mat);
        bulb.position.set(xOff, c.y, -0.45);
        gantry.add(bulb);
        lampMeshes[c.key].push({ mat, onColor: c.on, offColor: c.off });
      }
    }

    // White stop line + zebra stripes on the road
    const stopLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH - 0.8, 0.9),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    stopLine.rotation.x = -Math.PI / 2;
    stopLine.position.set(0, 0.05, -2.5);
    gantry.add(stopLine);

    for (let x = -5.5; x <= 5.5; x += 2.2) {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 3.6),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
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
      cycleTime: initialOffset % cycleDuration,
      cycleDuration,
      state: 'green',
      lampMeshes,
      lastCrossedCooldown: 0,
      update(dt) {
        this.cycleTime = (this.cycleTime + dt) % this.cycleDuration;
        if (this.lastCrossedCooldown > 0) this.lastCrossedCooldown -= dt;

        let newState = 'green';
        if (this.cycleTime < 6.5) newState = 'green';
        else if (this.cycleTime < 8.3) newState = 'yellow';
        else newState = 'red';

        this.state = newState;

        for (const key of ['red', 'yellow', 'green']) {
          const active = key === newState;
          for (const lamp of this.lampMeshes[key]) {
            lamp.mat.color.setHex(active ? lamp.onColor : lamp.offColor);
            lamp.mat.emissive.setHex(active ? lamp.onColor : lamp.offColor);
            lamp.mat.emissiveIntensity = active ? 2.4 : 0.1;
          }
        }
      },
    };
    tl.update(0);
    this.trafficLights.push(tl);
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

    for (const sh of shops) {
      const f = this.sampleAt(sh.u * this.length);
      const pos = f.pos.clone().addScaledVector(f.right, sh.side * (HALF_ROAD + 11));
      const house = this.createGermanHouse(sh.wall, sh.roof, sh.name, sh.sub, sh.signBg);
      house.position.set(pos.x, 0, pos.z);
      house.rotation.y = Math.atan2(f.right.x * -sh.side, f.right.z * -sh.side);
      this.group.add(house);
    }

    // Additional village houses & trees scattered along both sides
    const wallPalette = [0xfef3c7, 0xffe4e6, 0xe0f2fe, 0xf1f5f9, 0xfde68a];
    const roofPalette = [0xb91c1c, 0xc2410c, 0x7c2d12, 0x991b1b];
    const speed30Tex = createSpeedSignTexture(30);
    const speed50Tex = createSpeedSignTexture(50);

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
          const house = this.createGermanHouse(
            wallPalette[seed % wallPalette.length],
            roofPalette[seed % roofPalette.length]
          );
          house.position.set(p.x, 0, p.z);
          house.rotation.y = Math.atan2(f.right.x * -side, f.right.z * -side);
          house.scale.setScalar(0.85 + (seed % 4) * 0.1);
          this.group.add(house);
        } else {
          const tree = this.createTree(seed % 2 === 0);
          tree.position.set(p.x, 0, p.z);
          tree.scale.setScalar(0.8 + (seed % 6) * 0.12);
          this.group.add(tree);
        }
      }

      // Speed limit signs every ~12 steps
      if (i % 12 === 3) {
        const spPos = f.pos.clone().addScaledVector(f.right, HALF_ROAD + 2.2);
        const sign = new THREE.Group();
        sign.position.set(spPos.x, 0, spPos.z);
        sign.rotation.y = Math.atan2(-f.tangent.x, -f.tangent.z);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6),
          new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
        );
        pole.position.y = 1.6;
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(0.72, 20),
          new THREE.MeshBasicMaterial({ map: i % 24 === 3 ? speed30Tex : speed50Tex, side: THREE.DoubleSide })
        );
        disc.position.set(0, 3.2, 0.08);
        sign.add(pole, disc);
        this.group.add(sign);
      }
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

  createGermanHouse(wallColor, roofColor, shopTitle = null, shopSub = null, signBg = '#ffd426') {
    const g = new THREE.Group();
    const w = 9.2;
    const h = 6.2;
    const d = 7.6;

    // Rounded toy-like stucco house body
    const body = new THREE.Mesh(
      createRoundedBoxGeometry(w, h, d, 0.22, 3),
      createToyMaterial(wallColor, { roughness: 0.72 })
    );
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Cozy stone base foundation plinth
    const plinth = new THREE.Mesh(
      createRoundedBoxGeometry(w + 0.24, 0.75, d + 0.24, 0.12, 2),
      createToyMaterial(0x94a3b8, { roughness: 0.85 })
    );
    plinth.position.y = 0.36;
    g.add(plinth);

    // Warm half-timbered Fachwerk beams
    const beamMat = createToyMaterial(0x643c20, { roughness: 0.78 });
    const hBeam = new THREE.Mesh(createRoundedBoxGeometry(w + 0.18, 0.32, d + 0.18, 0.06, 2), beamMat);
    hBeam.position.y = h * 0.54;
    g.add(hBeam);

    for (const bx of [-w / 2 + 0.25, 0, w / 2 - 0.25]) {
      const vBeam = new THREE.Mesh(createRoundedBoxGeometry(0.28, h * 0.45, 0.16, 0.04, 2), beamMat);
      vBeam.position.set(bx, h * 0.76, d / 2 + 0.04);
      g.add(vBeam);
    }

    // Overhanging pitched terracotta roof (rounded extruded gable prism!)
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
      bevelSegments: 3,
    });
    roofGeo.translate(0, 0, -(d + 1.0) / 2);
    const roof = new THREE.Mesh(roofGeo, createToyMaterial(roofColor, { roughness: 0.65 }));
    roof.position.y = h - 0.15;
    roof.castShadow = true;
    g.add(roof);

    // Cute chimney on roof
    const chimney = new THREE.Mesh(
      createRoundedBoxGeometry(0.95, 1.8, 0.95, 0.1, 2),
      createToyMaterial(0x7c2d12, { roughness: 0.8 })
    );
    chimney.position.set(2.2, h + 2.5, -1.2);
    g.add(chimney);

    // Glossy sunlit windows with shutters & red geranium flower boxes!
    const winMat = createGlassMaterial(0x38bdf8, 0.92);
    const frameMat = createToyMaterial(0xf8fafc, { roughness: 0.5 });
    const boxMat = createToyMaterial(0x78350f, { roughness: 0.8 });
    const flowerMat = createToyMaterial(0xef4444, { roughness: 0.6 });

    for (const x of [-2.5, 0, 2.5]) {
      const frame = new THREE.Mesh(createRoundedBoxGeometry(1.5, 1.5, 0.16, 0.08, 2), frameMat);
      frame.position.set(x, 4.35, d / 2 + 0.04);
      g.add(frame);

      const pane = new THREE.Mesh(createRoundedBoxGeometry(1.22, 1.22, 0.18, 0.05, 2), winMat);
      pane.position.set(x, 4.35, d / 2 + 0.06);
      g.add(pane);

      // Geranium flower box under each window
      const fBox = new THREE.Mesh(createRoundedBoxGeometry(1.55, 0.34, 0.36, 0.06, 2), boxMat);
      fBox.position.set(x, 3.48, d / 2 + 0.2);
      g.add(fBox);

      for (const fx of [-0.42, 0, 0.42]) {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), flowerMat);
        bloom.position.set(x + fx, 3.74, d / 2 + 0.24);
        g.add(bloom);
      }
    }

    // Rounded wooden front door + brass knob
    const door = new THREE.Mesh(
      createRoundedBoxGeometry(1.65, 2.45, 0.22, 0.12, 2),
      createToyMaterial(0x78350f, { roughness: 0.68 })
    );
    door.position.set(0, 1.35, d / 2 + 0.05);
    g.add(door);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      createToyMaterial(0xffd426, { roughness: 0.3, metalness: 0.6 })
    );
    knob.position.set(0.52, 1.35, d / 2 + 0.2);
    g.add(knob);

    if (shopTitle) {
      const fg = signBg === '#ef4444' ? '#ffffff' : '#111827';
      const tex = createSignTexture(shopTitle, shopSub, signBg, fg, '#1e293b');
      const board = new THREE.Mesh(
        createRoundedBoxGeometry(7.4, 1.8, 0.28, 0.14, 2),
        createToyMaterial(0x1e293b, { roughness: 0.5 })
      );
      board.position.set(0, 5.95, d / 2 + 0.22);
      g.add(board);

      const signFace = new THREE.Mesh(
        new THREE.PlaneGeometry(7.0, 1.5),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
      );
      signFace.position.set(0, 5.95, d / 2 + 0.37);
      g.add(signFace);
    }

    return g;
  }

  createTree(isPine) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.48, 2.7, 10),
      createToyMaterial(0x824c24, { roughness: 0.85 })
    );
    trunk.position.y = 1.35;
    trunk.castShadow = true;
    g.add(trunk);

    if (isPine) {
      // Plump rounded stylized Mario-Kart pine
      const pineMat1 = createToyMaterial(0x219142, { roughness: 0.72 });
      const pineMat2 = createToyMaterial(0x2ba84f, { roughness: 0.72 });

      const tiers = [
        { y: 3.4, r: 2.35, h: 2.7, mat: pineMat1 },
        { y: 5.1, r: 1.85, h: 2.4, mat: pineMat2 },
        { y: 6.5, r: 1.25, h: 2.0, mat: pineMat1 },
      ];
      for (const t of tiers) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 14), t.mat);
        cone.position.y = t.y;
        cone.castShadow = true;
        g.add(cone);
      }
      const topTip = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), pineMat2);
      topTip.position.y = 7.45;
      g.add(topTip);
    } else {
      // Lush multi-sphere puffy Mario-Kart broadleaf tree!
      const leafMat1 = createToyMaterial(0x3ec64c, { roughness: 0.68 });
      const leafMat2 = createToyMaterial(0x57db58, { roughness: 0.68 });
      const puffs = [
        [0, 4.3, 0, 1.95, leafMat1],
        [-1.15, 3.7, 0.55, 1.35, leafMat2],
        [1.15, 3.8, -0.45, 1.4, leafMat1],
        [0.3, 3.7, 1.1, 1.3, leafMat2],
        [-0.35, 3.85, -1.05, 1.35, leafMat1],
        [0, 5.45, 0.1, 1.25, leafMat2],
      ];
      for (const [x, y, z, r, mat] of puffs) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
        puff.position.set(x, y, z);
        puff.castShadow = true;
        g.add(puff);
      }
    }
    return g;
  }

  buildClouds() {
    this.clouds = [];
    const cloudMat = createToyMaterial(0xffffff, {
      roughness: 0.9,
      metalness: 0.0,
      emissive: 0xfff8e7,
      emissiveIntensity: 0.18,
    });
    for (let i = 0; i < 18; i++) {
      const cloud = new THREE.Group();
      const angle = (i / 18) * Math.PI * 2;
      const radius = 165 + (i % 3) * 75;
      const y = 56 + (i % 4) * 11;
      cloud.position.set(100 + Math.cos(angle) * radius, y, Math.sin(angle) * radius);

      const puffSpecs = [
        [-6.5, -0.5, 0, 5.5],
        [0, 2.2, 0.5, 7.6],
        [6.8, -0.2, -0.4, 5.8],
        [-2.8, 0.8, -2.5, 5.2],
        [3.2, 0.6, 2.2, 5.0],
      ];
      for (const [px, py, pz, pr] of puffSpecs) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 12, 10), cloudMat);
        puff.position.set(px, py, pz);
        puff.scale.set(1.22, 0.72, 0.95);
        cloud.add(puff);
      }
      cloud.userData = { angle, radius, y, speed: 0.008 + (i % 3) * 0.004 };
      this.group.add(cloud);
      this.clouds.push(cloud);
    }
  }

  update(dt) {
    for (const tl of this.trafficLights) {
      tl.update(dt);
    }
    if (this.clouds) {
      for (const c of this.clouds) {
        c.userData.angle += dt * c.userData.speed;
        c.position.x = 100 + Math.cos(c.userData.angle) * c.userData.radius;
        c.position.z = Math.sin(c.userData.angle) * c.userData.radius;
      }
    }
  }
}
