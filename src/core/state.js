import * as THREE from 'three';

export const state = {
  activeFloor: 'all',
  explodeFactor: 0,
  goalExplode: 0,
  groundTransparency: 0,
  goalGroundTrans: 0,
  shellCutaway: false,
  lighting: 'day',
  showLabels: true,
  showStaff: true,
  estateMode: 'daily', // 'daily' | 'banquet' | 'quiet'
  carMode: 'cruise',   // 'cruise' | 'valet_front' | 'garage_parked'
  banquetReady: false,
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
  lastX: 0,
  lastY: 0,
  yaw: 0.22,
  pitch: 0.02,
  feetY: 0.0,
  velY: 0.0,
  eyeHeight: 1.66,
  eyeOffset: 1.66,
  pos: new THREE.Vector3(3.5, 1.66, 22.0),
  keys: {},
};
