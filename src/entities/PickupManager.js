import * as THREE from 'three';
import { createToyMaterial } from '../graphics/StylizedMaterials.js';

function createPickupSpriteTexture(emoji, bgColor, borderColor) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 160, 160);

  // Glossy Nintendo-style round medallion
  ctx.beginPath();
  ctx.arc(80, 80, 68, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Top glossy highlight crescent
  ctx.beginPath();
  ctx.ellipse(80, 44, 42, 20, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fill();

  // Crisp centered emoji icon
  ctx.font = '74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 80, 86);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PICKUP_DEFS = {
  broetchen: {
    type: 'broetchen',
    emoji: '🥐',
    ringColor: 0xf59e0b,
    orbColor: 0xfef08a,
    bg: '#fef3c7',
    border: '#d97706',
    respawnSeconds: 16,
  },
  warnblinker: {
    type: 'warnblinker',
    emoji: '⚠️',
    ringColor: 0xffd426,
    orbColor: 0xf97316,
    bg: '#fef08a',
    border: '#dc2626',
    respawnSeconds: 24,
  },
  kaffee: {
    type: 'kaffee',
    emoji: '☕',
    ringColor: 0x38bdf8,
    orbColor: 0xb45309,
    bg: '#e0f2fe',
    border: '#0284c7',
    respawnSeconds: 30,
  },
};

// Strategic placements around the ~980m track (some on Mittelspur, some in risky left lane!)
const PICKUP_SPAWNS = [
  { u: 0.04, d: 0.0, type: 'broetchen' },
  { u: 0.12, d: -3.2, type: 'warnblinker' },
  { u: 0.21, d: 2.6, type: 'broetchen' },
  { u: 0.33, d: -2.8, type: 'broetchen' },
  { u: 0.42, d: 0.0, type: 'kaffee' },
  { u: 0.51, d: -3.3, type: 'warnblinker' },
  { u: 0.60, d: 2.4, type: 'broetchen' },
  { u: 0.70, d: -2.9, type: 'broetchen' },
  { u: 0.81, d: 0.0, type: 'warnblinker' },
  { u: 0.90, d: -3.1, type: 'kaffee' },
];

export class PickupManager {
  constructor(scene, track) {
    this.scene = scene;
    this.track = track;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.textures = {};
    this.sharedMats = {};
    this.orbGeo = new THREE.OctahedronGeometry(0.92, 1);
    this.ringGeo = new THREE.TorusGeometry(1.08, 0.085, 8, 20);
    this.padGeo = new THREE.CircleGeometry(1.15, 16);

    for (const key of Object.keys(PICKUP_DEFS)) {
      const def = PICKUP_DEFS[key];
      const tex = createPickupSpriteTexture(def.emoji, def.bg, def.border);
      this.textures[key] = tex;
      this.sharedMats[key] = {
        orb: new THREE.MeshStandardMaterial({
          color: def.orbColor,
          emissive: def.ringColor,
          emissiveIntensity: 0.35,
          roughness: 0.18,
          metalness: 0.08,
          transparent: true,
          opacity: 0.42,
        }),
        ring: createToyMaterial(def.ringColor, {
          emissive: def.ringColor,
          emissiveIntensity: 0.55,
          roughness: 0.25,
        }),
        sprite: new THREE.SpriteMaterial({ map: tex, transparent: true }),
        pad: new THREE.MeshBasicMaterial({
          color: def.ringColor,
          transparent: true,
          opacity: 0.28,
        }),
      };
    }

    this.items = PICKUP_SPAWNS.map((spec, idx) => this.createItem(spec, idx));
    this.animTime = 0;
  }

  createItem(spec, idx) {
    const def = PICKUP_DEFS[spec.type];
    const mats = this.sharedMats[spec.type];
    const s = spec.u * this.track.length;
    const worldPos = this.track.worldPositionAt(s, spec.d, 1.35);

    const root = new THREE.Group();
    root.position.copy(worldPos);

    // Translucent glowing Mario-Kart-style bubble shell
    const orb = new THREE.Mesh(this.orbGeo, mats.orb);
    root.add(orb);

    // Spinning halo ring around the pickup
    const ring = new THREE.Mesh(this.ringGeo, mats.ring);
    ring.rotation.x = Math.PI / 2.6;
    root.add(ring);

    // Crisp floating icon medallion inside the bubble
    const sprite = new THREE.Sprite(mats.sprite);
    sprite.scale.set(1.45, 1.45, 1);
    root.add(sprite);

    // Ground shadow/glow pad on road
    const pad = new THREE.Mesh(this.padGeo, mats.pad);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = -1.28;
    root.add(pad);

    this.group.add(root);

    return {
      id: idx,
      type: spec.type,
      def,
      s,
      d: spec.d,
      baseY: 1.35,
      root,
      orb,
      ring,
      active: true,
      respawnTimer: 0,
      phase: idx * 0.85,
    };
  }

  reset() {
    this.animTime = 0;
    for (const item of this.items) {
      item.active = true;
      item.respawnTimer = 0;
      item.root.visible = true;
      item.root.scale.setScalar(1);
    }
  }

  update(dt, player, onCollect) {
    this.animTime += dt;

    for (const item of this.items) {
      if (!item.active) {
        item.respawnTimer -= dt;
        if (item.respawnTimer <= 0) {
          item.active = true;
          item.root.visible = true;
          item.root.scale.setScalar(0.15);
        }
        continue;
      }

      // Smooth pop-in scale when respawning
      if (item.root.scale.x < 1) {
        const nextScale = Math.min(1, item.root.scale.x + dt * 4.5);
        item.root.scale.setScalar(nextScale);
      }

      // Cheerful Mario-Kart bob & spin
      const bob = Math.sin(this.animTime * 3.1 + item.phase) * 0.22;
      item.root.position.y = item.baseY + bob;
      item.orb.rotation.y += dt * 1.9;
      item.orb.rotation.x += dt * 0.8;
      item.ring.rotation.z -= dt * 2.4;

      // Collection check against player Golf Plus
      const distS = Math.abs(this.track.signedDistanceS(player.s, item.s));
      const distD = Math.abs(player.d - item.d);
      if (distS < 2.65 && distD < 2.25) {
        item.active = false;
        item.respawnTimer = item.def.respawnSeconds;
        item.root.visible = false;
        if (onCollect) onCollect(item);
      }
    }
  }
}
