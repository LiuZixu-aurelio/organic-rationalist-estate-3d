import * as THREE from 'three';
import { scene, camera, gpuInfo, requestShadowUpdate } from './scene.js';
import { state, fpState } from './state.js';
import { applyEnvironmentMap, updateSkyDomeUniforms } from './environment.js';
import { setPostProcessingMode } from './postprocess.js';
import { hemiLight, sunLight, fillLight, nightPointLights, setSunDirectionOffset } from './lighting.js';
import { matWarmGlow, matCoveLight } from './materials.js';
import { groundMaterials } from '../world/courtyard.js';

// Single draw-call pure GPU outdoor rain streaks (TSL on WebGPU, GLSL on WebGL2 — 0 JS loop!)
const RAIN_COUNT = 720;
let _rainLines = null;
let _rainUniforms = null;
let _lastEnvBucket = 'day';
let _shadowTimer = 0;

// Reusable scratch colors (zero per-frame GC)
const _cTop = new THREE.Color();
const _cMid = new THREE.Color();
const _cHor = new THREE.Color();
const _cGnd = new THREE.Color();
const _cSunTint = new THREE.Color();
const _cCloudTint = new THREE.Color();
const _cSunDir = new THREE.Vector3();

const _DAY_TOP = new THREE.Color(0x3b6eb0);
const _DAY_MID = new THREE.Color(0x8ebce4);
const _DAY_HOR = new THREE.Color(0xe6eff7);
const _DAY_GND = new THREE.Color(0x6f746c);

const _DUSK_TOP = new THREE.Color(0x181f3a);
const _DUSK_MID = new THREE.Color(0x6a4f73);
const _DUSK_HOR = new THREE.Color(0xf49862);
const _DUSK_GND = new THREE.Color(0x362a2c);

const _NIGHT_TOP = new THREE.Color(0x050a17);
const _NIGHT_MID = new THREE.Color(0x0e1d36);
const _NIGHT_HOR = new THREE.Color(0x213654);
const _NIGHT_GND = new THREE.Color(0x0b1019);

const _RAIN_TINT = new THREE.Color(0x7c8b99);
const _MIST_TINT = new THREE.Color(0xd5e2e6);

function createRainGeometry() {
  const positions = new Float32Array(RAIN_COUNT * 2 * 3);
  const meta = new Float32Array(RAIN_COUNT * 2 * 3); // (speed, len, isTail)

  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = (Math.random() - 0.5) * 60;
    const ry = Math.random() * 24;
    const rz = (Math.random() - 0.5) * 60;
    const speed = 14.5 + Math.random() * 5.5;
    const len = 0.44 + Math.random() * 0.28;

    const i0 = i * 6;
    positions[i0] = rx;
    positions[i0 + 1] = ry;
    positions[i0 + 2] = rz;
    positions[i0 + 3] = rx;
    positions[i0 + 4] = ry;
    positions[i0 + 5] = rz;

    meta[i0] = speed;
    meta[i0 + 1] = len;
    meta[i0 + 2] = 0.0;
    meta[i0 + 3] = speed;
    meta[i0 + 4] = len;
    meta[i0 + 5] = 1.0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 3));
  return geo;
}

function buildRainSystem() {
  if (_rainLines) return _rainLines;
  const geo = createRainGeometry();

  _rainUniforms = {
    uTime: { value: 0.0 },
    uCenter: { value: new THREE.Vector3(0, 0, 0) },
    uColor: { value: new THREE.Color(0xd0e6f5) },
    uOpacity: { value: 0.42 },
  };

  let mat;
  if (gpuInfo.backend === 'WebGPU') {
    // WebGPU-compatible rain material (upgraded asynchronously to TSL NodeMaterial if available)
    mat = new THREE.LineBasicMaterial({ color: 0xd0e6f5, transparent: true, opacity: 0.42, depthWrite: false });
    Promise.all([import('three/webgpu'), import('three/tsl')]).then(([wg, tsl]) => {
      if (!_rainLines) return;
      const uTime = tsl.uniform(0.0);
      const uCenter = tsl.uniform(new THREE.Vector3(0, 0, 0));
      const aMeta = tsl.attribute('aMeta', 'vec3');
      const pos = tsl.positionLocal;
      const speed = aMeta.x;
      const len = aMeta.y;
      const isTail = aMeta.z;
      const ry = tsl.mod(pos.y.sub(uTime.mul(speed)), 24.0);
      const wxRaw = uCenter.x.add(pos.x);
      const wy = uCenter.y.add(ry);
      const wz = uCenter.z.add(pos.z);
      const inside = tsl.step(wy, 20.6)
        .mul(tsl.step(tsl.abs(wxRaw), 20.8))
        .mul(tsl.step(-14.8, wz))
        .mul(tsl.step(wz, 11.8));
      const shift = tsl.mix(-21.5, 21.5, tsl.step(0.0, wxRaw));
      const wx = wxRaw.add(shift.mul(inside));
      const nMat = new wg.LineBasicNodeMaterial({
        color: 0xd0e6f5,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      nMat.positionNode = tsl.vec3(
        wx.sub(isTail.mul(0.08)),
        wy.sub(len.mul(isTail)),
        wz.add(isTail.mul(0.05))
      );
      _rainLines.material = nMat;
      _rainUniforms = { uTime, uCenter };
    }).catch(() => {});
  } else {
    mat = new THREE.ShaderMaterial({
      uniforms: _rainUniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aMeta;
        uniform float uTime;
        uniform vec3 uCenter;
        varying float vFade;
        void main() {
          float speed = aMeta.x;
          float len = aMeta.y;
          float isTail = aMeta.z;

          float h = 24.0;
          float ry = mod(position.y - uTime * speed, h);
          float wx = uCenter.x + position.x;
          float wy = uCenter.y + ry;
          float wz = uCenter.z + position.z;

          if (wy < 20.6 && abs(wx) < 20.8 && wz > -14.8 && wz < 11.8) {
            wx += (wx >= 0.0 ? 21.5 : -21.5);
          }

          vec3 wp = vec3(wx - 0.08 * isTail, wy - len * isTail, wz + 0.05 * isTail);
          vFade = mix(1.0, 0.35, isTail);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vFade;
        void main() {
          gl_FragColor = vec4(uColor, uOpacity * vFade);
        }
      `,
      transparent: true,
      depthWrite: false,
    });
  }

  _rainLines = new THREE.LineSegments(geo, mat);
  _rainLines.frustumCulled = false;
  _rainLines.visible = false;
  _rainLines.userData.dynamic = true;
  _rainLines.userData.noCollide = true;
  scene.add(_rainLines);
  return _rainLines;
}

function syncWetSurfaces(isRain) {
  for (let i = 0; i < groundMaterials.length; i++) {
    const m = groundMaterials[i];
    if (m.userData.baseRoughness === undefined) {
      m.userData.baseRoughness = m.roughness ?? 0.8;
      m.userData.baseEnvInt = m.envMapIntensity ?? 0.5;
    }
    if (isRain) {
      m.roughness = Math.max(0.14, m.userData.baseRoughness * 0.36);
      m.envMapIntensity = Math.min(1.25, m.userData.baseEnvInt + 0.42);
    } else {
      m.roughness = m.userData.baseRoughness;
      m.envMapIntensity = m.userData.baseEnvInt;
    }
  }
}

export function formatHour(hour) {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Smoothly updates solar position, continuous sky gradient, clouds, stars, fog & interior warm lights for any 0–24h timestamp.
 */
export function applyTimeOfDay(hour, { updateShadows = true } = {}) {
  const h = ((hour % 24) + 24) % 24;
  state.timeOfDay = h;

  // Solar elevation angle: sunrise ~6:00, noon ~12:30, sunset ~19:00
  const sunPhase = ((h - 6.0) / 13.0) * Math.PI;
  const sunElev = Math.sin(sunPhase); // > 0 daytime, < 0 night
  const dayFactor = THREE.MathUtils.clamp((sunElev + 0.08) / 0.42, 0, 1);
  const twilightFactor = Math.exp(-Math.pow((sunElev - 0.06) / 0.22, 2)); // peaks around sunrise & sunset!
  const nightFactor = 1.0 - dayFactor;

  // Update reflection cube & post-processing mode bucket cleanly when crossing thresholds
  const bucket = nightFactor > 0.72 ? 'night' : (twilightFactor > 0.52 ? 'dusk' : 'day');
  state.lighting = bucket;
  if (bucket !== _lastEnvBucket) {
    _lastEnvBucket = bucket;
    applyEnvironmentMap(bucket);
    setPostProcessingMode(bucket);
  }

  // Blend sky palette continuously (Night -> Dusk -> Day)
  _cTop.copy(_NIGHT_TOP).lerp(_DAY_TOP, dayFactor).lerp(_DUSK_TOP, twilightFactor * 0.65);
  _cMid.copy(_NIGHT_MID).lerp(_DAY_MID, dayFactor).lerp(_DUSK_MID, twilightFactor * 0.75);
  _cHor.copy(_NIGHT_HOR).lerp(_DAY_HOR, dayFactor).lerp(_DUSK_HOR, twilightFactor * 0.85);
  _cGnd.copy(_NIGHT_GND).lerp(_DAY_GND, dayFactor).lerp(_DUSK_GND, twilightFactor * 0.7);

  // Apply weather atmospheric tinting
  let fogDensity = 0.00145 + nightFactor * 0.0006;
  let cloudOpacity = 0.28 + twilightFactor * 0.14;
  let starOpacity = THREE.MathUtils.clamp((nightFactor - 0.25) / 0.65, 0, 0.96);

  if (state.weather === 'rain') {
    _cTop.lerp(_RAIN_TINT, 0.52);
    _cMid.lerp(_RAIN_TINT, 0.58);
    _cHor.lerp(_RAIN_TINT, 0.62);
    fogDensity = 0.0029;
    cloudOpacity = 0.78;
    starOpacity *= 0.12;
  } else if (state.weather === 'mist') {
    _cHor.lerp(_MIST_TINT, 0.55);
    _cMid.lerp(_MIST_TINT, 0.35);
    fogDensity = 0.0044;
    cloudOpacity = 0.52;
    starOpacity *= 0.35;
  }

  // Sun/Moon direction vector
  const azim = ((h - 6.0) / 12.0) * Math.PI - Math.PI * 0.25;
  const effElev = dayFactor > 0.15 ? Math.max(0.18, sunElev) : 0.62;
  _cSunDir.set(Math.cos(azim) * Math.cos(effElev), Math.sin(effElev), Math.sin(azim) * Math.cos(effElev)).normalize();

  _cSunTint.setHex(0xfff4e0)
    .lerp(new THREE.Color(0xff9654), twilightFactor * 0.85)
    .lerp(new THREE.Color(0x90b8ec), nightFactor * 0.9);
  _cCloudTint.setHex(0xffffff)
    .lerp(new THREE.Color(0xffbe90), twilightFactor * 0.8)
    .lerp(new THREE.Color(0x2d405c), nightFactor * 0.88);
  if (state.weather === 'rain') _cCloudTint.lerp(new THREE.Color(0x6b7785), 0.6);

  updateSkyDomeUniforms({
    topColor: _cTop,
    midColor: _cMid,
    horizonColor: _cHor,
    groundColor: _cGnd,
    sunDir: _cSunDir,
    sunTint: _cSunTint,
    sunGlow: state.weather === 'rain' ? 0.12 : (0.28 + twilightFactor * 0.42),
    cloudTint: _cCloudTint,
    cloudOpacity,
    starOpacity,
  });

  // Sync Scene Fog, Directional Sun, Hemisphere & Warm Interior Glows
  scene.background.copy(_cHor);
  scene.fog.color.copy(_cHor);
  scene.fog.density = fogDensity;

  const weatherDim = state.weather === 'rain' ? 0.62 : (state.weather === 'mist' ? 0.82 : 1.0);
  sunLight.color.copy(_cSunTint);
  sunLight.intensity = (0.45 + dayFactor * 1.85) * weatherDim;
  hemiLight.intensity = (0.36 + dayFactor * 0.52) * (state.weather === 'rain' ? 0.88 : 1.0);
  fillLight.intensity = (0.20 + dayFactor * 0.28) * weatherDim;

  // Interior architectural warm lights glow cozy as evening falls!
  const warmBoost = 0.50 + nightFactor * 1.35 + twilightFactor * 0.55;
  matWarmGlow.emissiveIntensity = warmBoost;
  matCoveLight.emissiveIntensity = warmBoost + 0.18;
  const ptScale = 1.0 + twilightFactor * 0.95 + nightFactor * 2.1;
  for (let i = 0; i < nightPointLights.length; i++) {
    nightPointLights[i].light.intensity = nightPointLights[i].base * ptScale;
  }

  if (updateShadows) {
    setSunDirectionOffset(_cSunDir.x * 115, Math.max(24, _cSunDir.y * 115), _cSunDir.z * 115);
  }

  // Sync HUD clock & time slider if present
  if (typeof document !== 'undefined') {
    const lbl = document.getElementById('lbl-time-clock');
    if (lbl) lbl.textContent = formatHour(h);
    const slider = document.getElementById('slider-time');
    if (slider && document.activeElement !== slider) {
      slider.value = h.toFixed(2);
    }
    ['day', 'dusk', 'night'].forEach((m) => {
      const btn = document.getElementById(`btn-light-${m}`);
      if (btn) {
        btn.classList.toggle('active', m === bucket);
        if (m !== bucket) btn.classList.add('text-gray-300');
      }
    });
  }
}

export function setWeatherMode(mode = 'clear') {
  state.weather = mode;
  buildRainSystem();
  if (_rainLines) {
    _rainLines.visible = mode === 'rain';
  }
  syncWetSurfaces(mode === 'rain');
  applyTimeOfDay(state.timeOfDay, { updateShadows: true });

  if (typeof document !== 'undefined') {
    ['clear', 'rain', 'mist'].forEach((w) => {
      const b = document.getElementById(`btn-weather-${w}`);
      if (b) {
        const on = w === mode;
        b.classList.toggle('bg-sky-400/25', on);
        b.classList.toggle('border-sky-300/55', on);
        b.classList.toggle('text-sky-100', on);
        b.classList.toggle('text-gray-300', !on);
      }
    });
  }
}

export function initWeather() {
  buildRainSystem();
  applyTimeOfDay(state.timeOfDay, { updateShadows: true });
}

export function updateWeatherAndTime(dt) {
  // Continuous gentle time progression when enabled (1 full day ≈ 96 seconds)
  if (state.autoTimeFlow) {
    _shadowTimer += dt;
    const doShadow = _shadowTimer >= 0.9;
    if (doShadow) _shadowTimer = 0;
    applyTimeOfDay(state.timeOfDay + dt * 0.25, { updateShadows: doShadow });
  }

  // Pure GPU rain streaks: 0 JS loop, 0 vertex buffer upload per frame!
  if (!_rainLines || !_rainUniforms) return;
  const hideUnderground = fpState.active && fpState.feetY < -0.6;
  const showRain = state.weather === 'rain' && !hideUnderground;
  _rainLines.visible = showRain;
  if (!showRain) return;

  const cx = fpState.active ? fpState.pos.x : camera.position.x * 0.35;
  const cz = fpState.active ? fpState.pos.z : camera.position.z * 0.35;
  const baseY = fpState.active ? Math.max(0, fpState.feetY - 2) : 0;

  _rainUniforms.uTime.value += dt;
  _rainUniforms.uCenter.value.set(cx, baseY, cz);
}
