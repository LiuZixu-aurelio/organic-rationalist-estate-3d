import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { fpState } from '../core/state.js';
import {
  matMarble,
  matDarkBronze,
  matChampagneBronze,
  matGlass,
  matCoveLight,
  matWarmGlow,
  matBlackSteel,
} from '../core/materials.js';
import { floorBaseY, floorOrder } from './buildingHelpers.js';
import { playElevatorDing, playDoorSlide } from '../core/audio.js';
import { exitFpPointerLock, requestFpPointerLock } from '../controls/orbitControls.js';

// Exact world shaft center across all 8 levels (B2 -> roof)
export const ELEV_WORLD_X = -4.5;
export const ELEV_WORLD_Z = -4.0;
const CAB_HALF = 1.12;
const DOOR_Z = ELEV_WORLD_Z + 1.24; // world z = -2.76

const FLOOR_LABELS = {
  roof: '屋顶露台',
  '5F': '5F 云端主卧',
  '4F': '4F 空中微院',
  '3F': '3F 艺术长廊',
  '2F': '2F 钢琴卧层',
  '1F': '1F 礼宾客厅',
  B1:   'B1 68车位地库',
  B2:   'B2 泳池综合馆',
};

function getStopY(floorKey) {
  return (floorBaseY[floorKey] ?? 0) + (floorKey === '1F' || floorKey === 'roof' ? 0.42 : 0.40);
}

export const elevState = {
  currentFloor: '1F',
  targetFloor: '1F',
  cabY: getStopY('1F'),
  velY: 0,
  doorOpen: 0,        // 0 = closed, 1 = fully open
  doorGoal: 0,
  autoCloseTimer: 0,
  phase: 'idle',      // 'idle' | 'closing' | 'moving' | 'opening'
  panelOpen: false,
};

let _cabGroup = null;
let _doorL = null;
let _doorR = null;
let _panelEl = null;
let _hooks = { syncFloorUi: () => {}, onArrivalToast: () => {} };

export function buildPanoramicElevator() {
  if (_cabGroup) return _cabGroup;
  const g = new THREE.Group();
  g.userData.dynamic = true;
  g.userData.noCollide = true;

  // Marble inlaid cab floor + warm bronze rim
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.14, 2.26), matMarble);
  floor.position.y = -0.02;
  g.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.14, 2.28), matDarkBronze);
  ceiling.position.y = 2.40;
  g.add(ceiling);

  const cove = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.04, 1.75), matCoveLight);
  cove.position.y = 2.31;
  g.add(cove);

  // 3-sided interior brushed champagne-bronze handrail
  const railBack = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.045, 0.06), matChampagneBronze);
  railBack.position.set(0, 0.96, -1.02);
  g.add(railBack);
  [-1.02, 1.02].forEach((rx) => {
    const railSide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 2.0), matChampagneBronze);
    railSide.position.set(rx, 0.96, 0);
    g.add(railSide);
  });

  // Interior vertical floor button console on right-front corner
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.24), matBlackSteel);
  consoleBox.position.set(1.06, 1.25, 0.72);
  g.add(consoleBox);
  const consoleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.16), matWarmGlow);
  consoleGlow.position.set(1.06, 1.62, 0.72);
  g.add(consoleGlow);

  // 4 slim bronze cab corner stiles
  [[-1.10, -1.10], [1.10, -1.10], [-1.10, 1.10], [1.10, 1.10]].forEach(([cx, cz]) => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.36, 0.08), matDarkBronze);
    st.position.set(cx, 1.18, cz);
    g.add(st);
  });

  // Twin animated sliding panoramic glass doors (South face z = +1.10)
  const makeDoorLeaf = (side) => {
    const leaf = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.24, 0.05), matGlass);
    glass.position.y = 1.15;
    leaf.add(glass);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.26, 0.07), matChampagneBronze);
    frame.position.set(-side * 0.50, 1.15, 0);
    leaf.add(frame);
    leaf.position.set(side * 0.53, 0, 1.12);
    return leaf;
  };
  _doorL = makeDoorLeaf(-1);
  _doorR = makeDoorLeaf(1);
  g.add(_doorL, _doorR);

  g.position.set(ELEV_WORLD_X, elevState.cabY, ELEV_WORLD_Z);
  scene.add(g);
  _cabGroup = g;
  return g;
}

export function isPlayerInsideElevatorCab(x = fpState.pos.x, z = fpState.pos.z, feetY = fpState.feetY) {
  return (
    Math.abs(x - ELEV_WORLD_X) < CAB_HALF - 0.04 &&
    Math.abs(z - ELEV_WORLD_Z) < CAB_HALF - 0.04 &&
    Math.abs(feetY - elevState.cabY) < 1.2
  );
}

export function isElevatorPanelOpen() {
  return elevState.panelOpen;
}

export function closeElevatorPanel() {
  elevState.panelOpen = false;
  if (_panelEl) _panelEl.classList.add('hidden');
}

function renderElevatorPanel() {
  if (!_panelEl) return;
  const levels = [...floorOrder].reverse(); // roof -> B2
  _panelEl.innerHTML = `
    <div class="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
      <div>
        <div class="text-xs font-semibold text-amber-200">全景玻璃观光电梯</div>
        <div class="text-[10.5px] text-gray-400">当前楼层：<span class="text-white font-mono">${FLOOR_LABELS[elevState.currentFloor] || elevState.currentFloor}</span></div>
      </div>
      <button id="btn-close-elev" class="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 text-xs">✕</button>
    </div>
    <div class="grid grid-cols-2 gap-1.5">
      ${levels.map((fk, idx) => {
        const isHere = fk === elevState.currentFloor && elevState.phase !== 'moving';
        const isTarget = fk === elevState.targetFloor && elevState.phase === 'moving';
        return `
          <button data-elev-floor="${fk}" class="elev-btn px-2.5 py-2 rounded-xl text-left text-xs transition flex items-center justify-between ${
            isTarget
              ? 'bg-sky-400/30 border border-sky-300/60 text-sky-100 font-semibold'
              : isHere
                ? 'bg-amber-400/25 border border-amber-300/60 text-amber-100 font-semibold'
                : 'bg-white/[0.06] hover:bg-white/15 border border-white/10 text-gray-200'
          }">
            <span><span class="font-mono text-[10px] text-amber-300/80 mr-1.5">${idx + 1}</span>${FLOOR_LABELS[fk]}</span>
            ${isHere ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-300"></span>' : ''}
          </button>
        `;
      }).join('')}
    </div>
    <div class="mt-2 pt-1.5 border-t border-white/10 text-[10px] text-gray-400 flex justify-between">
      <span>按数字 1–8 或点击直达</span>
      <span>ESC / E 关闭</span>
    </div>
  `;
  _panelEl.classList.remove('hidden');
  _panelEl.querySelector('#btn-close-elev')?.addEventListener('click', closeElevatorPanel);
  _panelEl.querySelectorAll('.elev-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sendElevatorTo(btn.dataset.elevFloor);
    });
  });
}

export function openElevatorPanel() {
  elevState.panelOpen = true;
  exitFpPointerLock();
  renderElevatorPanel();
}

export function handleElevatorNumberKey(num) {
  if (!elevState.panelOpen) return false;
  const levels = [...floorOrder].reverse();
  const idx = num - 1;
  if (idx >= 0 && idx < levels.length) {
    sendElevatorTo(levels[idx]);
    return true;
  }
  return false;
}

export function callElevatorToFloor(floorKey) {
  const validKey = floorOrder.includes(floorKey) ? floorKey : '1F';
  if (elevState.currentFloor === validKey && elevState.phase === 'idle') {
    if (elevState.doorOpen < 0.9) {
      elevState.doorGoal = 1;
      elevState.phase = 'opening';
      elevState.autoCloseTimer = 8.0;
      playElevatorDing();
      playDoorSlide();
    }
    return;
  }
  sendElevatorTo(validKey);
}

export function sendElevatorTo(floorKey) {
  if (!floorOrder.includes(floorKey)) return;
  closeElevatorPanel();
  if (elevState.currentFloor === floorKey && Math.abs(elevState.cabY - getStopY(floorKey)) < 0.08) {
    elevState.doorGoal = 1;
    elevState.phase = 'opening';
    elevState.autoCloseTimer = 8.0;
    playElevatorDing();
    playDoorSlide();
    return;
  }
  elevState.targetFloor = floorKey;
  elevState.doorGoal = 0;
  elevState.phase = elevState.doorOpen > 0.05 ? 'closing' : 'moving';
  if (elevState.doorOpen > 0.05) playDoorSlide();
}

/**
 * Safety barrier called during first-person movement:
 * Prevents falling into an empty shaft while allowing smooth walk-in when cab & doors are open!
 */
export function constrainPlayerForElevator(phys) {
  const inX = Math.abs(phys.x - ELEV_WORLD_X) < 1.34;
  if (!inX) return;

  const cabHere = Math.abs(phys.feetY - elevState.cabY) < 1.1;
  const doorClear = cabHere && elevState.doorOpen > 0.62 && elevState.phase !== 'moving';

  // If player is inside the cab, keep them comfortably inside cab floor & prevent stepping out while moving
  if (fpState.inElevator) {
    phys.x = Math.max(ELEV_WORLD_X - 0.86, Math.min(ELEV_WORLD_X + 0.86, phys.x));
    phys.z = Math.max(ELEV_WORLD_Z - 0.86, phys.z);
    if (!doorClear) {
      phys.z = Math.min(ELEV_WORLD_Z + 0.82, phys.z);
    }
    phys.feetY = elevState.cabY + 0.05;
    phys.velY = 0;
    return;
  }

  // Outside the shaft: if trying to cross doorway z < DOOR_Z + 0.28 while doors closed or cab absent -> block!
  const inShaftZ = phys.z > ELEV_WORLD_Z - 1.35 && phys.z < DOOR_Z + 0.26;
  if (inShaftZ && !doorClear) {
    phys.z = DOOR_Z + 0.26;
  }
}

export function initElevator(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  buildPanoramicElevator();
  if (typeof document !== 'undefined') {
    _panelEl = document.getElementById('elev-panel-card');
  }
}

export function updateElevator(dt) {
  if (!_cabGroup) return;

  // 1) Door animation
  const doorSpeed = 1.65;
  if (elevState.doorOpen < elevState.doorGoal) {
    elevState.doorOpen = Math.min(elevState.doorGoal, elevState.doorOpen + doorSpeed * dt);
  } else if (elevState.doorOpen > elevState.doorGoal) {
    elevState.doorOpen = Math.max(elevState.doorGoal, elevState.doorOpen - doorSpeed * dt);
  }
  const slideOffset = elevState.doorOpen * 0.56;
  _doorL.position.x = -0.53 - slideOffset;
  _doorR.position.x = 0.53 + slideOffset;

  // 2) Phase state machine
  if (elevState.phase === 'closing') {
    if (elevState.doorOpen <= 0.02) {
      elevState.phase = 'moving';
    }
  } else if (elevState.phase === 'moving') {
    const goalY = getStopY(elevState.targetFloor);
    const diff = goalY - elevState.cabY;
    const dist = Math.abs(diff);
    const speed = Math.min(4.6, Math.max(1.2, dist * 2.2));
    const step = Math.sign(diff) * Math.min(dist, speed * dt);
    elevState.cabY += step;

    // Update currentFloor indicator live as cab passes each level
    let closestKey = elevState.currentFloor;
    let bestD = Infinity;
    for (let i = 0; i < floorOrder.length; i++) {
      const k = floorOrder[i];
      const d = Math.abs(getStopY(k) - elevState.cabY);
      if (d < bestD) { bestD = d; closestKey = k; }
    }
    elevState.currentFloor = closestKey;

    if (Math.abs(goalY - elevState.cabY) < 0.015) {
      elevState.cabY = goalY;
      elevState.currentFloor = elevState.targetFloor;
      elevState.phase = 'opening';
      elevState.doorGoal = 1;
      elevState.autoCloseTimer = 8.5;
      playElevatorDing();
      playDoorSlide();
      if (fpState.inElevator) {
        _hooks.syncFloorUi(elevState.currentFloor);
        _hooks.onArrivalToast(`观光电梯抵达 · ${FLOOR_LABELS[elevState.currentFloor]}`, '门已开启，可步出轿厢');
        if (fpState.active && !elevState.panelOpen) {
          requestFpPointerLock();
        }
      }
    }
  } else if (elevState.phase === 'opening') {
    if (elevState.doorOpen >= 0.98) {
      elevState.phase = 'idle';
    }
  } else if (elevState.phase === 'idle' && elevState.doorOpen > 0.5 && !elevState.panelOpen) {
    // Gently auto-close doors after idle timeout (unless player is standing in doorway)
    elevState.autoCloseTimer -= dt;
    if (elevState.autoCloseTimer <= 0 && !isPlayerInsideElevatorCab()) {
      elevState.doorGoal = 0;
      playDoorSlide();
    }
  }

  _cabGroup.position.y = elevState.cabY;

  // 3) Sync player riding smoothly inside the panoramic glass cab!
  if (fpState.active && !fpState.driving && !fpState.seated) {
    const inside = isPlayerInsideElevatorCab(fpState.pos.x, fpState.pos.z, fpState.feetY);
    fpState.inElevator = inside;
    if (inside) {
      fpState.feetY = elevState.cabY + 0.05;
      fpState.velY = 0;
      fpState.eyeOffset = fpState.feetY + fpState.eyeHeight;
      fpState.pos.y = fpState.eyeOffset;
    }
  } else {
    fpState.inElevator = false;
  }
}
