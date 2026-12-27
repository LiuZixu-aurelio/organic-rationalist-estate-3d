import * as THREE from 'three';
import { gpuInfo } from './scene.js';
import { registerReflectiveMaterial } from './environment.js';

const _isSoftwareRenderer = Boolean(gpuInfo && gpuInfo.isSoftware);

// =========================================================================
// 3. PROCEDURAL PBR TEXTURES & ARCHITECTURAL MATERIALS (512px + BUMP + WORLD UV)
// =========================================================================

function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(canvas, rx = 1, ry = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  return tex;
}

export function createGrassTexture(rx = 1 / 3.4, ry = 1 / 3.4) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(4099);

  ctx.fillStyle = '#557647';
  ctx.fillRect(0, 0, size, size);

  // Soft organic turf tonal patches (seamless wrap)
  for (let i = 0; i < 140; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 18 + rnd() * 44;
    const light = rnd() > 0.48;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, light ? 'rgba(132, 168, 98, 0.16)' : 'rgba(46, 72, 40, 0.16)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine multi-tone grass blades & micro-highlights
  const bladePalette = [
    'rgba(138, 174, 102, 0.34)',
    'rgba(104, 142, 78, 0.30)',
    'rgba(58, 86, 48, 0.30)',
    'rgba(164, 192, 118, 0.22)',
  ];
  for (let i = 0; i < 11000; i++) {
    ctx.fillStyle = bladePalette[i & 3];
    const x = rnd() * size;
    const y = rnd() * size;
    const w = 1 + rnd() * 1.4;
    const h = 2.2 + rnd() * 3.8;
    ctx.fillRect(x, y, w, h);
  }

  return finalizeTexture(c, rx, ry);
}

export function createStoneTileTexture(baseHex, lineHex, rx = 1 / 2.4, ry = 1 / 2.4, opts = {}) {
  const size = 512;
  const grid = opts.grid || 4; // 4x4 tiles per texture tile
  const step = size / grid;
  const veined = opts.veined !== false;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(opts.seed || 7919);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Per-tile natural stone slab tonal shift
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const delta = (rnd() - 0.5) * 0.065;
      ctx.fillStyle = delta > 0
        ? `rgba(255, 252, 245, ${delta.toFixed(3)})`
        : `rgba(42, 36, 30, ${(-delta).toFixed(3)})`;
      ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
    }
  }

  // Sedimentary travertine / limestone mineral veins
  if (veined) {
    for (let v = 0; v < 46; v++) {
      let y = rnd() * size;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 16; x <= size; x += 16) {
        y += (rnd() - 0.5) * 5.5;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = v % 2 === 0
        ? 'rgba(130, 116, 98, 0.085)'
        : 'rgba(255, 253, 248, 0.11)';
      ctx.lineWidth = 0.8 + rnd() * 2.2;
      ctx.stroke();
    }
  }

  // Fine mineral grain & travertine micro-pores
  for (let i = 0; i < 4800; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(70, 60, 48, 0.075)' : 'rgba(255, 255, 255, 0.065)';
    ctx.fillRect(x, y, 1 + rnd() * 2.2, 1 + rnd() * 1.2);
  }

  // Precision architectural grout joints + subtle bevel highlight
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2.2;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += step) {
    ctx.beginPath(); ctx.moveTo(i + 2, 0); ctx.lineTo(i + 2, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i + 2); ctx.lineTo(size, i + 2); ctx.stroke();
  }

  return finalizeTexture(c, rx, ry);
}

export function createWoodTexture(hex = '#a47e58', rx = 1 / 2.2, ry = 1 / 2.2, opts = {}) {
  const size = 512;
  const plankRows = opts.rows || 8;
  const rowH = size / plankRows;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(opts.seed || 5231);

  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);

  for (let row = 0; row < plankRows; row++) {
    const y0 = row * rowH;
    const tone = (rnd() - 0.5) * 0.11;
    ctx.fillStyle = tone >= 0
      ? `rgba(255, 240, 220, ${tone.toFixed(3)})`
      : `rgba(32, 18, 8, ${(-tone).toFixed(3)})`;
    ctx.fillRect(0, y0, size, rowH - 1.5);

    // Organic longitudinal wood fibers
    for (let f = 0; f < 22; f++) {
      let fy = y0 + 2 + rnd() * (rowH - 4);
      ctx.beginPath();
      ctx.moveTo(0, fy);
      for (let x = 24; x <= size; x += 24) {
        fy += (rnd() - 0.5) * 2.4;
        ctx.lineTo(x, Math.max(y0 + 1, Math.min(y0 + rowH - 2, fy)));
      }
      ctx.strokeStyle = f % 3 === 0 ? 'rgba(255, 236, 210, 0.06)' : 'rgba(42, 22, 10, 0.095)';
      ctx.lineWidth = 0.7 + rnd() * 1.3;
      ctx.stroke();
    }

    // Subtle natural wood knot on some planks
    if (rnd() > 0.55) {
      const kx = 48 + rnd() * (size - 96);
      const ky = y0 + rowH * (0.35 + rnd() * 0.3);
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(2.2, 0.75);
      const kg = ctx.createRadialGradient(0, 0, 1, 0, 0, 7);
      kg.addColorStop(0, 'rgba(38, 20, 8, 0.28)');
      kg.addColorStop(1, 'rgba(38, 20, 8, 0)');
      ctx.fillStyle = kg;
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Staggered running-bond plank end joint + plank V-groove
    const jointX = Math.round(((row * 0.37 + 0.19) % 1) * size);
    ctx.fillStyle = 'rgba(30, 16, 6, 0.30)';
    ctx.fillRect(0, y0 + rowH - 1.6, size, 1.6);
    ctx.fillRect(jointX, y0, 1.6, rowH);
    ctx.fillStyle = 'rgba(255, 244, 228, 0.10)';
    ctx.fillRect(0, y0 + 0.8, size, 0.9);
  }

  return finalizeTexture(c, rx, ry);
}

export function createPlasterTexture(baseHex = '#f1ede5', scaleMeters = 3.2) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(9187);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft Venetian lime-plaster trowel clouds
  for (let i = 0; i < 65; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 16 + rnd() * 34;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(130,120,105,0.05)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120,112,100,0.045)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rnd() * size, rnd() * size, 1.4, 1.4);
  }

  return finalizeTexture(c, 1 / scaleMeters, 1 / scaleMeters);
}

export function createConcreteTexture(baseHex = '#565c66', scaleMeters = 3.6) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(6113);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Architectural fair-faced concrete formwork panels & tie-holes
  const panelW = size / 2;
  const panelH = size / 4;
  for (let px = 0; px < 2; px++) {
    for (let py = 0; py < 4; py++) {
      const d = (rnd() - 0.5) * 0.06;
      ctx.fillStyle = d > 0 ? `rgba(255,255,255,${d.toFixed(3)})` : `rgba(0,0,0,${(-d).toFixed(3)})`;
      ctx.fillRect(px * panelW, py * panelH, panelW, panelH);

      // Subtle architectural cone tie-bolt marks
      for (const tx of [36, panelW - 36]) {
        const cx = px * panelW + tx;
        const cy = py * panelH + panelH * 0.5;
        ctx.fillStyle = 'rgba(20, 24, 30, 0.24)';
        ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.22)';
  ctx.lineWidth = 1.6;
  for (let x = 0; x <= size; x += panelW) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
  }
  for (let y = 0; y <= size; y += panelH) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
  }

  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(15,18,24,0.06)';
    ctx.fillRect(rnd() * size, rnd() * size, 1.5, 1.5);
  }

  return finalizeTexture(c, 1 / scaleMeters, 1 / scaleMeters);
}

// 68-Bay Mega Underground Garage Texture (92m × 90m)
export function create68BayGarageTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#222831'; ctx.fillRect(0, 0, 1024, 1024);

  // Subtle epoxy expansion joints
  ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
  }

  // Main Dual-Lane Ring Road
  ctx.strokeStyle = '#2f3744'; ctx.lineWidth = 84;
  ctx.strokeRect(175, 170, 674, 684);
  ctx.setLineDash([18, 16]); ctx.strokeStyle = 'rgba(56, 189, 248, 0.62)'; ctx.lineWidth = 3.5;
  ctx.strokeRect(175, 170, 674, 684); ctx.setLineDash([]);

  // 68 Parking Bays in 5 Matrices!
  ctx.strokeStyle = '#d8b57c'; ctx.lineWidth = 2.6;

  // 1) North Outer Row: 16 bays
  for (let i = 0; i <= 16; i++) {
    const x = 190 + i * 40;
    ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x, 112); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(190, 22); ctx.lineTo(190 + 16 * 40, 22); ctx.stroke();

  // 2) North-Center Double-Sided Island: 14 bays (7 North-facing + 7 South-facing)
  for (let i = 0; i <= 7; i++) {
    const x = 350 + i * 44;
    ctx.beginPath(); ctx.moveTo(x, 232); ctx.lineTo(x, 382); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(350, 307); ctx.lineTo(350 + 7 * 44, 307); ctx.stroke();

  // 3) East Outer Row: 14 bays
  for (let i = 0; i <= 14; i++) {
    const y = 180 + i * 46;
    ctx.beginPath(); ctx.moveTo(908, y); ctx.lineTo(998, y); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(998, 180); ctx.lineTo(998, 180 + 14 * 46); ctx.stroke();

  // 4) South-East Outer Row: 12 bays
  for (let i = 0; i <= 12; i++) {
    const x = 360 + i * 42;
    ctx.beginPath(); ctx.moveTo(x, 912); ctx.lineTo(x, 1000); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(360, 1000); ctx.lineTo(360 + 12 * 42, 1000); ctx.stroke();

  // 5) West-South Outer Row: 12 bays
  for (let i = 0; i <= 12; i++) {
    const y = 410 + i * 42;
    ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(112, y); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(22, 410); ctx.lineTo(22, 410 + 12 * 42); ctx.stroke();

  // 3-Car Showcase Turntable Ring
  ctx.strokeStyle = 'rgba(216, 181, 124, 0.85)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(340, 560, 74, 0, Math.PI * 2); ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function makeWorldUvMaterial(params, bumpScale = 0.01) {
  const useBump = Boolean(params.map && ! _isSoftwareRenderer);
  const mat = new THREE.MeshStandardMaterial({
    ...params,
    bumpMap: useBump ? params.map : null,
    bumpScale: useBump ? bumpScale : 0,
  });
  mat.userData.worldUV = true;
  return mat;
}

const _travertineTex = createStoneTileTexture('#e8e0d2', 'rgba(128,115,96,0.28)', 1 / 3.2, 1 / 3.2, { seed: 101, veined: true });
export const matTravertine = makeWorldUvMaterial(
  { map: _travertineTex, roughness: 0.58, metalness: 0.04 },
  0.011
);

const _bathTileTex = createStoneTileTexture('#d7e2e6', 'rgba(108,128,138,0.30)', 1 / 1.8, 1 / 1.8, { seed: 202, veined: true });
export const matBathTile = registerReflectiveMaterial(
  makeWorldUvMaterial(
    { map: _bathTileTex, roughness: 0.24, metalness: 0.10, envMapIntensity: 0.55 },
    0.007
  )
);

const _serviceTileTex = createStoneTileTexture('#d5d8dc', 'rgba(105,112,122,0.26)', 1 / 2.0, 1 / 2.0, { seed: 303, veined: false });
export const matServiceTile = makeWorldUvMaterial(
  { map: _serviceTileTex, roughness: 0.55, metalness: 0.05 },
  0.008
);

const _studioTileTex = createStoneTileTexture('#dad2c9', 'rgba(112,102,94,0.24)', 1 / 2.4, 1 / 2.4, { seed: 404, veined: true });
export const matStudioTile = makeWorldUvMaterial(
  { map: _studioTileTex, roughness: 0.48, metalness: 0.05 },
  0.009
);

const _bedroomWoodTex = createWoodTexture('#b8926a', 1 / 2.4, 1 / 2.4, { seed: 505, rows: 8 });
export const matBedroomWood = makeWorldUvMaterial(
  { map: _bedroomWoodTex, roughness: 0.56, metalness: 0.04 },
  0.010
);

const _woodTex = createWoodTexture('#946c47', 1 / 2.2, 1 / 2.2, { seed: 606, rows: 8 });
export const matWood = makeWorldUvMaterial(
  { map: _woodTex, roughness: 0.60, metalness: 0.05 },
  0.011
);

const _walnutWallTex = createWoodTexture('#9f744c', 1 / 2.0, 1 / 2.0, { seed: 707, rows: 10 });
export const matCurvedWoodWall = makeWorldUvMaterial(
  { map: _walnutWallTex, roughness: 0.52, metalness: 0.06 },
  0.009
);

const _plasterTex = createPlasterTexture('#f2eee6', 3.0);
export const matInteriorWall = makeWorldUvMaterial(
  { map: _plasterTex, roughness: 0.80, metalness: 0.02 },
  0.005
);

const _concreteTex = createConcreteTexture('#59606a', 3.6);
export const matConcrete = makeWorldUvMaterial(
  { map: _concreteTex, roughness: 0.80, metalness: 0.08 },
  0.014
);

const _ugWallTex = createConcreteTexture('#303742', 4.0);
export const matUndergroundWall = makeWorldUvMaterial(
  { map: _ugWallTex, roughness: 0.78, metalness: 0.12 },
  0.012
);

export const matDarkBronze = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x2c2723,
    roughness: 0.30,
    metalness: 0.76,
    envMapIntensity: 0.85,
  })
);

export const matChampagneBronze = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0xa48866,
    roughness: 0.26,
    metalness: 0.80,
    envMapIntensity: 0.95,
  })
);

// Architectural Low-Iron Tempered Glass: crisp sky-horizon IBL reflections + subtle aqua edge tint
export const matGlass = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x9ec8de,
    transparent: true,
    opacity: 0.44,
    roughness: 0.05,
    metalness: 0.26,
    envMapIntensity: 1.35,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
);

export const matWarmGlow = new THREE.MeshStandardMaterial({
  color: 0xffe4b8,
  emissive: 0xffb85c,
  emissiveIntensity: 0.48,
  roughness: 0.28,
});
export const matWater = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x2290b5,
    roughness: 0.08,
    metalness: 0.28,
    envMapIntensity: 1.05,
    transparent: true,
    opacity: 0.86,
  })
);
export const matPondWater = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x1e4c5a,
    roughness: 0.08,
    metalness: 0.34,
    envMapIntensity: 1.05,
    transparent: true,
    opacity: 0.89,
  })
);
export const matPorcelain = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0xfafaf9,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 0.65,
  })
);
export const matBedFabric = new THREE.MeshStandardMaterial({ color: 0xebe6dd, roughness: 0.90 });
export const matBedAccent = new THREE.MeshStandardMaterial({ color: 0xb99a74, roughness: 0.82 });
export const matNannyBed = new THREE.MeshStandardMaterial({ color: 0xd5dee3, roughness: 0.86 });
export const matSofa = new THREE.MeshStandardMaterial({ color: 0xe1dbd0, roughness: 0.86 });

export const exteriorShellMeshes = [];
export function registerShell(mesh) { exteriorShellMeshes.push(mesh); return mesh; }
