import * as THREE from 'three';

export const state = {
  activeFloor: 'all',
  explodeFactor: 0,
  goalExplode: 0,
  groundTransparency: 0,
  goalGroundTrans: 0,
  shellCutaway: false,
  lighting: 'day',
  timeOfDay: 11.5,     // Continuous 0–24h solar clock
  autoTimeFlow: false, // Gentle live day-night progression
  weather: 'clear',    // 'clear' | 'rain' | 'mist'
  showLabels: true,
  showStaff: true,
  estateMode: 'daily', // 'daily' | 'banquet' | 'quiet'
  carMode: 'cruise',   // 'cruise' | 'valet_front' | 'garage_parked' | 'player_driven'
  banquetReady: false,
  cinemaPlaying: false,
  pianoPlaying: false,
  fireLit: true,
  yuanyuanPaintingIdx: 0,
  teaBrewing: false,
  koiFeedingTimer: 0,
  audioEnabled: true,
  audioVolume: 0.30,
};

export const planState = {
  active: false,
  zoom: 1,
  panX: 0,
  panY: 0,
  isDragging: false,
  lastX: 0,
  lastY: 0,
  selectedId: null,
};

export const fpState = {
  active: false,
  isLooking: false,
  pointerLocked: false,
  lastX: 0,
  lastY: 0,
  yaw: 0.22,
  pitch: 0.02,
  feetY: 0.0,
  velY: 0.0,
  velX: 0.0,
  velZ: 0.0,
  eyeHeight: 1.66,
  eyeOffset: 1.66,
  pos: new THREE.Vector3(3.5, 1.66, 22.0),
  keys: {},
  touchMoveX: 0,
  touchMoveZ: 0,
  seated: null,   // { id, label, x, y, z, yaw, pitch, returnX, returnZ, returnFeetY }
  driving: null,  // { mode: 'driver' | 'passenger', speed, steer, x, y, z, heading, returnX, returnZ, returnFeetY }
  inElevator: false,
  stepAccum: 0,
};
