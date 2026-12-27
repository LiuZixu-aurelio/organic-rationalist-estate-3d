import * as THREE from 'three';
import { scene, camera } from '../core/scene.js';
import { state, planState, fpState } from '../core/state.js';
import { floorGroups, undergroundRoot } from './buildingHelpers.js';

export const staffEntities = [];
const staffLabelsLayer = document.getElementById('staff-labels-layer');

// Shared geometries & materials across all 18 staff entities
const _matSkin = new THREE.MeshStandardMaterial({ color: 0xf1c7a5, roughness: 0.65 });
const _matPants = new THREE.MeshStandardMaterial({ color: 0x1f2530, roughness: 0.72 });
const _matHair = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 });
const _clothCache = new Map();
const _accentCache = new Map();
const _ringMatCache = new Map();

const _ringGeo = new THREE.RingGeometry(0.24, 0.34, 16);
const _legGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.76, 7);
const _torsoGeo = new THREE.CylinderGeometry(0.20, 0.17, 0.62, 8);
const _vestGeo = new THREE.BoxGeometry(0.30, 0.42, 0.24);
const _armGeo = new THREE.CylinderGeometry(0.05, 0.044, 0.56, 7);
const _headGeo = new THREE.SphereGeometry(0.16, 10, 8);
const _hairGeo = new THREE.SphereGeometry(0.165, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55);

function getCached(cache, key, factory) {
  let v = cache.get(key);
  if (!v) {
    v = factory();
    cache.set(key, v);
  }
  return v;
}

function createStaffFigure(name, roleColor, accentColor, floorKey, waypoints, speed = 1.65) {
  const grp = new THREE.Group();
  grp.userData.dynamic = true;

  const matCloth = getCached(_clothCache, roleColor, () =>
    new THREE.MeshStandardMaterial({ color: roleColor, roughness: 0.58, metalness: 0.08 })
  );
  const matAccent = getCached(_accentCache, accentColor, () =>
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.15 })
  );
  const matRing = getCached(_ringMatCache, accentColor, () =>
    new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
  );

  const ring = new THREE.Mesh(_ringGeo, matRing);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  grp.add(ring);

  const legL = new THREE.Mesh(_legGeo, _matPants); legL.position.set(-0.11, 0.38, 0);
  const legR = new THREE.Mesh(_legGeo, _matPants); legR.position.set(0.11, 0.38, 0);
  grp.add(legL, legR);

  const torso = new THREE.Mesh(_torsoGeo, matCloth);
  torso.position.y = 1.07; grp.add(torso);
  const vest = new THREE.Mesh(_vestGeo, matAccent);
  vest.position.set(0, 1.08, 0.06); grp.add(vest);

  const armL = new THREE.Mesh(_armGeo, matCloth); armL.position.set(-0.24, 1.06, 0);
  const armR = new THREE.Mesh(_armGeo, matCloth); armR.position.set(0.24, 1.06, 0);
  grp.add(armL, armR);

  const head = new THREE.Mesh(_headGeo, _matSkin);
  head.position.y = 1.56; grp.add(head);
  const hair = new THREE.Mesh(_hairGeo, _matHair);
  hair.position.y = 1.58; grp.add(hair);

  const baseLocalY = (floorKey === 'all') ? 0.08 : 0.45;
  grp.position.set(waypoints[0][0], baseLocalY, waypoints[0][1]);

  if (floorKey === 'all') scene.add(grp);
  else floorGroups[floorKey].add(grp);

  const badge = document.createElement('div');
  badge.className = 'staff-pin';
  badge.style.display = 'none';
  badge.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#${accentColor.toString(16).padStart(6, '0')};margin-right:4px;vertical-align:middle;"></span>${name}`;
  staffLabelsLayer.appendChild(badge);

  staffEntities.push({
    name, floorKey, grp, legL, legR, armL, armR, baseLocalY, badge,
    badgeVisible: false,
    waypoints, segIdx: 0, segT: Math.random() * 0.5, pauseTimer: 0, speed,
    phase: Math.random() * Math.PI * 2,
  });
}

export const STAFF_ROSTER = [
  // 1. Management (2)
  ['总管家', 0x2c3440, 0xd8b57c, '1F', [[0.2, 7.2], [0.2, 1.0], [7.8, 1.0], [7.8, -6.2], [0.2, -3.2]], 1.45],
  ['副管家', 0x374151, 0xd8b57c, 'B2', [[0, -14], [0, 0], [-12, 0], [-12, -20], [0, -24]], 1.35],
  // 2. Housekeeping & Nannies (6)
  ['保姆1', 0x9d5c63, 0xfca5a5, '1F', [[-14.6, -10.0], [-14.6, 2.0], [-11.5, 6.2], [-14.6, 2.0]], 1.3],
  ['保姆2', 0x9d5c63, 0xfca5a5, '1F', [[-14.6, -6.5], [-14.6, -2.5], [-7.5, -2.5], [-2.5, -6.5], [-14.6, -2.5]], 1.35],
  ['高区保姆1', 0x8d4e6b, 0xf9a8d4, '4F', [[-14.2, -9.8], [-10.0, -8.0], [2.0, -7.8], [10.0, -7.8], [10.0, -1.0], [2.0, -7.8]], 1.25],
  ['高区保姆2', 0x8d4e6b, 0xf9a8d4, '5F', [[-13.0, -4.2], [-2.0, -4.2], [4.5, -4.2], [4.5, 1.8], [-6.0, 1.8]], 1.25],
  ['深度保洁1', 0x7c5875, 0xf472b6, '2F', [[-9.6, -8.0], [-9.6, 8.0], [0, 6.0], [9.2, 8.0], [9.2, -8.0], [0, -6.0]], 1.3],
  ['深度保洁2', 0x7c5875, 0xf472b6, '3F', [[-10.0, -3.5], [2.5, -3.5], [8.5, 1.5], [14.5, -2.5], [2.5, -3.5]], 1.3],
  // 3. Culinary (2)
  ['主厨', 0xe5e7eb, 0xfb923c, '1F', [[-8.8, -10.2], [-8.8, -6.2], [-5.2, -6.2], [-8.8, -8.8]], 1.15],
  ['茶艺帮厨', 0xd6d3d1, 0xfdba74, '1F', [[15.0, -8.8], [15.0, -2.8], [7.0, -3.2], [15.0, -2.8]], 1.2],
  // 4. Chauffeurs / Garage (2)
  ['司机1', 0x1e3a5f, 0x38bdf8, 'B1', [[-18, 6], [-2, 6], [12, 6], [12, -26], [-18, -26], [-18, 6]], 1.7],
  ['司机2', 0x1e3a5f, 0x38bdf8, 'B1', [[-34, -22], [-34, 24], [-10, 26], [24, 26], [24, -26], [-34, -26]], 1.65],
  // 5. 24H Security (3)
  ['安保队长', 0x263445, 0x22d3ee, 'B1', [[-30, -22], [-22, -22], [-10, 12], [6, 12], [-10, -22]], 1.4],
  ['安保员1', 0x334155, 0x22d3ee, 'all', [[-14, 42], [14, 42], [14, 28], [-14, 28]], 1.55],
  ['安保员2', 0x334155, 0x22d3ee, 'all', [[-45, 36], [-45, -42], [45, -42], [45, 36]], 2.1],
  // 6. Landscaping & MEP (3)
  ['园艺师1', 0x1f5c3e, 0x4ade80, 'all', [[-28, -28], [-8, -26], [12, -28], [2, -18], [-18, -20]], 1.35],
  ['园艺师2', 0x1f5c3e, 0x4ade80, 'all', [[28, -10], [38, -2], [38, 22], [26, 20], [28, 2]], 1.4],
  ['机电工程师', 0x3f4e5a, 0xfacc15, 'B2', [[18, -32], [18, 24], [8, 2], [-18, 2], [-18, -22], [12, -22]], 1.5],
];
STAFF_ROSTER.forEach((s) => createStaffFigure(...s));

const _tmpVec = new THREE.Vector3();

function hideBadge(st) {
  if (st.badgeVisible) {
    st.badge.style.display = 'none';
    st.badgeVisible = false;
  }
}

export function updateStaff(dt, t) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const active = state.activeFloor;
  const maxDistSq = (active === 'all' ? 95 : 68) ** 2;
  const showBadges = state.showStaff && state.showLabels && !planState.active;

  for (let i = 0; i < staffEntities.length; i++) {
    const st = staffEntities[i];
    const isSub = st.floorKey === 'B1' || st.floorKey === 'B2';
    const floorMatch = active === 'all'
      ? (!isSub || undergroundRoot.visible)
      : st.floorKey === active;
    const grpVisible = state.showStaff && floorMatch;
    st.grp.visible = grpVisible;

    if (!grpVisible) {
      hideBadge(st);
      continue;
    }

    const cur = st.waypoints[st.segIdx];
    const nxtIdx = (st.segIdx + 1) % st.waypoints.length;
    const nxt = st.waypoints[nxtIdx];
    const dx = nxt[0] - cur[0];
    const dz = nxt[1] - cur[1];
    const dist = Math.max(0.01, Math.hypot(dx, dz));

    if (st.pauseTimer > 0) {
      st.pauseTimer -= dt;
      st.legL.rotation.x *= 0.85;
      st.legR.rotation.x *= 0.85;
      st.armL.rotation.x *= 0.85;
      st.armR.rotation.x *= 0.85;
      st.grp.position.y = st.baseLocalY + Math.sin(t * 2.2 + st.phase) * 0.012;
    } else {
      st.segT += (st.speed * dt) / dist;
      if (st.segT >= 1.0) {
        st.segT = 0;
        st.segIdx = nxtIdx;
        st.pauseTimer = 1.1 + (st.phase % 1.4);
      }
      st.grp.position.x = cur[0] + dx * st.segT;
      st.grp.position.z = cur[1] + dz * st.segT;
      st.grp.rotation.y = Math.atan2(dx, dz);
      const swing = Math.sin(t * 7.5 * (st.speed / 1.4) + st.phase) * 0.52;
      st.legL.rotation.x = swing;
      st.legR.rotation.x = -swing;
      st.armL.rotation.x = -swing * 0.72;
      st.armR.rotation.x = swing * 0.72;
      st.grp.position.y = st.baseLocalY + Math.abs(Math.sin(t * 7.5 * (st.speed / 1.4) + st.phase)) * 0.04;
    }

    if (!showBadges) {
      hideBadge(st);
      continue;
    }

    st.grp.getWorldPosition(_tmpVec);
    _tmpVec.y += 2.02;
    if (_tmpVec.distanceToSquared(camera.position) > maxDistSq) {
      hideBadge(st);
      continue;
    }
    _tmpVec.project(camera);
    if (_tmpVec.z > 1 || _tmpVec.z < -1) {
      hideBadge(st);
      continue;
    }
    const sx = (_tmpVec.x * 0.5 + 0.5) * w;
    const sy = (-_tmpVec.y * 0.5 + 0.5) * h;
    if (sx < -100 || sx > w + 100 || sy < -50 || sy > h + 50) {
      hideBadge(st);
      continue;
    }
    if (!st.badgeVisible) {
      st.badge.style.display = 'block';
      st.badge.style.opacity = fpState.active ? '0.92' : '0.78';
      st.badgeVisible = true;
    }
    st.badge.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
}

document.getElementById('btn-toggle-staff').addEventListener('click', (e) => {
  state.showStaff = !state.showStaff;
  e.currentTarget.classList.toggle('opacity-45', !state.showStaff);
});
