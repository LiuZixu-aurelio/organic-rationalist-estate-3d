import * as THREE from 'three';
import { renderer, scene } from './scene.js';

const _envCache = new Map();
const _reflectiveMaterials = new Set();
let _pmremGenerator = null;
let _currentMode = 'day';
let _skyDome = null;

const ENV_PALETTES = {
  day: {
    zenith: '#3e73b5',
    midSky: '#8cbbe4',
    horizonGlow: '#eef5fb',
    horizonLow: '#d3e0ec',
    groundMid: '#7d776c',
    nadir: '#423f39',
    sunColor: 'rgba(255, 248, 228, 0.92)',
    sunU: 0.22,
    sunV: 0.26,
    skyTop: 0x3b6eb0,
    skyMid: 0x8ebce4,
    skyHorizon: 0xe6eff7,
    skyGround: 0x6f746c,
    sunDir: new THREE.Vector3(0.54, 0.72, 0.44).normalize(),
    sunTint: 0xfff3d6,
    sunGlow: 0.42,
  },
  dusk: {
    zenith: '#181e36',
    midSky: '#634f72',
    horizonGlow: '#ff9d62',
    horizonLow: '#c96846',
    groundMid: '#41322c',
    nadir: '#1e1816',
    sunColor: 'rgba(255, 170, 98, 0.92)',
    sunU: 0.72,
    sunV: 0.42,
    skyTop: 0x161d36,
    skyMid: 0x634d70,
    skyHorizon: 0xf49862,
    skyGround: 0x332829,
    sunDir: new THREE.Vector3(-0.80, 0.30, 0.50).normalize(),
    sunTint: 0xffa65c,
    sunGlow: 0.68,
  },
  night: {
    zenith: '#050a16',
    midSky: '#0f1c32',
    horizonGlow: '#2b476e',
    horizonLow: '#16243a',
    groundMid: '#11161f',
    nadir: '#080b10',
    sunColor: 'rgba(180, 210, 250, 0.70)',
    sunU: 0.35,
    sunV: 0.28,
    skyTop: 0x050a17,
    skyMid: 0x0e1d36,
    skyHorizon: 0x223859,
    skyGround: 0x0c111a,
    sunDir: new THREE.Vector3(0.42, 0.75, -0.50).normalize(),
    sunTint: 0xb8d4ff,
    sunGlow: 0.26,
  },
};

function ensureSkyDome() {
  if (_skyDome) return _skyDome;
  const p = ENV_PALETTES.day;
  const skyGeo = new THREE.SphereGeometry(285, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(p.skyTop) },
      uMidColor: { value: new THREE.Color(p.skyMid) },
      uHorizonColor: { value: new THREE.Color(p.skyHorizon) },
      uGroundColor: { value: new THREE.Color(p.skyGround) },
      uSunDir: { value: p.sunDir.clone() },
      uSunTint: { value: new THREE.Color(p.sunTint) },
      uSunGlow: { value: p.sunGlow },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunTint;
      uniform float uSunGlow;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.26, h);
          float t2 = smoothstep(0.22, 0.88, h);
          col = mix(uHorizonColor, uMidColor, t1);
          col = mix(col, uTopColor, t2);
        } else {
          col = mix(uHorizonColor, uGroundColor, smoothstep(0.0, -0.35, h));
        }
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunTint * (pow(sunDot, 16.0) * uSunGlow * 0.45 + pow(sunDot, 220.0) * uSunGlow * 1.15);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  _skyDome = new THREE.Mesh(skyGeo, skyMat);
  _skyDome.frustumCulled = false;
  _skyDome.renderOrder = -100;
  _skyDome.userData.noCollide = true;
  _skyDome.userData.dynamic = true;
  scene.add(_skyDome);
  return _skyDome;
}

export function syncSkyDomeToCamera(camPos) {
  if (_skyDome && camPos) {
    _skyDome.position.copy(camPos);
  }
}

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
    bg.addColorStop(0, mode === 'night' ? 'rgba(255, 214, 160, 0.22)' : 'rgba(255, 255, 255, 0.26)');
    bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  // Sun / Moon specular disc
  const sx = p.sunU * w;
  const sy = p.sunV * h;
  const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 34);
  sg.addColorStop(0, p.sunColor);
  sg.addColorStop(0.35, mode === 'night' ? 'rgba(150, 190, 245, 0.22)' : 'rgba(255, 244, 214, 0.34)');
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
 * Build LDR Equirectangular PMREM reflection map (`_isLDR === true` in Three.js r128, avoiding RGBE overflow),
 * update atmospheric sky gradient dome, and assign reflections to glass, bronze, water, porcelain, and cars.
 */
export function applyEnvironmentMap(mode = 'day') {
  _currentMode = mode;
  const p = ENV_PALETTES[mode] || ENV_PALETTES.day;

  // Update procedural sky dome uniforms
  const dome = ensureSkyDome();
  if (dome && dome.material && dome.material.uniforms) {
    const u = dome.material.uniforms;
    u.uTopColor.value.setHex(p.skyTop);
    u.uMidColor.value.setHex(p.skyMid);
    u.uHorizonColor.value.setHex(p.skyHorizon);
    u.uGroundColor.value.setHex(p.skyGround);
    u.uSunDir.value.copy(p.sunDir);
    u.uSunTint.value.setHex(p.sunTint);
    u.uSunGlow.value = p.sunGlow;
  }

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
