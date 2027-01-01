import { state, fpState } from './state.js';

let _ctx = null;
let _master = null;
let _noiseBuf = null;
let _breezeGain = null;
let _waterGain = null;
let _waterPan = null;
let _rainGain = null;
let _rainFilter = null;
let _fireGain = null;
let _engineOsc = null;
let _engineGain = null;
let _initialized = false;

let _birdTimer = 3.5;
let _crackleTimer = 0.2;
let _pianoTimer = 0.0;
let _pianoStep = 0;

// Lush Debussy/Satie-inspired pentatonic / maj9 arpeggio sequence (Hz)
const PIANO_SEQ = [
  261.63, 329.63, 392.00, 493.88, 587.33, 493.88, 392.00, 329.63,
  220.00, 261.63, 329.63, 392.00, 493.88, 392.00, 329.63, 261.63,
  174.61, 220.00, 261.63, 329.63, 440.00, 329.63, 261.63, 220.00,
  196.00, 246.94, 293.66, 392.00, 493.88, 392.00, 293.66, 246.94,
];

function getAudioCtxClass() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

function buildNoiseBuffer(ctx) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Pink-ish smooth noise
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.6));
  }
  return buf;
}

function createLoopBed(ctx, filterType, freq, q) {
  const src = ctx.createBufferSource();
  src.buffer = _noiseBuf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  src.connect(filter);
  filter.connect(gain);
  src.start();
  return { src, filter, gain };
}

/**
 * Lazily boots the zero-asset Web Audio spatial engine on first user gesture.
 */
export function ensureAudioReady() {
  if (_initialized) {
    if (_ctx && _ctx.state === 'suspended' && state.audioEnabled) {
      _ctx.resume().catch(() => {});
    }
    return true;
  }
  const Ctx = getAudioCtxClass();
  if (!Ctx) return false;
  try {
    _ctx = new Ctx();
    _master = _ctx.createGain();
    _master.gain.value = state.audioEnabled ? state.audioVolume : 0.0001;
    _master.connect(_ctx.destination);

    _noiseBuf = buildNoiseBuffer(_ctx);

    // 1) Outdoor breeze bed
    const breeze = createLoopBed(_ctx, 'bandpass', 420, 0.9);
    breeze.gain.connect(_master);
    _breezeGain = breeze.gain;

    // 2) Spatialized water stream / pool bed
    const water = createLoopBed(_ctx, 'bandpass', 1150, 0.7);
    _waterPan = _ctx.createStereoPanner ? _ctx.createStereoPanner() : null;
    if (_waterPan) {
      water.gain.connect(_waterPan);
      _waterPan.connect(_master);
    } else {
      water.gain.connect(_master);
    }
    _waterGain = water.gain;

    // 3) Weather rain bed (filter frequency muffles automatically indoors!)
    const rain = createLoopBed(_ctx, 'lowpass', 2400, 0.5);
    rain.gain.connect(_master);
    _rainGain = rain.gain;
    _rainFilter = rain.filter;

    // 4) Firepit low warmth bed
    const fire = createLoopBed(_ctx, 'lowpass', 320, 1.2);
    fire.gain.connect(_master);
    _fireGain = fire.gain;

    // 5) Smooth luxury vehicle electric/V8 low purr
    _engineOsc = _ctx.createOscillator();
    _engineOsc.type = 'triangle';
    _engineOsc.frequency.value = 54;
    const engFilter = _ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 180;
    _engineGain = _ctx.createGain();
    _engineGain.gain.value = 0.0001;
    _engineOsc.connect(engFilter);
    engFilter.connect(_engineGain);
    _engineGain.connect(_master);
    _engineOsc.start();

    _initialized = true;
    return true;
  } catch {
    return false;
  }
}

export function setAudioEnabled(enabled) {
  state.audioEnabled = Boolean(enabled);
  if (state.audioEnabled) ensureAudioReady();
  if (_master && _ctx) {
    const now = _ctx.currentTime;
    _master.gain.cancelScheduledValues(now);
    _master.gain.setTargetAtTime(state.audioEnabled ? state.audioVolume : 0.0001, now, 0.08);
  }
}

/**
 * Detect floor surface acoustic material from player world position.
 */
export function detectSurfaceMaterial(x, feetY, z) {
  if (feetY < -5.8) return 'stone';
  if (feetY < -1.5) return 'garage';
  const inside = Math.abs(x) < 19.6 && z > -13.8 && z < 10.8;
  if (Math.hypot(x, z + 1.5) < 3.05 && feetY > 0.48) return 'stairs';
  if (!inside && feetY < 2.2) {
    // Courtyard pool wood deck vs paved stone vs grass
    if (x > 20 && x < 42 && z > -15 && z < 16) return 'wood';
    if (Math.abs(x) < 18 && z > 10 && z < 49) return 'stone';
    return 'grass';
  }
  // Inside bedrooms/studies/wood lounges
  if (Math.abs(x) > 10.5) return 'wood';
  return 'stone';
}

/**
 * Synthesize crisp material-aware footstep SFX.
 */
export function playFootstep(surface = 'stone', sprint = false) {
  if (!state.audioEnabled || !ensureAudioReady() || !_ctx || _ctx.state !== 'running') return;
  const now = _ctx.currentTime;
  const volBoost = sprint ? 1.25 : 0.85;

  const src = _ctx.createBufferSource();
  src.buffer = _noiseBuf;
  const filter = _ctx.createBiquadFilter();
  const gain = _ctx.createGain();

  const pitchJitter = 0.92 + Math.random() * 0.16;
  if (surface === 'wood' || surface === 'stairs') {
    filter.type = 'bandpass';
    filter.frequency.value = (surface === 'stairs' ? 320 : 230) * pitchJitter;
    filter.Q.value = 2.2;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32 * volBoost, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  } else if (surface === 'grass') {
    filter.type = 'highpass';
    filter.frequency.value = 1600 * pitchJitter;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14 * volBoost, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  } else if (surface === 'garage') {
    filter.type = 'bandpass';
    filter.frequency.value = 1450 * pitchJitter;
    filter.Q.value = 1.6;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * volBoost, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
  } else {
    // Travertine / marble stone
    filter.type = 'bandpass';
    filter.frequency.value = 980 * pitchJitter;
    filter.Q.value = 1.8;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * volBoost, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  }

  src.connect(filter);
  filter.connect(gain);
  gain.connect(_master);
  src.start(now, Math.random() * 1.4, 0.14);
}

/**
 * Luxury hotel dual-tone panoramic elevator arrival chime ("Ding-Dong").
 */
export function playElevatorDing() {
  if (!state.audioEnabled || !ensureAudioReady() || !_ctx) return;
  const now = _ctx.currentTime;
  [[659.25, 0], [554.37, 0.22]].forEach(([freq, delay]) => {
    const osc = _ctx.createOscillator();
    const g = _ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, now + delay);
    g.gain.linearRampToValueAtTime(0.22, now + delay + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, now + delay + 0.95);
    osc.connect(g);
    g.connect(_master);
    osc.start(now + delay);
    osc.stop(now + delay + 1.0);
  });
}

/**
 * Smooth pneumatic glass/wood door slide sound.
 */
export function playDoorSlide() {
  if (!state.audioEnabled || !ensureAudioReady() || !_ctx) return;
  const now = _ctx.currentTime;
  const src = _ctx.createBufferSource();
  src.buffer = _noiseBuf;
  const filter = _ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(480, now);
  filter.frequency.exponentialRampToValueAtTime(220, now + 0.42);
  const g = _ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.14, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
  src.connect(filter);
  filter.connect(g);
  g.connect(_master);
  src.start(now, Math.random(), 0.5);
}

/**
 * Gentle porcelain tea-pouring trickle sound for 1F Zen Tea Room.
 */
export function playTeaPour() {
  if (!state.audioEnabled || !ensureAudioReady() || !_ctx) return;
  const now = _ctx.currentTime;
  const src = _ctx.createBufferSource();
  src.buffer = _noiseBuf;
  const filter = _ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1600, now);
  filter.frequency.exponentialRampToValueAtTime(2400, now + 0.9);
  filter.Q.value = 3.2;
  const g = _ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.16, now + 0.12);
  g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
  src.connect(filter);
  filter.connect(g);
  g.connect(_master);
  src.start(now, Math.random() * 0.8, 1.1);
}

/**
 * Soft koi pond splash sound when feeding koi at North Pond Pavilion.
 */
export function playWaterSplash() {
  if (!state.audioEnabled || !ensureAudioReady() || !_ctx) return;
  const now = _ctx.currentTime;
  [0, 0.18, 0.34].forEach((delay, idx) => {
    const osc = _ctx.createOscillator();
    const g = _ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 + idx * 90, now + delay);
    osc.frequency.exponentialRampToValueAtTime(720 + idx * 80, now + delay + 0.09);
    g.gain.setValueAtTime(0.001, now + delay);
    g.gain.linearRampToValueAtTime(0.14, now + delay + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.14);
    osc.connect(g);
    g.connect(_master);
    osc.start(now + delay);
    osc.stop(now + delay + 0.16);
  });
}

/**
 * Warm acoustic concert piano note synthesis for 2F Glass Piano Rotunda.
 */
function playPianoTone(freq, gainScale = 0.16) {
  if (!_ctx || _ctx.state !== 'running') return;
  const now = _ctx.currentTime;
  const osc1 = _ctx.createOscillator();
  const osc2 = _ctx.createOscillator();
  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.value = freq;
  osc2.frequency.value = freq * 2.0;

  const g = _ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gainScale, now + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0004, now + 1.85);

  const g2 = _ctx.createGain();
  g2.gain.value = 0.25;

  osc1.connect(g);
  osc2.connect(g2);
  g2.connect(g);
  g.connect(_master);
  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 1.9);
  osc2.stop(now + 1.9);
}

function playDistantBird() {
  if (!_ctx || _ctx.state !== 'running') return;
  const now = _ctx.currentTime;
  const base = 2400 + Math.random() * 1100;
  const osc = _ctx.createOscillator();
  const g = _ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.09);
  osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.20);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.032, now + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0002, now + 0.22);
  osc.connect(g);
  g.connect(_master);
  osc.start(now);
  osc.stop(now + 0.24);
}

function playFireCrackle(strength) {
  if (!_ctx || _ctx.state !== 'running') return;
  const now = _ctx.currentTime;
  const src = _ctx.createBufferSource();
  src.buffer = _noiseBuf;
  const f = _ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 2600;
  const g = _ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.14 * strength, now + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);
  src.connect(f);
  f.connect(g);
  g.connect(_master);
  src.start(now, Math.random(), 0.05);
}

const WATER_SOURCES = [
  { x: -2, y: 0.3, z: 23, radius: 18 },   // South arrival fountain
  { x: 31, y: 0.3, z: 0, radius: 26 },    // East infinity pool
  { x: 10, y: 0.2, z: -31, radius: 26 },  // North Chinese koi pond
  { x: 31, y: -8.0, z: 0, radius: 26 },   // B2 50m Olympic pool
];

const FIRE_SOURCES = [
  { x: 33, y: 0.4, z: 28, radius: 14 },     // SE courtyard firepit
  { x: 10.5, y: 20.4, z: -2.7, radius: 14 }, // Roof sky fire table
];

/**
 * Per-frame 3D spatial ambient audio update (water, breeze, birds, rain, firepit, piano, engine).
 */
export function updateSpatialAudio(dt) {
  if (!_initialized || !state.audioEnabled || !_ctx || _ctx.state !== 'running') return;
  const now = _ctx.currentTime;

  if (!fpState.active) {
    _breezeGain.gain.setTargetAtTime(0.015, now, 0.2);
    _waterGain.gain.setTargetAtTime(0.0001, now, 0.2);
    _rainGain.gain.setTargetAtTime(state.weather === 'rain' ? 0.05 : 0.0001, now, 0.2);
    _fireGain.gain.setTargetAtTime(0.0001, now, 0.2);
    _engineGain.gain.setTargetAtTime(0.0001, now, 0.15);
    return;
  }

  const px = fpState.pos.x;
  const py = fpState.feetY;
  const pz = fpState.pos.z;
  const insideHouse = py >= -0.4 && py < 19.2 && Math.abs(px) < 19.8 && pz > -14.0 && pz < 11.0;
  const underground = py < -1.2;

  // 1) Breeze & daytime birdsong
  const breezeTarget = underground ? 0.0001 : (insideHouse ? 0.014 : 0.062);
  _breezeGain.gain.setTargetAtTime(breezeTarget, now, 0.25);
  if (!underground && !insideHouse && state.weather !== 'rain' && state.timeOfDay > 6.0 && state.timeOfDay < 18.5) {
    _birdTimer -= dt;
    if (_birdTimer <= 0) {
      playDistantBird();
      _birdTimer = 4.5 + Math.random() * 7.5;
    }
  }

  // 2) Nearest water feature with stereo panning
  let bestWaterGain = 0;
  let bestWaterPan = 0;
  const rightX = Math.cos(fpState.yaw);
  const rightZ = -Math.sin(fpState.yaw);
  for (let i = 0; i < WATER_SOURCES.length; i++) {
    const ws = WATER_SOURCES[i];
    if (Math.abs(py - ws.y) > 6.5) continue;
    const dx = ws.x - px;
    const dz = ws.z - pz;
    const d = Math.hypot(dx, dz);
    if (d < ws.radius) {
      const atten = (1 - d / ws.radius) ** 1.6;
      if (atten > bestWaterGain) {
        bestWaterGain = atten;
        bestWaterPan = d > 0.2 ? Math.max(-0.85, Math.min(0.85, (dx * rightX + dz * rightZ) / d)) : 0;
      }
    }
  }
  _waterGain.gain.setTargetAtTime(Math.max(0.0001, bestWaterGain * 0.14), now, 0.18);
  if (_waterPan) _waterPan.pan.setTargetAtTime(bestWaterPan, now, 0.15);

  // 3) Rain ambience (bright outdoors, cozy muffled indoors, silent underground)
  const rainVol = state.weather === 'rain' ? (underground ? 0.0001 : (insideHouse ? 0.065 : 0.17)) : 0.0001;
  _rainGain.gain.setTargetAtTime(rainVol, now, 0.25);
  _rainFilter.frequency.setTargetAtTime(insideHouse ? 760 : 2500, now, 0.25);

  // 4) Firepit crackle
  let fireLevel = 0;
  if (state.fireLit) {
    for (let i = 0; i < FIRE_SOURCES.length; i++) {
      const fs = FIRE_SOURCES[i];
      const d = Math.hypot(fs.x - px, fs.y - py, fs.z - pz);
      if (d < fs.radius) fireLevel = Math.max(fireLevel, (1 - d / fs.radius) ** 1.5);
    }
  }
  _fireGain.gain.setTargetAtTime(Math.max(0.0001, fireLevel * 0.12), now, 0.18);
  if (fireLevel > 0.08) {
    _crackleTimer -= dt;
    if (_crackleTimer <= 0) {
      playFireCrackle(fireLevel);
      _crackleTimer = 0.14 + Math.random() * 0.35;
    }
  }

  // 5) 2F Concert Grand Piano live spatial melody
  if (state.pianoPlaying) {
    _pianoTimer -= dt;
    if (_pianoTimer <= 0) {
      const d = Math.hypot(4.2 - px, 4.9 - py, -9.7 - pz);
      if (d < 26) {
        const vol = Math.max(0.02, (1 - d / 26) ** 1.4) * 0.16;
        playPianoTone(PIANO_SEQ[_pianoStep % PIANO_SEQ.length], vol);
      }
      _pianoStep++;
      _pianoTimer = 0.44;
    }
  }

  // 6) Luxury car engine hum when driving/riding
  if (fpState.driving) {
    const spd = Math.abs(fpState.driving.speed || 0);
    _engineOsc.frequency.setTargetAtTime(52 + spd * 4.5, now, 0.08);
    _engineGain.gain.setTargetAtTime(0.045 + Math.min(0.09, spd * 0.006), now, 0.08);
  } else {
    _engineGain.gain.setTargetAtTime(0.0001, now, 0.12);
  }
}
