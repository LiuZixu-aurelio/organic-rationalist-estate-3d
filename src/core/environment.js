import * as THREE from 'three';
import { renderer, scene, gpuInfo } from './scene.js';

const _envCache = new Map();
const _reflectiveMaterials = new Set();
let _pmremGenerator = null;
let _currentMode = 'day';
let _skyDome = null;
let _tslUniforms = null;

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
    cloudTint: 0xffffff,
    cloudOpacity: 0.32,
    starOpacity: 0.0,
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
    cloudTint: 0xffc096,
    cloudOpacity: 0.42,
    starOpacity: 0.22,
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
    cloudTint: 0x2e415e,
    cloudOpacity: 0.20,
    starOpacity: 0.95,
  },
};

function ensureSkyDomeGlsl() {
  if (_skyDome) return _skyDome;
  const p = ENV_PALETTES.day;
  const skyGeo = new THREE.SphereGeometry(370, 28, 18);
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
      uCloudTint: { value: new THREE.Color(p.cloudTint) },
      uCloudOpacity: { value: p.cloudOpacity },
      uStarOpacity: { value: p.starOpacity },
      uTime: { value: 0.0 },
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
      uniform vec3 uCloudTint;
      uniform float uCloudOpacity;
      uniform float uStarOpacity;
      uniform float uTime;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbmClouds(vec2 uv) {
        float v = 0.0;
        v += 0.55 * noise2(uv);
        v += 0.30 * noise2(uv * 2.15 + vec2(1.7, -0.9));
        v += 0.15 * noise2(uv * 4.4 - vec2(0.6, 2.3));
        return v;
      }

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

        if (h > 0.03 && uCloudOpacity > 0.01) {
          vec2 cloudUv = (d.xz / (h + 0.18)) * 0.95 + vec2(uTime * 0.0085, uTime * 0.0032);
          float cVal = fbmClouds(cloudUv);
          float cloudMask = smoothstep(0.50, 0.78, cVal) * smoothstep(0.03, 0.22, h) * uCloudOpacity;
          vec3 litCloud = mix(uCloudTint, uSunTint, pow(sunDot, 4.0) * 0.35);
          col = mix(col, litCloud, clamp(cloudMask, 0.0, 0.85));
        }

        if (h > 0.06 && uStarOpacity > 0.01) {
          vec2 starGrid = floor(vec2(atan(d.z, d.x) * 42.0, asin(clamp(h, -1.0, 1.0)) * 58.0));
          float rnd = hash21(starGrid);
          if (rnd > 0.986) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.6 + rnd * 120.0);
            float starAlpha = smoothstep(0.06, 0.32, h) * uStarOpacity * twinkle;
            col += vec3(0.86, 0.92, 1.0) * starAlpha * 0.85;
          }
        }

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

async function ensureSkyDomeWebGpu() {
  if (_skyDome) return _skyDome;
  try {
    const webgpu = await import('three/webgpu');
    const tsl = await import('three/tsl');
    const p = ENV_PALETTES.day;

    const uTopColor = tsl.uniform(new THREE.Color(p.skyTop));
    const uMidColor = tsl.uniform(new THREE.Color(p.skyMid));
    const uHorizonColor = tsl.uniform(new THREE.Color(p.skyHorizon));
    const uGroundColor = tsl.uniform(new THREE.Color(p.skyGround));
    const uSunDir = tsl.uniform(p.sunDir.clone());
    const uSunTint = tsl.uniform(new THREE.Color(p.sunTint));
    const uSunGlow = tsl.uniform(p.sunGlow);
    const uCloudTint = tsl.uniform(new THREE.Color(p.cloudTint));
    const uCloudOpacity = tsl.uniform(p.cloudOpacity);
    const uStarOpacity = tsl.uniform(p.starOpacity);
    const uTime = tsl.uniform(0.0);

    _tslUniforms = {
      uTopColor, uMidColor, uHorizonColor, uGroundColor,
      uSunDir, uSunTint, uSunGlow, uCloudTint, uCloudOpacity, uStarOpacity, uTime,
    };

    const dir = tsl.normalize(tsl.positionLocal);
    const h = dir.y;
    const t1 = tsl.smoothstep(0.0, 0.26, h);
    const t2 = tsl.smoothstep(0.22, 0.88, h);
    const upperSky = tsl.mix(tsl.mix(uHorizonColor, uMidColor, t1), uTopColor, t2);
    const lowerSky = tsl.mix(uHorizonColor, uGroundColor, tsl.smoothstep(0.0, -0.35, h));
    const baseSky = tsl.mix(lowerSky, upperSky, tsl.step(0.0, h));

    const sunDot = tsl.max(tsl.dot(dir, tsl.normalize(uSunDir)), 0.0);
    const sunHalo = uSunTint.mul(
      tsl.pow(sunDot, 16.0).mul(uSunGlow).mul(0.45)
        .add(tsl.pow(sunDot, 220.0).mul(uSunGlow).mul(1.15))
    );

    // Lightweight procedural WGSL drifting cloud veil
    const cloudUv = dir.xz.div(tsl.max(h, 0.04).add(0.18)).mul(1.65);
    const c1 = tsl.sin(cloudUv.x.add(uTime.mul(0.08))).mul(tsl.cos(cloudUv.y.sub(uTime.mul(0.04))));
    const c2 = tsl.sin(cloudUv.x.mul(2.3).sub(cloudUv.y.mul(1.7)).add(uTime.mul(0.11)));
    const cloudVal = c1.mul(0.55).add(c2.mul(0.45)).mul(0.5).add(0.5);
    const cloudMask = tsl.smoothstep(0.54, 0.86, cloudVal).mul(tsl.smoothstep(0.04, 0.24, h)).mul(uCloudOpacity);
    const skyWithClouds = tsl.mix(baseSky.add(sunHalo), uCloudTint, tsl.clamp(cloudMask, 0.0, 0.82));

    // Subtle WGSL twinkling starfield at night
    const starGrid = tsl.floor(dir.xz.mul(90.0));
    const starHash = tsl.fract(tsl.sin(tsl.dot(starGrid, tsl.vec2(12.9898, 78.233))).mul(43758.5453));
    const starMask = tsl.step(0.985, starHash).mul(tsl.smoothstep(0.08, 0.35, h)).mul(uStarOpacity);
    const finalCol = skyWithClouds.add(tsl.vec3(0.86, 0.92, 1.0).mul(starMask).mul(0.85));

    const skyMat = new webgpu.MeshBasicNodeMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    skyMat.colorNode = finalCol;

    const skyGeo = new THREE.SphereGeometry(370, 28, 18);
    _skyDome = new THREE.Mesh(skyGeo, skyMat);
    _skyDome.frustumCulled = false;
    _skyDome.renderOrder = -100;
    _skyDome.userData.noCollide = true;
    _skyDome.userData.dynamic = true;
    scene.add(_skyDome);
    return _skyDome;
  } catch {
    return ensureSkyDomeGlsl();
  }
}

export async function initEnvironment() {
  if (gpuInfo.backend === 'WebGPU') {
    await ensureSkyDomeWebGpu();
  } else {
    ensureSkyDomeGlsl();
  }
  applyEnvironmentMap(_currentMode);
}

export function syncSkyDomeToCamera(camPos, t = 0) {
  if (_skyDome) {
    if (camPos) _skyDome.position.copy(camPos);
    if (_tslUniforms) {
      _tslUniforms.uTime.value = t;
    } else if (_skyDome.material && _skyDome.material.uniforms) {
      _skyDome.material.uniforms.uTime.value = t;
    }
  }
}

export function updateSkyDomeUniforms(params) {
  const u = _tslUniforms || (_skyDome && _skyDome.material && _skyDome.material.uniforms);
  if (!u) return;
  if (params.topColor) u.uTopColor.value.copy(params.topColor);
  if (params.midColor) u.uMidColor.value.copy(params.midColor);
  if (params.horizonColor) u.uHorizonColor.value.copy(params.horizonColor);
  if (params.groundColor) u.uGroundColor.value.copy(params.groundColor);
  if (params.sunDir) u.uSunDir.value.copy(params.sunDir);
  if (params.sunTint) u.uSunTint.value.copy(params.sunTint);
  if (params.sunGlow !== undefined) u.uSunGlow.value = params.sunGlow;
  if (params.cloudTint) u.uCloudTint.value.copy(params.cloudTint);
  if (params.cloudOpacity !== undefined) u.uCloudOpacity.value = params.cloudOpacity;
  if (params.starOpacity !== undefined) u.uStarOpacity.value = params.starOpacity;
}

function buildEquirectSkyTexture(mode) {
  const p = ENV_PALETTES[mode] || ENV_PALETTES.day;
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, p.zenith);
  grad.addColorStop(0.34, p.midSky);
  grad.addColorStop(0.485, p.horizonGlow);
  grad.addColorStop(0.515, p.horizonLow);
  grad.addColorStop(0.70, p.groundMid);
  grad.addColorStop(1.0, p.nadir);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (const bandU of [0.15, 0.48, 0.82]) {
    const bx = bandU * w;
    const bg = ctx.createRadialGradient(bx, h * 0.46, 4, bx, h * 0.46, 68);
    bg.addColorStop(0, mode === 'night' ? 'rgba(255, 214, 160, 0.22)' : 'rgba(255, 255, 255, 0.26)');
    bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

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
  tex.colorSpace = THREE.SRGBColorSpace;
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

export function applyEnvironmentMap(mode = 'day') {
  _currentMode = mode;
  const p = ENV_PALETTES[mode] || ENV_PALETTES.day;

  const u = _tslUniforms || (_skyDome && _skyDome.material && _skyDome.material.uniforms);
  if (u) {
    u.uTopColor.value.setHex(p.skyTop);
    u.uMidColor.value.setHex(p.skyMid);
    u.uHorizonColor.value.setHex(p.skyHorizon);
    u.uGroundColor.value.setHex(p.skyGround);
    u.uSunDir.value.copy(p.sunDir);
    u.uSunTint.value.setHex(p.sunTint);
    u.uSunGlow.value = p.sunGlow;
    u.uCloudTint.value.setHex(p.cloudTint);
    u.uCloudOpacity.value = p.cloudOpacity;
    u.uStarOpacity.value = p.starOpacity;
  }

  if (!renderer) return;

  let target = _envCache.get(mode);
  if (!target) {
    const equirect = buildEquirectSkyTexture(mode);
    if (renderer.isWebGPURenderer) {
      // Native WebGPU IBL uses equirectangular texture directly via scene.environment
      target = { texture: equirect };
    } else {
      if (!_pmremGenerator) {
        _pmremGenerator = new THREE.PMREMGenerator(renderer);
        _pmremGenerator.compileEquirectangularShader();
      }
      target = _pmremGenerator.fromEquirectangular(equirect);
      equirect.dispose();
    }
    _envCache.set(mode, target);
  }
  scene.environment = target.texture;
  _reflectiveMaterials.forEach((mat) => {
    if (mat.envMap !== target.texture) {
      mat.envMap = target.texture;
      mat.needsUpdate = true;
    }
  });
}
