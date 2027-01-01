import * as THREE from 'three';
import { camera } from '../core/scene.js';
import { state, fpState } from '../core/state.js';
import { matScreenGlow, YUANYUAN_PAINTINGS } from '../core/materials.js';
import { fireCore } from './courtyard.js';
import { cruisingCar } from './basement.js';
import { setYuanyuanPainting } from './interiorDetails.js';
import {
  ELEV_WORLD_X,
  ELEV_WORLD_Z,
  elevState,
  isPlayerInsideElevatorCab,
  isElevatorPanelOpen,
  openElevatorPanel,
  closeElevatorPanel,
  callElevatorToFloor,
} from './elevator.js';
import { getTargetedStaff, isStaffDialogOpen, tryInteractWithTargetedStaff } from './staffInteraction.js';
import { detectFloorKeyFromFeetY } from './staff.js';
import { enterVehicle, exitVehicle } from '../controls/driving.js';
import { playDoorSlide, playTeaPour, playWaterSplash } from '../core/audio.js';
import { showToastBanner } from '../ui/immersionHud.js';

// Curated Sit & Relax spots across the entire estate (world coordinates!)
export const SEATING_SPOTS = [
  { id: 'seat_1f_sofa',    label: '1F 下沉圆形主沙发', x: 10.0, y: 0.44, z: 6.5,   yaw: 0.0,   pitch: 0.02 },
  { id: 'seat_1f_tea',     label: '1F 禅意茶室茶席',   x: 16.0, y: 0.44, z: -9.5,  yaw: 3.14,  pitch: -0.05 },
  { id: 'seat_1f_banquet', label: '1F 正式宴会主位',   x: 2.7,  y: 0.44, z: -9.7,  yaw: -1.57, pitch: -0.02 },
  { id: 'seat_2f_piano',   label: '2F 圆形玻璃钢琴凳', x: 4.2,  y: 4.94, z: -8.2,  yaw: 0.0,   pitch: -0.08 },
  { id: 'seat_3f_board',   label: '3F 沙龙董事席',     x: 15.8, y: 8.74, z: 9.2,   yaw: 0.0,   pitch: -0.02 },
  { id: 'seat_3f_whisky',  label: '3F 威士忌真皮沙发', x: -9.3, y: 8.74, z: 7.5,   yaw: -1.57, pitch: 0.0 },
  { id: 'seat_5f_living',  label: '5F 云端起居大沙发', x: 1.4,  y: 16.34, z: 6.3,  yaw: 0.0,   pitch: 0.0 },
  { id: 'seat_5f_terrace', label: '5F 270°空中露台躺椅', x: 17.9, y: 16.28, z: 4.5, yaw: -1.57, pitch: 0.04 },
  { id: 'seat_roof_sofa',  label: '屋顶星空篝火沙发',  x: 10.5, y: 20.28, z: -0.4, yaw: 0.0,   pitch: 0.05 },
  { id: 'seat_pool_deck',  label: '东院无边泳池躺椅',  x: 23.5, y: 0.24, z: -2.7,  yaw: -1.57, pitch: 0.03 },
  { id: 'seat_b2_cinema',  label: 'B2 杜比影院尊享座', x: -6.0, y: -7.65, z: 23.6, yaw: 3.14,  pitch: 0.06 },
  { id: 'seat_b2_ktv',     label: 'B2 KTV 包厢主沙发', x: 10.0, y: -7.96, z: 22.0, yaw: 3.14,  pitch: 0.02 },
];

// Interactive Estate Appliances & Living Features (world coordinates!)
const APPLIANCE_PROPS = [
  { id: 'prop_cinema',   label: 'B2 杜比巨幕放映', x: -6.0, y: -6.2, z: 37.5, radius: 18.0, type: 'cinema' },
  { id: 'prop_piano',    label: '2F 三角钢琴自动演奏', x: 4.2, y: 5.4, z: -9.7, radius: 4.8, type: 'piano' },
  { id: 'prop_fire_yd',  label: '东院篝火火炉', x: 33.0, y: 0.6, z: 28.0, radius: 5.2, type: 'fire' },
  { id: 'prop_fire_rf',  label: '屋顶星空火炉', x: 10.5, y: 20.5, z: -2.7, radius: 4.8, type: 'fire' },
  { id: 'prop_easel',    label: '5F 圆圆的画架', x: -8.25, y: 17.5, z: 6.78, radius: 3.4, type: 'easel' },
  { id: 'prop_tea',      label: '1F 禅意茶席烹茶', x: 15.85, y: 1.0, z: -10.5, radius: 2.8, type: 'tea' },
  { id: 'prop_koi',      label: '北园池亭投喂锦鲤', x: 24.0, y: 0.9, z: -32.0, radius: 5.5, type: 'koi' },
];

let _currentWorldTarget = null;
let _promptEl = null;

export function getWorldInteractionTarget() {
  return _currentWorldTarget;
}

export function enterSeat(seat) {
  if (!seat || !fpState.active) return;
  fpState.seated = {
    ...seat,
    returnX: fpState.pos.x,
    returnZ: fpState.pos.z,
    returnFeetY: fpState.feetY,
  };
  fpState.yaw = seat.yaw;
  fpState.pitch = seat.pitch || 0;
  playDoorSlide();
  showToastBanner(`已落座 · ${seat.label}`, '自由环视欣赏空间 · 按 WASD 或 E 起身', 3.0);
}

export function exitSeat() {
  if (!fpState.seated) return;
  const s = fpState.seated;
  fpState.seated = null;
  fpState.pos.set(s.returnX, s.returnFeetY + fpState.eyeHeight, s.returnZ);
  fpState.feetY = s.returnFeetY;
  playDoorSlide();
}

export function toggleCinemaPlayback() {
  state.cinemaPlaying = !state.cinemaPlaying;
  matScreenGlow.emissive.setHex(state.cinemaPlaying ? 0x3b82f6 : 0x1d3557);
  matScreenGlow.emissiveIntensity = state.cinemaPlaying ? 1.15 : 0.38;
  showToastBanner(
    state.cinemaPlaying ? 'B2 杜比影院 · 正在放映' : 'B2 杜比影院 · 已待机',
    state.cinemaPlaying ? '已开启巨幕影院氛围光效' : '银幕已切回静谧息屏状态',
    2.8
  );
}

export function togglePianoPlayback() {
  state.pianoPlaying = !state.pianoPlaying;
  showToastBanner(
    state.pianoPlaying ? '2F 玻璃钢琴厅 · 自动演奏中' : '2F 玻璃钢琴厅 · 演奏已暂停',
    state.pianoPlaying ? '柔美空间琴音随距离立体环绕' : '可随时再次按 E 恢复演奏',
    2.8
  );
}

export function toggleEstateFirepits() {
  state.fireLit = !state.fireLit;
  if (fireCore) fireCore.visible = state.fireLit;
  showToastBanner(
    state.fireLit ? '庭院 & 屋顶篝火已点燃' : '篝火已熄灭',
    state.fireLit ? '靠近可感受微暖火光与柴火声' : '已切换为静谧冷火台',
    2.5
  );
}

export function cycleYuanyuanPainting() {
  state.yuanyuanPaintingIdx = (state.yuanyuanPaintingIdx + 1) % YUANYUAN_PAINTINGS.length;
  setYuanyuanPainting(state.yuanyuanPaintingIdx);
  const p = YUANYUAN_PAINTINGS[state.yuanyuanPaintingIdx];
  playDoorSlide();
  showToastBanner(`圆圆的画作 · ${p.title}`, p.desc, 3.4);
  return state.yuanyuanPaintingIdx;
}

export function toggleTeaBrewing() {
  state.teaBrewing = !state.teaBrewing;
  if (state.teaBrewing) playTeaPour();
  showToastBanner(
    state.teaBrewing ? '1F 禅意茶室 · 明前龙井已斟好' : '1F 禅意茶室 · 茶盏已归位',
    state.teaBrewing ? '袅袅茶烟升起，清香萦绕茶席' : '可随时再次按 E 烹茶品茗',
    2.8
  );
  return state.teaBrewing;
}

export function triggerKoiFeeding() {
  state.koiFeedingTimer = 14.0;
  playWaterSplash();
  showToastBanner('北园九曲池 · 投喂锦鲤', '池中 6 尾锦鲤正欢快地向池亭聚拢游来～', 3.0);
  return state.koiFeedingTimer;
}

const _camDir = new THREE.Vector3();
const _toObj = new THREE.Vector3();

function findBestWorldInteractable() {
  if (!fpState.active || fpState.driving) return null;

  const px = fpState.pos.x;
  const py = fpState.feetY;
  const pz = fpState.pos.z;
  camera.getWorldDirection(_camDir);

  // 1) Inside the panoramic glass elevator cab -> open floor selector!
  if (isPlayerInsideElevatorCab(px, pz, py)) {
    return {
      kind: 'elevator_panel',
      keyHint: 'E',
      title: '观光电梯选层面板',
      sub: `当前 ${elevState.currentFloor}（按 E 选择 B2–屋顶）`,
      run: () => {
        if (isElevatorPanelOpen()) closeElevatorPanel();
        else openElevatorPanel();
      },
    };
  }

  // 2) Standing outside elevator landing doorway -> call elevator / open door!
  const elevDist = Math.hypot(px - ELEV_WORLD_X, pz - (ELEV_WORLD_Z + 1.45));
  if (elevDist < 2.65) {
    const pFloor = detectFloorKeyFromFeetY(px, py, pz);
    const cabHere = elevState.currentFloor === pFloor && elevState.phase === 'idle';
    return {
      kind: 'elevator_call',
      keyHint: 'E',
      title: cabHere && elevState.doorOpen > 0.6 ? '步入观光电梯' : `呼叫观光电梯（至 ${pFloor}）`,
      sub: `轿厢当前位于 ${elevState.currentFloor}`,
      run: () => callElevatorToFloor(pFloor),
    };
  }

  // 3) Near the flagship supercar -> Drive (E) or Chauffeur Passenger Ride (F)!
  if (cruisingCar && cruisingCar.visible) {
    const carDist = Math.hypot(px - cruisingCar.position.x, pz - cruisingCar.position.z);
    const carYDiff = Math.abs(py - cruisingCar.position.y);
    if (carDist < 4.4 && carYDiff < 2.0) {
      return {
        kind: 'vehicle',
        keyHint: 'E / F',
        title: '旗舰超跑座驾',
        sub: '按 E 亲自第一视角试驾 · 按 F 坐后排由司机接送',
        run: () => enterVehicle('driver'),
        runAlt: () => enterVehicle('passenger'),
      };
    }
  }

  // 4) Interactive appliances & living features
  for (let i = 0; i < APPLIANCE_PROPS.length; i++) {
    const pr = APPLIANCE_PROPS[i];
    const dist = Math.hypot(px - pr.x, py + 1.2 - pr.y, pz - pr.z);
    if (dist > pr.radius) continue;
    _toObj.set(pr.x - camera.position.x, pr.y - camera.position.y, pr.z - camera.position.z).normalize();
    if (_toObj.dot(_camDir) < 0.72 && dist > 2.4) continue;

    if (pr.type === 'cinema') {
      return {
        kind: 'appliance',
        keyHint: 'E',
        title: state.cinemaPlaying ? '暂停杜比巨幕放映' : '开启 B2 杜比巨幕放映',
        sub: '联动影院银幕与观影光效',
        run: toggleCinemaPlayback,
      };
    }
    if (pr.type === 'piano') {
      return {
        kind: 'appliance',
        keyHint: 'E',
        title: state.pianoPlaying ? '暂停钢琴演奏' : '开启 2F 三角钢琴演奏',
        sub: '空间立体声琴音漫溢全厅',
        run: togglePianoPlayback,
      };
    }
    if (pr.type === 'fire') {
      return {
        kind: 'appliance',
        keyHint: 'E',
        title: state.fireLit ? `熄灭${pr.label}` : `点燃${pr.label}`,
        sub: '火光与柴火噼啪空间声景',
        run: toggleEstateFirepits,
      };
    }
    if (pr.type === 'easel') {
      const curP = YUANYUAN_PAINTINGS[state.yuanyuanPaintingIdx % YUANYUAN_PAINTINGS.length];
      return {
        kind: 'appliance',
        keyHint: 'E',
        title: `换看圆圆的油画（当前：${curP.title}）`,
        sub: '按 E 切换欣赏 3 幅庄园主题油画',
        run: cycleYuanyuanPainting,
      };
    }
    if (pr.type === 'tea') {
      return {
        kind: 'appliance',
        keyHint: 'E',
        title: state.teaBrewing ? '收起茶具' : '1F 禅意茶室 · 烹茶品茗',
        sub: '升起袅袅茶烟与清雅斟茶水声',
        run: toggleTeaBrewing,
      };
    }
    if (pr.type === 'koi') {
      return {
        kind: 'appliance',
        keyHint: 'E',
        title: '北园池亭 · 投喂锦鲤',
        sub: '呼唤池中 6 尾锦鲤向池亭聚拢游来',
        run: triggerKoiFeeding,
      };
    }
  }

  // 5) Curated Sit & Relax seating spots
  let bestSeat = null;
  let bestSeatDist = 2.6;
  for (let i = 0; i < SEATING_SPOTS.length; i++) {
    const s = SEATING_SPOTS[i];
    if (Math.abs(py - s.y) > 1.4) continue;
    const dist = Math.hypot(px - s.x, pz - s.z);
    if (dist < bestSeatDist) {
      bestSeatDist = dist;
      bestSeat = s;
    }
  }
  if (bestSeat) {
    return {
      kind: 'seat',
      keyHint: 'E',
      title: `落座 · ${bestSeat.label}`,
      sub: '坐姿沉浸静享当前空间',
      run: () => enterSeat(bestSeat),
    };
  }

  return null;
}

export function initWorldInteractables() {
  if (typeof document !== 'undefined') {
    _promptEl = document.getElementById('fp-interact-prompt');
  }
}

export function updateWorldInteractables(t) {
  // Subtle dynamic cinema glow pulse while playing
  if (state.cinemaPlaying) {
    matScreenGlow.emissiveIntensity = 0.92 + Math.sin(t * 2.4) * 0.22;
  }

  if (!fpState.active) {
    _currentWorldTarget = null;
    return;
  }

  // Seated prompt
  if (fpState.seated) {
    _currentWorldTarget = {
      kind: 'stand_up',
      keyHint: 'E / WASD',
      title: `正在休憩 · ${fpState.seated.label}`,
      sub: '按 E 或移动键起身',
      run: exitSeat,
    };
    if (_promptEl && !isStaffDialogOpen() && !isElevatorPanelOpen()) {
      _promptEl.innerHTML = `
        <span class="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/50 text-amber-200 font-mono font-semibold text-[11px]">E</span>
        <span class="text-white font-medium">${_currentWorldTarget.title}</span>
        <span class="text-gray-300 text-[11px] hidden sm:inline">· ${_currentWorldTarget.sub}</span>
      `;
      _promptEl.classList.remove('hidden');
    }
    return;
  }

  // If targeting a staff NPC or driving, let staffInteraction / drive HUD own the prompt
  if (fpState.driving || getTargetedStaff() || isStaffDialogOpen() || isElevatorPanelOpen()) {
    _currentWorldTarget = null;
    return;
  }

  _currentWorldTarget = findBestWorldInteractable();
  if (_currentWorldTarget && _promptEl) {
    _promptEl.innerHTML = `
      <span class="px-1.5 py-0.5 rounded bg-sky-400/25 border border-sky-300/50 text-sky-200 font-mono font-semibold text-[11px]">${_currentWorldTarget.keyHint}</span>
      <span class="text-white font-medium">${_currentWorldTarget.title}</span>
      <span class="text-gray-300 text-[11px] hidden sm:inline">· ${_currentWorldTarget.sub}</span>
    `;
    _promptEl.classList.remove('hidden');
  } else if (_promptEl && !getTargetedStaff()) {
    _promptEl.classList.add('hidden');
  }
}

/**
 * Unified E-key handler across the entire estate:
 * Driving exit -> Seat exit -> Elevator panel close -> Targeted NPC -> World Interactable!
 */
export function triggerPrimaryInteraction() {
  if (!fpState.active) return false;
  if (fpState.driving) {
    exitVehicle();
    return true;
  }
  if (fpState.seated) {
    exitSeat();
    return true;
  }
  if (isElevatorPanelOpen()) {
    closeElevatorPanel();
    return true;
  }
  if (tryInteractWithTargetedStaff()) {
    return true;
  }
  if (_currentWorldTarget && _currentWorldTarget.run) {
    _currentWorldTarget.run();
    return true;
  }
  return false;
}

/**
 * Secondary F-key handler (Executive Rear Seat Chauffeur Ride!).
 */
export function triggerSecondaryInteraction() {
  if (!fpState.active) return false;
  if (fpState.driving) {
    exitVehicle();
    return true;
  }
  if (_currentWorldTarget && _currentWorldTarget.runAlt) {
    _currentWorldTarget.runAlt();
    return true;
  }
  return false;
}
