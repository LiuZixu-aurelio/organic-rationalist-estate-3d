import { state, fpState } from '../core/state.js';
import { orbit } from '../controls/orbitControls.js';
import {
  staffEntities,
  DEPT_META,
  STATUS_META,
  QUICK_DESTINATIONS,
  getStaffSummary,
  getStaffWorldPos,
  resolveRoomLabel,
  setStaffStatus,
  toggleStaffFollow,
  summonStaffToPlayer,
  assignStaffToDestination,
  applyEstateMode,
  onStaffChange,
} from '../world/staff.js';

import {
  yuanyuan,
  getYuanyuanWorldPos,
  toggleYuanyuanAccompany,
  summonYuanyuanToPlayer,
  inviteYuanyuanTo,
  onYuanyuanChange,
} from '../world/hostess.js';

let _hooks = {
  selectFloor: () => {},
  setLighting: () => {},
};
let _activeDeptFilter = 'all';
let _panelRoot = null;

function focusStaffInOrbit(st) {
  const targetFloor = st.floorKey;
  _hooks.selectFloor(targetFloor);
  const wp = st.role === 'hostess' ? getYuanyuanWorldPos() : getStaffWorldPos(st);
  orbit.goalTarget.set(wp.x, wp.y + 1.0, wp.z);
  orbit.goalRadius = targetFloor === 'all' ? 32 : 20;
  orbit.goalPhi = 0.92;
}

export function renderStaffPanel() {
  if (!_panelRoot) return;
  const summary = getStaffSummary();

  const filtered = _activeDeptFilter === 'all'
    ? staffEntities
    : staffEntities.filter((s) => s.dept === _activeDeptFilter);

  const modeBtnCls = (mode) =>
    state.estateMode === mode
      ? 'flex-1 py-1.5 px-1.5 rounded-lg text-[10.5px] font-medium bg-amber-400/25 border border-amber-300/50 text-amber-100 transition'
      : 'flex-1 py-1.5 px-1.5 rounded-lg text-[10.5px] bg-white/[0.04] hover:bg-white/10 border border-white/10 text-gray-300 transition';

  const deptFilters = [
    ['all', '全部(18)'],
    ['mgmt', '管家'],
    ['house', '家政'],
    ['culinary', '餐饮'],
    ['driver', '车队'],
    ['security', '安保'],
    ['garden', '园林机电'],
  ];

  const yyFloorText = yuanyuan.floorKey === 'all' ? '庭院' : yuanyuan.floorKey;
  const yyRoom = resolveRoomLabel(yuanyuan.floorKey, yuanyuan.grp.position.x, yuanyuan.grp.position.z);
  const yyFollow = yuanyuan.status === 'following';

  _panelRoot.innerHTML = `
    <!-- Pinned Rose-Gold Family Card: Hostess Yuanyuan -->
    <div class="bg-gradient-to-br from-pink-500/15 via-rose-400/10 to-amber-400/10 rounded-xl p-2.5 border border-pink-300/35 space-y-1.5">
      <div class="flex items-center justify-between gap-1.5">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="text-pink-300 text-xs leading-none">♥</span>
          <span class="text-xs font-semibold text-pink-100 truncate">女主人 · 圆圆</span>
        </div>
        <span class="text-[9.5px] px-1.5 py-0.5 rounded-full bg-pink-400/25 text-pink-100 flex-shrink-0">
          ${yyFollow ? '并肩同行中' : '自在生活'}
        </span>
      </div>
      <div class="flex items-center justify-between text-[10px] text-pink-100/80 gap-2">
        <span class="truncate">${yyFloorText} · ${yyRoom}</span>
        <span class="truncate text-gray-300">${yuanyuan.taskLabel}</span>
      </div>
      <div class="flex items-center gap-1 pt-0.5">
        <button id="btn-yy-summon" class="flex-1 py-1 px-1.5 rounded-lg text-[10px] bg-pink-400/20 hover:bg-pink-400/35 border border-pink-300/40 text-pink-100 transition">
          ${fpState.active ? '呼唤到身边' : '定位查看'}
        </button>
        <button id="btn-yy-accompany" class="py-1 px-2 rounded-lg text-[10px] ${
          yyFollow
            ? 'bg-rose-400/35 border border-pink-200/70 text-white font-medium'
            : 'bg-white/[0.08] hover:bg-white/15 border border-white/15 text-pink-100'
        } transition">${yyFollow ? '取消并肩' : '并肩同行'}</button>
        <select id="sel-yy-date" class="bg-[#1b1520] border border-pink-300/30 rounded-lg text-[10px] text-pink-100 px-1 py-1 outline-none">
          <option value="">约会…</option>
          <option value="piano">2F弹琴</option>
          <option value="atelier">5F赏画</option>
          <option value="roof_stars">屋顶观星</option>
          <option value="koi_pond">北园喂鱼</option>
          <option value="banquet">烛光家宴</option>
        </select>
      </div>
    </div>

    <!-- Live Status Counters -->
    <div class="grid grid-cols-3 gap-1.5 text-center">
      <div class="bg-emerald-500/10 border border-emerald-400/25 rounded-lg py-1.5">
        <div class="text-xs font-semibold text-emerald-300">${summary.active}</div>
        <div class="text-[9.5px] text-gray-400">执勤巡视</div>
      </div>
      <div class="bg-amber-500/10 border border-amber-400/25 rounded-lg py-1.5">
        <div class="text-xs font-semibold text-amber-200">${summary.assigned}</div>
        <div class="text-[9.5px] text-gray-400">随行/专项</div>
      </div>
      <div class="bg-slate-500/15 border border-white/10 rounded-lg py-1.5">
        <div class="text-xs font-semibold text-slate-300">${summary.resting}</div>
        <div class="text-[9.5px] text-gray-400">待命/休整</div>
      </div>
    </div>

    <!-- One-Click Global Estate Operations Mode -->
    <div class="bg-white/[0.03] rounded-xl p-2 border border-white/10 space-y-1.5">
      <div class="flex items-center justify-between text-[10px] text-gray-400">
        <span>全园一键排班模式</span>
        <span class="text-amber-300/80">${state.banquetReady ? '晚宴摆台已就绪' : (state.carMode === 'valet_front' ? '正门已备车' : '常规运行')}</span>
      </div>
      <div class="flex gap-1">
        <button data-estate-mode="daily" class="${modeBtnCls('daily')}">日常运营</button>
        <button data-estate-mode="banquet" class="${modeBtnCls('banquet')}">迎宾家宴</button>
        <button data-estate-mode="quiet" class="${modeBtnCls('quiet')}">静谧免扰</button>
      </div>
    </div>

    <!-- Department Filter Pills -->
    <div class="flex flex-wrap gap-1">
      ${deptFilters.map(([key, label]) => `
        <button data-dept-filter="${key}" class="px-2 py-0.5 rounded-full text-[10px] transition ${
          _activeDeptFilter === key
            ? 'bg-amber-400/25 text-amber-100 border border-amber-300/50'
            : 'bg-white/[0.05] text-gray-300 hover:bg-white/10 border border-white/10'
        }">${label}</button>
      `).join('')}
    </div>

    <!-- Live 18-Person Roster Cards -->
    <div class="space-y-1.5 text-[11px]">
      ${filtered.map((st) => {
        const dept = DEPT_META[st.dept] || DEPT_META.mgmt;
        const sm = STATUS_META[st.status] || STATUS_META.patrol;
        const floorText = st.floorKey === 'all' ? '庭院' : st.floorKey;
        const room = resolveRoomLabel(st.floorKey, st.grp.position.x, st.grp.position.z);
        return `
          <div class="bg-white/[0.04] rounded-xl p-2 border border-white/10 space-y-1.5">
            <div class="flex items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="w-2 h-2 rounded-full flex-shrink-0" style="background:${dept.color}"></span>
                <span class="font-medium text-white truncate">${st.title} · ${st.name}</span>
              </div>
              <span class="text-[9.5px] px-1.5 py-0.5 rounded-full flex-shrink-0" style="background:${sm.badgeBg};color:${sm.color}">${sm.label}</span>
            </div>
            <div class="flex items-center justify-between text-[10px] text-gray-400 gap-2">
              <span class="truncate text-amber-200/80">${floorText} · ${room}</span>
              <span class="truncate">${st.taskLabel}</span>
            </div>
            <div class="flex items-center gap-1 pt-0.5">
              <button data-act="summon" data-sid="${st.id}" class="flex-1 py-1 px-1.5 rounded-lg text-[10px] bg-sky-500/15 hover:bg-sky-500/30 border border-sky-400/30 text-sky-200 transition">
                ${fpState.active ? '传唤过来' : '定位查看'}
              </button>
              <button data-act="follow" data-sid="${st.id}" class="py-1 px-2 rounded-lg text-[10px] ${
                st.status === 'following'
                  ? 'bg-amber-400/30 border border-amber-300/60 text-amber-100'
                  : 'bg-white/[0.06] hover:bg-white/15 border border-white/10 text-gray-200'
              } transition">${st.status === 'following' ? '取消随行' : '随行'}</button>
              <select data-act="status" data-sid="${st.id}" class="bg-[#151a22] border border-white/15 rounded-lg text-[10px] text-gray-200 px-1 py-1 outline-none">
                <option value="patrol" ${st.status === 'patrol' ? 'selected' : ''}>巡视</option>
                <option value="standby" ${st.status === 'standby' ? 'selected' : ''}>待命</option>
                <option value="resting" ${st.status === 'resting' ? 'selected' : ''}>休整</option>
                <option value="goto_1f">派1F</option>
                <option value="goto_5f">派5F</option>
                <option value="goto_b1">派B1</option>
                <option value="goto_b2">派B2</option>
              </select>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  // Bind Hostess Yuanyuan controls
  _panelRoot.querySelector('#btn-yy-summon')?.addEventListener('click', () => {
    if (fpState.active) summonYuanyuanToPlayer();
    else focusStaffInOrbit(yuanyuan);
  });
  _panelRoot.querySelector('#btn-yy-accompany')?.addEventListener('click', () => {
    toggleYuanyuanAccompany();
  });
  _panelRoot.querySelector('#sel-yy-date')?.addEventListener('change', (e) => {
    const val = e.target.value;
    if (val) inviteYuanyuanTo(val, { setLighting: _hooks.setLighting });
  });

  // Bind global mode buttons
  _panelRoot.querySelectorAll('[data-estate-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyEstateMode(btn.dataset.estateMode, { setLighting: _hooks.setLighting });
    });
  });

  // Bind department filter pills
  _panelRoot.querySelectorAll('[data-dept-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      _activeDeptFilter = btn.dataset.deptFilter;
      renderStaffPanel();
    });
  });

  // Bind per-staff action buttons
  _panelRoot.querySelectorAll('[data-act="summon"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = staffEntities.find((s) => s.id === btn.dataset.sid);
      if (!st) return;
      if (fpState.active) summonStaffToPlayer(st.id);
      else focusStaffInOrbit(st);
    });
  });

  _panelRoot.querySelectorAll('[data-act="follow"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleStaffFollow(btn.dataset.sid);
    });
  });

  _panelRoot.querySelectorAll('select[data-act="status"]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const sid = sel.dataset.sid;
      const val = sel.value;
      if (val === 'goto_1f') assignStaffToDestination(sid, QUICK_DESTINATIONS.find((d) => d.id === '1f_foyer'));
      else if (val === 'goto_5f') assignStaffToDestination(sid, QUICK_DESTINATIONS.find((d) => d.id === '5f_master'));
      else if (val === 'goto_b1') assignStaffToDestination(sid, QUICK_DESTINATIONS.find((d) => d.id === 'b1_vip'));
      else if (val === 'goto_b2') assignStaffToDestination(sid, QUICK_DESTINATIONS.find((d) => d.id === 'b2_pool'));
      else setStaffStatus(sid, val);
    });
  });
}

export function initStaffPanel(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  if (typeof document === 'undefined') return;
  _panelRoot = document.getElementById('panel-staff-wrap');
  if (!_panelRoot) return;

  renderStaffPanel();
  onStaffChange(() => renderStaffPanel());
  onYuanyuanChange(() => renderStaffPanel());

  // Lightweight 1.2s refresh only when staff management tab is actually open & visible
  const inspectorEl = document.getElementById('inspector-panel');
  setInterval(() => {
    if (!inspectorEl || inspectorEl.classList.contains('collapsed') || _panelRoot.classList.contains('hidden')) {
      return;
    }
    // Don't rebuild DOM while user is interacting with a <select> dropdown
    if (document.activeElement && _panelRoot.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') {
      return;
    }
    renderStaffPanel();
  }, 1200);
}
