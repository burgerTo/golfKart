import * as THREE from 'three';

/**
 * Generates a bright, sunny Nintendo / Mario-Kart-style procedural environment map
 * so metallic silver car paint, glossy clearcoat, chrome, and curved glass gleam naturally
 * without needing external HDRI files.
 */
export function createSunnyEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Gradient sky sphere inside the virtual env scene
  const skyGeo = new THREE.SphereGeometry(40, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color(0x2d9cff) },
      midColor: { value: new THREE.Color(0x8fd8ff) },
      horizonColor: { value: new THREE.Color(0xfff5d6) },
      groundColor: { value: new THREE.Color(0x4fb348) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      varying vec3 vPos;
      void main() {
        float y = vPos.y;
        vec3 col;
        if (y >= 0.0) {
          col = mix(horizonColor, midColor, smoothstep(0.0, 0.35, y));
          col = mix(col, topColor, smoothstep(0.3, 0.9, y));
        } else {
          col = mix(horizonColor, groundColor, smoothstep(0.0, -0.25, y));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Bright warm sun reflector + soft studio highlight panels for crisp toy-car specular streaks
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff8dc })
  );
  sunOrb.position.set(16, 24, 14);
  envScene.add(sunOrb);

  const softPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  softPanel.position.set(-18, 16, -12);
  softPanel.lookAt(0, 0, 0);
  envScene.add(softPanel);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  return envRT.texture;
}

/**
 * Creates a vibrant Mario-Kart sunlit gradient sky dome with a warm glowing sun disc.
 */
export function createSkyDome() {
  const geo = new THREE.SphereGeometry(460, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2890ff) },
      midColor: { value: new THREE.Color(0x76ccff) },
      horizonColor: { value: new THREE.Color(0xdcf5ff) },
      sunDir: { value: new THREE.Vector3(80, 125, 60).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.82, h));

        // Warm sun halo & soft disc
        float sunAmt = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.94, 0.72) * pow(sunAmt, 14.0) * 0.45;
        col += vec3(1.0, 0.98, 0.88) * smoothstep(0.994, 0.998, sunAmt) * 0.9;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Glossy Nintendo / Mario-Kart clearcoat car paint material.
 */
export function createCarPaintMaterial(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: opts.metalness ?? 0.38,
    roughness: opts.roughness ?? 0.24,
    clearcoat: opts.clearcoat ?? 0.92,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.12,
    envMapIntensity: opts.envMapIntensity ?? 1.15,
  });
}

/**
 * Soft satin stylized toy/world material (warm, rounded feel without harsh plastic glare).
 */
export function createToyMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.62,
    metalness: opts.metalness ?? 0.04,
    envMapIntensity: opts.envMapIntensity ?? 0.55,
    ...opts,
  });
}

/**
 * Glossy tinted automotive glass with crisp sky reflections.
 */
export function createGlassMaterial(color = 0x1c3d5a, opacity = 0.82) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: opacity < 1,
    opacity,
    envMapIntensity: 1.4,
  });
}

/**
 * Bright chrome trim material for VW badges, Mk6 grille slats, roof rails, and umbrella shaft.
 */
export function createChromeMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.92,
    roughness: 0.14,
    envMapIntensity: 1.35,
  });
}

/**
 * Creates a rounded 2D THREE.Shape centered at (0,0).
 */
export function createRoundedRectShape(width, height, radius) {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Lightweight glossy car paint using MeshStandardMaterial (avoids heavy clearcoat dual-lobe shader on NPCs).
 */
export function createFastCarPaintMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: opts.metalness ?? 0.32,
    roughness: opts.roughness ?? 0.22,
    envMapIntensity: opts.envMapIntensity ?? 1.1,
  });
}

/**
 * Lightweight glossy tinted automotive glass using MeshStandardMaterial (for NPCs).
 */
export function createFastGlassMaterial(color = 0x1c3d5a, opacity = 0.86) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.15,
    roughness: 0.1,
    transparent: opacity < 1,
    opacity,
    envMapIntensity: 1.25,
  });
}

/**
 * Merges static untextured child meshes under `root` grouped by identical material reference,
 * dramatically reducing draw calls while preserving material animations (e.g. emissiveIntensity).
 * Objects in `excludeSet` (and their descendants) are left untouched.
 */
export function mergeStaticChildren(root, excludeSet = null) {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const relMatrix = new THREE.Matrix4();

  const buckets = new Map(); // material -> { geos: [], castShadow, receiveShadow }
  const toRemove = [];

  const collect = (node) => {
    if (excludeSet && excludeSet.has(node)) return;
    if (node !== root && node.isMesh && !Array.isArray(node.material) && !node.material.map) {
      relMatrix.multiplyMatrices(invRoot, node.matrixWorld);
      const g = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
      g.applyMatrix4(relMatrix);
      if (!g.attributes.normal) g.computeVertexNormals();

      let bucket = buckets.get(node.material);
      if (!bucket) {
        bucket = { geos: [], castShadow: false, receiveShadow: false };
        buckets.set(node.material, bucket);
      }
      bucket.geos.push(g);
      if (node.castShadow) bucket.castShadow = true;
      if (node.receiveShadow) bucket.receiveShadow = true;
      toRemove.push(node);
      return;
    }
    // Recurse into child groups
    for (let i = 0; i < node.children.length; i++) {
      collect(node.children[i]);
    }
  };

  collect(root);

  // Only merge buckets that actually have >= 2 geometries (or remove merged singles cleanly)
  const mergedMeshes = [];
  for (const [material, bucket] of buckets.entries()) {
    if (bucket.geos.length < 2) {
      // Leave single-mesh materials untouched; dispose cloned temp geo
      bucket.geos[0].dispose();
      continue;
    }

    let totalVerts = 0;
    for (const g of bucket.geos) totalVerts += g.attributes.position.count;

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (const g of bucket.geos) {
      const posArr = g.attributes.position.array;
      const normArr = g.attributes.normal.array;
      positions.set(posArr, offset);
      normals.set(normArr, offset);
      offset += posArr.length;
      g.dispose();
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

    const mesh = new THREE.Mesh(mergedGeo, material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mergedMeshes.push({ mesh, material });
  }

  // Remove only original meshes whose material bucket was actually merged (>= 2 meshes)
  const mergedMats = new Set(mergedMeshes.map((m) => m.material));
  for (const oldMesh of toRemove) {
    if (!mergedMats.has(oldMesh.material)) continue;
    if (oldMesh.parent) oldMesh.parent.remove(oldMesh);
  }

  // Prune any now-empty wrapper groups (excluding root and excludeSet)
  const pruneEmpty = (node) => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (excludeSet && excludeSet.has(child)) continue;
      if (child.isGroup) {
        pruneEmpty(child);
        if (child.children.length === 0) node.remove(child);
      }
    }
  };
  pruneEmpty(root);

  for (const { mesh } of mergedMeshes) {
    root.add(mesh);
  }
}

/**
 * Creates a smoothly beveled rounded box centered at origin.
 */
export function createRoundedBoxGeometry(width, height, depth, radius = 0.12, bevelSegments = 4) {
  const r = Math.min(radius, width * 0.4, height * 0.4, depth * 0.4);
  const shape = createRoundedRectShape(width - r * 2, height - r * 2, Math.max(0.01, r));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - r * 2),
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}
