import * as THREE from 'three';
import { camera } from '../core/scene.js';
import { state, fpState } from '../core/state.js';
import {
  staffEntities,
  DEPT_META,
  STATUS_META,
  QUICK_DESTINATIONS,
  getStaffWorldPos,
  detectFloorKeyFromFeetY,
  resolveRoomLabel,
  setStaffStatus,
  toggleStaffFollow,
  assignStaffToDestination,
  startStaffLead,
  applyEstateMode,
  sayStaffLine,
} from './staff.js';
import { setBanquetGalaReady } from './interiorDetails.js';
import {
  yuanyuan,
  getYuanyuanWorldPos,
  toggleYuanyuanAccompany,
  setYuanyuanMode,
  inviteYuanyuanTo,
  sayYuanyuanLine,
} from './hostess.js';
import { exitFpPointerLock } from '../controls/orbitControls.js';

let _hooks = {
  setLighting: () => {},
  setWeather: () => {},
  toggleStaffPanel: () => {},
};

let _targetedStaff = null;
let _activeDialogStaff = null;
let _currentActions = [];

const _camDir = new THREE.Vector3();
const _toNpc = new THREE.Vector3();
const _npcPos = new THREE.Vector3();

let promptEl = null;
let dialogEl = null;

export function isStaffDialogOpen() {
  return Boolean(_activeDialogStaff);
}

export function getTargetedStaff() {
  return _targetedStaff;
}

function buildRoleActions(st) {
  const actions = [];

  // Special romantic family menu for Hostess Yuanyuan!
  if (st.role === 'hostess') {
    actions.push({
      label: st.status === 'following' ? '先各自自由逛逛（恢复她的日常）' : '挽手并肩逛庄园（同乘电梯/超跑副驾/并肩落座）',
      accent: true,
      run: () => {
        toggleYuanyuanAccompany();
        renderDialog(st);
      },
    });
    actions.push({
      label: '去 2F 玻璃琴房为我弹一曲钢琴',
      run: () => {
        inviteYuanyuanTo('piano', { setLighting: _hooks.setLighting });
        closeStaffDialog();
      },
    });
    actions.push({
      label: '去 5F 画室一起欣赏你的新油画',
      run: () => {
        inviteYuanyuanTo('atelier', { setLighting: _hooks.setLighting });
        closeStaffDialog();
      },
    });
    actions.push({
      label: '去屋顶星空露台篝火旁看星星',
      run: () => {
        inviteYuanyuanTo('roof_stars', { setLighting: _hooks.setLighting });
        closeStaffDialog();
      },
    });
    actions.push({
      label: '去北园九曲池亭赏荷喂锦鲤',
      run: () => {
        inviteYuanyuanTo('koi_pond', { setLighting: _hooks.setLighting });
        closeStaffDialog();
      },
    });
    actions.push({
      label: '吩咐陈伯布置今晚 1F 浪漫烛光家宴',
      run: () => {
        inviteYuanyuanTo('banquet', { setLighting: _hooks.setLighting });
        closeStaffDialog();
      },
    });
    return actions;
  }

  // 1) Follow / Stop Follow
  actions.push({
    label: st.status === 'following' ? '结束跟随（恢复执勤）' : '跟随我巡视（可跨层）',
    accent: true,
    run: () => {
      toggleStaffFollow(st.id);
      renderDialog(st);
    },
  });

  // 2) Role-specific 3D world actions
  if (st.dept === 'mgmt') {
    const nextLight = state.lighting === 'day' ? 'dusk' : (state.lighting === 'dusk' ? 'night' : 'day');
    const lightNames = { day: '日间自然光', dusk: '黄昏暖阳', night: '夜景灯光' };
    actions.push({
      label: `切换全园光影 → ${lightNames[nextLight]}`,
      run: () => {
        _hooks.setLighting(nextLight);
        sayStaffLine(st, `已为您切换为${lightNames[nextLight]}氛围。`, 3.6);
        renderDialog(st);
      },
    });
    actions.push({
      label: state.estateMode === 'banquet' ? '结束家宴（恢复日常运营）' : '启动迎宾家宴（列队+摆台+备车）',
      run: () => {
        const nextMode = state.estateMode === 'banquet' ? 'daily' : 'banquet';
        applyEstateMode(nextMode, { setLighting: _hooks.setLighting });
        sayStaffLine(st, nextMode === 'banquet' ? '迎宾家宴已启动：门厅列队、晚宴摆台与正门备车已就绪！' : '已切换回日常运营模式。', 4.4);
        renderDialog(st);
      },
    });
    const nextWeather = state.weather === 'clear' ? 'rain' : (state.weather === 'rain' ? 'mist' : 'clear');
    const weatherNames = { clear: '澄澈晴空', rain: '江南烟雨', mist: '竹林晨雾' };
    actions.push({
      label: `切换天气意境 → ${weatherNames[nextWeather]}`,
      run: () => {
        _hooks.setWeather(nextWeather);
        sayStaffLine(st, `已切换为${weatherNames[nextWeather]}意境，请您感受院落氛围。`, 3.6);
        renderDialog(st);
      },
    });
    const leadTarget = st.floorKey === '1F'
      ? QUICK_DESTINATIONS.find((d) => d.id === '1f_banquet')
      : QUICK_DESTINATIONS.find((d) => d.id === 'b2_pool');
    if (leadTarget) {
      actions.push({
        label: `请带路前往 ${leadTarget.label}`,
        run: () => {
          startStaffLead(st.id, leadTarget);
          closeStaffDialog();
        },
      });
    }
  } else if (st.dept === 'culinary') {
    actions.push({
      label: state.banquetReady ? '收起 1F 晚宴摆台' : '布置 1F 正式晚宴烛光摆台',
      run: () => {
        state.banquetReady = !state.banquetReady;
        setBanquetGalaReady(state.banquetReady);
        if (state.banquetReady) {
          assignStaffToDestination(st.id, QUICK_DESTINATIONS.find((d) => d.id === '1f_banquet'), '1F宴会厅侍餐准备');
          sayStaffLine(st, '1F 正式宴会厅烛光与餐具已为您布置完毕！', 4.4);
        } else {
          sayStaffLine(st, '已收起晚宴摆台，恢复日常餐桌布置。', 3.4);
        }
        renderDialog(st);
      },
    });
    actions.push({
      label: '前往 1F 禅意茶室备茶',
      run: () => {
        assignStaffToDestination(st.id, QUICK_DESTINATIONS.find((d) => d.id === '1f_tea'), '禅意茶室温杯备茶');
        closeStaffDialog();
      },
    });
  } else if (st.dept === 'driver') {
    actions.push({
      label: state.carMode === 'valet_front' ? '将座驾驶回 B1 地库充电' : '备车至 1F 正门落客水院候命',
      run: () => {
        if (state.carMode === 'valet_front') {
          state.carMode = 'garage_parked';
          assignStaffToDestination(st.id, QUICK_DESTINATIONS.find((d) => d.id === 'b1_vip'), '地库超充归位');
          sayStaffLine(st, '明白，座驾已驶回 B1 车库充电待命。', 3.8);
        } else {
          state.carMode = 'valet_front';
          assignStaffToDestination(st.id, { floorKey: 'all', x: 4.8, z: 21.8, label: '正门落客水院' }, '正门环岛备车迎候');
          sayStaffLine(st, '旗舰座驾已开至正门落客环岛，我在车旁候命！', 4.4);
        }
        renderDialog(st);
      },
    });
    if (state.carMode !== 'cruise') {
      actions.push({
        label: '恢复庄园环道巡航展示',
        run: () => {
          state.carMode = 'cruise';
          sayStaffLine(st, '已恢复车辆环道动态演示。', 3.0);
          renderDialog(st);
        },
      });
    }
  } else if (st.dept === 'security') {
    actions.push({
      label: '前往南大门礼仪区加强警戒',
      run: () => {
        assignStaffToDestination(st.id, QUICK_DESTINATIONS.find((d) => d.id === 'courtyard_gate'), '南大门一级礼宾警戒');
        closeStaffDialog();
      },
    });
    actions.push({
      label: '前往 B1 安保中控室值守',
      run: () => {
        assignStaffToDestination(st.id, { floorKey: 'B1', x: -32.2, z: -31.0, label: 'B1安保中控室' }, 'B1中控室全域值守');
        closeStaffDialog();
      },
    });
  } else if (st.dept === 'house') {
    const pFloor = detectFloorKeyFromFeetY(fpState.pos.x, fpState.feetY, fpState.pos.z);
    actions.push({
      label: `整理当前所在楼层（${pFloor === 'all' ? '1F玄关' : pFloor}）`,
      run: () => {
        const dest = QUICK_DESTINATIONS.find((d) => d.floorKey === (pFloor === 'all' ? '1F' : pFloor)) || QUICK_DESTINATIONS[0];
        assignStaffToDestination(st.id, dest, `深度整理${dest.label}`);
        sayStaffLine(st, `好的，我马上整理${dest.label}。`, 3.6);
        closeStaffDialog();
      },
    });
  } else if (st.dept === 'garden') {
    actions.push({
      label: st.id === 'mep_eng' ? '巡检 B2 50m 恒温泳池与机房' : '前往北园九曲池养护园林',
      run: () => {
        const dest = st.id === 'mep_eng'
          ? QUICK_DESTINATIONS.find((d) => d.id === 'b2_pool')
          : QUICK_DESTINATIONS.find((d) => d.id === 'courtyard_pond');
        assignStaffToDestination(st.id, dest, st.id === 'mep_eng' ? 'B2泳池恒温巡检' : '北园池亭养护');
        closeStaffDialog();
      },
    });
  }

  // 3) Universal quick state toggles
  actions.push({
    label: st.status === 'standby' ? '恢复日常巡视' : '原地待命',
    run: () => {
      setStaffStatus(st.id, st.status === 'standby' ? 'patrol' : 'standby');
      renderDialog(st);
    },
  });
  actions.push({
    label: '回宿舍休整（免扰）',
    run: () => {
      setStaffStatus(st.id, 'resting');
      closeStaffDialog();
    },
  });

  return actions.slice(0, 6);
}

function renderDialog(st) {
  if (!dialogEl || !st) return;
  const isHostess = st.role === 'hostess';
  const dept = isHostess ? { label: '庄园女主人', color: '#f9a8d4' } : (DEPT_META[st.dept] || DEPT_META.mgmt);
  const stMeta = isHostess
    ? (st.status === 'following'
      ? { label: '并肩同行', badgeBg: 'rgba(244,114,182,0.28)', color: '#fbcfe8' }
      : { label: '自在生活中', badgeBg: 'rgba(244,114,182,0.18)', color: '#f9a8d4' })
    : (STATUS_META[st.status] || STATUS_META.patrol);
  const room = resolveRoomLabel(st.floorKey, st.grp.position.x, st.grp.position.z);
  const floorLabel = st.floorKey === 'all' ? '庭院' : st.floorKey;
  const line = st.speechText || st.currentGreeting || st.greeting || '你来啦～今天想一起在庄园里做点什么？';
  _currentActions = buildRoleActions(st);

  dialogEl.innerHTML = `
    <div class="flex items-start justify-between gap-3 pb-2.5 border-b border-white/10">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          ${isHostess
            ? '<span class="text-pink-300 text-xs">♥</span>'
            : `<span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${dept.color}"></span>`}
          <span class="text-sm font-semibold text-white">${st.title} · ${st.name}</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style="background:${stMeta.badgeBg};color:${stMeta.color}">${stMeta.label}</span>
        </div>
        <div class="text-[11px] text-gray-400 mt-0.5">${dept.label} · 当前位于 <span class="${isHostess ? 'text-pink-200' : 'text-amber-200/90'}">${floorLabel} ${room}</span> · ${st.taskLabel}</div>
      </div>
      <button id="btn-close-staff-dialog" class="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 text-xs">✕</button>
    </div>
    <div class="my-2.5 px-3 py-2 rounded-xl bg-white/[0.05] border ${isHostess ? 'border-pink-300/35 text-pink-100' : 'border-amber-300/20 text-amber-100'} text-xs leading-relaxed">
      “${line}”
    </div>
    <div class="grid grid-cols-1 gap-1.5">
      ${_currentActions.map((act, idx) => `
        <button data-act-idx="${idx}" class="staff-act-btn w-full text-left px-3 py-1.5 rounded-xl text-xs transition flex items-center justify-between ${
          act.accent
            ? (isHostess
              ? 'bg-pink-400/20 hover:bg-pink-400/30 border border-pink-300/45 text-pink-100 font-medium'
              : 'bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-100 font-medium')
            : 'bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-gray-200'
        }">
          <span><span class="inline-block w-4 text-[10px] font-mono ${isHostess ? 'text-pink-300/80' : 'text-amber-300/80'}">${idx + 1}.</span>${act.label}</span>
          <span class="text-[10px] text-gray-400">↵</span>
        </button>
      `).join('')}
    </div>
    <div class="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10.5px] text-gray-400">
      <span>按数字键 1–${_currentActions.length} 执行 · E / ESC 关闭</span>
      <button id="btn-open-full-staff-mgr" class="text-sky-300 hover:text-sky-200 underline">打开人员与家人面板 (Tab)</button>
    </div>
  `;

  dialogEl.classList.remove('hidden');
  dialogEl.querySelector('#btn-close-staff-dialog')?.addEventListener('click', closeStaffDialog);
  dialogEl.querySelector('#btn-open-full-staff-mgr')?.addEventListener('click', () => {
    closeStaffDialog();
    _hooks.toggleStaffPanel(true);
  });
  dialogEl.querySelectorAll('.staff-act-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.actIdx);
      if (_currentActions[idx]) _currentActions[idx].run();
    });
  });
}

export function openStaffDialog(st) {
  if (!st) return;
  exitFpPointerLock();
  _activeDialogStaff = st;
  if (promptEl) promptEl.classList.add('hidden');
  renderDialog(st);
}

export function closeStaffDialog() {
  _activeDialogStaff = null;
  _currentActions = [];
  if (dialogEl) dialogEl.classList.add('hidden');
}

export function tryInteractWithTargetedStaff() {
  if (!fpState.active) return false;
  if (_activeDialogStaff) {
    closeStaffDialog();
    return true;
  }
  if (_targetedStaff) {
    openStaffDialog(_targetedStaff);
    return true;
  }
  return false;
}

export function handleStaffDialogNumberKey(num) {
  if (!_activeDialogStaff) return false;
  const idx = num - 1;
  if (idx >= 0 && idx < _currentActions.length) {
    _currentActions[idx].run();
    return true;
  }
  return false;
}

export function updateStaffInteraction() {
  if (!fpState.active) {
    if (_targetedStaff) {
      _targetedStaff.isTargeted = false;
      _targetedStaff = null;
    }
    if (_activeDialogStaff) closeStaffDialog();
    if (promptEl) promptEl.classList.add('hidden');
    return;
  }

  // Close dialog automatically if player walks far away (> 7.5m)
  if (_activeDialogStaff) {
    if (_activeDialogStaff.role === 'hostess') getYuanyuanWorldPos(_npcPos);
    else getStaffWorldPos(_activeDialogStaff, _npcPos);
    if (_npcPos.distanceTo(fpState.pos) > 7.5) {
      closeStaffDialog();
    }
  }

  camera.getWorldDirection(_camDir);
  const playerFloor = detectFloorKeyFromFeetY(fpState.pos.x, fpState.feetY, fpState.pos.z);

  let best = null;
  let bestScore = -Infinity;

  const candidates = [yuanyuan, ...staffEntities];
  for (let i = 0; i < candidates.length; i++) {
    const st = candidates[i];
    st.isTargeted = false;
    if (!st.grp.visible) continue;
    // Allow interacting with people on same floor (or 1F/courtyard doorway boundary)
    const floorCompatible =
      st.floorKey === playerFloor ||
      (st.floorKey === 'all' && playerFloor === '1F') ||
      (st.floorKey === '1F' && playerFloor === 'all');
    if (!floorCompatible) continue;

    if (st.role === 'hostess') getYuanyuanWorldPos(_npcPos);
    else getStaffWorldPos(st, _npcPos);
    _npcPos.y += 1.22; // aim toward chest/face height
    _toNpc.subVectors(_npcPos, camera.position);
    const dist = _toNpc.length();
    if (dist > 5.0 || dist < 0.35) continue;

    _toNpc.divideScalar(dist);
    const dot = _toNpc.dot(_camDir);
    if (dot < 0.86) continue;

    const score = dot * 3.0 - dist * 0.25 + (st.role === 'hostess' ? 0.15 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = st;
    }
  }

  _targetedStaff = best;
  if (_targetedStaff) {
    _targetedStaff.isTargeted = true;
    if (promptEl && !_activeDialogStaff) {
      const isHostess = _targetedStaff.role === 'hostess';
      const stMeta = isHostess
        ? (_targetedStaff.status === 'following'
          ? { label: '并肩同行', badgeBg: 'rgba(244,114,182,0.28)', color: '#fbcfe8' }
          : { label: '自在生活中', badgeBg: 'rgba(244,114,182,0.20)', color: '#f9a8d4' })
        : (STATUS_META[_targetedStaff.status] || STATUS_META.patrol);
      const room = resolveRoomLabel(_targetedStaff.floorKey, _targetedStaff.grp.position.x, _targetedStaff.grp.position.z);
      promptEl.innerHTML = isHostess
        ? `
          <span class="px-1.5 py-0.5 rounded bg-pink-400/25 border border-pink-300/55 text-pink-200 font-mono font-semibold text-[11px]">E</span>
          <span class="text-pink-100 font-medium">♥ 女主人 · 圆圆</span>
          <span class="text-[10.5px] px-1.5 py-0.5 rounded-full" style="background:${stMeta.badgeBg};color:${stMeta.color}">${stMeta.label}</span>
          <span class="text-gray-300 text-[11px] hidden sm:inline">· ${room}（按 E 邀约陪伴）</span>
        `
        : `
          <span class="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/50 text-amber-200 font-mono font-semibold text-[11px]">E</span>
          <span class="text-white font-medium">${_targetedStaff.title} · ${_targetedStaff.name}</span>
          <span class="text-[10.5px] px-1.5 py-0.5 rounded-full" style="background:${stMeta.badgeBg};color:${stMeta.color}">${stMeta.label}</span>
          <span class="text-gray-300 text-[11px] hidden sm:inline">· ${room}（点击或按 E 交谈调度）</span>
        `;
      promptEl.classList.remove('hidden');
    }
  } else if (promptEl) {
    promptEl.classList.add('hidden');
  }
}

export function initStaffInteraction(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  if (typeof document === 'undefined') return;
  promptEl = document.getElementById('fp-interact-prompt');
  dialogEl = document.getElementById('staff-dialog-card');
}
