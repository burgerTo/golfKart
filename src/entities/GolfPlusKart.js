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
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Sunny bright yellow umbrella fabric with subtle warm top-to-rim shading
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ffe14d');
  grad.addColorStop(0.55, '#ffd426');
  grad.addColorStop(1, '#f3b70a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle alternating panel sheen & 8 clean golden-amber seam lines (no black ribs sticking out!)
  const panels = 8;
  const panelW = 256 / panels;
  for (let i = 0; i < panels; i++) {
    if (i % 2 === 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(i * panelW, 0, panelW, 256);
    }
    const x = i * panelW;
    ctx.fillStyle = 'rgba(176, 110, 0, 0.32)';
    ctx.fillRect(x - 1, 0, 2, 256);
  }

  // Clean subtle stitched hem along the rim
  ctx.fillStyle = 'rgba(176, 110, 0, 0.34)';
  ctx.fillRect(0, 248, 256, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createDriverSkinTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Warm sunlit Nintendo peach skin base
  ctx.fillStyle = '#f4c29c';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm forehead / crown shading
  const topGrad = ctx.createLinearGradient(0, 0, 0, 90);
  topGrad.addColorStop(0, 'rgba(180, 110, 70, 0.16)');
  topGrad.addColorStop(1, 'rgba(180, 110, 70, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 256, 90);

  // Subtle stubble tint on lower jaw/chin (front face is centered around u=0.5, lower half v=0.6..0.95)
  const stubbleGrad = ctx.createRadialGradient(128, 185, 12, 128, 185, 76);
  stubbleGrad.addColorStop(0, 'rgba(88, 66, 52, 0.34)');
  stubbleGrad.addColorStop(0.75, 'rgba(88, 66, 52, 0.22)');
  stubbleGrad.addColorStop(1, 'rgba(88, 66, 52, 0)');
  ctx.fillStyle = stubbleGrad;
  ctx.fillRect(50, 128, 156, 120);

  // Fine stubble dots
  ctx.fillStyle = 'rgba(65, 45, 32, 0.24)';
  for (let i = 0; i < 240; i++) {
    const x = 84 + Math.random() * 88;
    const y = 148 + Math.random() * 70;
    const dx = (x - 128) / 48;
    const dy = (y - 182) / 38;
    if (dx * dx + dy * dy <= 1.0) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Soft rosy comic cheeks
  for (const cx of [92, 164]) {
    const blush = ctx.createRadialGradient(cx, 134, 2, cx, 134, 22);
    blush.addColorStop(0, 'rgba(239, 108, 92, 0.34)');
    blush.addColorStop(1, 'rgba(239, 108, 92, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 24, 110, 48, 48);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
    // Full 3D sculpted Nintendo / Mario-Kart comic character matching IMG-20251207-WA0004.jpg!
    // Left-hand drive in Germany (+X is left when +Z is forward!)
    this.driverGroup = new THREE.Group();
    this.driverGroup.position.set(0.24, 1.62, -0.22);

    const jacketMat = createToyMaterial(0x958975, { roughness: 0.78 }); // Taupe/khaki outdoor jacket
    const hoodieMat = createToyMaterial(0x769a6f, { roughness: 0.82 }); // Sage-green fleece hoodie
    const strapMat = createToyMaterial(0x2d343e, { roughness: 0.7 }); // Dark backpack straps
    const leatherMat = createToyMaterial(0x8c5230, { roughness: 0.65 }); // Brown leather pull tabs
    const whiteMat = createToyMaterial(0xf8fafc, { roughness: 0.5 });
    const skinMat = createToyMaterial(0xffffff, { map: createDriverSkinTexture(), roughness: 0.55 });
    const plainSkinMat = createToyMaterial(0xf4c29c, { roughness: 0.55 });
    const hairMat = createToyMaterial(0x3b2618, { roughness: 0.72 });

    // --- 1. TORSO: Taupe/Khaki Jacket + Backpack Straps ---
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 0.32, 8, 16), jacketMat);
    torso.scale.set(1.18, 1.0, 0.88);
    torso.position.set(0, 0.30, 0);
    torso.castShadow = true;
    this.driverGroup.add(torso);

    // Dark backpack straps curving over both shoulders
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.048, 8, 18, Math.PI * 1.15), strapMat);
      strap.rotation.y = Math.PI / 2;
      strap.rotation.z = -0.15;
      strap.position.set(side * 0.24, 0.40, 0);
      this.driverGroup.add(strap);
    }

    // --- 2. SAGE-GREEN FLEECE ZIP HOODIE COLLAR & DRAWSTRINGS ---
    const hoodieCollar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.095, 10, 20), hoodieMat);
    hoodieCollar.rotation.x = Math.PI / 2;
    hoodieCollar.position.set(0, 0.59, -0.02);
    hoodieCollar.castShadow = true;
    this.driverGroup.add(hoodieCollar);

    // Soft gathered hood fold behind the neck
    const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10), hoodieMat);
    hoodBack.scale.set(1.2, 0.72, 0.85);
    hoodBack.position.set(0, 0.57, -0.18);
    this.driverGroup.add(hoodBack);

    // Central hoodie zipper + brown leather pull tab + white drawstrings
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.04), this.chromeMat);
    zipper.position.set(0, 0.46, 0.27);
    this.driverGroup.add(zipper);

    const zipTab = new THREE.Mesh(createRoundedBoxGeometry(0.038, 0.11, 0.025, 0.01, 2), leatherMat);
    zipTab.position.set(0, 0.38, 0.295);
    this.driverGroup.add(zipTab);

    for (const side of [-1, 1]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 6), whiteMat);
      cord.position.set(side * 0.11, 0.50, 0.26);
      cord.rotation.z = side * 0.12;
      this.driverGroup.add(cord);

      const tip = new THREE.Mesh(createRoundedBoxGeometry(0.032, 0.085, 0.025, 0.008, 2), leatherMat);
      tip.position.set(side * 0.12, 0.42, 0.27);
      this.driverGroup.add(tip);
    }

    // --- 3. RAISED RIGHT ARM HOLDING THE YELLOW UMBRELLA POLE ---
    const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.36, 6, 10), jacketMat);
    rightArm.position.set(-0.34, 0.56, 0.10);
    rightArm.rotation.z = -0.45;
    rightArm.rotation.x = 0.35;
    rightArm.castShadow = true;
    this.driverGroup.add(rightArm);

    const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), plainSkinMat);
    rightHand.position.set(-0.42, 0.74, 0.18);
    this.driverGroup.add(rightHand);

    // Left arm resting casually toward steering wheel
    const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.32, 6, 10), jacketMat);
    leftArm.position.set(0.32, 0.44, 0.18);
    leftArm.rotation.z = 0.35;
    leftArm.rotation.x = 1.05;
    this.driverGroup.add(leftArm);

    // --- 4. SCULPTED 3D NINTENDO COMIC HEAD ---
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.88, 0.02);

    // Warm neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.18, 12), plainSkinMat);
    neck.position.y = -0.22;
    this.headPivot.add(neck);

    // Rounded sculpted head (oriented so UV center faces +Z forward!)
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 20), skinMat);
    headMesh.scale.set(0.92, 1.08, 0.96);
    headMesh.rotation.y = -Math.PI / 2; // Align texture u=0.5 with +Z face!
    headMesh.castShadow = true;
    this.headPivot.add(headMesh);

    // Friendly sculpted ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), plainSkinMat);
      ear.scale.set(0.45, 1.05, 0.72);
      ear.position.set(side * 0.28, 0.0, -0.02);
      this.headPivot.add(ear);
    }

    // Prominent charming comic nose
    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.065, 6, 10), plainSkinMat);
    nose.position.set(0, -0.01, 0.305);
    nose.rotation.x = -0.28;
    this.headPivot.add(nose);

    // Expressive glossy Nintendo eyes (white sclera + warm brown iris + dark pupil + bright specular catchlight!)
    const scleraMat = createToyMaterial(0xffffff, { roughness: 0.25 });
    const irisMat = createToyMaterial(0x5a3e22, { roughness: 0.2 });
    const pupilMat = createToyMaterial(0x0f172a, { roughness: 0.1 });
    const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.105, 0.075, 0.265);
      eyeGroup.rotation.y = side * 0.22;

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), scleraMat);
      sclera.scale.set(1.08, 0.85, 0.55);
      eyeGroup.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), irisMat);
      iris.scale.set(1, 1, 0.55);
      iris.position.set(0, 0, 0.02);
      eyeGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), pupilMat);
      pupil.position.set(0, 0, 0.032);
      eyeGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), catchlightMat);
      glint.position.set(0.014, 0.015, 0.042);
      eyeGroup.add(glint);

      this.headPivot.add(eyeGroup);

      // Thick expressive dark-brown comic eyebrows!
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.085, 5, 8), hairMat);
      brow.rotation.z = Math.PI / 2 - side * 0.14;
      brow.position.set(side * 0.105, 0.148, 0.272);
      this.headPivot.add(brow);
    }

    // Big cheerful comic grin showing bright white teeth!
    const mouthBack = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.028, 8, 16, Math.PI),
      createToyMaterial(0x7c2d2d, { roughness: 0.6 })
    );
    mouthBack.rotation.z = Math.PI;
    mouthBack.position.set(0, -0.09, 0.255);
    this.headPivot.add(mouthBack);

    const teeth = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.022, 8, 16, Math.PI * 0.86),
      whiteMat
    );
    teeth.rotation.z = Math.PI + 0.22;
    teeth.position.set(0, -0.085, 0.268);
    this.headPivot.add(teeth);

    // --- 5. SCULPTED 3D MESSY DARK-BROWN HAIR ---
    const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.325, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCrown.scale.set(0.96, 1.06, 1.0);
    hairCrown.position.set(0, 0.04, -0.03);
    hairCrown.castShadow = true;
    this.headPivot.add(hairCrown);

    // Back of hair wrapping down nicely (very visible from the chase camera!)
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.285, 16, 12), hairMat);
    hairBack.scale.set(0.95, 0.92, 0.82);
    hairBack.position.set(0, 0.02, -0.11);
    this.headPivot.add(hairBack);

    // Playful messy hair tufts & swooping fringe curls matching the portrait
    const tuftSpecs = [
      { pos: [0.0, 0.34, 0.14], scale: [1.3, 0.7, 1.0], rot: [0.3, 0.15, -0.2] },
      { pos: [-0.12, 0.32, 0.16], scale: [1.1, 0.65, 0.9], rot: [0.35, -0.25, 0.25] },
      { pos: [0.14, 0.30, 0.15], scale: [1.1, 0.65, 0.9], rot: [0.25, 0.3, -0.3] },
      { pos: [0.05, 0.37, 0.02], scale: [1.4, 0.72, 1.1], rot: [-0.1, 0.2, -0.15] },
      { pos: [-0.15, 0.32, -0.05], scale: [1.15, 0.72, 1.05], rot: [-0.2, -0.3, 0.2] },
      { pos: [0.17, 0.29, -0.06], scale: [1.1, 0.7, 1.0], rot: [-0.2, 0.3, -0.25] },
      { pos: [0.0, 0.28, -0.22], scale: [1.35, 0.8, 0.95], rot: [-0.45, 0, 0] },
      // Sideburns / temple tufts
      { pos: [-0.25, 0.12, 0.06], scale: [0.55, 1.1, 0.75], rot: [0, 0, 0.12] },
      { pos: [0.25, 0.12, 0.06], scale: [0.55, 1.1, 0.75], rot: [0, 0, -0.12] },
    ];
    for (const t of tuftSpecs) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hairMat);
      tuft.position.set(...t.pos);
      tuft.scale.set(...t.scale);
      tuft.rotation.set(...t.rot);
      this.headPivot.add(tuft);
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
    this.glanceTimer = 1.35;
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
    // Looks into turns, bobs cheerily, AND glances back over his shoulder with a smug grin when scoring!
    this.bobblePhase += dt * (4.2 + speedKmh * 0.12);
    if (this.glanceTimer > 0) this.glanceTimer -= dt;

    const targetYaw = this.glanceTimer > 0 ? Math.PI * 0.86 : -steerInput * 0.45;
    this.headPivot.rotation.y = THREE.MathUtils.lerp(this.headPivot.rotation.y, targetYaw, Math.min(1, dt * 9));

    const smugTilt = this.glanceTimer > 0 ? Math.sin(this.bobblePhase * 3.0) * 0.14 : 0;
    this.headPivot.rotation.z = -steerInput * 0.22 + Math.sin(this.bobblePhase) * 0.04 + smugTilt;
    this.headPivot.position.y = 0.88 + Math.abs(Math.sin(this.bobblePhase)) * 0.035;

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
