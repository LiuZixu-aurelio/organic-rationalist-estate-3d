import * as THREE from 'three';
import { scene, camera } from '../core/scene.js';
import { state, planState, fpState } from '../core/state.js';
import { matContactAO, matChampagneBronze, matPorcelain } from '../core/materials.js';
import { mergeColoredSubgroup } from '../core/optimizeScene.js';
import { floorGroups, floorBaseY, undergroundRoot } from './buildingHelpers.js';
import { setBanquetGalaReady, interiorGroups } from './interiorDetails.js';

export const staffEntities = [];
const staffLabelsLayer = typeof document !== 'undefined' ? document.getElementById('staff-labels-layer') : null;
const _changeListeners = new Set();
const _estateModeListeners = new Set();

export function onStaffChange(cb) {
  _changeListeners.add(cb);
  return () => _changeListeners.delete(cb);
}
export function onEstateModeChange(cb) {
  _estateModeListeners.add(cb);
  return () => _estateModeListeners.delete(cb);
}
function notifyStaffChange() {
  _changeListeners.forEach((cb) => {
    try { cb(); } catch {}
  });
}

export const DEPT_META = {
  mgmt:     { label: '管家管理', color: '#d8b57c' },
  house:    { label: '家政照护', color: '#f9a8d4' },
  culinary: { label: '私宴餐饮', color: '#fb923c' },
  driver:   { label: '专职车队', color: '#38bdf8' },
  security: { label: '安保中控', color: '#22d3ee' },
  garden:   { label: '园林机电', color: '#4ade80' },
};

export const STATUS_META = {
  patrol:    { label: '执勤巡视', badgeBg: 'rgba(16,185,129,0.22)', color: '#6ee7b7' },
  following: { label: '随行陪同', badgeBg: 'rgba(245,158,11,0.26)', color: '#fcd34d' },
  leading:   { label: '前方引路', badgeBg: 'rgba(56,189,248,0.26)', color: '#7dd3fc' },
  assigned:  { label: '专项值守', badgeBg: 'rgba(139,92,246,0.25)', color: '#c4b5fd' },
  standby:   { label: '原地待命', badgeBg: 'rgba(148,163,184,0.24)', color: '#cbd5e1' },
  resting:   { label: '宿舍休整', badgeBg: 'rgba(71,85,105,0.32)', color: '#94a3b8' },
};

// Named destinations for staff dispatching & guided tours (coords in target floor's local space!)
export const QUICK_DESTINATIONS = [
  { id: '1f_foyer',   label: '1F 礼宾玄关',   floorKey: '1F',  x: 0.4,   z: 7.4 },
  { id: '1f_living',  label: '1F 下沉客厅',   floorKey: '1F',  x: 6.4,   z: 3.6 },
  { id: '1f_banquet', label: '1F 正式宴会厅', floorKey: '1F',  x: 5.4,   z: -5.2 },
  { id: '1f_kitchen', label: '1F 西厨中岛',   floorKey: '1F',  x: -8.6,  z: -3.0 },
  { id: '1f_tea',     label: '1F 禅意茶室',   floorKey: '1F',  x: 14.5,  z: -7.5 },
  { id: '2f_piano',   label: '2F 钢琴圆厅',   floorKey: '2F',  x: 4.2,   z: -4.4 },
  { id: '3f_gallery', label: '3F 艺术长廊',   floorKey: '3F',  x: 6.8,   z: 1.5 },
  { id: '4f_garden',  label: '4F 空中微院',   floorKey: '4F',  x: 4.8,   z: 0.0 },
  { id: '5f_master',  label: '5F 主卧起居',   floorKey: '5F',  x: 4.0,   z: 3.2 },
  { id: 'roof_deck',  label: '屋顶星空露台',  floorKey: 'roof', x: 5.8,  z: 2.2 },
  { id: 'b1_vip',     label: 'B1 VIP落客厅',  floorKey: 'B1',  x: 4.0,   z: 4.2 },
  { id: 'b2_pool',    label: 'B2 50m泳池馆',  floorKey: 'B2',  x: 22.5,  z: 0.0 },
  { id: 'courtyard_gate', label: '南大门落客水院', floorKey: 'all', x: 3.2, z: 18.5 },
  { id: 'courtyard_pond', label: '北园九曲池亭',   floorKey: 'all', x: 4.0, z: -20.5 },
];

// Shared realistic figure geometries & cached materials
const _matSkin = new THREE.MeshStandardMaterial({ color: 0xeac2a0, roughness: 0.62 });
const _matHairDark = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.78 });
const _matHairGray = new THREE.MeshStandardMaterial({ color: 0x6b6f75, roughness: 0.75 });
const _matShoe = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42, metalness: 0.12 });
const _matShirtWhite = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.75 });
const _matTablet = new THREE.MeshStandardMaterial({ color: 0x1f2937, emissive: 0x38bdf8, emissiveIntensity: 0.25, roughness: 0.2 });
const _matSelectRing = new THREE.MeshBasicMaterial({
  color: 0xf5d08a,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.78,
  depthWrite: false,
});

const _clothCache = new Map();
const _pantsCache = new Map();
const _accentCache = new Map();

function getCached(cache, key, factory) {
  let v = cache.get(key);
  if (!v) {
    v = factory();
    cache.set(key, v);
  }
  return v;
}

// Tailored human-proportion geometries (total height ~1.72m)
const _shadowGeo = new THREE.PlaneGeometry(0.76, 0.76);
const _selectRingGeo = new THREE.RingGeometry(0.34, 0.42, 24);
const _legGeo = new THREE.CylinderGeometry(0.068, 0.052, 0.76, 8);
const _shoeGeo = new THREE.BoxGeometry(0.11, 0.07, 0.23);
const _pelvisGeo = new THREE.CylinderGeometry(0.165, 0.16, 0.16, 8);
const _torsoGeo = new THREE.CylinderGeometry(0.195, 0.155, 0.54, 10);
const _shoulderGeo = new THREE.BoxGeometry(0.42, 0.11, 0.20);
const _collarGeo = new THREE.CylinderGeometry(0.072, 0.09, 0.08, 8);
const _neckGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.09, 8);
const _headGeo = new THREE.SphereGeometry(0.125, 12, 10);
const _hairCapGeo = new THREE.SphereGeometry(0.132, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
const _eyeGeo = new THREE.SphereGeometry(0.013, 6, 6);
const _armGeo = new THREE.CylinderGeometry(0.048, 0.040, 0.52, 8);
const _handGeo = new THREE.SphereGeometry(0.042, 8, 6);
const _apronGeo = new THREE.BoxGeometry(0.30, 0.46, 0.04);
const _tieGeo = new THREE.BoxGeometry(0.045, 0.24, 0.025);
const _chefHatGeo = new THREE.CylinderGeometry(0.125, 0.115, 0.18, 12);
const _tabletGeo = new THREE.BoxGeometry(0.20, 0.26, 0.018);

function createStaffFigure(cfg) {
  const grp = new THREE.Group();
  grp.userData.dynamic = true;
  grp.userData.noCollide = true;
  grp.userData.staffId = cfg.id;

  const matCloth = getCached(_clothCache, cfg.jacketColor, () =>
    new THREE.MeshStandardMaterial({ color: cfg.jacketColor, roughness: 0.62, metalness: 0.06 })
  );
  const matPants = getCached(_pantsCache, cfg.pantsColor || 0x1e242e, () =>
    new THREE.MeshStandardMaterial({ color: cfg.pantsColor || 0x1e242e, roughness: 0.72 })
  );
  const matAccent = getCached(_accentCache, cfg.accentColor, () =>
    new THREE.MeshStandardMaterial({ color: cfg.accentColor, roughness: 0.46, metalness: 0.14 })
  );

  // Realistic soft contact shadow (no glowing arcade circle!)
  const contactShadow = new THREE.Mesh(_shadowGeo, matContactAO);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  grp.add(contactShadow);

  // Subtle champagne-gold highlight ring shown ONLY when targeted in First Person
  const selectRing = new THREE.Mesh(_selectRingGeo, _matSelectRing);
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.025;
  selectRing.visible = false;
  grp.add(selectRing);

  // Articulated legs + shoes (pivoted at hip y = 0.80)
  const legL = new THREE.Group(); legL.position.set(-0.095, 0.80, 0);
  const legLMesh = new THREE.Mesh(_legGeo, matPants); legLMesh.position.y = -0.38; legL.add(legLMesh);
  const shoeL = new THREE.Mesh(_shoeGeo, _matShoe); shoeL.position.set(0, -0.76, 0.045); legL.add(shoeL);

  const legR = new THREE.Group(); legR.position.set(0.095, 0.80, 0);
  const legRMesh = new THREE.Mesh(_legGeo, matPants); legRMesh.position.y = -0.38; legR.add(legRMesh);
  const shoeR = new THREE.Mesh(_shoeGeo, _matShoe); shoeR.position.set(0, -0.76, 0.045); legR.add(shoeR);

  grp.add(legL, legR);

  // Upper body group (pivoted at waist y = 0.84 so NPC can politely bow!)
  const upperBody = new THREE.Group();
  upperBody.position.y = 0.84;
  grp.add(upperBody);

  const pelvis = new THREE.Mesh(_pelvisGeo, matPants); pelvis.position.y = 0.02; upperBody.add(pelvis);
  const torso = new THREE.Mesh(_torsoGeo, matCloth); torso.position.y = 0.34; torso.castShadow = true; upperBody.add(torso);
  const shoulders = new THREE.Mesh(_shoulderGeo, matCloth); shoulders.position.y = 0.56; upperBody.add(shoulders);
  const collar = new THREE.Mesh(_collarGeo, _matShirtWhite); collar.position.set(0, 0.61, 0.02); upperBody.add(collar);

  // Role-specific uniform craftsmanship
  if (cfg.uniform === 'butler') {
    const tie = new THREE.Mesh(_tieGeo, matChampagneBronze); tie.position.set(0, 0.48, 0.165); upperBody.add(tie);
  } else if (cfg.uniform === 'house' || cfg.uniform === 'tea') {
    const apron = new THREE.Mesh(_apronGeo, _matShirtWhite); apron.position.set(0, 0.16, 0.165); upperBody.add(apron);
  } else if (cfg.uniform === 'chef') {
    const apron = new THREE.Mesh(_apronGeo, matAccent); apron.position.set(0, 0.14, 0.165); upperBody.add(apron);
  } else if (cfg.uniform === 'security' || cfg.uniform === 'driver') {
    const tie = new THREE.Mesh(_tieGeo, _matShoe); tie.position.set(0, 0.48, 0.165); upperBody.add(tie);
    [-0.17, 0.17].forEach((ex) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.06), matChampagneBronze);
      ep.position.set(ex, 0.625, 0);
      upperBody.add(ep);
    });
  } else if (cfg.uniform === 'garden' || cfg.uniform === 'mep') {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.06, 10), _matShoe);
    belt.position.y = 0.08;
    upperBody.add(belt);
  }

  // Articulated arms (pivoted at shoulders y = 0.56)
  const armL = new THREE.Group(); armL.position.set(-0.23, 0.56, 0); armL.userData.dynamic = true;
  const armLMesh = new THREE.Mesh(_armGeo, matCloth); armLMesh.position.y = -0.25; armL.add(armLMesh);
  const handL = new THREE.Mesh(_handGeo, _matSkin); handL.position.y = -0.52; armL.add(handL);

  const armR = new THREE.Group(); armR.position.set(0.23, 0.56, 0); armR.userData.dynamic = true;
  const armRMesh = new THREE.Mesh(_armGeo, matCloth); armRMesh.position.y = -0.25; armR.add(armRMesh);
  const handR = new THREE.Mesh(_handGeo, _matSkin); handR.position.y = -0.52; armR.add(handR);

  // Butler holds an estate management tablet in left hand
  if (cfg.uniform === 'butler') {
    const tab = new THREE.Mesh(_tabletGeo, _matTablet);
    tab.position.set(0.04, -0.46, 0.14);
    tab.rotation.x = -0.8;
    armL.add(tab);
  }
  upperBody.add(armL, armR);

  // Head group (pivoted at neck so NPC can look naturally toward owner!)
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.66;
  headGroup.userData.dynamic = true;
  upperBody.add(headGroup);

  const neck = new THREE.Mesh(_neckGeo, _matSkin); neck.position.y = 0.03; headGroup.add(neck);
  const head = new THREE.Mesh(_headGeo, _matSkin); head.position.y = 0.16; head.castShadow = true; headGroup.add(head);
  const hair = new THREE.Mesh(_hairCapGeo, cfg.grayHair ? _matHairGray : _matHairDark);
  hair.position.set(0, 0.175, -0.01);
  headGroup.add(hair);

  // Subtle realistic eyes so facing direction reads immediately up close
  [-0.042, 0.042].forEach((ex) => {
    const eye = new THREE.Mesh(_eyeGeo, _matHairDark);
    eye.position.set(ex, 0.17, 0.115);
    headGroup.add(eye);
  });

  if (cfg.uniform === 'chef') {
    const toque = new THREE.Mesh(_chefHatGeo, matPorcelain);
    toque.position.set(0, 0.34, -0.01);
    headGroup.add(toque);
  }

  // Merge each rigid articulated limb/head/torso into 1 single vertex-colored mesh (18+ meshes -> 6 per NPC!)
  mergeColoredSubgroup(legL, { castShadow: false });
  mergeColoredSubgroup(legR, { castShadow: false });
  mergeColoredSubgroup(armL, { castShadow: false });
  mergeColoredSubgroup(armR, { castShadow: false });
  mergeColoredSubgroup(headGroup, { castShadow: true });
  mergeColoredSubgroup(upperBody, { castShadow: true });

  const baseLocalY = cfg.floorKey === 'all' ? 0.08 : 0.45;
  grp.position.set(cfg.waypoints[0][0], baseLocalY, cfg.waypoints[0][1]);
  if (cfg.floorKey === 'all') scene.add(grp);
  else floorGroups[cfg.floorKey].add(grp);

  // Floating subtle nametag + live speech bubble DOM element
  let badge = null;
  let speechEl = null;
  let nameEl = null;
  let statusDotEl = null;
  if (staffLabelsLayer) {
    badge = document.createElement('div');
    badge.className = 'staff-pin';
    badge.style.display = 'none';
    badge.style.transition = 'opacity 0.18s ease';
    badge.innerHTML = `
      <div class="staff-speech hidden mb-1 px-2 py-0.5 rounded-lg bg-black/80 border border-amber-300/40 text-amber-100 text-[10.5px] whitespace-nowrap shadow-lg"></div>
      <div class="inline-flex items-center gap-1.5">
        <span class="staff-dot inline-block w-1.5 h-1.5 rounded-full"></span>
        <span class="staff-name"></span>
      </div>`;
    speechEl = badge.querySelector('.staff-speech');
    nameEl = badge.querySelector('.staff-name');
    statusDotEl = badge.querySelector('.staff-dot');
    nameEl.textContent = `${cfg.title}·${cfg.name}`;
    statusDotEl.style.background = DEPT_META[cfg.dept].color;
    staffLabelsLayer.appendChild(badge);
  }

  staffEntities.push({
    ...cfg,
    homeFloor: cfg.floorKey,
    grp,
    upperBody,
    headGroup,
    legL,
    legR,
    armL,
    armR,
    selectRing,
    baseLocalY,
    badge,
    speechEl,
    nameEl,
    statusDotEl,
    badgeVisible: false,
    status: 'patrol',
    taskLabel: cfg.defaultTask,
    segIdx: 0,
    segT: Math.random() * 0.4,
    pauseTimer: 0,
    phase: Math.random() * Math.PI * 2,
    targetPos: null,       // { x, z, onArriveLabel }
    leadDest: null,        // { floorKey, x, z, label }
    bowAmount: 0,
    speechText: '',
    speechTimer: 0,
    greetCooldown: 0,
    isNearPlayer: false,
    isTargeted: false,
    lastRoomLabel: '',
  });
}

// 18-Person Estate Operations Team (calibrated walkable waypoints across all floors!)
export const STAFF_ROSTER = [
  // 1. Management (2)
  {
    id: 'butler_head', name: '陈伯', title: '总管家', dept: 'mgmt', uniform: 'butler', grayHair: true,
    jacketColor: 0x222832, pantsColor: 0x1a1f28, accentColor: 0xd8b57c,
    floorKey: '1F', speed: 1.42, defaultTask: '全园礼宾巡视',
    dorm: { floorKey: '1F', x: -16.2, z: -9.0 },
    greeting: '您好，全园运行正常，随时听候您的差遣。',
    waypoints: [[0.4, 7.2], [0.4, 1.4], [6.4, 1.4], [6.4, -4.8], [0.4, -3.2]],
  },
  {
    id: 'butler_deputy', name: '林秘书', title: '副管家', dept: 'mgmt', uniform: 'butler',
    jacketColor: 0x2f3744, pantsColor: 0x1f242e, accentColor: 0xd8b57c,
    floorKey: 'B2', speed: 1.38, defaultTask: '地下馆与酒窖巡检',
    dorm: { floorKey: 'B1', x: -40.0, z: -34.0 },
    greeting: 'B2 泳池恒温 28℃、酒窖湿度 65%，一切就绪。',
    waypoints: [[0, -10], [6, 2], [-10, 2], [-10, -10], [0, -15]],
  },

  // 2. Housekeeping & Nannies (6)
  {
    id: 'maid_1', name: '周阿姨', title: '1F保姆', dept: 'house', uniform: 'house',
    jacketColor: 0x9b646b, pantsColor: 0x3b3538, accentColor: 0xfca5a5,
    floorKey: '1F', speed: 1.28, defaultTask: '1F长辈套房与门厅照护',
    dorm: { floorKey: '1F', x: -16.2, z: -9.0 },
    greeting: '您好，长辈套房刚通风整理完毕。',
    waypoints: [[-14.6, -7.8], [-14.6, 1.2], [-9.4, 1.2], [-9.4, 5.2], [-14.6, 1.2]],
  },
  {
    id: 'maid_2', name: '李阿姨', title: '1F保姆', dept: 'house', uniform: 'house',
    jacketColor: 0x9b646b, pantsColor: 0x3b3538, accentColor: 0xfca5a5,
    floorKey: '1F', speed: 1.32, defaultTask: '餐厨与洗衣布草整理',
    dorm: { floorKey: '1F', x: -16.2, z: -5.2 },
    greeting: '您好，布草已熨烫归位，需要整理哪间房吗？',
    waypoints: [[-14.6, -5.8], [-14.6, -1.8], [-7.2, -1.8], [-2.5, -5.2], [-14.6, -1.8]],
  },
  {
    id: 'maid_high_1', name: '苏姐', title: '4F值班保姆', dept: 'house', uniform: 'house',
    jacketColor: 0x8a5870, pantsColor: 0x332d35, accentColor: 0xf9a8d4,
    floorKey: '4F', speed: 1.25, defaultTask: '4F康养与空中微院养护',
    dorm: { floorKey: '4F', x: -16.2, z: -8.8 },
    greeting: '4F 瑜伽馆和空中微院已备好香薰与毛巾。',
    waypoints: [[-14.2, -7.4], [-9.8, -6.2], [2.4, -5.6], [11.6, -5.6], [4.6, 3.6], [-4.5, 4.5]],
  },
  {
    id: 'maid_high_2', name: '吴姐', title: '5F值班保姆', dept: 'house', uniform: 'house',
    jacketColor: 0x8a5870, pantsColor: 0x332d35, accentColor: 0xf9a8d4,
    floorKey: '5F', speed: 1.25, defaultTask: '5F主卧区与衣帽间整备',
    dorm: { floorKey: '5F', x: -15.2, z: -6.8 },
    greeting: '主卧与衣帽间已按您的习惯整备妥当。',
    waypoints: [[-12.8, -3.5], [-2.0, -3.5], [4.2, -3.5], [4.2, 2.2], [-5.2, 1.8]],
  },
  {
    id: 'cleaner_1', name: '赵师傅', title: '深度保洁', dept: 'house', uniform: 'house',
    jacketColor: 0x6c5973, pantsColor: 0x2b2833, accentColor: 0xf472b6,
    floorKey: '2F', speed: 1.30, defaultTask: '2F卧室层与钢琴厅保洁',
    dorm: { floorKey: 'B1', x: -40.0, z: -29.8 },
    greeting: '2F 五间套房和钢琴厅已深度除尘完毕。',
    waypoints: [[-9.6, -6.8], [-9.6, 6.2], [0.0, 5.2], [9.2, 5.8], [9.2, -6.4], [0.0, -4.8]],
  },
  {
    id: 'cleaner_2', name: '郑师傅', title: '深度保洁', dept: 'house', uniform: 'house',
    jacketColor: 0x6c5973, pantsColor: 0x2b2833, accentColor: 0xf472b6,
    floorKey: '3F', speed: 1.30, defaultTask: '3F艺廊与书阁保洁',
    dorm: { floorKey: 'B1', x: -40.0, z: -25.6 },
    greeting: '3F 艺术展柜与藏书阁已维持恒湿清洁。',
    waypoints: [[-9.8, -3.2], [2.4, -3.2], [8.5, 2.2], [11.6, 2.2], [2.4, -3.2]],
  },

  // 3. Culinary (2)
  {
    id: 'chef_head', name: '马师傅', title: '行政主厨', dept: 'culinary', uniform: 'chef',
    jacketColor: 0xf1f3f5, pantsColor: 0x262a30, accentColor: 0xfb923c,
    floorKey: '1F', speed: 1.20, defaultTask: '中西双厨备餐研发',
    dorm: { floorKey: 'B1', x: -40.0, z: -21.4 },
    greeting: '您好！今晚想在 1F 宴会厅为您准备正式家宴吗？',
    waypoints: [[-8.6, -9.2], [-8.6, -6.2], [-5.2, -6.2], [-8.6, -8.5]],
  },
  {
    id: 'tea_master', name: '沈姑娘', title: '茶艺帮厨', dept: 'culinary', uniform: 'tea',
    jacketColor: 0xd8cfc2, pantsColor: 0x3b352e, accentColor: 0xfdba74,
    floorKey: '1F', speed: 1.22, defaultTask: '禅意茶室与早餐厅水吧',
    dorm: { floorKey: '1F', x: -16.2, z: -5.2 },
    greeting: '新焙的明前龙井与手冲咖啡随时可为您奉上。',
    waypoints: [[14.8, -7.2], [14.8, -2.8], [7.8, -3.6], [14.8, -2.8]],
  },

  // 4. Chauffeurs / Garage (2)
  {
    id: 'driver_1', name: '王师傅', title: '主车司机', dept: 'driver', uniform: 'driver',
    jacketColor: 0x1b2d47, pantsColor: 0x141d2b, accentColor: 0x38bdf8,
    floorKey: 'B1', speed: 1.60, defaultTask: '旗舰座驾候命与超充调度',
    dorm: { floorKey: 'B1', x: -40.0, z: -34.0 },
    greeting: '您好，座驾满电待命，需要现在开到正门环岛吗？',
    waypoints: [[-18, 12], [-2, 12], [14, 12], [14, -26], [-18, -26]],
  },
  {
    id: 'driver_2', name: '刘师傅', title: '维保司机', dept: 'driver', uniform: 'driver',
    jacketColor: 0x1b2d47, pantsColor: 0x141d2b, accentColor: 0x38bdf8,
    floorKey: 'B1', speed: 1.55, defaultTask: '68车位精洗与车队养护',
    dorm: { floorKey: 'B1', x: -40.0, z: -29.8 },
    greeting: '地库 68 车位与旋转展台三台收藏车均状态完好。',
    waypoints: [[-30, -20], [-30, 24], [-8, 26], [24, 26], [24, -26]],
  },

  // 5. 24H Security (3)
  {
    id: 'sec_captain', name: '雷队长', title: '安保队长', dept: 'security', uniform: 'security',
    jacketColor: 0x202b38, pantsColor: 0x161c24, accentColor: 0x22d3ee,
    floorKey: 'B1', speed: 1.45, defaultTask: 'B1安保中控与全域统筹',
    dorm: { floorKey: 'B1', x: -32.2, z: -31.0 },
    greeting: '周界红外与 B1 中控一切正常，全园安全等级稳定。',
    waypoints: [[-32.2, -30.5], [-24, -24], [-10, 12], [6, 12], [-10, -24]],
  },
  {
    id: 'sec_1', name: '高强', title: '礼宾安保', dept: 'security', uniform: 'security',
    jacketColor: 0x283444, pantsColor: 0x181e28, accentColor: 0x22d3ee,
    floorKey: 'all', speed: 1.52, defaultTask: '南大门礼仪前庭值守',
    dorm: { floorKey: 'B1', x: -40.0, z: -25.6 },
    greeting: '您好！南大门人车分流有序，欢迎回家。',
    waypoints: [[-10, 42], [11, 42], [11, 29], [-10, 29]],
  },
  {
    id: 'sec_2', name: '陈锐', title: '周界安保', dept: 'security', uniform: 'security',
    jacketColor: 0x283444, pantsColor: 0x181e28, accentColor: 0x22d3ee,
    floorKey: 'all', speed: 1.95, defaultTask: '360m环院步道巡逻',
    dorm: { floorKey: 'B1', x: -40.0, z: -21.4 },
    greeting: '环院 360 米周界巡检完毕，绿篱隐私屏障无异常。',
    waypoints: [[-44.5, 36], [-44.5, -44.5], [44.5, -44.5], [44.5, 36]],
  },

  // 6. Landscaping & MEP (3)
  {
    id: 'garden_1', name: '孙师傅', title: '中式园艺师', dept: 'garden', uniform: 'garden',
    jacketColor: 0x25523b, pantsColor: 0x2a2f2b, accentColor: 0x4ade80,
    floorKey: 'all', speed: 1.32, defaultTask: '北园竹林九曲池养护',
    dorm: { floorKey: 'B1', x: -40.0, z: -25.6 },
    greeting: '北园翠竹刚修剪完，池里锦鲤今天格外活跃。',
    waypoints: [[-26, -24], [-12, -21], [2, -19], [16, -22], [20.5, -17.5]],
  },
  {
    id: 'garden_2', name: '钱师傅', title: '草坪园艺师', dept: 'garden', uniform: 'garden',
    jacketColor: 0x25523b, pantsColor: 0x2a2f2b, accentColor: 0x4ade80,
    floorKey: 'all', speed: 1.36, defaultTask: '东侧泳池草坪与微气候',
    dorm: { floorKey: 'B1', x: -40.0, z: -21.4 },
    greeting: '东侧无边泳池循环清澈，草坪已完成清晨养护。',
    waypoints: [[23, -10], [39, -2], [38, 20], [26, 20], [23, 2]],
  },
  {
    id: 'mep_eng', name: '黄工', title: '机电工程师', dept: 'garden', uniform: 'mep',
    jacketColor: 0x3b4856, pantsColor: 0x222730, accentColor: 0xfacc15,
    floorKey: 'B2', speed: 1.45, defaultTask: '泳池水处理与全屋暖通',
    dorm: { floorKey: 'B1', x: -32.2, z: -31.0 },
    greeting: '全屋新风、地源热泵及屋顶光伏均在最佳能效区间。',
    waypoints: [[15, -10], [15, 10], [2, 8], [-15, 8], [-15, -10], [6, -10]],
  },
];

STAFF_ROSTER.forEach((s) => createStaffFigure(s));

// =========================================================================
// COORDINATE HELPERS & REAL-TIME ROOM NAME RESOLVER
// =========================================================================
export function getStaffWorldPos(st, out = new THREE.Vector3()) {
  const lx = st.grp.position.x;
  const lz = st.grp.position.z;
  if (st.floorKey === 'all') {
    return out.set(lx, st.grp.position.y, lz);
  }
  const by = floorBaseY[st.floorKey] || 0;
  const isUg = st.floorKey === 'B1' || st.floorKey === 'B2';
  return out.set(lx, by + st.grp.position.y, isUg ? lz : lz - 1.5);
}

export function worldToFloorLocal(floorKey, wx, wz) {
  if (floorKey === 'all' || floorKey === 'B1' || floorKey === 'B2') {
    return { x: wx, z: wz };
  }
  return { x: wx, z: wz + 1.5 };
}

export function detectFloorKeyFromFeetY(wx, feetY, wz) {
  if (feetY < -5.8) return 'B2';
  if (feetY < -1.5) return 'B1';
  if (feetY < 2.6) {
    const inside = Math.abs(wx) < 20.0 && wz > -14.2 && wz < 11.2;
    return inside ? '1F' : 'all';
  }
  if (feetY < 6.7) return '2F';
  if (feetY < 10.5) return '3F';
  if (feetY < 14.3) return '4F';
  if (feetY < 18.0) return '5F';
  return 'roof';
}

export function resolveRoomLabel(floorKey, lx, lz) {
  if (floorKey === 'all') {
    if (lz > 34) return '南大门礼仪区';
    if (lz > 12 && lx < 16 && lx > -18) return '正门落客水院';
    if (lx > 19 && lz > -16 && lz < 18) return '东侧无边泳池';
    if (lx > 19 && lz >= 18) return '东南篝火草坪';
    if (lz < -15 && lx < -10) return '西北竹林曲径';
    if (lz < -15) return '北园九曲池亭';
    if (Math.abs(lx) > 41 || Math.abs(lz) > 41) return '360m环院步道';
    return '庄园庭院';
  }
  if (floorKey === 'B1') {
    if (lx >= -8 && lx <= 12 && lz >= -6 && lz <= 10) return 'VIP电梯落客厅';
    if (lx < -36 && lz < -11) return '员工宿舍微区';
    if (lx < -28 && lz < -28) return '安保中控室';
    if (Math.hypot(lx + 14, lz - 5) < 8) return '旋转超跑展台';
    return '68车位地库环道';
  }
  if (floorKey === 'B2') {
    if (lx > 18) return '50m室内恒温泳池';
    if (lx < -18 && lz < 14) return '室内篮球场馆';
    if (lx < -18 && lz >= 14) return '健身与高尔夫馆';
    if (lz > 14 && lx <= 4) return '24座杜比影院';
    if (lz > 14 && lx > 4) return 'KTV Livehouse';
    if (lz < -12) return '私人酒窖品鉴区';
    return 'B2中央电梯厅';
  }
  if (floorKey === 'roof') {
    if (lx > 3) return '屋顶星空廊架露台';
    if (lx < -6) return '高空生态花园';
    return '屋顶采光中庭';
  }
  if (floorKey === '1F') {
    if (lx > 4 && lz > 0 && lz < 10 && lx < 14.5) return '下沉圆形客厅';
    if (lx >= 14.6 && lz >= 4.8) return '会客书房';
    if (lx >= 12.8 && lz <= -6.2) return '禅意茶室';
    if (lx >= 13 && lz > -6 && lz < 4) return '阳光早餐厅';
    if (lx > 1 && lx < 11 && lz < -4.5) return '正式宴会厅';
    if (lx < -6 && lx > -11.5 && lz < -7) return '中式厨房';
    if (lx < -6 && lx > -12 && lz <= -2) return '开放西厨中岛';
    if (lx < -10.4 && lz > 3.2) return '长辈花园套房';
    if (lx < -14 && lz < -0.5) return '家政服务区';
    return '礼宾玄关中庭';
  }
  if (floorKey === '2F') {
    if (Math.hypot(lx - 4.2, lz + 8.2) < 3.4) return '圆形玻璃钢琴厅';
    if (Math.hypot(lx - 3.4, lz - 8.2) < 3.6) return '弧形亲子绘本角';
    if (lx > 10.4 && lz > 3.2) return '卧室1(次主卧)';
    if (lx > 10.8 && lz < -3.8) return '卧室2(儿童套房)';
    if (lx < -11 && lz < -4.2) return '卧室3(西北套房)';
    if (lx < -11 && lz > 4.2) return '卧室4(西南套房)';
    if (lx < -11) return '卧室5(园林套房)';
    return '2F椭圆光廊';
  }
  if (floorKey === '3F') {
    if (lx > 4 && lx < 15 && lz > -3 && lz < 6) return '45°艺术长廊';
    if (lx > 12.4 && lz > 5.4) return '10人沙龙董事厅';
    if (lx > -2 && lx < 6 && lz < -5.8) return '静谧藏书阁';
    if (lx < -11 && lz > 3.6) return '贵宾套房6';
    if (lx < -4.8 && lz > 6.2) return '威士忌雪茄吧';
    if (lx < -12 && lz < -5) return '声学录音舱';
    return '3F中庭展廊';
  }
  if (floorKey === '4F') {
    if (Math.abs(lx - 9.0) < 3.2 && Math.abs(lz) < 3.2) return '东侧空中微院';
    if (Math.abs(lx + 8.6) < 3.0 && Math.abs(lz + 1) < 3.0) return '西侧空中微院';
    if (lx > 12.8 && lz < -5.2) return '全景瑜伽馆';
    if (lx > 12.8 && lz > 2) return '高空红酒吧';
    if (lx < -11.4 && lz > 3.8) return '贵宾套房7';
    return '4F康养中庭';
  }
  if (floorKey === '5F') {
    if (Math.abs(lx) > 16.2 || Math.abs(lz) > 9.8) return '270°空中露台';
    if (lx > 6.6 && lz > -2.2 && lz < 6.0) return '全景主人卧室';
    if (lx > 6.4 && lz <= -2.2) return '云端主卫SPA';
    if (lx > -4.8 && lx < 6.4 && lz < -4.4) return '男女独立衣帽间';
    if (lx < -12.4 && lz > 2.8) return '男主人书房';
    if (lx < -7.0 && lz > 2.8) return '女主人画室';
    return '5F私密起居厅';
  }
  return floorKey;
}

// =========================================================================
// STAFF STATE CONTROL & CROSS-FLOOR TRANSFER API
// =========================================================================
export function moveStaffToFloor(st, newFloorKey, lx, lz) {
  if (st.floorKey !== newFloorKey) {
    if (st.grp.parent) st.grp.parent.remove(st.grp);
    st.floorKey = newFloorKey;
    st.baseLocalY = newFloorKey === 'all' ? 0.08 : 0.45;
    if (newFloorKey === 'all') scene.add(st.grp);
    else floorGroups[newFloorKey].add(st.grp);
  }
  st.grp.position.set(lx, st.baseLocalY, lz);
}

export function sayStaffLine(st, text, duration = 4.2) {
  st.speechText = text;
  st.speechTimer = duration;
  if (st.speechEl) {
    st.speechEl.textContent = text;
    st.speechEl.classList.remove('hidden');
  }
}

export function setStaffStatus(staffId, status, taskLabel = null) {
  const st = staffEntities.find((s) => s.id === staffId);
  if (!st) return null;

  if (status === 'resting') {
    st.status = 'resting';
    st.taskLabel = taskLabel || '宿舍休整中';
    st.leadDest = null;
    const d = st.dorm || { floorKey: st.homeFloor, x: st.waypoints[0][0], z: st.waypoints[0][1] };
    if (st.floorKey !== d.floorKey) {
      moveStaffToFloor(st, d.floorKey, d.x, d.z);
      st.targetPos = null;
    } else {
      st.targetPos = { x: d.x, z: d.z, onArriveLabel: st.taskLabel };
    }
    sayStaffLine(st, '好的，我先回休息区待命。', 3.2);
  } else if (status === 'standby') {
    st.status = 'standby';
    st.taskLabel = taskLabel || '原地待命';
    st.targetPos = null;
    st.leadDest = null;
    sayStaffLine(st, '明白，我在此处原地待命。', 3.0);
  } else if (status === 'patrol') {
    st.status = 'patrol';
    st.taskLabel = taskLabel || st.defaultTask;
    st.targetPos = null;
    st.leadDest = null;
    if (st.floorKey !== st.homeFloor) {
      moveStaffToFloor(st, st.homeFloor, st.waypoints[0][0], st.waypoints[0][1]);
    }
    sayStaffLine(st, '明白，已恢复日常岗位巡视。', 3.0);
  } else if (status === 'following') {
    st.status = 'following';
    st.taskLabel = taskLabel || '陪同主人巡视';
    st.targetPos = null;
    st.leadDest = null;
    sayStaffLine(st, '好的，我紧随您左右陪同巡视。', 3.4);
  }
  notifyStaffChange();
  return st;
}

export function toggleStaffFollow(staffId) {
  const st = staffEntities.find((s) => s.id === staffId);
  if (!st) return null;
  if (st.status === 'following') {
    return setStaffStatus(staffId, 'patrol');
  }
  return setStaffStatus(staffId, 'following');
}

export function assignStaffToDestination(staffId, dest, customTask = null) {
  const st = staffEntities.find((s) => s.id === staffId);
  if (!st || !dest) return null;
  st.status = 'assigned';
  st.leadDest = null;
  st.taskLabel = customTask || `前往${dest.label}`;
  if (st.floorKey !== dest.floorKey) {
    // Transfer via elevator/stairs neatly near destination or stairwell entry
    const startX = dest.floorKey === 'all' ? dest.x : (dest.floorKey === 'B1' || dest.floorKey === 'B2' ? -3.0 : -3.2);
    const startZ = dest.floorKey === 'all' ? dest.z : (dest.floorKey === 'B1' || dest.floorKey === 'B2' ? 0.5 : -0.4);
    moveStaffToFloor(st, dest.floorKey, startX, startZ);
  }
  st.targetPos = {
    x: dest.x,
    z: dest.z,
    onArriveLabel: customTask || `${dest.label}值守`,
  };
  sayStaffLine(st, `好的，我立刻前往${dest.label}。`, 3.6);
  notifyStaffChange();
  return st;
}

export function startStaffLead(staffId, dest) {
  const st = staffEntities.find((s) => s.id === staffId);
  if (!st || !dest) return null;
  st.status = 'leading';
  st.taskLabel = `带路前往${dest.label}`;
  st.leadDest = dest;
  if (st.floorKey !== dest.floorKey) {
    const landing = dest.floorKey === 'all' ? { x: 0, z: 13.5 } : { x: 0.4, z: 3.4 };
    moveStaffToFloor(st, dest.floorKey, landing.x, landing.z);
  }
  st.targetPos = { x: dest.x, z: dest.z, onArriveLabel: `已到达${dest.label}` };
  sayStaffLine(st, `请随我来，前方为您带路去${dest.label}。`, 4.2);
  notifyStaffChange();
  return st;
}

export function summonStaffToPlayer(staffId) {
  const st = staffEntities.find((s) => s.id === staffId);
  if (!st) return null;
  const pFloor = fpState.active
    ? detectFloorKeyFromFeetY(fpState.pos.x, fpState.feetY, fpState.pos.z)
    : (state.activeFloor === 'all' ? '1F' : state.activeFloor);

  const localP = fpState.active
    ? worldToFloorLocal(pFloor, fpState.pos.x, fpState.pos.z)
    : { x: 0.6, z: 3.8 };

  const sinY = Math.sin(fpState.yaw);
  const cosY = Math.cos(fpState.yaw);
  const goalX = localP.x - sinY * 2.1;
  const goalZ = localP.z - cosY * 2.1;

  if (st.floorKey !== pFloor) {
    // Appear politely 3.6m away on the player's floor & walk over!
    moveStaffToFloor(st, pFloor, goalX - sinY * 1.4, goalZ - cosY * 1.4);
  }
  st.status = 'assigned';
  st.leadDest = null;
  st.taskLabel = '响应传唤前来候命';
  st.targetPos = { x: goalX, z: goalZ, onArriveLabel: '在主人身旁候命' };
  sayStaffLine(st, '您好，我已赶到，请吩咐。', 4.0);
  notifyStaffChange();
  return st;
}

/**
 * Global Estate Operations Presets:
 * - 'daily': Balanced estate operation across all 8 levels + courtyard
 * - 'banquet': Grand Welcome & Gala Banquet (1F foyer reception, gala candelabra table, valet car at front roundabout!)
 * - 'quiet': Privacy mode (indoor staff withdraw to service wing & dorms, perimeter & control room stay on duty)
 */
export function applyEstateMode(mode, { setLighting } = {}) {
  state.estateMode = mode;

  if (mode === 'daily') {
    state.banquetReady = false;
    setBanquetGalaReady(false);
    state.carMode = 'cruise';
    staffEntities.forEach((st) => {
      st.status = 'patrol';
      st.taskLabel = st.defaultTask;
      st.targetPos = null;
      st.leadDest = null;
      if (st.floorKey !== st.homeFloor) {
        moveStaffToFloor(st, st.homeFloor, st.waypoints[0][0], st.waypoints[0][1]);
      }
    });
  } else if (mode === 'banquet') {
    state.banquetReady = true;
    setBanquetGalaReady(true);
    state.carMode = 'valet_front';
    if (setLighting && state.lighting === 'day') {
      setLighting('dusk');
    }
    assignStaffToDestination('butler_head', { floorKey: '1F', x: 0.4, z: 8.6, label: '1F玄关' }, '1F门厅总迎宾');
    assignStaffToDestination('maid_1', { floorKey: '1F', x: -1.4, z: 7.4, label: '1F玄关' }, '1F礼宾奉茶迎候');
    assignStaffToDestination('maid_2', { floorKey: '1F', x: 2.2, z: 7.4, label: '1F玄关' }, '1F迎宾引座');
    assignStaffToDestination('chef_head', { floorKey: '1F', x: 5.4, z: -5.4, label: '1F宴会厅' }, '主持1F正式家宴');
    assignStaffToDestination('tea_master', { floorKey: '1F', x: 8.2, z: -6.8, label: '1F宴会厅' }, '宴会侍酒茶艺');
    assignStaffToDestination('driver_1', { floorKey: 'all', x: 4.8, z: 21.8, label: '正门落客水院' }, '正门环岛备车迎宾');
    assignStaffToDestination('sec_1', { floorKey: 'all', x: 4.6, z: 14.2, label: '正门台阶' }, '一级礼宾安防迎候');
  } else if (mode === 'quiet') {
    state.banquetReady = false;
    setBanquetGalaReady(false);
    state.carMode = 'garage_parked';
    staffEntities.forEach((st) => {
      if (st.dept === 'security') {
        st.status = 'patrol';
        st.taskLabel = '静默外围警戒';
        st.targetPos = null;
        if (st.floorKey !== st.homeFloor) {
          moveStaffToFloor(st, st.homeFloor, st.waypoints[0][0], st.waypoints[0][1]);
        }
      } else {
        setStaffStatus(st.id, 'resting', '免扰模式·后台休整');
      }
    });
  }
  _estateModeListeners.forEach((cb) => {
    try { cb(mode); } catch {}
  });
  notifyStaffChange();
}

export function getStaffSummary() {
  let active = 0;
  let assigned = 0;
  let resting = 0;
  for (let i = 0; i < staffEntities.length; i++) {
    const s = staffEntities[i].status;
    if (s === 'patrol') active++;
    else if (s === 'following' || s === 'assigned' || s === 'leading') assigned++;
    else resting++;
  }
  return { total: staffEntities.length, active, assigned, resting };
}

// =========================================================================
// PER-FRAME REALISTIC ANIMATION, PROXIMITY GREETING & SOFT COLLISION
// =========================================================================
const _tmpWorld = new THREE.Vector3();
const _tmpProj = new THREE.Vector3();

function hideBadge(st) {
  if (st.badgeVisible && st.badge) {
    st.badge.style.display = 'none';
    st.badgeVisible = false;
  }
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

export function updateStaff(dt, t) {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 720;
  const active = state.activeFloor;
  const maxDistSq = (fpState.active ? 26 : (active === 'all' ? 95 : 68)) ** 2;
  const showBadges = state.showStaff && (state.showLabels || fpState.active) && !planState.active;

  const playerFloor = fpState.active
    ? detectFloorKeyFromFeetY(fpState.pos.x, fpState.feetY, fpState.pos.z)
    : active;

  for (let i = 0; i < staffEntities.length; i++) {
    const st = staffEntities[i];
    const isSub = st.floorKey === 'B1' || st.floorKey === 'B2';

    let grpVisible = false;
    if (state.showStaff) {
      if (fpState.active) {
        grpVisible = st.floorKey === 'all'
          ? (playerFloor === 'all' || playerFloor === '1F' || playerFloor === '2F' || playerFloor === '5F' || playerFloor === 'roof')
          : Boolean(floorGroups[st.floorKey] && floorGroups[st.floorKey].visible);
      } else {
        const floorMatch = active === 'all'
          ? (!isSub || undergroundRoot.visible)
          : st.floorKey === active;
        const hlodOk =
          st.floorKey === 'all' ||
          st.floorKey === 'roof' ||
          !interiorGroups[st.floorKey] ||
          interiorGroups[st.floorKey].visible;
        grpVisible = floorMatch && hlodOk;
      }
    }
    st.grp.visible = grpVisible;
    st.selectRing.visible = fpState.active && st.isTargeted && grpVisible;

    // Update speech bubble timer
    if (st.speechTimer > 0) {
      st.speechTimer -= dt;
      if (st.speechTimer <= 0 && st.speechEl) {
        st.speechEl.classList.add('hidden');
        st.speechText = '';
      }
    }
    if (st.greetCooldown > 0) st.greetCooldown -= dt;

    // Cross-floor follow transfer even if momentarily on previous floor
    if (fpState.active && st.status === 'following' && st.floorKey !== playerFloor) {
      const lp = worldToFloorLocal(playerFloor, fpState.pos.x, fpState.pos.z);
      const offA = st.phase;
      moveStaffToFloor(st, playerFloor, lp.x + Math.cos(offA) * 2.1, lp.z + Math.sin(offA) * 2.1);
      sayStaffLine(st, '已随您来到当前楼层。', 2.8);
      notifyStaffChange();
    }

    if (!grpVisible) {
      st.isNearPlayer = false;
      hideBadge(st);
      continue;
    }

    // World position & distance to First-Person player
    getStaffWorldPos(st, _tmpWorld);
    const sameFloorAsFp = fpState.active && st.floorKey === playerFloor;
    const toPlayerDx = fpState.pos.x - _tmpWorld.x;
    const toPlayerDz = fpState.pos.z - _tmpWorld.z;
    const distToPlayer = Math.hypot(toPlayerDx, toPlayerDz);
    st.isNearPlayer = sameFloorAsFp && distToPlayer < 3.4;

    // Soft physical separation so player never walks straight through an NPC
    if (sameFloorAsFp && distToPlayer < 0.64 && distToPlayer > 0.001) {
      const push = (0.64 - distToPlayer) * 0.55;
      fpState.pos.x += (toPlayerDx / distToPlayer) * push;
      fpState.pos.z += (toPlayerDz / distToPlayer) * push;
    }

    // Determine movement vector based on state machine
    let moveDx = 0;
    let moveDz = 0;
    let isMoving = false;
    let wantBow = false;

    if (st.status === 'following' && sameFloorAsFp) {
      const lp = worldToFloorLocal(st.floorKey, fpState.pos.x, fpState.pos.z);
      const dx = lp.x - st.grp.position.x;
      const dz = lp.z - st.grp.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 2.15) {
        const step = Math.min(d - 1.85, Math.max(st.speed * 1.45, 2.35) * dt);
        moveDx = (dx / d) * step;
        moveDz = (dz / d) * step;
        isMoving = true;
      } else {
        // Politely face the owner while waiting
        const faceAng = Math.atan2(dx, dz);
        st.grp.rotation.y = lerpAngle(st.grp.rotation.y, faceAng, 6 * dt);
      }
    } else if (st.status === 'leading' && st.targetPos) {
      const dx = st.targetPos.x - st.grp.position.x;
      const dz = st.targetPos.z - st.grp.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.55) {
        st.status = 'standby';
        st.taskLabel = st.targetPos.onArriveLabel || '已引路到达';
        st.targetPos = null;
        sayStaffLine(st, `${st.leadDest ? st.leadDest.label : '目的地'}已到，请您检阅。`, 4.5);
        st.leadDest = null;
        notifyStaffChange();
      } else if (sameFloorAsFp && distToPlayer > 6.0) {
        // Pause and turn back politely to wait for the owner
        const faceAng = Math.atan2(toPlayerDx, toPlayerDz);
        st.grp.rotation.y = lerpAngle(st.grp.rotation.y, faceAng, 5 * dt);
      } else {
        const step = Math.min(d, st.speed * 1.35 * dt);
        moveDx = (dx / d) * step;
        moveDz = (dz / d) * step;
        isMoving = true;
      }
    } else if ((st.status === 'assigned' || st.status === 'resting') && st.targetPos) {
      const dx = st.targetPos.x - st.grp.position.x;
      const dz = st.targetPos.z - st.grp.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.32) {
        const step = Math.min(d, st.speed * 1.25 * dt);
        moveDx = (dx / d) * step;
        moveDz = (dz / d) * step;
        isMoving = true;
      } else {
        if (st.targetPos.onArriveLabel) st.taskLabel = st.targetPos.onArriveLabel;
        st.targetPos = null;
      }
    } else if (st.status === 'standby' || st.status === 'resting' || st.status === 'assigned') {
      // Stationary on post — face player if nearby
      if (st.isNearPlayer) {
        const faceAng = Math.atan2(toPlayerDx, toPlayerDz);
        st.grp.rotation.y = lerpAngle(st.grp.rotation.y, faceAng, 6 * dt);
        wantBow = distToPlayer < 2.6;
      }
    } else {
      // Default 'patrol' mode: pause & politely greet if player approaches in FP!
      if (st.isNearPlayer) {
        const faceAng = Math.atan2(toPlayerDx, toPlayerDz);
        st.grp.rotation.y = lerpAngle(st.grp.rotation.y, faceAng, 6.5 * dt);
        wantBow = distToPlayer < 2.7;
        if (st.greetCooldown <= 0 && !st.speechText) {
          sayStaffLine(st, st.greeting, 3.8);
          st.greetCooldown = 18;
        }
      } else {
        const cur = st.waypoints[st.segIdx];
        const nxtIdx = (st.segIdx + 1) % st.waypoints.length;
        const nxt = st.waypoints[nxtIdx];
        const segDx = nxt[0] - cur[0];
        const segDz = nxt[1] - cur[1];
        const dist = Math.max(0.01, Math.hypot(segDx, segDz));

        if (st.pauseTimer > 0) {
          st.pauseTimer -= dt;
        } else {
          st.segT += (st.speed * dt) / dist;
          if (st.segT >= 1.0) {
            st.segT = 0;
            st.segIdx = nxtIdx;
            st.pauseTimer = 1.4 + (st.phase % 1.8);
          }
          const nx = cur[0] + segDx * st.segT;
          const nz = cur[1] + segDz * st.segT;
          moveDx = nx - st.grp.position.x;
          moveDz = nz - st.grp.position.z;
          isMoving = Math.hypot(moveDx, moveDz) > 0.0005;
        }
      }
    }

    // Apply locomotion & realistic articulated limb / torso / head animation (with >36m LOD throttle)
    const camDistSq = _tmpWorld.distanceToSquared(camera.position);
    const farLod = camDistSq > 1296; // > 36m
    st._lodAccum = (st._lodAccum || 0) + dt;
    const doLimbAnim = !farLod || st._lodAccum >= 0.066;
    if (doLimbAnim) st._lodAccum = 0;

    if (isMoving) {
      st.grp.position.x += moveDx;
      st.grp.position.z += moveDz;
      const moveAng = Math.atan2(moveDx, moveDz);
      st.grp.rotation.y = lerpAngle(st.grp.rotation.y, moveAng, 9 * dt);
      if (doLimbAnim) {
        const freq = 6.8 * (st.speed / 1.35);
        const swing = Math.sin(t * freq + st.phase) * 0.46;
        st.legL.rotation.x = swing;
        st.legR.rotation.x = -swing;
        st.armL.rotation.x = st.uniform === 'butler' ? -0.35 : -swing * 0.65;
        st.armR.rotation.x = swing * 0.65;
        st.upperBody.rotation.z = Math.sin(t * freq + st.phase) * 0.025;
        st.grp.position.y = st.baseLocalY + Math.abs(Math.sin(t * freq + st.phase)) * 0.032;
      }
    } else if (doLimbAnim) {
      st.legL.rotation.x *= 0.84;
      st.legR.rotation.x *= 0.84;
      st.armL.rotation.x += ((st.uniform === 'butler' ? -0.35 : 0) - st.armL.rotation.x) * Math.min(1, 6 * dt);
      st.armR.rotation.x *= 0.84;
      st.upperBody.rotation.z *= 0.85;
      st.grp.position.y = st.baseLocalY + Math.sin(t * 2.0 + st.phase) * 0.008;
    }

    // Subtle polite bow when greeting owner up close
    const targetBow = wantBow ? 0.14 : 0;
    st.bowAmount += (targetBow - st.bowAmount) * Math.min(1, 6 * dt);
    st.upperBody.rotation.x = st.bowAmount;
    if (doLimbAnim) {
      st.headGroup.rotation.y = isMoving ? 0 : Math.sin(t * 0.9 + st.phase) * (st.isNearPlayer ? 0.04 : 0.18);
    }

    // Track current room label (throttled when far)
    if (doLimbAnim || !st.lastRoomLabel) {
      st.lastRoomLabel = resolveRoomLabel(st.floorKey, st.grp.position.x, st.grp.position.z);
    }

    // Update floating 2D badge / speech bubble (with DOM dirty-check)
    if (!showBadges || !st.badge) {
      hideBadge(st);
      continue;
    }
    getStaffWorldPos(st, _tmpProj);
    _tmpProj.y += 1.92;
    if (_tmpProj.distanceToSquared(camera.position) > maxDistSq && !st.speechText) {
      hideBadge(st);
      continue;
    }
    _tmpProj.project(camera);
    if (_tmpProj.z > 1 || _tmpProj.z < -1) {
      hideBadge(st);
      continue;
    }
    const sx = (_tmpProj.x * 0.5 + 0.5) * w;
    const sy = (-_tmpProj.y * 0.5 + 0.5) * h;
    if (sx < -120 || sx > w + 120 || sy < -60 || sy > h + 60) {
      hideBadge(st);
      continue;
    }
    if (!st.badgeVisible) {
      st.badge.style.display = 'block';
      st.badgeVisible = true;
      st._lastSx = -9999;
      st._lastSy = -9999;
    }
    const op = st.isTargeted ? '1.0' : (fpState.active ? '0.88' : '0.74');
    if (st._lastOp !== op) {
      st._lastOp = op;
      st.badge.style.opacity = op;
    }
    if (Math.abs(sx - (st._lastSx || -9999)) > 0.35 || Math.abs(sy - (st._lastSy || -9999)) > 0.35) {
      st._lastSx = sx;
      st._lastSy = sy;
      st.badge.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }
}

if (typeof document !== 'undefined') {
  const btnToggleStaff = document.getElementById('btn-toggle-staff');
  if (btnToggleStaff) {
    btnToggleStaff.addEventListener('click', (e) => {
      state.showStaff = !state.showStaff;
      e.currentTarget.classList.toggle('opacity-45', !state.showStaff);
    });
  }
}
