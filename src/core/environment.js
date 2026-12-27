import * as THREE from 'three';
import { renderer } from './scene.js';

const _envCache = new Map();
const _reflectiveMaterials = new Set();
let _pmremGenerator = null;
let _currentMode = 'day';

const ENV_PALETTES = {
  day: {
    zenith: '#4e82bd',
    midSky: '#9ec3e6',
    horizonGlow: '#ffffff',
    horizonLow: '#dce6ef',
    groundMid: '#8a8274',
    nadir: '#4a463f',
    sunColor: 'rgba(255, 250, 235, 0.95)',
    sunU: 0.22,
    sunV: 0.26,
  },
  dusk: {
    zenith: '#1e2238',
    midSky: '#6e5b7b',
    horizonGlow: '#ffb076',
    horizonLow: '#d97a54',
    groundMid: '#4a3933',
    nadir: '#231c1a',
    sunColor: 'rgba(255, 180, 110, 0.92)',
    sunU: 0.72,
    sunV: 0.42,
  },
  night: {
    zenith: '#070d1a',
    midSky: '#132238',
    horizonGlow: '#3b5c85',
    horizonLow: '#1d2d44',
    groundMid: '#161b24',
    nadir: '#0b0e14',
    sunColor: 'rgba(185, 215, 255, 0.75)',
    sunU: 0.35,
    sunV: 0.28,
  },
};

function buildEquirectSkyTexture(mode) {
  const p = ENV_PALETTES[mode] || ENV_PALETTES.day;
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Vertical sky-to-horizon-to-ground gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, p.zenith);
  grad.addColorStop(0.34, p.midSky);
  grad.addColorStop(0.485, p.horizonGlow);
  grad.addColorStop(0.515, p.horizonLow);
  grad.addColorStop(0.70, p.groundMid);
  grad.addColorStop(1.0, p.nadir);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft architectural studio reflection bands around azimuth so glass catches crisp vertical/oblique sheen
  for (const bandU of [0.15, 0.48, 0.82]) {
    const bx = bandU * w;
    const bg = ctx.createRadialGradient(bx, h * 0.46, 4, bx, h * 0.46, 68);
    bg.addColorStop(0, mode === 'night' ? 'rgba(255, 214, 160, 0.24)' : 'rgba(255, 255, 255, 0.32)');
    bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  // Sun / Moon specular disc
  const sx = p.sunU * w;
  const sy = p.sunV * h;
  const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 34);
  sg.addColorStop(0, p.sunColor);
  sg.addColorStop(0.35, mode === 'night' ? 'rgba(150, 190, 245, 0.25)' : 'rgba(255, 244, 214, 0.38)');
  sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.encoding = THREE.LinearEncoding;
  return tex;
}

export function registerReflectiveMaterial(mat) {
  if (!mat) return mat;
  _reflectiveMaterials.add(mat);
  const cached = _envCache.get(_currentMode);
  if (cached) {
    mat.envMap = cached.texture;
    mat.needsUpdate = true;
  }
  return mat;
}

/**
 * Build LDR Equirectangular PMREM reflection map (`_isLDR === true` in Three.js r128, avoiding RGBE overflow)
 * and assign selectively to reflective glass, bronze, water, porcelain, and vehicle materials.
 */
export function applyEnvironmentMap(mode = 'day') {
  _currentMode = mode;
  if (!_pmremGenerator) {
    _pmremGenerator = new THREE.PMREMGenerator(renderer);
    _pmremGenerator.compileEquirectangularShader();
  }
  let target = _envCache.get(mode);
  if (!target) {
    const equirect = buildEquirectSkyTexture(mode);
    target = _pmremGenerator.fromEquirectangular(equirect);
    equirect.dispose();
    _envCache.set(mode, target);
  }
  _reflectiveMaterials.forEach((mat) => {
    if (mat.envMap !== target.texture) {
      mat.envMap = target.texture;
      mat.needsUpdate = true;
    }
  });
}
