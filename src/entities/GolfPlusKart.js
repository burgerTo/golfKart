import * as THREE from 'three';
import {
  createCarPaintMaterial,
  createToyMaterial,
  createGlassMaterial,
  createChromeMaterial,
  createRoundedBoxGeometry,
  mergeStaticChildren,
} from '../graphics/StylizedMaterials.js';

function createLicensePlateTexture(compact = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const ctx = c.getContext('2d');

  // Rounded white German plate
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 64);

  // Blue EU band
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(8, 8, 34, 56);
  ctx.fillStyle = '#ffd426';
  ctx.font = '900 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★', 25, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px sans-serif';
  ctx.fillText('D', 25, 56);

  ctx.fillStyle = '#0f172a';
  ctx.font = compact ? '900 38px monospace' : '900 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GP•30', 148, 50);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBadgeTexture(text, align = 'left') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);

  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  const x = align === 'left' ? 8 : 248;
  // Subtle dark shadow + metallic chrome letters
  ctx.fillStyle = 'rgba(15,23,42,0.45)';
  ctx.fillText(text, x + 2, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text, x, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createUmbrellaCanopyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Sunny bright yellow umbrella fabric with subtle warm top-to-rim shading
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#ffe455');
  grad.addColorStop(0.55, '#ffd426');
  grad.addColorStop(1, '#f3b70a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle alternating panel sheen & 8 clean golden-amber seam lines
  const panels = 8;
  const panelW = 512 / panels;
  for (let i = 0; i < panels; i++) {
    if (i % 2 === 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(i * panelW, 0, panelW, 512);
    }
    const x = i * panelW;
    ctx.fillStyle = 'rgba(176, 110, 0, 0.30)';
    ctx.fillRect(x - 1.5, 0, 3, 512);
  }

  // Authentic subtle "microScan3 / SICK" print on two opposite panels (matching the photo!)
  for (const panelIdx of [1, 5]) {
    const cx = (panelIdx + 0.5) * panelW;
    ctx.save();
    ctx.translate(cx, 358);
    ctx.fillStyle = 'rgba(42, 34, 18, 0.44)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px sans-serif';
    ctx.fillText('microScan3', 0, -24);
    ctx.font = '600 6.5px sans-serif';
    ctx.fillText('THE NEW GENERATION OF', 0, -8);
    ctx.fillText('SAFETY LASER SCANNERS', 0, 2);
    ctx.font = '900 11px sans-serif';
    ctx.fillText('SICK', 0, 20);
    ctx.restore();
  }

  // Clean subtle stitched hem along the rim
  ctx.fillStyle = 'rgba(176, 110, 0, 0.34)';
  ctx.fillRect(0, 498, 512, 14);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * High-res 512x512 stylized comic likeness face texture matching data/IMG-20251207-WA0004.jpg
 * and assets/driver-comic.png. Mapped to a SphereGeometry rotated by Y = -PI/2 so:
 *   - Canvas center (256, 256) = front nose bridge (+Z)
 *   - x < 256 = viewer's left (driver's right), x > 256 = viewer's right (driver's left)
 *   - y < 256 = upper face (eyes, brows, forehead), y > 256 = lower face (mouth, stubble, chin)
 */
function createDriverFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // 1. Warm sunlit peach-tan skin base
  ctx.fillStyle = '#f0bc94';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle top/forehead & neck-bottom warm ambient shading
  const topGrad = ctx.createLinearGradient(0, 0, 0, 175);
  topGrad.addColorStop(0, 'rgba(130, 74, 44, 0.24)');
  topGrad.addColorStop(1, 'rgba(130, 74, 44, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 512, 175);

  const chinShadow = ctx.createLinearGradient(0, 395, 0, 512);
  chinShadow.addColorStop(0, 'rgba(128, 76, 48, 0)');
  chinShadow.addColorStop(1, 'rgba(128, 76, 48, 0.26)');
  ctx.fillStyle = chinShadow;
  ctx.fillRect(0, 395, 512, 117);

  // Gentle temple & cheek side-contouring for sculpted depth
  for (const sx of [162, 350]) {
    const sideShade = ctx.createRadialGradient(sx, 255, 10, sx, 255, 62);
    sideShade.addColorStop(0, 'rgba(168, 96, 62, 0.22)');
    sideShade.addColorStop(1, 'rgba(168, 96, 62, 0)');
    ctx.fillStyle = sideShade;
    ctx.fillRect(sx - 64, 180, 128, 160);
  }

  // Warm sunlit forehead & cheekbone highlights
  const foreheadGlow = ctx.createRadialGradient(256, 175, 6, 256, 175, 58);
  foreheadGlow.addColorStop(0, 'rgba(255, 232, 206, 0.34)');
  foreheadGlow.addColorStop(1, 'rgba(255, 232, 206, 0)');
  ctx.fillStyle = foreheadGlow;
  ctx.fillRect(190, 115, 132, 115);

  // 2. Authentic short grey-brown stubble across jaw, chin, cheeks & upper lip
  const beardGrad = ctx.createRadialGradient(256, 358, 18, 256, 352, 102);
  beardGrad.addColorStop(0, 'rgba(72, 58, 48, 0.36)');
  beardGrad.addColorStop(0.62, 'rgba(78, 62, 50, 0.26)');
  beardGrad.addColorStop(0.88, 'rgba(84, 66, 54, 0.10)');
  beardGrad.addColorStop(1, 'rgba(84, 66, 54, 0)');
  ctx.fillStyle = beardGrad;
  ctx.fillRect(148, 268, 216, 185);

  // Upper-lip mustache stubble band
  const stacheGrad = ctx.createRadialGradient(256, 304, 8, 256, 304, 48);
  stacheGrad.addColorStop(0, 'rgba(72, 56, 46, 0.28)');
  stacheGrad.addColorStop(1, 'rgba(72, 56, 46, 0)');
  ctx.fillStyle = stacheGrad;
  ctx.fillRect(204, 282, 104, 42);

  // Deterministic fine stubble strokes (seeded LCG so texture is 100% consistent)
  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = 'rgba(54, 42, 34, 0.28)';
  for (let i = 0; i < 1100; i++) {
    const x = 166 + rand() * 180;
    const y = 286 + rand() * 134;
    const nx = (x - 256) / 86;
    const ny = (y - 348) / 68;
    // Horseshoe jaw/chin + upper lip zone, keeping mouth opening clear
    const inJaw = nx * nx + ny * ny <= 1.0 && (y > 312 || Math.abs(x - 256) > 54);
    const inStache = Math.abs(x - 256) < 38 && y >= 292 && y <= 310;
    const inMouth = Math.abs(x - 256) < 42 && y > 311 && y < 344;
    if ((inJaw || inStache) && !inMouth) {
      ctx.fillRect(x, y, 1.5, 2.2);
    }
  }

  // 3. Soft warm rosy cheeks (smiling cheekbones)
  for (const cx of [202, 310]) {
    const blush = ctx.createRadialGradient(cx, 276, 4, cx, 276, 34);
    blush.addColorStop(0, 'rgba(228, 114, 94, 0.30)');
    blush.addColorStop(1, 'rgba(228, 114, 94, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 36, 240, 72, 72);
  }

  // Subtle nose bridge & nostril shading (aligns with 3D nose mesh at center)
  const noseShade = ctx.createRadialGradient(256, 278, 4, 256, 278, 22);
  noseShade.addColorStop(0, 'rgba(176, 98, 64, 0.24)');
  noseShade.addColorStop(1, 'rgba(176, 98, 64, 0)');
  ctx.fillStyle = noseShade;
  ctx.fillRect(232, 256, 48, 44);

  // Subtle forehead expression creases
  ctx.strokeStyle = 'rgba(156, 96, 64, 0.16)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const fy of [168, 180]) {
    ctx.beginPath();
    ctx.moveTo(222, fy);
    ctx.quadraticCurveTo(256, fy - 4, 290, fy);
    ctx.stroke();
  }

  // 4. Expressive natural-sized almond eyes (matching photo & driver-comic.png!)
  for (const side of [-1, 1]) {
    const ex = 256 + side * 34;
    const ey = 232;

    // Soft eye-socket shadow
    const sock = ctx.createRadialGradient(ex, ey - 3, 4, ex, ey - 1, 26);
    sock.addColorStop(0, 'rgba(136, 80, 54, 0.22)');
    sock.addColorStop(1, 'rgba(136, 80, 54, 0)');
    ctx.fillStyle = sock;
    ctx.fillRect(ex - 28, ey - 28, 56, 56);

    // Almond eye clip & crisp white sclera (open, friendly, clearly readable at gameplay distance)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex - side * 20, ey + 2);
    ctx.quadraticCurveTo(ex, ey - 15, ex + side * 20, ey + 1);
    ctx.quadraticCurveTo(ex, ey + 12, ex - side * 20, ey + 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();

    // Subtle upper sclera shadow under eyelid
    ctx.fillStyle = 'rgba(120, 105, 98, 0.14)';
    ctx.fillRect(ex - 22, ey - 15, 44, 6);

    // Warm olive-hazel / green-brown iris (matching his real eye color in the photo!)
    const ix = ex - side * 1.2;
    const iy = ey + 0.5;
    const irisGrad = ctx.createRadialGradient(ix, iy, 2, ix, iy, 10.5);
    irisGrad.addColorStop(0, '#857742');
    irisGrad.addColorStop(0.55, '#625730');
    irisGrad.addColorStop(0.88, '#382f1b');
    irisGrad.addColorStop(1, '#1f1a10');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ix, iy, 10.2, 0, Math.PI * 2);
    ctx.fill();

    // Deep pupil
    ctx.fillStyle = '#0f1419';
    ctx.beginPath();
    ctx.arc(ix, iy, 4.8, 0, Math.PI * 2);
    ctx.fill();

    // Crisp comic specular catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix + 3.0, iy - 2.8, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(ix - 2.8, iy + 2.8, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp upper lash line
    ctx.strokeStyle = '#251710';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * 20, ey + 2);
    ctx.quadraticCurveTo(ex, ey - 15.5, ex + side * 20.5, ey + 1.5);
    ctx.stroke();

    // Upper eyelid fold crease
    ctx.strokeStyle = 'rgba(116, 64, 42, 0.52)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(ex - side * 17, ey - 5);
    ctx.quadraticCurveTo(ex, ey - 19.5, ex + side * 18, ey - 5.5);
    ctx.stroke();

    // Soft lower eyelid rim + happy smile crinkles (crow's feet)
    ctx.strokeStyle = 'rgba(136, 78, 52, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - side * 15, ey + 5.5);
    ctx.quadraticCurveTo(ex, ey + 12.5, ex + side * 16, ey + 5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(138, 82, 56, 0.34)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(ex + side * 20, ey + 3);
    ctx.lineTo(ex + side * 28, ey + 7);
    ctx.moveTo(ex + side * 19, ey + 6.5);
    ctx.lineTo(ex + side * 26, ey + 11.5);
    ctx.stroke();

    // 5. Strong, dark expressive eyebrows (straight inner brow, gentle outer taper)
    ctx.save();
    ctx.fillStyle = '#26170e';
    ctx.beginPath();
    ctx.moveTo(ex - side * 22, ey - 22);
    ctx.quadraticCurveTo(ex - side * 4, ey - 33, ex + side * 23, ey - 24);
    ctx.quadraticCurveTo(ex + side * 25, ey - 17, ex + side * 20, ey - 15.5);
    ctx.quadraticCurveTo(ex - side * 3, ey - 22, ex - side * 21, ey - 14);
    ctx.closePath();
    ctx.fill();

    // Subtle brow hair-stroke texture
    ctx.strokeStyle = '#472f1e';
    ctx.lineWidth = 1.4;
    for (let b = -15; b <= 15; b += 4.5) {
      ctx.beginPath();
      ctx.moveTo(ex + side * b, ey - 17);
      ctx.lineTo(ex + side * (b + 4), ey - 25);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Signature warm, wide toothy smile + nasolabial laugh lines (matching photo!)
  // Deep friendly laugh lines curving around the cheeks
  ctx.strokeStyle = 'rgba(138, 76, 52, 0.46)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(256 + side * 24, 286);
    ctx.quadraticCurveTo(256 + side * 48, 306, 256 + side * 46, 336);
    ctx.stroke();
  }

  // Open smiling mouth interior
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(215, 315);
  ctx.quadraticCurveTo(256, 324, 297, 315);
  ctx.quadraticCurveTo(286, 342, 256, 344);
  ctx.quadraticCurveTo(226, 342, 215, 315);
  ctx.closePath();
  ctx.fillStyle = '#5c1f22';
  ctx.fill();
  ctx.clip();

  // Bright natural upper teeth row
  ctx.fillStyle = '#fcfaf7';
  ctx.beginPath();
  ctx.moveTo(216, 313);
  ctx.quadraticCurveTo(256, 323, 296, 313);
  ctx.lineTo(293, 331);
  ctx.quadraticCurveTo(256, 338, 219, 331);
  ctx.closePath();
  ctx.fill();

  // Subtle individual tooth vertical dividers so it reads like a real smile, not a white bar
  ctx.strokeStyle = 'rgba(182, 168, 158, 0.45)';
  ctx.lineWidth = 1.2;
  for (const tx of [231, 243, 256, 269, 281]) {
    ctx.beginPath();
    ctx.moveTo(tx, 316);
    ctx.lineTo(tx, 335);
    ctx.stroke();
  }
  ctx.restore();

  // Natural lip outline & soft lower-lip fullness
  ctx.strokeStyle = 'rgba(128, 62, 52, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(214, 314.5);
  ctx.quadraticCurveTo(256, 323.5, 298, 314.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(168, 92, 78, 0.56)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(222, 330);
  ctx.quadraticCurveTo(256, 346, 290, 330);
  ctx.stroke();

  // Subtle chin dimple / under-lip shadow
  ctx.strokeStyle = 'rgba(128, 76, 52, 0.30)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(244, 353);
  ctx.quadraticCurveTo(256, 357, 268, 353);
  ctx.stroke();

  // 7. Soft hairline & tapered sideburn base tint (blends cleanly under 3D hair!)
  const hairEdge = ctx.createLinearGradient(0, 0, 0, 140);
  hairEdge.addColorStop(0, '#2e1d12');
  hairEdge.addColorStop(0.75, '#2e1d12');
  hairEdge.addColorStop(1, 'rgba(46, 29, 18, 0)');
  ctx.fillStyle = hairEdge;
  ctx.fillRect(0, 0, 512, 140);

  // Back of head hair tint (sides u < 0.25 and u > 0.75) so zero skin peeks through back locks
  ctx.fillStyle = '#2e1d12';
  ctx.fillRect(0, 0, 128, 335);
  ctx.fillRect(384, 0, 128, 335);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Deformed sculpted head geometry matching the longer oval face, cheekbones,
 * brow ridge, subtle eye sockets, and defined jawline/chin of the photo.
 * Built in local SphereGeometry coordinates where +X is the front face (rotated by -PI/2 around Y).
 */
function createSculptedHeadGeometry(radius = 0.30) {
  const geo = new THREE.SphereGeometry(radius, 32, 24);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i); // +X = front face before rotation.y = -PI/2
    let y = pos.getY(i); // +Y = up
    let z = pos.getZ(i); // +/-Z = left/right sides of head

    const nx = x / radius;
    const ny = y / radius;
    const nz = z / radius;

    // 1. Base oval masculine proportions: taller, slightly narrower than a sphere
    z *= 0.89;
    y *= 1.13;
    x *= 0.94;

    // 2. Taper lower jaw & sculpt a defined, slightly squared friendly chin
    if (ny < -0.10) {
      const jawT = Math.min(1, (-ny - 0.10) / 0.90);
      // Narrow jaw width smoothly toward chin
      z *= 1 - 0.24 * jawT * jawT;
      // Push chin slightly forward & down on the front face
      if (nx > 0.15) {
        const frontMask = Math.pow(Math.max(0, nx), 1.4);
        const chinCenter = Math.exp(-Math.pow(nz / 0.42, 2));
        x += radius * 0.095 * frontMask * chinCenter * Math.sin(jawT * Math.PI);
        y -= radius * 0.045 * frontMask * chinCenter * jawT;
      }
      // Slight jaw-angle definition on sides
      if (Math.abs(nz) > 0.42 && ny > -0.62 && nx > -0.25) {
        z += Math.sign(nz) * radius * 0.025 * (1 - jawT);
      }
    }

    // 3. Subtle brow ridge, gentle eye-socket recesses & smiling cheekbones on front face
    if (nx > 0.25) {
      const frontW = Math.max(0, (nx - 0.25) / 0.75);

      // Brow ridge prominence
      const browBand = Math.exp(-Math.pow((ny - 0.34) / 0.14, 2)) * Math.exp(-Math.pow(nz / 0.62, 2));
      x += radius * 0.032 * frontW * browBand;

      // Gentle eye-socket hollows so painted eyes sit naturally under the brow
      const eyeY = Math.exp(-Math.pow((ny - 0.14) / 0.14, 2));
      const eyeZ =
        Math.exp(-Math.pow((Math.abs(nz) - 0.34) / 0.17, 2));
      x -= radius * 0.038 * frontW * eyeY * eyeZ;

      // Smiling cheekbone fullness
      const cheekY = Math.exp(-Math.pow((ny + 0.08) / 0.18, 2));
      const cheekZ = Math.exp(-Math.pow((Math.abs(nz) - 0.48) / 0.22, 2));
      x += radius * 0.042 * frontW * cheekY * cheekZ;
      z += Math.sign(nz) * radius * 0.026 * frontW * cheekY * cheekZ;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted curved, tapered 3D hair lock (replaces blobby spheres with layered comic hair strands!).
 * Extends from origin along +Z, curving downward along -Y and tapering to a soft pointed tip.
 */
function createHairLockGeometry(length = 0.22, width = 0.09, thickness = 0.055, bend = 0.07) {
  const geo = new THREE.BoxGeometry(width, thickness, length, 2, 2, 6);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Normalize t from 0 (root) to 1 (tip)
    const t = (z + length / 2) / length;
    // Bulge slightly near root-mid, taper smoothly to a crisp hair tip
    const widthProfile = Math.sin(Math.pow(t, 0.62) * Math.PI * 0.92 + 0.14) * (1 - t * 0.68) + (1 - t) * 0.35;
    const thickProfile = (1 - t * 0.78) * (0.75 + 0.25 * Math.sin(t * Math.PI));

    x *= Math.max(0.08, widthProfile);
    y *= Math.max(0.08, thickProfile);

    // Smooth downward/inward curl along the lock length + arched ridge on top
    const ridge = Math.cos((x / Math.max(0.001, width * 0.5)) * (Math.PI * 0.45)) * thickness * 0.24 * (1 - t * 0.5);
    y += ridge - bend * t * t;
    z = t * length;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createVwEmblem(radius = 0.16) {
  const g = new THREE.Group();
  const chrome = createChromeMaterial();
  const darkBg = createToyMaterial(0x111827, { roughness: 0.3, metalness: 0.2 });

  const backing = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.03, 24), darkBg);
  backing.rotation.x = Math.PI / 2;
  g.add(backing);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.94, radius * 0.11, 10, 24), chrome);
  ring.position.z = 0.015;
  g.add(ring);

  // Stylized V & W chrome bars
  const barMat = chrome;
  const makeBar = (len, x, y, rotZ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.14, len, 0.025), barMat);
    m.position.set(x, y, 0.018);
    m.rotation.z = rotZ;
    g.add(m);
  };
  // Upper V
  makeBar(radius * 0.95, -radius * 0.22, radius * 0.22, 0.42);
  makeBar(radius * 0.95, radius * 0.22, radius * 0.22, -0.42);
  // Lower W
  makeBar(radius * 0.95, -radius * 0.44, -radius * 0.16, 0.36);
  makeBar(radius * 0.72, -radius * 0.15, -radius * 0.22, -0.36);
  makeBar(radius * 0.72, radius * 0.15, -radius * 0.22, 0.36);
  makeBar(radius * 0.95, radius * 0.44, -radius * 0.16, -0.36);

  return g;
}

/**
 * Sculpted 2D side silhouette of a VW Golf Plus Mk6 (2009-2014):
 * Tall, rounded MPV-hatchback profile with short sloped hood, steeply raked windshield,
 * gently arched roofline, and rounded upright rear hatch.
 * Local coordinates before rotation: x = Z (front +2.18, rear -2.15), y = Y (bottom 0.32, roof 1.94).
 */
function createGolfPlusSideProfileGeo(bodyWidth = 2.02, bevel = 0.14) {
  // Coordinates are inset by `bevel` (0.14) so the final beveled outer shell matches:
  // Z: -2.14 (rear bumper) to +2.16 (front bumper), Y: 0.34 (bottom) to 1.98 (roof crown)
  const s = new THREE.Shape();
  s.moveTo(-1.84, 0.48);
  // Flat underbody to front chin
  s.lineTo(1.80, 0.48);
  // Rounded Mk6 front bumper & lower chin
  s.quadraticCurveTo(2.02, 0.54, 2.00, 0.78);
  // Front nose up to hood leading edge
  s.quadraticCurveTo(1.96, 1.02, 1.70, 1.08);
  // Short sloped Golf Plus hood
  s.quadraticCurveTo(1.32, 1.18, 0.98, 1.24);
  // Steeply raked tall MPV windshield
  s.lineTo(0.42, 1.76);
  // Gently arched tall Golf Plus roofline (outer top = 1.84 + 0.14 = 1.98)
  s.bezierCurveTo(-0.05, 1.86, -0.92, 1.86, -1.46, 1.78);
  // Curved C-pillar / upright Golf Plus hatch
  s.quadraticCurveTo(-1.72, 1.72, -1.84, 1.38);
  // Rounded lower tailgate bulge (outer rear = -2.00 - 0.14 = -2.14)
  s.quadraticCurveTo(-2.00, 1.00, -1.99, 0.68);
  // Rear lower bumper tuck
  s.quadraticCurveTo(-1.97, 0.50, -1.84, 0.48);

  const depth = bodyWidth - bevel * 2;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 16,
  });

  // Rotate so shape X becomes car +Z (forward), shape Y stays +Y (up), and extrude depth is centered on X
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export class GolfPlusKart {
  constructor(scene) {
    this.root = new THREE.Group();
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);
    scene.add(this.root);

    this.wheels = [];
    this.frontWheelPivots = [];
    this.brakeLightMats = [];
    this.leftBlinkerMats = [];
    this.rightBlinkerMats = [];

    this.umbrellaOpenAmount = 0; // 0 = cruising, 1 = full airbrake
    this.glanceTimer = 0; // when > 0, driver turns head back with a smug comic grin!
    this.bobblePhase = 0;

    this.buildBody();
    this.buildWheels();
    this.buildMk6FrontEnd();
    this.buildGolfPlusRearEnd();
    this.buildComicDriver();
    this.buildYellowUmbrella();

    // Merge static sub-meshes by material on the Golf Plus chassis, wheels & driver (115+ meshes -> ~25!)
    for (const spinGroup of this.wheels) {
      mergeStaticChildren(spinGroup);
    }
    mergeStaticChildren(this.headPivot);
    mergeStaticChildren(this.driverGroup, new Set([this.headPivot]));
    const chassisExcludes = new Set([
      ...this.frontWheelPivots,
      ...this.wheels.map((w) => w.parent),
      this.driverGroup,
      this.umbrellaPivot,
    ]);
    mergeStaticChildren(this.chassis, chassisExcludes);
  }

  buildBody() {
    // Signature "Rentner-Silber" glossy clearcoat Mk6 Golf Plus paint
    this.silverMat = createCarPaintMaterial(0xd7e1eb, {
      metalness: 0.48,
      roughness: 0.22,
      clearcoat: 0.96,
      clearcoatRoughness: 0.1,
    });
    this.darkTrimMat = createToyMaterial(0x1f2937, { roughness: 0.72, metalness: 0.08 });
    this.glossBlackMat = createCarPaintMaterial(0x111827, {
      metalness: 0.15,
      roughness: 0.18,
      clearcoat: 1.0,
    });
    this.glassMat = createGlassMaterial(0x1b3b5a, 0.86);
    this.chromeMat = createChromeMaterial();

    // 1. Main sculpted Golf Plus Mk6 rounded MPV shell
    const bodyGeo = createGolfPlusSideProfileGeo(2.02, 0.14);
    const mainBody = new THREE.Mesh(bodyGeo, this.silverMat);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    this.chassis.add(mainBody);

    // 2. Sculpted black lower rocker panels & under-valance
    const lowerValance = new THREE.Mesh(
      createRoundedBoxGeometry(2.14, 0.22, 4.18, 0.08, 3),
      this.darkTrimMat
    );
    lowerValance.position.set(0, 0.34, -0.02);
    lowerValance.castShadow = true;
    this.chassis.add(lowerValance);

    // 3. Flared rounded wheel-arch fender eyebrows + dark wheel wells
    const archCoords = [
      { x: -1.04, z: 1.32 },
      { x: 1.04, z: 1.32 },
      { x: -1.04, z: -1.32 },
      { x: 1.04, z: -1.32 },
    ];
    for (const ac of archCoords) {
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(0.49, 0.49, 0.34, 18),
        this.darkTrimMat
      );
      well.rotation.z = Math.PI / 2;
      well.position.set(ac.x * 0.92, 0.46, ac.z);
      this.chassis.add(well);

      // Sculpted silver fender arch flare
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(0.51, 0.075, 10, 20, Math.PI),
        this.silverMat
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(ac.x * 1.02, 0.48, ac.z);
      this.chassis.add(flare);
    }

    // 4. Curved front windshield glass (inset cleanly on the sloped MPV front)
    const windshield = new THREE.Mesh(
      createRoundedBoxGeometry(1.74, 0.78, 0.09, 0.04, 3),
      this.glassMat
    );
    windshield.position.set(0, 1.59, 0.80);
    windshield.rotation.x = -0.78;
    this.chassis.add(windshield);

    // 5. Rounded side greenhouse windows (distinctive Golf Plus 3-window side profile: front, rear door, quarter glass!)
    for (const side of [-1, 1]) {
      const sideWindow = new THREE.Mesh(
        createRoundedBoxGeometry(0.08, 0.56, 2.18, 0.035, 3),
        this.glassMat
      );
      sideWindow.position.set(side * 1.01, 1.56, -0.48);
      this.chassis.add(sideWindow);

      // Glossy black B-pillar & C-pillar dividers on side glass
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.54, 0.14), this.glossBlackMat);
      bPillar.position.set(side * 1.01, 1.56, -0.18);
      this.chassis.add(bPillar);

      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.50, 0.12), this.glossBlackMat);
      cPillar.position.set(side * 1.01, 1.56, -1.16);
      this.chassis.add(cPillar);

      // Subtle side door handles (silver)
      for (const hz of [0.15, -0.78]) {
        const handle = new THREE.Mesh(
          createRoundedBoxGeometry(0.07, 0.06, 0.22, 0.025, 2),
          this.silverMat
        );
        handle.position.set(side * 1.06, 1.14, hz);
        this.chassis.add(handle);
      }

      // Subtle side protective rubbing strip
      const rubStrip = new THREE.Mesh(
        createRoundedBoxGeometry(0.05, 0.07, 1.95, 0.02, 2),
        this.darkTrimMat
      );
      rubStrip.position.set(side * 1.05, 0.72, -0.05);
      this.chassis.add(rubStrip);

      // Sculpted rounded teardrop side mirrors + integrated mirror turn signal!
      const mirrorGroup = new THREE.Group();
      mirrorGroup.position.set(side * 1.16, 1.32, 0.68);
      const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), this.silverMat);
      mirrorCap.scale.set(1.25, 0.82, 0.92);
      mirrorGroup.add(mirrorCap);

      const mirrorStalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.045, 0.18, 8),
        this.darkTrimMat
      );
      mirrorStalk.rotation.z = side * 1.15;
      mirrorStalk.position.set(-side * 0.11, -0.04, 0);
      mirrorGroup.add(mirrorStalk);

      const mirrorBlinkMat = new THREE.MeshStandardMaterial({
        color: 0xb45309,
        emissive: 0xf59e0b,
        emissiveIntensity: 0,
      });
      const mirrorStrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.04), mirrorBlinkMat);
      mirrorStrip.position.set(side * 0.03, -0.01, 0.12);
      mirrorGroup.add(mirrorStrip);
      if (side > 0) this.leftBlinkerMats.push(mirrorBlinkMat);
      else this.rightBlinkerMats.push(mirrorBlinkMat);

      this.chassis.add(mirrorGroup);

      // Iconic Golf Plus silver/black roof luggage rails
      const railBar = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.035, 1.65, 6, 10),
        this.chromeMat
      );
      railBar.rotation.x = Math.PI / 2;
      railBar.position.set(side * 0.72, 2.09, -0.52);
      this.chassis.add(railBar);

      for (const rz of [0.22, -0.52, -1.28]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 8), this.darkTrimMat);
        foot.position.set(side * 0.72, 2.01, rz);
        this.chassis.add(foot);
      }
    }

    // 6. Open panoramic sunroof recess frame (so the comic driver & umbrella emerge cleanly!)
    const sunroofRim = new THREE.Mesh(
      createRoundedBoxGeometry(1.28, 0.09, 1.24, 0.04, 3),
      this.glossBlackMat
    );
    sunroofRim.position.set(0, 1.98, -0.25);
    this.chassis.add(sunroofRim);

    const sunroofPit = new THREE.Mesh(
      createRoundedBoxGeometry(1.12, 0.11, 1.08, 0.04, 2),
      createToyMaterial(0x1e293b, { roughness: 0.9 })
    );
    sunroofPit.position.set(0, 1.985, -0.25);
    this.chassis.add(sunroofPit);

    // Cute stubby VW roof antenna behind sunroof
    const antBase = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), this.darkTrimMat);
    antBase.position.set(0, 1.99, -1.48);
    this.chassis.add(antBase);
    const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.34, 8), this.darkTrimMat);
    antMast.position.set(0, 2.13, -1.57);
    antMast.rotation.x = -0.55;
    this.chassis.add(antMast);
  }

  buildWheels() {
    const tireMat = createToyMaterial(0x18181b, { roughness: 0.85, metalness: 0.05 });
    const rimMat = createChromeMaterial();
    const hubDark = createToyMaterial(0x334155, { roughness: 0.5, metalness: 0.4 });

    const wheelCoords = [
      { x: -1.08, z: 1.32, front: true },
      { x: 1.08, z: 1.32, front: true },
      { x: -1.08, z: -1.32, front: false },
      { x: 1.08, z: -1.32, front: false },
    ];

    for (const wc of wheelCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, 0.43, wc.z);

      const spinGroup = new THREE.Group();

      // Chunky rounded Mario-Kart tire (main drum + rounded sidewall rings)
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.30, 22), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      spinGroup.add(tire);

      for (const sx of [-0.12, 0.12]) {
        const shoulder = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.075, 10, 22), tireMat);
        shoulder.rotation.y = Math.PI / 2;
        shoulder.position.x = sx;
        spinGroup.add(shoulder);
      }

      // Recessed alloy rim barrel + 5-spoke VW star alloy wheel
      const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.34, 20), hubDark);
      rimBarrel.rotation.z = Math.PI / 2;
      spinGroup.add(rimBarrel);

      const rimLip = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.032, 8, 20), rimMat);
      rimLip.rotation.y = Math.PI / 2;
      rimLip.position.x = wc.x > 0 ? 0.16 : -0.16;
      spinGroup.add(rimLip);

      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.36, 14), rimMat);
      hubCap.rotation.z = Math.PI / 2;
      spinGroup.add(hubCap);

      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.355, 0.22, 0.055), rimMat);
        spoke.position.set(0, Math.cos(ang) * 0.13, Math.sin(ang) * 0.13);
        spoke.rotation.x = ang;
        spinGroup.add(spoke);
      }

      pivot.add(spinGroup);
      this.chassis.add(pivot);

      this.wheels.push(spinGroup);
      if (wc.front) this.frontWheelPivots.push(pivot);
    }
  }

  buildMk6FrontEnd() {
    // SIGNATURE MK6 GOLF PLUS FACELIFT (2009–2014):
    // Horizontal glossy-black grille with twin bright chrome slats linking the swept headlights!
    const grilleHousing = new THREE.Mesh(
      createRoundedBoxGeometry(1.06, 0.24, 0.08, 0.035, 3),
      this.glossBlackMat
    );
    grilleHousing.position.set(0, 0.94, 2.16);
    this.chassis.add(grilleHousing);

    for (const sy of [0.99, 0.89]) {
      const slat = new THREE.Mesh(
        createRoundedBoxGeometry(1.02, 0.032, 0.04, 0.014, 2),
        this.chromeMat
      );
      slat.position.set(0, sy, 2.20);
      this.chassis.add(slat);
    }

    // Center raised 3D chrome VW emblem
    const frontEmblem = createVwEmblem(0.155);
    frontEmblem.position.set(0, 0.95, 2.21);
    this.chassis.add(frontEmblem);

    // Wide Mk6 lower bumper air intake ("smile" grille)
    const lowerIntake = new THREE.Mesh(
      createRoundedBoxGeometry(1.36, 0.22, 0.08, 0.04, 3),
      this.darkTrimMat
    );
    lowerIntake.position.set(0, 0.52, 2.17);
    this.chassis.add(lowerIntake);

    // Front German License Plate (D | GP • 30)
    const frontPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.20),
      new THREE.MeshStandardMaterial({ map: createLicensePlateTexture(true), roughness: 0.4 })
    );
    frontPlate.position.set(0, 0.67, 2.21);
    this.chassis.add(frontPlate);

    // Swept-back Mk6 Golf Plus Headlights + Chrome Fog Light Pods
    for (const side of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.position.set(side * 0.74, 0.96, 2.11);
      hlGroup.rotation.y = side * 0.22;

      // Swept housing with clear glossy lens
      const housing = new THREE.Mesh(
        createRoundedBoxGeometry(0.48, 0.26, 0.14, 0.06, 3),
        this.glossBlackMat
      );
      hlGroup.add(housing);

      // Dual chrome projector beams
      const lensMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff8dc,
        emissiveIntensity: 0.9,
        roughness: 0.12,
      });
      for (const px of [-0.09, 0.09]) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), lensMat);
        bulb.scale.set(1, 0.95, 0.5);
        bulb.position.set(px, 0, 0.055);
        hlGroup.add(bulb);
      }

      // Outer front amber turn signal
      const fBlinkMat = new THREE.MeshStandardMaterial({
        color: 0x92400e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.0,
      });
      const fBlink = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), fBlinkMat);
      fBlink.position.set(side * 0.18, -0.02, 0.055);
      hlGroup.add(fBlink);
      if (side > 0) this.leftBlinkerMats.push(fBlinkMat);
      else this.rightBlinkerMats.push(fBlinkMat);

      this.chassis.add(hlGroup);

      // Mk6 Rounded Fog Light Pod in lower bumper corners
      const fogRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.022, 8, 16), this.chromeMat);
      fogRing.position.set(side * 0.78, 0.53, 2.16);
      fogRing.rotation.y = side * 0.25;
      this.chassis.add(fogRing);

      const fogLamp = new THREE.Mesh(new THREE.CircleGeometry(0.068, 14), lensMat);
      fogLamp.position.set(side * 0.78, 0.53, 2.165);
      fogLamp.rotation.y = side * 0.25;
      this.chassis.add(fogLamp);
    }
  }

  buildGolfPlusRearEnd() {
    // ICONIC GOLF PLUS REAR END (-Z, hero camera angle!)
    // 1. Curved Rear Tailgate Window
    const rearGlass = new THREE.Mesh(
      createRoundedBoxGeometry(1.56, 0.60, 0.08, 0.04, 3),
      this.glassMat
    );
    rearGlass.position.set(0, 1.56, -2.01);
    rearGlass.rotation.x = 0.24;
    this.chassis.add(rearGlass);

    // 2. Sculpted Upper Roof Spoiler + 3rd Brake Light Strip
    const spoiler = new THREE.Mesh(
      createRoundedBoxGeometry(1.68, 0.14, 0.28, 0.05, 3),
      this.silverMat
    );
    spoiler.position.set(0, 1.91, -1.86);
    this.chassis.add(spoiler);

    const thirdBrakeMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.7,
    });
    const thirdBrake = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.04), thirdBrakeMat);
    thirdBrake.position.set(0, 1.89, -2.0);
    this.chassis.add(thirdBrake);
    this.brakeLightMats.push(thirdBrakeMat);

    // 3. Cute Rear Windshield Wiper!
    const wiperPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10), this.darkTrimMat);
    wiperPivot.rotation.x = Math.PI / 2;
    wiperPivot.position.set(0, 1.31, -2.10);
    this.chassis.add(wiperPivot);

    const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.03), this.darkTrimMat);
    wiperArm.position.set(0.18, 1.35, -2.11);
    wiperArm.rotation.z = 0.18;
    this.chassis.add(wiperArm);

    // 4. ICONIC VW GOLF PLUS WRAPAROUND TWIN-ROUND LED TAILLIGHTS!
    for (const side of [-1, 1]) {
      const cluster = new THREE.Group();
      cluster.position.set(side * 0.72, 1.12, -2.12);
      cluster.rotation.y = -side * 0.18;

      // Smooth rounded ruby taillight housing
      const housing = new THREE.Mesh(
        createRoundedBoxGeometry(0.62, 0.30, 0.12, 0.07, 3),
        createCarPaintMaterial(0x7f1018, { metalness: 0.15, roughness: 0.16, clearcoat: 1.0 })
      );
      cluster.add(housing);

      // Twin unmistakable glowing round LED rings per side!
      for (const rx of [-0.145, 0.145]) {
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: 0.85,
          roughness: 0.18,
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.026, 10, 20), ringMat);
        ring.position.set(rx, 0, -0.058);
        cluster.add(ring);
        this.brakeLightMats.push(ringMat);

        // Subtle inner white/red core jewel
        const core = new THREE.Mesh(
          new THREE.CircleGeometry(0.058, 14),
          new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.2, metalness: 0.3 })
        );
        core.rotation.y = Math.PI;
        core.position.set(rx, 0, -0.062);
        cluster.add(core);
      }

      // Rear amber blinker lamp
      const blinkMat = new THREE.MeshStandardMaterial({
        color: 0x92400e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.0,
      });
      const blinkBulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), blinkMat);
      blinkBulb.position.set(side * 0.24, -0.02, -0.06);
      cluster.add(blinkBulb);

      if (side > 0) this.leftBlinkerMats.push(blinkMat);
      else this.rightBlinkerMats.push(blinkMat);

      this.chassis.add(cluster);

      // Lower bumper red safety reflectors
      const reflector = new THREE.Mesh(
        createRoundedBoxGeometry(0.26, 0.055, 0.04, 0.02, 2),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.4 })
      );
      reflector.position.set(side * 0.74, 0.56, -2.18);
      this.chassis.add(reflector);
    }

    // 5. Center 3D VW Emblem on tailgate
    const rearEmblem = createVwEmblem(0.165);
    rearEmblem.position.set(0, 1.08, -2.18);
    rearEmblem.rotation.y = Math.PI;
    this.chassis.add(rearEmblem);

    // 6. Crisp "GOLF PLUS" & "1.6 FSI" Tailgate Badges
    const golfBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.17),
      new THREE.MeshBasicMaterial({ map: createBadgeTexture('GOLF PLUS', 'left'), transparent: true })
    );
    golfBadge.position.set(0.56, 0.87, -2.19);
    golfBadge.rotation.y = Math.PI;
    this.chassis.add(golfBadge);

    const engineBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.14),
      new THREE.MeshBasicMaterial({ map: createBadgeTexture('1.6 FSI', 'right'), transparent: true })
    );
    engineBadge.position.set(-0.58, 0.87, -2.19);
    engineBadge.rotation.y = Math.PI;
    this.chassis.add(engineBadge);

    // 7. Recessed German License Plate Pocket (D | GP • 30)
    const plateRecess = new THREE.Mesh(
      createRoundedBoxGeometry(0.94, 0.28, 0.05, 0.03, 2),
      this.darkTrimMat
    );
    plateRecess.position.set(0, 0.64, -2.18);
    this.chassis.add(plateRecess);

    const rearPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.22),
      new THREE.MeshStandardMaterial({ map: createLicensePlateTexture(false), roughness: 0.35 })
    );
    rearPlate.position.set(0, 0.64, -2.212);
    rearPlate.rotation.y = Math.PI;
    this.chassis.add(rearPlate);

    // 8. Twin-wall Chrome Exhaust Tip (rear left)
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.32, 14), this.chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.68, 0.32, -2.18);
    this.chassis.add(exhaust);
  }

  buildComicDriver() {
    // Full 3D sculpted stylized-likeness driver matching data/IMG-20251207-WA0004.jpg & assets/driver-comic.png!
    // Left-hand drive in Germany (+X is left when +Z is forward!)
    this.driverGroup = new THREE.Group();
    this.driverGroup.position.set(0.24, 1.62, -0.22);

    const jacketMat = createToyMaterial(0x958975, { roughness: 0.78 }); // Taupe/khaki outdoor jacket
    const jacketDarkMat = createToyMaterial(0x7c705e, { roughness: 0.82 }); // Jacket lapel/cuff contrast
    const velcroMat = createToyMaterial(0x5a6069, { roughness: 0.88 }); // Grey chest flap Velcro strip
    const hoodieMat = createToyMaterial(0x74986d, { roughness: 0.84 }); // Sage-green fleece hoodie
    const hoodieShadeMat = createToyMaterial(0x61835a, { roughness: 0.86 }); // Deeper hood fold
    const strapMat = createToyMaterial(0x2b323c, { roughness: 0.72 }); // Dark charcoal backpack & straps
    const buckleMat = createToyMaterial(0x1b2028, { roughness: 0.55, metalness: 0.15 });
    const leatherMat = createToyMaterial(0x8c5230, { roughness: 0.62 }); // Brown leather "behype." pull tabs
    const creamMat = createToyMaterial(0xf3efe6, { roughness: 0.65 }); // Thick cream hoodie drawstrings & trim
    const skinMat = createToyMaterial(0xffffff, { map: createDriverFaceTexture(), roughness: 0.56 });
    const plainSkinMat = createToyMaterial(0xf0bc94, { roughness: 0.56 });
    const innerEarMat = createToyMaterial(0xdba078, { roughness: 0.62 });
    const hairMat = createToyMaterial(0x2e1d12, { roughness: 0.72 }); // Deep espresso dark-brown hair
    const hairHighlightMat = createToyMaterial(0x452d1c, { roughness: 0.68 }); // Warm sunlit crown locks

    // --- 1. TORSO: Taupe/Khaki Outdoor Jacket + Structured Lapels & Chest Details ---
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 0.32, 8, 16), jacketMat);
    torso.scale.set(1.20, 1.0, 0.88);
    torso.position.set(0, 0.30, 0);
    torso.castShadow = true;
    this.driverGroup.add(torso);

    // Structured open outdoor-jacket collar & folded front lapels framing the hoodie
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(
        createRoundedBoxGeometry(0.14, 0.24, 0.08, 0.025, 2),
        jacketMat
      );
      lapel.position.set(side * 0.19, 0.43, 0.22);
      lapel.rotation.y = side * 0.42;
      lapel.rotation.z = -side * 0.22;
      this.driverGroup.add(lapel);

      const collarWall = new THREE.Mesh(
        createRoundedBoxGeometry(0.10, 0.16, 0.22, 0.03, 2),
        jacketDarkMat
      );
      collarWall.position.set(side * 0.24, 0.52, 0.04);
      collarWall.rotation.z = -side * 0.28;
      this.driverGroup.add(collarWall);
    }

    // Signature grey Velcro strip on the jacket's upper-right chest flap (matching the photo!)
    const velcroStrip = new THREE.Mesh(
      createRoundedBoxGeometry(0.16, 0.045, 0.03, 0.008, 2),
      velcroMat
    );
    velcroStrip.position.set(-0.18, 0.46, 0.265);
    velcroStrip.rotation.y = -0.35;
    velcroStrip.rotation.z = 0.08;
    this.driverGroup.add(velcroStrip);

    // Vertical silver chest pocket zipper on the jacket front
    const pocketZip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.022), this.chromeMat);
    pocketZip.position.set(-0.17, 0.31, 0.275);
    pocketZip.rotation.y = -0.32;
    this.driverGroup.add(pocketZip);

    // --- 2. DARK CHARCOAL BACKPACK + PADDED SHOULDER STRAPS (iconic in chase cam!) ---
    const backpackBody = new THREE.Mesh(
      createRoundedBoxGeometry(0.46, 0.44, 0.20, 0.075, 3),
      strapMat
    );
    backpackBody.position.set(0, 0.42, -0.27);
    backpackBody.castShadow = true;
    this.driverGroup.add(backpackBody);

    const backpackPocket = new THREE.Mesh(
      createRoundedBoxGeometry(0.36, 0.20, 0.07, 0.03, 2),
      buckleMat
    );
    backpackPocket.position.set(0, 0.34, -0.37);
    this.driverGroup.add(backpackPocket);

    const backpackHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI),
      strapMat
    );
    backpackHandle.position.set(0, 0.63, -0.25);
    this.driverGroup.add(backpackHandle);

    // Curved padded backpack straps + matte adjustment buckles over both shoulders
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.27, 0.048, 8, 18, Math.PI * 1.18),
        strapMat
      );
      strap.rotation.y = Math.PI / 2;
      strap.rotation.z = -0.14;
      strap.position.set(side * 0.255, 0.40, -0.02);
      this.driverGroup.add(strap);

      const buckle = new THREE.Mesh(
        createRoundedBoxGeometry(0.085, 0.055, 0.035, 0.01, 2),
        buckleMat
      );
      buckle.position.set(side * 0.26, 0.32, 0.235);
      buckle.rotation.y = side * 0.38;
      this.driverGroup.add(buckle);
    }

    // --- 3. SAGE-GREEN FLEECE ZIP HOODIE COLLAR, WHITE TRIM & BROWN LEATHER PULL TABS ---
    const hoodieCollar = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.095, 10, 22), hoodieMat);
    hoodieCollar.rotation.x = Math.PI / 2;
    hoodieCollar.position.set(0, 0.59, -0.01);
    hoodieCollar.castShadow = true;
    this.driverGroup.add(hoodieCollar);

    // Soft layered fleece hood draped behind the neck (highly visible from chase cam)
    const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 10), hoodieShadeMat);
    hoodBack.scale.set(1.24, 0.74, 0.88);
    hoodBack.position.set(0, 0.57, -0.18);
    this.driverGroup.add(hoodBack);

    const hoodFold = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 16, Math.PI), hoodieMat);
    hoodFold.rotation.x = Math.PI * 0.62;
    hoodFold.position.set(0, 0.56, -0.17);
    this.driverGroup.add(hoodFold);

    // Inner fleece chest V-panel + signature white braided inner trim along the open hoodie edge
    const hoodieChest = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.24, 12), hoodieMat);
    hoodieChest.position.set(0, 0.45, 0.15);
    this.driverGroup.add(hoodieChest);

    const innerTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.018, 6, 14, Math.PI * 0.85),
      creamMat
    );
    innerTrim.position.set(0.02, 0.51, 0.24);
    innerTrim.rotation.z = Math.PI * 1.05;
    this.driverGroup.add(innerTrim);

    // Central metallic hoodie zipper + prominent brown leather pull tab
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.036), this.chromeMat);
    zipper.position.set(0, 0.45, 0.275);
    this.driverGroup.add(zipper);

    const zipPull = new THREE.Mesh(
      createRoundedBoxGeometry(0.040, 0.115, 0.026, 0.01, 2),
      leatherMat
    );
    zipPull.position.set(-0.01, 0.36, 0.30);
    zipPull.rotation.z = -0.12;
    this.driverGroup.add(zipPull);

    // Thick cream drawstrings emerging from metal grommets with brown leather aglet tabs
    for (const side of [-1, 1]) {
      const grommet = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.006, 6, 12), this.chromeMat);
      grommet.position.set(side * 0.115, 0.56, 0.245);
      grommet.rotation.y = side * 0.25;
      this.driverGroup.add(grommet);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.13, 6), creamMat);
      cord.position.set(side * 0.118, 0.495, 0.265);
      cord.rotation.z = side * 0.10;
      this.driverGroup.add(cord);

      const tip = new THREE.Mesh(
        createRoundedBoxGeometry(0.034, 0.09, 0.026, 0.009, 2),
        leatherMat
      );
      tip.position.set(side * 0.125, 0.415, 0.275);
      this.driverGroup.add(tip);
    }

    // --- 4. ARMS & HANDS (Right hand gripping the yellow umbrella pole, left toward wheel) ---
    const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.35, 6, 10), jacketMat);
    rightArm.position.set(-0.34, 0.56, 0.10);
    rightArm.rotation.z = -0.45;
    rightArm.rotation.x = 0.35;
    rightArm.castShadow = true;
    this.driverGroup.add(rightArm);

    const rightCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.095, 0.06, 10), jacketDarkMat);
    rightCuff.position.set(-0.39, 0.67, 0.15);
    rightCuff.rotation.z = -0.45;
    rightCuff.rotation.x = 0.35;
    this.driverGroup.add(rightCuff);

    const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), plainSkinMat);
    rightHand.scale.set(0.95, 1.05, 0.9);
    rightHand.position.set(-0.42, 0.74, 0.18);
    this.driverGroup.add(rightHand);

    // Thumb wrapping upward along the chrome umbrella pole (just like the photo!)
    const rightThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.055, 5, 8), plainSkinMat);
    rightThumb.position.set(-0.385, 0.79, 0.21);
    rightThumb.rotation.z = 0.22;
    this.driverGroup.add(rightThumb);

    const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.32, 6, 10), jacketMat);
    leftArm.position.set(0.32, 0.44, 0.18);
    leftArm.rotation.z = 0.35;
    leftArm.rotation.x = 1.05;
    this.driverGroup.add(leftArm);

    // --- 5. SCULPTED 3D STYLIZED-LIKENESS HEAD ---
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.90, 0.02);

    // Neck connecting cleanly into the hoodie collar
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.132, 0.21, 14), plainSkinMat);
    neck.position.set(0, -0.24, -0.01);
    this.headPivot.add(neck);

    // Sculpted oval head with jawline, chin, cheekbones & subtle eye-socket depth
    // Mapped with high-res 512x512 painted likeness texture (aligned with +Z front face!)
    const headMesh = new THREE.Mesh(createSculptedHeadGeometry(0.30), skinMat);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    this.headPivot.add(headMesh);

    // Sculpted ears with warm inner ear hollow
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), plainSkinMat);
      ear.scale.set(0.42, 1.08, 0.68);
      ear.position.set(side * 0.268, -0.015, -0.025);
      ear.rotation.y = side * 0.18;
      this.headPivot.add(ear);

      const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), innerEarMat);
      earInner.scale.set(0.35, 0.95, 0.55);
      earInner.position.set(side * 0.278, -0.015, -0.015);
      this.headPivot.add(earInner);
    }

    // Sculpted prominent friendly nose (straight bridge + rounded tip + subtle nostril wings)
    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.088, 6, 10), plainSkinMat);
    noseBridge.position.set(0, 0.005, 0.278);
    noseBridge.rotation.x = -0.30;
    this.headPivot.add(noseBridge);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), plainSkinMat);
    noseTip.scale.set(1.06, 0.88, 0.96);
    noseTip.position.set(0, -0.042, 0.302);
    this.headPivot.add(noseTip);

    for (const side of [-1, 1]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), plainSkinMat);
      nostril.scale.set(1.0, 0.78, 0.85);
      nostril.position.set(side * 0.028, -0.052, 0.282);
      this.headPivot.add(nostril);
    }

    // --- 6. LAYERED SCULPTED 3D TOUSLED DARK-BROWN HAIR (hugging scalp, open forehead!) ---
    // Close-fitting skull cap tilted back so the entire forehead, brows & eyes stay 100% open!
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.308, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
      hairMat
    );
    hairCrown.scale.set(0.92, 1.10, 0.96);
    hairCrown.rotation.x = -0.24;
    hairCrown.position.set(0, 0.045, -0.028);
    hairCrown.castShadow = true;
    this.headPivot.add(hairCrown);

    // Tapered back-of-head hair shell (clean silhouette from the rear chase camera)
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.282, 18, 14), hairMat);
    hairBack.scale.set(0.90, 0.94, 0.78);
    hairBack.position.set(0, 0.025, -0.092);
    this.headPivot.add(hairBack);

    // Soft side temple hair shells (hugging sides cleanly above the ears)
    for (const side of [-1, 1]) {
      const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), hairMat);
      sideHair.scale.set(0.45, 1.05, 1.05);
      sideHair.position.set(side * 0.232, 0.115, -0.025);
      this.headPivot.add(sideHair);
    }

    // Sculpted layered short tousled hair locks: gentle swept fringe above forehead, textured crown & nape
    const lockSpecs = [
      // Short wispy forehead fringe sweeping softly to the side (stays cleanly ABOVE the eyebrows!)
      { pos: [-0.08, 0.305, 0.12], rot: [0.30, 0.52, -0.24], len: 0.16, w: 0.095, t: 0.042, bend: 0.045, hi: true },
      { pos: [0.02, 0.315, 0.11], rot: [0.28, 0.42, -0.20], len: 0.17, w: 0.095, t: 0.044, bend: 0.048, hi: false },
      { pos: [0.11, 0.295, 0.10], rot: [0.34, 0.58, -0.25], len: 0.15, w: 0.085, t: 0.040, bend: 0.045, hi: true },
      { pos: [-0.16, 0.275, 0.09], rot: [0.36, -0.28, 0.18], len: 0.14, w: 0.080, t: 0.038, bend: 0.040, hi: false },
      // Tousled crown volume sweeping gently across the top
      { pos: [-0.02, 0.355, -0.01], rot: [0.06, 0.35, -0.10], len: 0.21, w: 0.115, t: 0.048, bend: 0.050, hi: true },
      { pos: [-0.12, 0.335, -0.03], rot: [0.10, -0.18, 0.14], len: 0.19, w: 0.105, t: 0.045, bend: 0.048, hi: false },
      { pos: [0.11, 0.335, -0.02], rot: [0.12, 0.48, -0.16], len: 0.19, w: 0.105, t: 0.045, bend: 0.048, hi: true },
      { pos: [0.0, 0.345, -0.11], rot: [-0.12, 0.15, 0.05], len: 0.17, w: 0.115, t: 0.042, bend: 0.045, hi: false },
      // Layered back & nape locks hugging the skull cleanly (no spikes from the chase camera!)
      { pos: [0.0, 0.27, -0.17], rot: [1.02, Math.PI, 0], len: 0.16, w: 0.12, t: 0.038, bend: 0.032, hi: true },
      { pos: [-0.10, 0.24, -0.15], rot: [1.05, Math.PI + 0.35, 0.06], len: 0.15, w: 0.105, t: 0.035, bend: 0.030, hi: false },
      { pos: [0.10, 0.24, -0.15], rot: [1.05, Math.PI - 0.35, -0.06], len: 0.15, w: 0.105, t: 0.035, bend: 0.030, hi: false },
      { pos: [0.0, 0.13, -0.22], rot: [1.26, Math.PI, 0], len: 0.14, w: 0.115, t: 0.030, bend: 0.020, hi: false },
    ];
    for (const l of lockSpecs) {
      const lock = new THREE.Mesh(
        createHairLockGeometry(l.len, l.w, l.t, l.bend),
        l.hi ? hairHighlightMat : hairMat
      );
      lock.position.set(...l.pos);
      lock.rotation.set(...l.rot);
      lock.castShadow = true;
      this.headPivot.add(lock);
    }

    // Tapered sideburns hugging the temples right in front of each ear
    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(
        createHairLockGeometry(0.11, 0.044, 0.022, 0.015),
        hairMat
      );
      sideburn.position.set(side * 0.252, 0.11, 0.045);
      sideburn.rotation.set(1.48, side * 0.18, -side * 0.10);
      this.headPivot.add(sideburn);
    }

    this.driverGroup.add(this.headPivot);
    this.chassis.add(this.driverGroup);
  }

  buildYellowUmbrella() {
    // Iconic bright yellow SICK-style umbrella held right in the driver's raised right hand!
    // Closed & sleek while cruising; pops wide open into a scalloped parachute dome on Super Brake!
    this.umbrellaPivot = new THREE.Group();
    this.umbrellaPivot.position.set(-0.18, 2.02, -0.04);

    // Chrome telescopic shaft + subtle dark grip inside the driver's hand
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.48, 10), this.chromeMat);
    pole.position.y = 0.78;
    this.umbrellaPivot.add(pole);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.24, 10), this.darkTrimMat);
    grip.position.y = 0.32;
    this.umbrellaPivot.add(grip);

    // Sliding chrome runner collar along the shaft
    this.umbrellaRunner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.08, 12),
      this.chromeMat
    );
    this.umbrellaRunner.position.y = 0.56;
    this.umbrellaPivot.add(this.umbrellaRunner);

    // Morphable 16-segment canopy (8 rib lines + 8 mid-panels):
    // Pleated folded yellow umbrella when closed -> wide scalloped dome when open!
    const radialSegs = 16;
    const ringSegs = 8;
    const stride = radialSegs + 1;
    const vertCount = (ringSegs + 1) * stride;

    this.umbrellaClosedPos = new Float32Array(vertCount * 3);
    this.umbrellaOpenPos = new Float32Array(vertCount * 3);
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);

    for (let i = 0; i <= ringSegs; i++) {
      const u = i / ringSegs;
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * stride + j;
        const phi = (j / radialSegs) * Math.PI * 2;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        const isRib = j % 2 === 0;

        // Closed state: sleek pleated yellow folded umbrella around the upper shaft
        const closedBaseR = 0.024 + Math.sin(u * Math.PI * 0.72) * 0.125;
        const pleat = (isRib ? 1 : -1) * 0.16 * Math.sin(u * Math.PI);
        const rClosed = closedBaseR * (1 + pleat);
        const yClosed = 1.48 - u * 0.88;

        this.umbrellaClosedPos[idx * 3] = sinP * rClosed;
        this.umbrellaClosedPos[idx * 3 + 1] = yClosed;
        this.umbrellaClosedPos[idx * 3 + 2] = cosP * rClosed;

        // Open state: wide curved dome with classic scalloped 8-panel umbrella rim
        const openBaseR = 0.004 + u * 1.72;
        const openBaseY = 1.58 - Math.pow(u, 1.75) * 0.56;
        const rOpen = isRib ? openBaseR : openBaseR * (1 - 0.055 * u * u);
        const yOpen = isRib ? openBaseY : openBaseY + 0.055 * Math.pow(u, 2.4);

        this.umbrellaOpenPos[idx * 3] = sinP * rOpen;
        this.umbrellaOpenPos[idx * 3 + 1] = yOpen;
        this.umbrellaOpenPos[idx * 3 + 2] = cosP * rOpen;

        // Start in closed state
        positions[idx * 3] = this.umbrellaClosedPos[idx * 3];
        positions[idx * 3 + 1] = this.umbrellaClosedPos[idx * 3 + 1];
        positions[idx * 3 + 2] = this.umbrellaClosedPos[idx * 3 + 2];

        uvs[idx * 2] = j / radialSegs;
        uvs[idx * 2 + 1] = 1 - u;
      }
    }

    const indices = [];
    for (let i = 0; i < ringSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    this.umbrellaGeo = new THREE.BufferGeometry();
    this.umbrellaGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.umbrellaGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.umbrellaGeo.setIndex(indices);
    this.umbrellaGeo.computeVertexNormals();

    // Precompute open-state normals once and attach GPU Morph Targets (zero CPU vertex loop at runtime!)
    const openTmpGeo = new THREE.BufferGeometry();
    openTmpGeo.setAttribute('position', new THREE.BufferAttribute(this.umbrellaOpenPos, 3));
    openTmpGeo.setIndex(indices);
    openTmpGeo.computeVertexNormals();
    this.umbrellaGeo.morphAttributes.position = [new THREE.BufferAttribute(this.umbrellaOpenPos, 3)];
    this.umbrellaGeo.morphAttributes.normal = [openTmpGeo.attributes.normal.clone()];
    openTmpGeo.dispose();

    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createUmbrellaCanopyTexture(),
      emissive: 0x5c4200,
      emissiveIntensity: 0.16,
      roughness: 0.34,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    this.umbrellaCanopy = new THREE.Mesh(this.umbrellaGeo, yellowMat);
    this.umbrellaCanopy.castShadow = true;
    this.umbrellaCanopy.frustumCulled = false;
    this.umbrellaCanopy.updateMorphTargets();
    this.umbrellaPivot.add(this.umbrellaCanopy);

    // Sleek chrome ferrule tip at the crown (no bulky black spikes!)
    this.umbrellaTip = new THREE.Group();
    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.chromeMat);
    this.umbrellaTip.add(tipCap);
    const tipPin = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.026, 0.12, 10), this.chromeMat);
    tipPin.position.y = 0.06;
    this.umbrellaTip.add(tipPin);
    this.umbrellaTip.position.y = 1.48;
    this.umbrellaPivot.add(this.umbrellaTip);

    // Neat yellow fastening strap around the closed umbrella (fades/shrinks away when opening!)
    this.umbrellaStrap = new THREE.Group();
    const strapBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.020, 8, 18),
      createToyMaterial(0xeab308, { roughness: 0.45 })
    );
    strapBand.rotation.x = Math.PI / 2;
    this.umbrellaStrap.add(strapBand);
    const strapButton = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), this.chromeMat);
    strapButton.position.set(0, 0, -0.155);
    this.umbrellaStrap.add(strapButton);
    this.umbrellaStrap.position.y = 0.96;
    this.umbrellaPivot.add(this.umbrellaStrap);

    this.lastUmbrellaOpen = -1;
    this.updateUmbrellaMesh(0);

    this.chassis.add(this.umbrellaPivot);
  }

  updateUmbrellaMesh(openAmount) {
    // GPU vertex shader interpolates both position & normal via morph target!
    if (this.umbrellaCanopy.morphTargetInfluences) {
      this.umbrellaCanopy.morphTargetInfluences[0] = openAmount;
    }

    // Sync crown ferrule tip, sliding runner collar, and closed fastening strap
    this.umbrellaTip.position.y = THREE.MathUtils.lerp(1.48, 1.58, openAmount);
    this.umbrellaRunner.position.y = THREE.MathUtils.lerp(0.56, 1.24, openAmount);

    const strapFactor = Math.max(0, 1 - openAmount * 4.5);
    this.umbrellaStrap.visible = strapFactor > 0.02;
    if (this.umbrellaStrap.visible) {
      this.umbrellaStrap.scale.setScalar(strapFactor);
    }
  }

  triggerSmugGlance() {
    this.glanceTimer = 1.85;
  }

  triggerBumpWobble() {
    this.bumpWobbleTimer = 0.65;
  }

  updateVisuals(dt, { speedKmh, steerInput, isBraking, umbrellaActive, blinker, blinkPhaseOn, hazardActive = false, hazardFlashOn = false }) {
    // Spin wheels proportionally to speed
    const wheelDelta = (speedKmh / 3.6) * dt * 2.25;
    for (const w of this.wheels) {
      w.rotation.x += wheelDelta;
    }

    // Steer front wheels
    for (const p of this.frontWheelPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, -steerInput * 0.42, Math.min(1, dt * 12));
    }

    // Playful Mario-Kart suspension roll, pitch & cartoon bump bounce!
    if (this.bumpWobbleTimer > 0) {
      this.bumpWobbleTimer = Math.max(0, this.bumpWobbleTimer - dt);
    }
    const wobbleAmp = this.bumpWobbleTimer ? this.bumpWobbleTimer / 0.65 : 0;
    const bumpRoll = wobbleAmp > 0 ? Math.sin(wobbleAmp * Math.PI * 5) * 0.26 * wobbleAmp : 0;
    const bumpHop = wobbleAmp > 0 ? Math.abs(Math.sin(wobbleAmp * Math.PI * 2)) * 0.42 * wobbleAmp : 0;

    const targetRoll = steerInput * Math.min(speedKmh / 45, 1) * 0.095 + bumpRoll;
    const targetPitch = isBraking || umbrellaActive ? 0.062 : -Math.min(speedKmh / 85, 0.032);
    this.chassis.rotation.z = THREE.MathUtils.lerp(this.chassis.rotation.z, targetRoll, Math.min(1, dt * 14));
    this.chassis.rotation.x = THREE.MathUtils.lerp(this.chassis.rotation.x, targetPitch, Math.min(1, dt * 10));
    this.chassis.position.y = bumpHop;

    // Twin-round LED taillights + 3rd brake light flare vividly when braking!
    const brakeIntensity = isBraking || umbrellaActive ? 3.2 : 0.75;
    for (const m of this.brakeLightMats) {
      m.emissiveIntensity = brakeIntensity;
    }

    // Turn signals (front, rear, AND side mirrors!) — all 4 flash together during Warnblinker-Fieber!
    const leftLit = (hazardActive && hazardFlashOn) || (blinker === 'left' && blinkPhaseOn);
    const rightLit = (hazardActive && hazardFlashOn) || (blinker === 'right' && blinkPhaseOn);
    for (const m of this.leftBlinkerMats) {
      m.emissiveIntensity = leftLit ? 3.5 : 0.0;
    }
    for (const m of this.rightBlinkerMats) {
      m.emissiveIntensity = rightLit ? 3.5 : 0.0;
    }

    // 3D Comic Driver head animation:
    // Looks into turns, bobs cheerily, AND glances back with a cheerful grin when scoring or popping the umbrella!
    this.bobblePhase += dt * (4.2 + speedKmh * 0.12);
    if (this.glanceTimer > 0) this.glanceTimer -= dt;

    const lookingBack = this.glanceTimer > 0 || umbrellaActive;
    const targetYaw = lookingBack ? Math.PI * 0.88 : -steerInput * 0.45;
    this.headPivot.rotation.y = THREE.MathUtils.lerp(this.headPivot.rotation.y, targetYaw, Math.min(1, dt * 9));

    const smugTilt = lookingBack ? Math.sin(this.bobblePhase * 2.6) * 0.11 + 0.06 : 0;
    this.headPivot.rotation.z = -steerInput * 0.22 + Math.sin(this.bobblePhase) * 0.04 + smugTilt;
    this.headPivot.position.y = 0.90 + Math.abs(Math.sin(this.bobblePhase)) * 0.032;

    // Yellow umbrella animation: visible & neatly closed while driving; pops WIDE open on Super Brake!
    const targetOpen = umbrellaActive ? 1 : 0;
    this.umbrellaOpenAmount = THREE.MathUtils.lerp(this.umbrellaOpenAmount, targetOpen, Math.min(1, dt * 12));
    if (Math.abs(this.umbrellaOpenAmount - targetOpen) < 0.001) {
      this.umbrellaOpenAmount = targetOpen;
    }

    if (Math.abs(this.umbrellaOpenAmount - this.lastUmbrellaOpen) > 0.0005) {
      this.updateUmbrellaMesh(this.umbrellaOpenAmount);
      this.lastUmbrellaOpen = this.umbrellaOpenAmount;
    }

    this.umbrellaPivot.rotation.x = THREE.MathUtils.lerp(-0.10, -0.76, this.umbrellaOpenAmount);
    this.umbrellaPivot.rotation.z = -steerInput * 0.18 + Math.sin(this.bobblePhase * 0.7) * 0.04;
  }
}
