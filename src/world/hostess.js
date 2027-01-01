import * as THREE from 'three';
import { scene, camera } from '../core/scene.js';
import { state, planState, fpState } from '../core/state.js';
import { matContactAO, matChampagneBronze, matPorcelain, matWood } from '../core/materials.js';
import { mergeColoredSubgroup } from '../core/optimizeScene.js';
import { floorGroups, floorBaseY, undergroundRoot } from './buildingHelpers.js';
import { cruisingCar } from './basement.js';
import { elevState, ELEV_WORLD_X, ELEV_WORLD_Z } from './elevator.js';
import {
  detectFloorKeyFromFeetY,
  worldToFloorLocal,
  resolveRoomLabel,
  applyEstateMode,
  onEstateModeChange,
} from './staff.js';

const staffLabelsLayer = typeof document !== 'undefined' ? document.getElementById('staff-labels-layer') : null;
const _listeners = new Set();

export function onYuanyuanChange(cb) {
  _listeners.add(cb);
  return () => _listeners.delete(cb);
}
function notifyYuanyuanChange() {
  _listeners.forEach((cb) => {
    try { cb(); } catch {}
  });
}

// =========================================================================
// BESPOKE HAUTE-COUTURE FIGURE FOR HOSTESS "圆圆" (1.67m graceful silhouette)
// =========================================================================
const _matSkin = new THREE.MeshStandardMaterial({ color: 0xf4d4bc, roughness: 0.54 });
const _matHair = new THREE.MeshStandardMaterial({ color: 0x241a16, roughness: 0.66 });
const _matDress = new THREE.MeshStandardMaterial({ color: 0xf6f0e8, roughness: 0.36, metalness: 0.08 });
const _matSash = new THREE.MeshStandardMaterial({ color: 0xe2be84, roughness: 0.30, metalness: 0.42 });
const _matPearl = new THREE.MeshStandardMaterial({ color: 0xfffcf8, roughness: 0.16, metalness: 0.25 });
const _matRoseAccent = new THREE.MeshStandardMaterial({ color: 0xe8a0b4, roughness: 0.44, metalness: 0.18 });
const _matHeel = new THREE.MeshStandardMaterial({ color: 0xd8b57c, roughness: 0.32, metalness: 0.45 });
const _matSelectRing = new THREE.MeshBasicMaterial({
  color: 0xf9a8d4,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});

function buildYuanyuanFigure() {
  const grp = new THREE.Group();
  grp.userData.dynamic = true;
  grp.userData.noCollide = true;
  grp.userData.isHostess = true;

  // Soft contact AO shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), matContactAO);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  grp.add(shadow);

  // Rose-gold highlight ring when targeted in First Person
  const selectRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.44, 28), _matSelectRing);
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.026;
  selectRing.visible = false;
  grp.add(selectRing);

  // Slender legs + champagne heels (pivoted at hip y = 0.76)
  const legGeo = new THREE.CylinderGeometry(0.052, 0.038, 0.70, 8);
  const heelGeo = new THREE.BoxGeometry(0.085, 0.06, 0.19);
  const legL = new THREE.Group(); legL.position.set(-0.078, 0.76, 0); legL.userData.dynamic = true;
  const legLM = new THREE.Mesh(legGeo, _matSkin); legLM.position.y = -0.35; legL.add(legLM);
  const heelL = new THREE.Mesh(heelGeo, _matHeel); heelL.position.set(0, -0.71, 0.03); legL.add(heelL);

  const legR = new THREE.Group(); legR.position.set(0.078, 0.76, 0); legR.userData.dynamic = true;
  const legRM = new THREE.Mesh(legGeo, _matSkin); legRM.position.y = -0.35; legR.add(legRM);
  const heelR = new THREE.Mesh(heelGeo, _matHeel); heelR.position.set(0, -0.71, 0.03); legR.add(heelR);
  grp.add(legL, legR);

  // Flowing A-line silk satin skirt (gracefully sweeps down over legs)
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.30, 0.66, 16), _matDress);
  skirt.position.y = 0.56;
  skirt.castShadow = true;
  grp.add(skirt);

  // Upper body pivoted at waist (y = 0.88)
  const upperBody = new THREE.Group();
  upperBody.position.y = 0.88;
  upperBody.userData.dynamic = true;
  grp.add(upperBody);

  // Champagne-gold silk waist sash + fitted satin bodice + cap sleeves + pearl necklace
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.152, 0.08, 14), _matSash);
  sash.position.y = 0.03;
  upperBody.add(sash);

  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.135, 0.44, 12), _matDress);
  bodice.position.y = 0.28;
  bodice.castShadow = true;
  upperBody.add(bodice);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.17), _matDress);
  shoulders.position.y = 0.48;
  upperBody.add(shoulders);

  const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 6, 16), _matPearl);
  necklace.rotation.x = Math.PI / 2;
  necklace.position.set(0, 0.515, 0.01);
  upperBody.add(necklace);

  // Slender arms (pivoted at shoulders y = 0.48)
  const armGeo = new THREE.CylinderGeometry(0.038, 0.031, 0.47, 8);
  const handGeo = new THREE.SphereGeometry(0.036, 8, 6);

  const armL = new THREE.Group(); armL.position.set(-0.195, 0.48, 0); armL.userData.dynamic = true;
  const armLM = new THREE.Mesh(armGeo, _matSkin); armLM.position.y = -0.23; armL.add(armLM);
  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.13, 8), _matDress);
  sleeveL.position.y = -0.04; armL.add(sleeveL);
  const handL = new THREE.Mesh(handGeo, _matSkin); handL.position.y = -0.48; armL.add(handL);

  // Context-aware held props on left hand (toggled cleanly by current room!)
  const propPalette = new THREE.Group();
  propPalette.position.set(0.05, -0.44, 0.11);
  propPalette.rotation.x = -0.7;
  propPalette.userData.dynamic = true;
  const palBoard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 12), matWood);
  palBoard.scale.set(1.2, 1, 0.85);
  propPalette.add(palBoard);
  [[-0.05, 0xef4444], [0.0, 0x3b82f6], [0.05, 0xf59e0b]].forEach(([px, col]) => {
    const dab = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
    dab.position.set(px, 0.012, -0.02);
    propPalette.add(dab);
  });
  propPalette.visible = false;
  armL.add(propPalette);

  const propTeacup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.055, 10), matPorcelain);
  propTeacup.position.set(0.03, -0.45, 0.09);
  propTeacup.userData.dynamic = true;
  propTeacup.visible = false;
  armL.add(propTeacup);

  const propClutch = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.21), _matRoseAccent);
  propClutch.position.set(-0.02, -0.46, 0.04);
  propClutch.userData.dynamic = true;
  propClutch.visible = true;
  armL.add(propClutch);

  const armR = new THREE.Group(); armR.position.set(0.195, 0.48, 0); armR.userData.dynamic = true;
  const armRM = new THREE.Mesh(armGeo, _matSkin); armRM.position.y = -0.23; armR.add(armRM);
  const sleeveR = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.13, 8), _matDress);
  sleeveR.position.y = -0.04; armR.add(sleeveR);
  const handR = new THREE.Mesh(handGeo, _matSkin); handR.position.y = -0.48; armR.add(handR);

  upperBody.add(armL, armR);

  // Head group with low chignon bun, side framing hair, eyes, warm smile & pearl earrings
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.56;
  headGroup.userData.dynamic = true;
  upperBody.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.046, 0.09, 8), _matSkin);
  neck.position.y = 0.03; headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.116, 14, 12), _matSkin);
  head.position.y = 0.155; head.castShadow = true; headGroup.add(head);

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.123, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), _matHair);
  hairCrown.position.set(0, 0.168, -0.008); headGroup.add(hairCrown);

  // Graceful low chignon bun at nape
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), _matHair);
  bun.position.set(0, 0.13, -0.125); headGroup.add(bun);
  const hairpin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6), matChampagneBronze);
  hairpin.rotation.z = 0.55; hairpin.position.set(0.01, 0.14, -0.125); headGroup.add(hairpin);

  // Soft eyes, rose lip & pearl drop earrings
  const eyeGeo = new THREE.SphereGeometry(0.012, 6, 6);
  [-0.038, 0.038].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, _matHair);
    eye.position.set(ex, 0.162, 0.108); headGroup.add(eye);
  });
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.011, 0.012), _matRoseAccent);
  lip.position.set(0, 0.115, 0.110); headGroup.add(lip);

  const earGeo = new THREE.SphereGeometry(0.014, 8, 6);
  [-0.115, 0.115].forEach((ex) => {
    const pearl = new THREE.Mesh(earGeo, _matPearl);
    pearl.position.set(ex, 0.118, 0.01); headGroup.add(pearl);
  });

  // Merge each rigid articulated limb/head/torso into 1 vertex-colored mesh (29 meshes -> ~8!)
  mergeColoredSubgroup(legL, { castShadow: false });
  mergeColoredSubgroup(legR, { castShadow: false });
  mergeColoredSubgroup(armL, { castShadow: false });
  mergeColoredSubgroup(armR, { castShadow: false });
  mergeColoredSubgroup(headGroup, { castShadow: true });
  mergeColoredSubgroup(upperBody, { castShadow: true });

  // Floating rose-gold nametag & live speech bubble
  let badge = null;
  let speechEl = null;
  if (staffLabelsLayer) {
    badge = document.createElement('div');
    badge.className = 'staff-pin';
    badge.style.display = 'none';
    badge.style.transition = 'opacity 0.18s ease';
    badge.innerHTML = `
      <div class="staff-speech hidden mb-1 px-2.5 py-0.5 rounded-lg bg-black/82 border border-pink-300/50 text-pink-100 text-[10.5px] whitespace-nowrap shadow-lg"></div>
      <div class="inline-flex items-center gap-1.5">
        <span class="text-pink-300 text-[10px] leading-none">♥</span>
        <span class="staff-name text-pink-100 font-medium">女主人 · 圆圆</span>
      </div>`;
    speechEl = badge.querySelector('.staff-speech');
    staffLabelsLayer.appendChild(badge);
  }

  return {
    grp,
    skirt,
    upperBody,
    headGroup,
    legL,
    legR,
    armL,
    armR,
    selectRing,
    propPalette,
    propTeacup,
    propClutch,
    badge,
    speechEl,
  };
}

const _fig = buildYuanyuanFigure();

export const yuanyuan = {
  id: 'hostess_yuanyuan',
  name: '圆圆',
  title: '女主人',
  role: 'hostess',
  dept: 'family',
  floorKey: '5F',
  baseLocalY: 0.45,
  speed: 1.48,
  status: 'lifestyle', // 'lifestyle' | 'following' | 'standby' | 'date'
  taskLabel: '5F画室临窗油画创作',
  activityKey: '',
  targetPos: null,
  waypoints: [[-9.4, 5.8], [-10.2, 4.6], [-8.4, 6.2]],
  segIdx: 0,
  segT: 0,
  pauseTimer: 0,
  phase: 1.2,
  speechText: '',
  speechTimer: 0,
  greetCooldown: 0,
  isNearPlayer: false,
  isTargeted: false,
  inElevatorWithPlayer: false,
  inCarWithPlayer: false,
  seatedWithPlayer: false,
  lastRoomLabel: '女主人画室',
  badgeVisible: false,
  ..._fig,
};

// Spawn Yuanyuan initially in her 5F Atelier Salon
yuanyuan.grp.position.set(-9.4, yuanyuan.baseLocalY, 5.8);
floorGroups['5F'].add(yuanyuan.grp);

// =========================================================================
// COORDINATE HELPERS & 24H TIME / WEATHER LIFESTYLE SCHEDULE
// =========================================================================
export function getYuanyuanWorldPos(out = new THREE.Vector3()) {
  if (yuanyuan.inCarWithPlayer || yuanyuan.inElevatorWithPlayer) {
    return yuanyuan.grp.getWorldPosition(out);
  }
  const lx = yuanyuan.grp.position.x;
  const lz = yuanyuan.grp.position.z;
  if (yuanyuan.floorKey === 'all') {
    return out.set(lx, yuanyuan.grp.position.y, lz);
  }
  const by = floorBaseY[yuanyuan.floorKey] || 0;
  const isUg = yuanyuan.floorKey === 'B1' || yuanyuan.floorKey === 'B2';
  return out.set(lx, by + yuanyuan.grp.position.y, isUg ? lz : lz - 1.5);
}

function attachYuanyuanToFloor(newFloorKey, lx, lz) {
  if (yuanyuan.grp.parent) yuanyuan.grp.parent.remove(yuanyuan.grp);
  yuanyuan.floorKey = newFloorKey;
  yuanyuan.baseLocalY = newFloorKey === 'all' ? 0.08 : 0.45;
  if (newFloorKey === 'all') scene.add(yuanyuan.grp);
  else floorGroups[newFloorKey].add(yuanyuan.grp);
  yuanyuan.grp.position.set(lx, yuanyuan.baseLocalY, lz);
}

function syncYuanyuanHeldProp() {
  const room = resolveRoomLabel(yuanyuan.floorKey, yuanyuan.grp.position.x, yuanyuan.grp.position.z);
  const inAtelier = room === '女主人画室' && !yuanyuan.inCarWithPlayer && !yuanyuan.inElevatorWithPlayer;
  const inTea = (room === '禅意茶室' || room === '阳光早餐厅') && !yuanyuan.inCarWithPlayer;
  yuanyuan.propPalette.visible = inAtelier;
  yuanyuan.propTeacup.visible = !inAtelier && inTea;
  yuanyuan.propClutch.visible = !inAtelier && !inTea && !yuanyuan.inCarWithPlayer && !yuanyuan.seatedWithPlayer;
}

export function sayYuanyuanLine(text, duration = 4.5) {
  yuanyuan.speechText = text;
  yuanyuan.speechTimer = duration;
  if (yuanyuan.speechEl) {
    yuanyuan.speechEl.textContent = text;
    yuanyuan.speechEl.classList.remove('hidden');
  }
}

export function getScheduledActivity(hour = state.timeOfDay, weather = state.weather, estateMode = state.estateMode) {
  if (estateMode === 'banquet') {
    return {
      key: 'banquet',
      floorKey: '1F',
      label: '主持今晚烛光家宴',
      waypoints: [[5.4, -4.8], [7.2, -5.6], [3.6, -5.4]],
      greet: '今晚的烛光家宴布置得好美，快入座吧～',
    };
  }
  if (estateMode === 'quiet') {
    return {
      key: 'quiet_5f',
      floorKey: '5F',
      label: '5F主卧区静谧陪伴',
      waypoints: [[4.2, 4.2], [8.6, 2.4], [2.4, 5.4]],
      greet: '家里现在好安静，只有我们两个人，真舒服。',
    };
  }

  const h = ((hour % 24) + 24) % 24;
  const isRain = weather === 'rain';

  if (h >= 6.5 && h < 9.5) {
    if (isRain) {
      return {
        key: 'morning_rain',
        floorKey: '1F',
        label: '1F早餐厅听雨品咖',
        waypoints: [[14.6, -1.6], [15.4, -0.4], [14.2, -2.6]],
        greet: '早安～外面下着细雨，我刚泡好手冲咖啡。',
      };
    }
    return {
      key: 'morning_yoga',
      floorKey: '4F',
      label: '4F全景瑜伽晨练',
      waypoints: [[14.8, -7.2], [16.2, -8.0], [14.6, -6.2]],
      greet: '早安呀！晨光洒进瑜伽馆真舒服，要不要一起伸展一下？',
    };
  }

  if (h >= 9.5 && h < 13.0) {
    return {
      key: isRain ? 'atelier_rain' : 'atelier_day',
      floorKey: '5F',
      label: isRain ? '5F画室描绘江南烟雨' : '5F画室临窗油画创作',
      waypoints: [[-9.4, 5.8], [-10.4, 4.8], [-8.6, 6.4]],
      greet: isRain
        ? '窗外的烟雨太有诗意了，我正在画一幅北园雨景呢，快来看看！'
        : '你来啦～我正在画室调色，靠近画架按 E 可以换看我画的几幅庄园风景哦。',
    };
  }

  if (h >= 13.0 && h < 17.5) {
    if (isRain) {
      return {
        key: 'afternoon_piano_rain',
        floorKey: '2F',
        label: '2F玻璃琴房弹琴听雨',
        waypoints: [[4.2, -6.2], [3.2, -7.2], [5.2, -7.0]],
        greet: '下午下起雨来了，我在 2F 玻璃琴房练琴，要听我弹一首吗？',
      };
    }
    return {
      key: 'afternoon_koi',
      floorKey: 'all',
      label: '北园池亭赏荷观锦鲤',
      waypoints: [[22.2, -31.0], [23.6, -33.2], [25.0, -30.6]],
      greet: '午后微风好惬意～池里的锦鲤游得好欢，靠近按 E 可以一起喂鱼哦。',
    };
  }

  if (h >= 17.5 && h < 20.5) {
    if (isRain) {
      return {
        key: 'dusk_rain_5f',
        floorKey: '5F',
        label: '5F起居厅听雨小憩',
        waypoints: [[2.2, 5.8], [0.6, 6.4], [3.6, 5.4]],
        greet: '傍晚的雨声配暖灯好治愈，过来沙发上陪我坐一会儿吧。',
      };
    }
    return {
      key: 'dusk_terrace',
      floorKey: '5F',
      label: '5F空中露台欣赏晚霞',
      waypoints: [[17.4, 2.2], [17.4, 5.6], [17.2, -1.0]],
      greet: '快看今天的晚霞！在 5F 露台吹吹风，整个庄园都在脚下呢。',
    };
  }

  // Night (20:30 – 06:30)
  if (isRain) {
    return {
      key: 'night_cinema_rain',
      floorKey: 'B2',
      label: 'B2杜比影院观影',
      waypoints: [[-6.0, 22.0], [-4.2, 23.0], [-7.8, 22.4]],
      greet: '外面下雨正好窝在 B2 私人影院看场老电影，按 E 就能开巨幕啦。',
    };
  }
  if (h >= 20.5 && h < 23.2) {
    return {
      key: 'night_roof_stars',
      floorKey: 'roof',
      label: '屋顶星空篝火观星',
      waypoints: [[9.4, 1.4], [11.6, 0.8], [8.6, 2.6]],
      greet: '今晚的星空好清澈呀，坐在屋顶篝火旁吹晚风太浪漫了～',
    };
  }
  return {
    key: 'late_night_5f',
    floorKey: '5F',
    label: '5F主人套房温馨夜读',
    waypoints: [[8.8, 2.6], [10.4, 3.8], [8.2, 1.4]],
    greet: '夜深啦，早点休息吧，我在 5F 主卧等你。',
  };
}

export function applyYuanyuanSchedule(force = false) {
  if (yuanyuan.status !== 'lifestyle' && !force) return;
  const act = getScheduledActivity(state.timeOfDay, state.weather, state.estateMode);
  if (!force && act.key === yuanyuan.activityKey) return;

  yuanyuan.activityKey = act.key;
  yuanyuan.taskLabel = act.label;
  yuanyuan.waypoints = act.waypoints;
  yuanyuan.segIdx = 0;
  yuanyuan.segT = 0;
  yuanyuan.targetPos = null;
  yuanyuan.currentGreeting = act.greet;

  if (yuanyuan.floorKey !== act.floorKey || force) {
    attachYuanyuanToFloor(act.floorKey, act.waypoints[0][0], act.waypoints[0][1]);
  }
  syncYuanyuanHeldProp();
  notifyYuanyuanChange();
}

// Keep Yuanyuan in 5F master sanctuary in Quiet mode & 1F dining hall in Banquet mode
onEstateModeChange((mode) => {
  if (yuanyuan.status === 'following') return;
  yuanyuan.status = 'lifestyle';
  applyYuanyuanSchedule(true);
  if (mode === 'quiet') {
    sayYuanyuanLine('开启免扰模式啦，我就在 5F 主卧区陪着你。', 4.0);
  } else if (mode === 'banquet') {
    sayYuanyuanLine('今晚的家宴我先下楼到 1F 宴会厅招呼准备啦！', 4.0);
  }
});

// =========================================================================
// COMPANIONSHIP & ROMANTIC DATE API
// =========================================================================
export function setYuanyuanMode(mode) {
  if (mode === 'following') {
    yuanyuan.status = 'following';
    yuanyuan.taskLabel = '与你并肩漫步';
    yuanyuan.targetPos = null;
    sayYuanyuanLine('好呀，我挽着你一起慢慢逛庄园～', 3.8);
  } else if (mode === 'standby') {
    yuanyuan.status = 'standby';
    yuanyuan.taskLabel = '在此处等你';
    yuanyuan.targetPos = null;
    sayYuanyuanLine('嗯嗯，我就在这里等你一会儿。', 3.2);
  } else {
    yuanyuan.status = 'lifestyle';
    yuanyuan.inCarWithPlayer = false;
    yuanyuan.inElevatorWithPlayer = false;
    yuanyuan.seatedWithPlayer = false;
    applyYuanyuanSchedule(true);
    sayYuanyuanLine('那我先去忙自己的小事啦，想我随时叫我哦～', 3.6);
  }
  notifyYuanyuanChange();
  return yuanyuan;
}

export function toggleYuanyuanAccompany() {
  return setYuanyuanMode(yuanyuan.status === 'following' ? 'lifestyle' : 'following');
}

export function summonYuanyuanToPlayer() {
  const pFloor = fpState.active
    ? detectFloorKeyFromFeetY(fpState.pos.x, fpState.feetY, fpState.pos.z)
    : (state.activeFloor === 'all' ? '1F' : state.activeFloor);
  const lp = fpState.active
    ? worldToFloorLocal(pFloor, fpState.pos.x, fpState.pos.z)
    : { x: 0.8, z: 4.2 };

  const sinY = Math.sin(fpState.yaw);
  const cosY = Math.cos(fpState.yaw);
  const goalX = lp.x - sinY * 1.9 + cosY * 0.6;
  const goalZ = lp.z - cosY * 1.9 - sinY * 0.6;

  if (yuanyuan.floorKey !== pFloor || yuanyuan.inCarWithPlayer || yuanyuan.inElevatorWithPlayer) {
    yuanyuan.inCarWithPlayer = false;
    yuanyuan.inElevatorWithPlayer = false;
    attachYuanyuanToFloor(pFloor, goalX - sinY * 1.1, goalZ - cosY * 1.1);
  }
  yuanyuan.status = 'following';
  yuanyuan.taskLabel = '来到你身边并肩漫步';
  yuanyuan.targetPos = null;
  sayYuanyuanLine('来啦来啦！找我有什么惊喜呀？', 4.0);
  syncYuanyuanHeldProp();
  notifyYuanyuanChange();
  return yuanyuan;
}

export function inviteYuanyuanTo(dateId, { setLighting } = {}) {
  yuanyuan.inCarWithPlayer = false;
  yuanyuan.inElevatorWithPlayer = false;
  yuanyuan.seatedWithPlayer = false;

  if (dateId === 'piano') {
    yuanyuan.status = 'date';
    yuanyuan.taskLabel = '在2F琴房为你演奏';
    attachYuanyuanToFloor('2F', 4.2, -6.5);
    state.pianoPlaying = true;
    sayYuanyuanLine('好呀，我到 2F 玻璃琴房为你弹一曲德彪西～', 4.8);
  } else if (dateId === 'atelier') {
    yuanyuan.status = 'date';
    yuanyuan.taskLabel = '在5F画室与你赏画';
    attachYuanyuanToFloor('5F', -9.2, 6.0);
    sayYuanyuanLine('走，去 5F 画室看看我刚画好的庄园油画吧！', 4.5);
  } else if (dateId === 'roof_stars') {
    yuanyuan.status = 'date';
    yuanyuan.taskLabel = '在屋顶露台篝火观星';
    attachYuanyuanToFloor('roof', 9.6, 1.2);
    state.fireLit = true;
    sayYuanyuanLine('屋顶的篝火点起来啦，今晚一起看星星吧～', 4.6);
  } else if (dateId === 'koi_pond') {
    yuanyuan.status = 'date';
    yuanyuan.taskLabel = '在北园池亭赏荷喂锦鲤';
    attachYuanyuanToFloor('all', 22.4, -31.2);
    sayYuanyuanLine('北园的荷花开得正好，我们去池亭喂锦鲤吧！', 4.4);
  } else if (dateId === 'banquet') {
    applyEstateMode('banquet', { setLighting });
    yuanyuan.status = 'date';
    yuanyuan.taskLabel = '主持1F浪漫烛光家宴';
    attachYuanyuanToFloor('1F', 5.4, -4.8);
    sayYuanyuanLine('已经吩咐陈伯和马师傅备好烛光晚宴啦，1F 宴会厅见～', 4.8);
  }
  syncYuanyuanHeldProp();
  notifyYuanyuanChange();
  return yuanyuan;
}

// =========================================================================
// PER-FRAME LIFECYCLE, SIDE-BY-SIDE CO-OP & NATURAL ANIMATION
// =========================================================================
const _tmpW = new THREE.Vector3();
const _tmpP = new THREE.Vector3();
let _schedAccum = 0;

function hideBadge() {
  if (yuanyuan.badgeVisible && yuanyuan.badge) {
    yuanyuan.badge.style.display = 'none';
    yuanyuan.badgeVisible = false;
  }
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

export function updateYuanyuan(dt, t) {
  // Periodic 24H / weather schedule check when in autonomous lifestyle mode
  _schedAccum += dt;
  if (_schedAccum >= 1.5) {
    _schedAccum = 0;
    if (yuanyuan.status === 'lifestyle') {
      applyYuanyuanSchedule(false);
    }
  }

  if (yuanyuan.speechTimer > 0) {
    yuanyuan.speechTimer -= dt;
    if (yuanyuan.speechTimer <= 0 && yuanyuan.speechEl) {
      yuanyuan.speechEl.classList.add('hidden');
      yuanyuan.speechText = '';
    }
  }
  if (yuanyuan.greetCooldown > 0) yuanyuan.greetCooldown -= dt;

  const playerFloor = fpState.active
    ? detectFloorKeyFromFeetY(fpState.pos.x, fpState.feetY, fpState.pos.z)
    : state.activeFloor;

  // --- CO-OP 1: SUPERCAR PASSENGER SEAT RIDE ---
  if (fpState.active && fpState.driving && yuanyuan.status === 'following') {
    if (!yuanyuan.inCarWithPlayer) {
      yuanyuan.inCarWithPlayer = true;
      yuanyuan.inElevatorWithPlayer = false;
      yuanyuan.seatedWithPlayer = false;
      if (yuanyuan.grp.parent) yuanyuan.grp.parent.remove(yuanyuan.grp);
      cruisingCar.add(yuanyuan.grp);
      yuanyuan.grp.position.set(-0.44, 0.30, 0.08);
      yuanyuan.grp.rotation.set(0, 0, 0);
      yuanyuan.taskLabel = '超跑副驾陪你兜风';
      sayYuanyuanLine('系好安全带啦，慢点开，带我在庄园里兜兜风～', 4.4);
      syncYuanyuanHeldProp();
      notifyYuanyuanChange();
    }
    yuanyuan.grp.visible = true;
    yuanyuan.selectRing.visible = false;
    yuanyuan.legL.rotation.x = -1.25;
    yuanyuan.legR.rotation.x = -1.25;
    yuanyuan.armL.rotation.x = -0.35;
    yuanyuan.armR.rotation.x = -0.35;
    yuanyuan.headGroup.rotation.y = Math.sin(t * 0.65) * 0.28 + 0.18; // occasionally glances fondly at driver
    yuanyuan.upperBody.rotation.x = 0.04;
    hideBadge();
    return;
  } else if (yuanyuan.inCarWithPlayer) {
    // Exited supercar -> step out beside player!
    yuanyuan.inCarWithPlayer = false;
    const lp = worldToFloorLocal(playerFloor, fpState.pos.x, fpState.pos.z);
    attachYuanyuanToFloor(playerFloor, lp.x + 1.1, lp.z + 0.6);
    yuanyuan.taskLabel = '与你并肩漫步';
    syncYuanyuanHeldProp();
    notifyYuanyuanChange();
  }

  // --- CO-OP 2: PANORAMIC GLASS ELEVATOR CO-RIDE ---
  if (fpState.active && fpState.inElevator && yuanyuan.status === 'following') {
    if (!yuanyuan.inElevatorWithPlayer) {
      yuanyuan.inElevatorWithPlayer = true;
      if (yuanyuan.grp.parent) yuanyuan.grp.parent.remove(yuanyuan.grp);
      scene.add(yuanyuan.grp);
      yuanyuan.taskLabel = '同乘全景观光电梯';
      sayYuanyuanLine('坐观光电梯看着每层中庭掠过，感觉真奇妙～', 4.0);
      syncYuanyuanHeldProp();
      notifyYuanyuanChange();
    }
    yuanyuan.grp.visible = true;
    yuanyuan.grp.position.set(ELEV_WORLD_X + 0.56, elevState.cabY + 0.08, ELEV_WORLD_Z - 0.10);
    const faceAng = Math.atan2(fpState.pos.x - yuanyuan.grp.position.x, fpState.pos.z - yuanyuan.grp.position.z);
    yuanyuan.grp.rotation.y = lerpAngle(yuanyuan.grp.rotation.y, faceAng, 6 * dt);
    yuanyuan.legL.rotation.x *= 0.8;
    yuanyuan.legR.rotation.x *= 0.8;
    yuanyuan.armL.rotation.x *= 0.8;
    yuanyuan.armR.rotation.x *= 0.8;
    yuanyuan.headGroup.rotation.y = Math.sin(t * 0.8) * 0.15;
    yuanyuan.selectRing.visible = false;
    hideBadge();
    return;
  } else if (yuanyuan.inElevatorWithPlayer) {
    yuanyuan.inElevatorWithPlayer = false;
    const lp = worldToFloorLocal(playerFloor, fpState.pos.x, fpState.pos.z);
    attachYuanyuanToFloor(playerFloor, lp.x + 1.1, lp.z + 0.6);
    yuanyuan.taskLabel = '与你并肩漫步';
    syncYuanyuanHeldProp();
    notifyYuanyuanChange();
  }

  // --- CO-OP 3: CROSS-FLOOR SIDE-BY-SIDE SYNC ---
  if (fpState.active && yuanyuan.status === 'following' && yuanyuan.floorKey !== playerFloor) {
    const lp = worldToFloorLocal(playerFloor, fpState.pos.x, fpState.pos.z);
    const rx = Math.cos(fpState.yaw) * 1.35;
    const rz = -Math.sin(fpState.yaw) * 1.35;
    attachYuanyuanToFloor(playerFloor, lp.x + rx, lp.z + rz);
    syncYuanyuanHeldProp();
    notifyYuanyuanChange();
  }

  // Visibility check matching current floor/orbit view
  const isSub = yuanyuan.floorKey === 'B1' || yuanyuan.floorKey === 'B2';
  let grpVisible = false;
  if (state.showStaff) {
    if (fpState.active) {
      grpVisible = yuanyuan.floorKey === 'all'
        ? (playerFloor === 'all' || playerFloor === '1F' || playerFloor === '2F' || playerFloor === '5F' || playerFloor === 'roof')
        : Boolean(floorGroups[yuanyuan.floorKey] && floorGroups[yuanyuan.floorKey].visible);
    } else {
      grpVisible = state.activeFloor === 'all'
        ? (!isSub || undergroundRoot.visible)
        : yuanyuan.floorKey === state.activeFloor;
    }
  }
  yuanyuan.grp.visible = grpVisible;
  yuanyuan.selectRing.visible = fpState.active && yuanyuan.isTargeted && grpVisible;

  if (!grpVisible) {
    yuanyuan.isNearPlayer = false;
    hideBadge();
    return;
  }

  // --- CO-OP 4: COUPLES CO-SEATING ---
  if (fpState.active && fpState.seated && yuanyuan.status === 'following') {
    const s = fpState.seated;
    const seatFloor = detectFloorKeyFromFeetY(s.x, s.y, s.z);
    if (yuanyuan.floorKey !== seatFloor) {
      attachYuanyuanToFloor(seatFloor, 0, 0);
    }
    const rightX = Math.cos(s.yaw) * 0.92;
    const rightZ = -Math.sin(s.yaw) * 0.92;
    const lp = worldToFloorLocal(seatFloor, s.x + rightX, s.z + rightZ);
    yuanyuan.grp.position.set(lp.x, yuanyuan.baseLocalY - 0.30, lp.z);
    yuanyuan.grp.rotation.y = lerpAngle(yuanyuan.grp.rotation.y, s.yaw + Math.PI - 0.25, 6 * dt);
    yuanyuan.legL.rotation.x = -1.25;
    yuanyuan.legR.rotation.x = -1.25;
    yuanyuan.armL.rotation.x = -0.3;
    yuanyuan.armR.rotation.x = -0.3;
    yuanyuan.headGroup.rotation.y = 0.25 + Math.sin(t * 0.9) * 0.08;
    if (!yuanyuan.seatedWithPlayer) {
      yuanyuan.seatedWithPlayer = true;
      yuanyuan.taskLabel = `与你并肩静坐·${s.label}`;
      sayYuanyuanLine('和你一起安静坐一会儿，感觉时间都慢下来了～', 4.4);
      syncYuanyuanHeldProp();
      notifyYuanyuanChange();
    }
    yuanyuan.lastRoomLabel = resolveRoomLabel(yuanyuan.floorKey, yuanyuan.grp.position.x, yuanyuan.grp.position.z);
    updateYuanyuanBadge(t);
    return;
  } else if (yuanyuan.seatedWithPlayer) {
    yuanyuan.seatedWithPlayer = false;
    yuanyuan.grp.position.y = yuanyuan.baseLocalY;
    yuanyuan.taskLabel = '与你并肩漫步';
    syncYuanyuanHeldProp();
    notifyYuanyuanChange();
  }

  // Standard locomotion & natural warm greeting
  getYuanyuanWorldPos(_tmpW);
  const sameFloor = fpState.active && yuanyuan.floorKey === playerFloor;
  const toDx = fpState.pos.x - _tmpW.x;
  const toDz = fpState.pos.z - _tmpW.z;
  const distToPlayer = Math.hypot(toDx, toDz);
  yuanyuan.isNearPlayer = sameFloor && distToPlayer < 3.6;

  // Soft personal-space separation
  if (sameFloor && distToPlayer < 0.62 && distToPlayer > 0.001) {
    const push = (0.62 - distToPlayer) * 0.5;
    fpState.pos.x += (toDx / distToPlayer) * push;
    fpState.pos.z += (toDz / distToPlayer) * push;
  }

  let moveDx = 0;
  let moveDz = 0;
  let isMoving = false;
  let isWaving = false;

  if (yuanyuan.status === 'following' && sameFloor) {
    // Side-by-side right-shoulder target (1.35m beside player!)
    const lp = worldToFloorLocal(yuanyuan.floorKey, fpState.pos.x, fpState.pos.z);
    const goalX = lp.x + Math.cos(fpState.yaw) * 1.35 + Math.sin(fpState.yaw) * 0.25;
    const goalZ = lp.z - Math.sin(fpState.yaw) * 1.35 + Math.cos(fpState.yaw) * 0.25;
    const dx = goalX - yuanyuan.grp.position.x;
    const dz = goalZ - yuanyuan.grp.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.65) {
      const spd = Math.min(3.4, Math.max(yuanyuan.speed * 1.35, d * 1.6));
      const step = Math.min(d - 0.35, spd * dt);
      moveDx = (dx / d) * step;
      moveDz = (dz / d) * step;
      isMoving = true;
    } else {
      const faceAng = Math.atan2(toDx, toDz);
      yuanyuan.grp.rotation.y = lerpAngle(yuanyuan.grp.rotation.y, faceAng, 5.5 * dt);
    }
  } else if (yuanyuan.status === 'standby' || yuanyuan.status === 'date') {
    if (yuanyuan.isNearPlayer) {
      const faceAng = Math.atan2(toDx, toDz);
      yuanyuan.grp.rotation.y = lerpAngle(yuanyuan.grp.rotation.y, faceAng, 6 * dt);
      isWaving = distToPlayer < 3.2;
    }
  } else {
    // Autonomous lifestyle strolling within current room/garden
    if (yuanyuan.isNearPlayer) {
      const faceAng = Math.atan2(toDx, toDz);
      yuanyuan.grp.rotation.y = lerpAngle(yuanyuan.grp.rotation.y, faceAng, 6.5 * dt);
      isWaving = distToPlayer < 3.2;
      if (yuanyuan.greetCooldown <= 0 && !yuanyuan.speechText) {
        const line = yuanyuan.currentGreeting || '你来啦～今天想在庄园里做点什么？';
        sayYuanyuanLine(line, 4.4);
        yuanyuan.greetCooldown = 16;
      }
    } else if (yuanyuan.waypoints.length > 1) {
      const cur = yuanyuan.waypoints[yuanyuan.segIdx];
      const nxtIdx = (yuanyuan.segIdx + 1) % yuanyuan.waypoints.length;
      const nxt = yuanyuan.waypoints[nxtIdx];
      const segDx = nxt[0] - cur[0];
      const segDz = nxt[1] - cur[1];
      const dist = Math.max(0.01, Math.hypot(segDx, segDz));

      if (yuanyuan.pauseTimer > 0) {
        yuanyuan.pauseTimer -= dt;
      } else {
        yuanyuan.segT += (yuanyuan.speed * 0.65 * dt) / dist;
        if (yuanyuan.segT >= 1.0) {
          yuanyuan.segT = 0;
          yuanyuan.segIdx = nxtIdx;
          yuanyuan.pauseTimer = 3.2 + (t % 2.4);
        }
        const nx = cur[0] + segDx * yuanyuan.segT;
        const nz = cur[1] + segDz * yuanyuan.segT;
        moveDx = nx - yuanyuan.grp.position.x;
        moveDz = nz - yuanyuan.grp.position.z;
        isMoving = Math.hypot(moveDx, moveDz) > 0.0005;
      }
    }
  }

  // Graceful female walk & warm right-hand wave animation (NO servile bowing!)
  if (isMoving) {
    yuanyuan.grp.position.x += moveDx;
    yuanyuan.grp.position.z += moveDz;
    yuanyuan.grp.rotation.y = lerpAngle(yuanyuan.grp.rotation.y, Math.atan2(moveDx, moveDz), 8.5 * dt);
    const freq = 6.2;
    const swing = Math.sin(t * freq + yuanyuan.phase) * 0.34;
    yuanyuan.legL.rotation.x = swing;
    yuanyuan.legR.rotation.x = -swing;
    yuanyuan.armL.rotation.x = -swing * 0.45 - 0.12;
    yuanyuan.armR.rotation.x = swing * 0.45;
    yuanyuan.armR.rotation.z = 0;
    yuanyuan.upperBody.rotation.z = Math.sin(t * freq + yuanyuan.phase) * 0.022;
    yuanyuan.grp.position.y = yuanyuan.baseLocalY + Math.abs(Math.sin(t * freq + yuanyuan.phase)) * 0.024;
  } else {
    yuanyuan.legL.rotation.x *= 0.84;
    yuanyuan.legR.rotation.x *= 0.84;
    yuanyuan.armL.rotation.x += (-0.18 - yuanyuan.armL.rotation.x) * Math.min(1, 5 * dt);
    if (isWaving) {
      // Gentle affectionate right-hand wave + slight head tilt
      yuanyuan.armR.rotation.x += (-1.35 - yuanyuan.armR.rotation.x) * Math.min(1, 6 * dt);
      yuanyuan.armR.rotation.z = -0.35 + Math.sin(t * 5.2) * 0.18;
      yuanyuan.headGroup.rotation.z = 0.08;
    } else {
      yuanyuan.armR.rotation.x *= 0.84;
      yuanyuan.armR.rotation.z *= 0.84;
      yuanyuan.headGroup.rotation.z *= 0.85;
    }
    yuanyuan.upperBody.rotation.z *= 0.85;
    yuanyuan.grp.position.y = yuanyuan.baseLocalY + Math.sin(t * 1.9 + yuanyuan.phase) * 0.007;
  }

  yuanyuan.upperBody.rotation.x = 0; // Family warmth, never servile bow
  yuanyuan.headGroup.rotation.y = isMoving ? 0 : Math.sin(t * 0.85) * (yuanyuan.isNearPlayer ? 0.06 : 0.22);
  yuanyuan.lastRoomLabel = resolveRoomLabel(yuanyuan.floorKey, yuanyuan.grp.position.x, yuanyuan.grp.position.z);

  updateYuanyuanBadge(t);
}

function updateYuanyuanBadge() {
  const showBadges = state.showStaff && (state.showLabels || fpState.active) && !planState.active;
  if (!showBadges || !yuanyuan.badge) {
    hideBadge();
    return;
  }
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 720;
  getYuanyuanWorldPos(_tmpP);
  _tmpP.y += 1.88;
  _tmpP.project(camera);
  if (_tmpP.z > 1 || _tmpP.z < -1) {
    hideBadge();
    return;
  }
  const sx = (_tmpP.x * 0.5 + 0.5) * w;
  const sy = (-_tmpP.y * 0.5 + 0.5) * h;
  if (sx < -120 || sx > w + 120 || sy < -60 || sy > h + 60) {
    hideBadge();
    return;
  }
  if (!yuanyuan.badgeVisible) {
    yuanyuan.badge.style.display = 'block';
    yuanyuan.badgeVisible = true;
    yuanyuan._lastSx = -9999;
    yuanyuan._lastSy = -9999;
  }
  const op = yuanyuan.isTargeted ? '1.0' : '0.94';
  if (yuanyuan._lastOp !== op) {
    yuanyuan._lastOp = op;
    yuanyuan.badge.style.opacity = op;
  }
  if (Math.abs(sx - (yuanyuan._lastSx || -9999)) > 0.35 || Math.abs(sy - (yuanyuan._lastSy || -9999)) > 0.35) {
    yuanyuan._lastSx = sx;
    yuanyuan._lastSy = sy;
    yuanyuan.badge.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
}
