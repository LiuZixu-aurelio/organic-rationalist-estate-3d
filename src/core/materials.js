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
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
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

function finalizeLinearTexture(canvas, rx = 1, ry = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function createStoneRoughnessTexture(rx = 1 / 2.4, ry = 1 / 2.4, opts = {}) {
  const size = 256;
  const grid = opts.grid || 4;
  const step = size / grid;
  const baseVal = opts.baseVal || 118; // ~0.46 satin honed stone face
  const groutVal = opts.groutVal || 236; // ~0.92 matte rough grout joints
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(opts.seed || 7701);

  ctx.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
  ctx.fillRect(0, 0, size, size);

  // Per-slab subtle specular variation
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const v = Math.max(40, Math.min(235, Math.round(baseVal + (rnd() - 0.5) * 28)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
    }
  }
  // Micro mineral pitting
  for (let i = 0; i < 1600; i++) {
    const v = Math.max(40, Math.min(245, Math.round(baseVal + (rnd() - 0.45) * 44)));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rnd() * size, rnd() * size, 2, 1.5);
  }
  // Matte rough grout lines
  ctx.strokeStyle = `rgb(${groutVal},${groutVal},${groutVal})`;
  ctx.lineWidth = 3;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }
  return finalizeLinearTexture(c, rx, ry);
}

export function createWoodRoughnessTexture(rx = 1 / 2.2, ry = 1 / 2.2, opts = {}) {
  const size = 256;
  const rows = opts.rows || 8;
  const rowH = size / rows;
  const baseVal = opts.baseVal || 126; // ~0.49 satin oiled timber
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(opts.seed || 6611);

  ctx.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
  ctx.fillRect(0, 0, size, size);

  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    const v = Math.round(baseVal + (rnd() - 0.5) * 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y0, size, rowH - 2);
    // Rough matte V-grooves & end joints
    const jointX = Math.round(((row * 0.37 + 0.19) % 1) * size);
    ctx.fillStyle = 'rgb(235,235,235)';
    ctx.fillRect(0, y0 + rowH - 2, size, 2);
    ctx.fillRect(jointX, y0, 2, rowH);
  }
  return finalizeLinearTexture(c, rx, ry);
}

function createWaterRippleTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  const rnd = makeRng(31415);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rx = 18 + rnd() * 26;
    const ry = 6 + rnd() * 12;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(220,220,220,0.22)' : 'rgba(40,40,40,0.22)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return finalizeLinearTexture(c, 1 / 4.5, 1 / 4.5);
}

export const waterRippleTex = createWaterRippleTexture();

export function updateWaterRipples(t) {
  waterRippleTex.offset.x = (t * 0.032) % 1;
  waterRippleTex.offset.y = (t * 0.021) % 1;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFabricTexture(baseHex = '#d8d0c3', weaveHex = 'rgba(85,74,62,0.14)', rx = 1 / 1.2, ry = 1 / 1.2, seed = 4321) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = weaveHex;
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 4) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(40,32,24,0.05)';
    ctx.fillRect(rnd() * size, rnd() * size, 2, 2);
  }
  return finalizeTexture(c, rx, ry);
}

export function createMarbleTexture(baseHex = '#f3f0ea', veinHex = 'rgba(128,120,112,0.22)', rx = 1 / 2.0, ry = 1 / 2.0, seed = 8821) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy mineral undertones
  for (let i = 0; i < 36; i++) {
    const x = rnd() * size, y = rnd() * size, r = 36 + rnd() * 72;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(195,186,174,0.12)' : 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Organic diagonal Calacatta veins
  for (let v = 0; v < 22; v++) {
    let x = rnd() * size;
    let y = rnd() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 16; s++) {
      x += 18 + rnd() * 14;
      y += (rnd() - 0.35) * 26;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(176,148,108,0.18)' : veinHex;
    ctx.lineWidth = 0.8 + rnd() * 2.4;
    ctx.stroke();
  }
  return finalizeTexture(c, rx, ry);
}

function createArtCanvasTexture(variant = 0) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const palettes = [
    ['#efe9df', '#c69a6b', '#304352', '#d8b57c'],
    ['#1f242c', '#d8b57c', '#7c4e38', '#e8dfd2'],
    ['#e7e4dc', '#4b6b58', '#9e6042', '#263038'],
  ];
  const pal = palettes[variant % palettes.length];
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, size, size);

  // Geometric organic rationalist art composition
  ctx.fillStyle = pal[1];
  ctx.beginPath();
  ctx.arc(size * (0.38 + variant * 0.12), size * 0.45, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal[2];
  ctx.fillRect(size * 0.18, size * (0.58 - variant * 0.08), size * 0.64, size * 0.24);

  ctx.strokeStyle = pal[3];
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(size * 0.56, size * 0.52, 54, 0.2, Math.PI * 1.45);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactAoTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.5);
  g.addColorStop(0.0, 'rgba(10, 12, 16, 0.42)');
  g.addColorStop(0.62, 'rgba(10, 12, 16, 0.20)');
  g.addColorStop(1.0, 'rgba(10, 12, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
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
const _travertineRough = createStoneRoughnessTexture(1 / 3.2, 1 / 3.2, { seed: 101, baseVal: 138, groutVal: 238 });
export const matTravertine = registerReflectiveMaterial(
  makeWorldUvMaterial(
    { map: _travertineTex, roughnessMap: _isSoftwareRenderer ? null : _travertineRough, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.35 },
    0.011
  )
);

const _bathTileTex = createStoneTileTexture('#d7e2e6', 'rgba(108,128,138,0.30)', 1 / 1.8, 1 / 1.8, { seed: 202, veined: true });
const _bathTileRough = createStoneRoughnessTexture(1 / 1.8, 1 / 1.8, { seed: 202, baseVal: 74, groutVal: 228 });
export const matBathTile = registerReflectiveMaterial(
  makeWorldUvMaterial(
    { map: _bathTileTex, roughnessMap: _isSoftwareRenderer ? null : _bathTileRough, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.62 },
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
const _bedroomWoodRough = createWoodRoughnessTexture(1 / 2.4, 1 / 2.4, { seed: 505, rows: 8, baseVal: 122 });
export const matBedroomWood = registerReflectiveMaterial(
  makeWorldUvMaterial(
    { map: _bedroomWoodTex, roughnessMap: _isSoftwareRenderer ? null : _bedroomWoodRough, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.34 },
    0.010
  )
);

const _woodTex = createWoodTexture('#946c47', 1 / 2.2, 1 / 2.2, { seed: 606, rows: 8 });
const _woodRough = createWoodRoughnessTexture(1 / 2.2, 1 / 2.2, { seed: 606, rows: 8, baseVal: 132 });
export const matWood = makeWorldUvMaterial(
  { map: _woodTex, roughnessMap: _isSoftwareRenderer ? null : _woodRough, roughness: 0.74, metalness: 0.05 },
  0.011
);

const _walnutWallTex = createWoodTexture('#9f744c', 1 / 2.0, 1 / 2.0, { seed: 707, rows: 10 });
const _walnutRough = createWoodRoughnessTexture(1 / 2.0, 1 / 2.0, { seed: 707, rows: 10, baseVal: 112 });
export const matCurvedWoodWall = registerReflectiveMaterial(
  makeWorldUvMaterial(
    { map: _walnutWallTex, roughnessMap: _isSoftwareRenderer ? null : _walnutRough, roughness: 0.68, metalness: 0.06, envMapIntensity: 0.38 },
    0.009
  )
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

// Architectural Low-Iron Tempered Glass: FrontSide cuts box glass overdraw by 50–75% with crisp sky IBL reflection!
export const matGlass = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x9ec8de,
    transparent: true,
    opacity: 0.36,
    roughness: 0.04,
    metalness: 0.28,
    envMapIntensity: 1.35,
    depthWrite: false,
    side: THREE.FrontSide,
  })
);

export const matWarmGlow = new THREE.MeshStandardMaterial({
  color: 0xffe6bd,
  emissive: 0xffb960,
  emissiveIntensity: 0.55,
  roughness: 0.28,
});

export const matCoveLight = new THREE.MeshStandardMaterial({
  color: 0xfff2d6,
  emissive: 0xffd28e,
  emissiveIntensity: 0.72,
  roughness: 0.22,
});

export const matWater = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x2290b5,
    bumpMap: _isSoftwareRenderer ? null : waterRippleTex,
    bumpScale: _isSoftwareRenderer ? 0 : 0.024,
    roughness: 0.07,
    metalness: 0.26,
    envMapIntensity: 1.15,
    transparent: true,
    opacity: 0.84,
  })
);
export const matPondWater = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x1e4c5a,
    bumpMap: _isSoftwareRenderer ? null : waterRippleTex,
    bumpScale: _isSoftwareRenderer ? 0 : 0.018,
    roughness: 0.08,
    metalness: 0.32,
    envMapIntensity: 1.10,
    transparent: true,
    opacity: 0.88,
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

// --- SHARED ARCHITECTURAL FURNITURE, DECOR & PERFORMANCE MATERIALS ---
const _marbleTex = createMarbleTexture('#f4f1ec', 'rgba(130,122,114,0.22)', 1 / 2.0, 1 / 2.0, 901);
export const matMarble = registerReflectiveMaterial(
  makeWorldUvMaterial({ map: _marbleTex, roughness: 0.20, metalness: 0.08, envMapIntensity: 0.72 }, 0.004)
);

const _darkOakTex = createWoodTexture('#553b27', 1 / 1.8, 1 / 1.8, { seed: 902, rows: 10 });
export const matDarkOak = makeWorldUvMaterial({ map: _darkOakTex, roughness: 0.46, metalness: 0.06 }, 0.009);

const _rugTex = createFabricTexture('#d2c7b7', 'rgba(92,78,64,0.16)', 1 / 1.4, 1 / 1.4, 903);
export const matFabricRug = makeWorldUvMaterial({ map: _rugTex, roughness: 0.95, metalness: 0.0 }, 0.007);

const _darkRugTex = createFabricTexture('#3a3d46', 'rgba(18,20,26,0.22)', 1 / 1.4, 1 / 1.4, 904);
export const matDarkRug = makeWorldUvMaterial({ map: _darkRugTex, roughness: 0.94, metalness: 0.0 }, 0.006);

export const matLeather = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({ color: 0x7d4c2d, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.45 })
);
export const matVelvet = new THREE.MeshStandardMaterial({ color: 0x2f4b4a, roughness: 0.88, metalness: 0.04 });
export const matCinemaSeat = new THREE.MeshStandardMaterial({ color: 0x5c2329, roughness: 0.84, metalness: 0.05 });
export const matLinenCurtain = new THREE.MeshStandardMaterial({
  color: 0xf1ece2,
  roughness: 0.92,
  transparent: true,
  opacity: 0.76,
  side: THREE.DoubleSide,
  depthWrite: false,
});
export const matStainless = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.24, metalness: 0.86, envMapIntensity: 1.0 })
);
export const matBlackSteel = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.34, metalness: 0.78, envMapIntensity: 0.75 })
);
export const matFoliageIndoor = new THREE.MeshStandardMaterial({ color: 0x3b6740, roughness: 0.82 });
export const matCeramic = new THREE.MeshStandardMaterial({ color: 0xb9805b, roughness: 0.68, metalness: 0.05 });
export const matScreenGlow = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({
    color: 0x101824,
    emissive: 0x1d3557,
    emissiveIntensity: 0.38,
    roughness: 0.12,
    metalness: 0.40,
    envMapIntensity: 0.9,
  })
);
export const matSafetyYellow = new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.48, metalness: 0.12 });
export const matYogaMat = new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.88 });
export const matSkyGrass = new THREE.MeshStandardMaterial({ color: 0x4b6b43, roughness: 0.92 });
export const matSolarPanel = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({ color: 0x1b2638, roughness: 0.16, metalness: 0.82, envMapIntensity: 1.15 })
);
export const matWineWood = new THREE.MeshStandardMaterial({ color: 0x5c2c24, roughness: 0.48 });
export const matPoolLane = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
export const matCinemaFloor = new THREE.MeshStandardMaterial({ color: 0x261c2a, roughness: 0.92 });
export const matKtvFloor = new THREE.MeshStandardMaterial({ color: 0x231d36, roughness: 0.86 });
export const matKidsRug = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.92 });
export const matRecFloor = new THREE.MeshStandardMaterial({ color: 0x2a2736, roughness: 0.90 });
export const matArt1 = new THREE.MeshStandardMaterial({ map: createArtCanvasTexture(0), roughness: 0.72 });
export const matArt2 = new THREE.MeshStandardMaterial({ map: createArtCanvasTexture(1), roughness: 0.72 });
export const matArt3 = new THREE.MeshStandardMaterial({ map: createArtCanvasTexture(2), roughness: 0.72 });

function createYuanyuanPaintingTexture(idx = 0) {
  const w = 320;
  const h = 400;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  if (idx === 0) {
    // 1. 《北园烟雨九曲池》 Misty Chinese Pond & Lotus
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#cfdbe0');
    g.addColorStop(0.48, '#9cb5b8');
    g.addColorStop(1, '#32525b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Distant misty ink mountains
    ctx.fillStyle = 'rgba(72, 98, 102, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.lineTo(95, 118);
    ctx.lineTo(205, 152);
    ctx.lineTo(320, 102);
    ctx.lineTo(320, 210);
    ctx.lineTo(0, 210);
    ctx.closePath();
    ctx.fill();
    // Nine-turn wooden bridge silhouette
    ctx.strokeStyle = '#6c4d38';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(30, 260);
    ctx.lineTo(130, 240);
    ctx.lineTo(185, 275);
    ctx.lineTo(295, 250);
    ctx.stroke();
    // Lotus blossoms & warm koi dabs
    [[90, 315], [160, 340], [235, 310]].forEach(([lx, ly]) => {
      ctx.fillStyle = '#3f764b';
      ctx.beginPath(); ctx.arc(lx, ly, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5b3c4';
      ctx.beginPath(); ctx.arc(lx + 4, ly - 6, 8, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#ff7b47';
    ctx.fillRect(130, 312, 16, 5);
    ctx.fillRect(200, 346, 14, 5);
  } else if (idx === 1) {
    // 2. 《日落无边泳池》 Golden Dusk Infinity Pool
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2c2f5c');
    g.addColorStop(0.38, '#c96f63');
    g.addColorStop(0.56, '#f6b879');
    g.addColorStop(0.60, '#2b6f8e');
    g.addColorStop(1, '#16384d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Glowing sun orb + water shimmer reflection
    ctx.fillStyle = '#fff0c2';
    ctx.beginPath(); ctx.arc(165, 198, 36, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 212, 140, 0.52)';
    for (let y = 248; y < 375; y += 14) {
      const rw = 68 - (y - 248) * 0.35;
      ctx.fillRect(165 - rw * 0.5, y, rw, 5);
    }
  } else {
    // 3. 《星空下的玻璃主宅》 Starry Night Organic Villa
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#070e1f');
    g.addColorStop(0.62, '#16294a');
    g.addColorStop(1, '#0e1726');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Twinkling stars
    ctx.fillStyle = '#fff7e0';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 73) % 300) + 10;
      const sy = ((i * 47) % 190) + 12;
      ctx.fillRect(sx, sy, (i % 3 === 0) ? 3 : 2, (i % 3 === 0) ? 3 : 2);
    }
    // Illuminated 5-story horizontal travertine ribbons & warm glass
    for (let f = 0; f < 5; f++) {
      const fy = 325 - f * 24;
      ctx.fillStyle = '#f8c87a';
      ctx.fillRect(62, fy, 196, 15);
      ctx.fillStyle = '#e8dfd1';
      ctx.fillRect(52, fy - 4, 216, 5);
    }
  }

  // Subtle canvas signature stamp in bottom-right
  ctx.fillStyle = 'rgba(249, 168, 212, 0.85)';
  ctx.fillRect(w - 28, h - 22, 14, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const YUANYUAN_PAINTINGS = [
  { title: '《北园烟雨九曲池》', desc: '圆圆在雨天画室描绘的北园荷池与九曲木桥' },
  { title: '《日落无边泳池》', desc: '黄昏暖霞倒映在东院无边水面的印象派油画' },
  { title: '《星空下的玻璃主宅》', desc: '深夜从庭院回望五层流光玻璃主宅的温柔夜色' },
];
export const matYuanyuanArts = [0, 1, 2].map((i) =>
  new THREE.MeshStandardMaterial({ map: createYuanyuanPaintingTexture(i), roughness: 0.62 })
);
export const matTeaSteam = new THREE.MeshBasicMaterial({
  color: 0xf8fafc,
  transparent: true,
  opacity: 0.36,
  depthWrite: false,
});

export const matContactAO = new THREE.MeshBasicMaterial({
  map: createContactAoTexture(),
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
});

export const exteriorShellMeshes = [];
export function registerShell(mesh) { exteriorShellMeshes.push(mesh); return mesh; }
