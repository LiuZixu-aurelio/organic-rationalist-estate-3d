import { scene, requestShadowUpdate } from '../core/scene.js';
import { applyEnvironmentMap } from '../core/environment.js';
import { setPostProcessingMode } from '../core/postprocess.js';
import { state, planState, fpState } from '../core/state.js';
import { FLOOR_INFO } from '../data/floorMetadata.js';
import { exteriorShellMeshes, matWarmGlow, matCoveLight } from '../core/materials.js';
import { hemiLight, sunLight, fillLight, nightPointLights, setSunDirectionOffset } from '../core/lighting.js';
import { floorGroups, floorBaseY, floorOrder } from '../world/buildingHelpers.js';
import { orbit, CAM_PRESETS } from '../controls/orbitControls.js';
import { renderPlanView } from './planView.js';

export function initHud({ onFpTeleport } = {}) {
  const sliderExplode = document.getElementById('slider-explode'), valExplode = document.getElementById('val-explode');
  const sliderGround = document.getElementById('slider-ground'), valGround = document.getElementById('val-ground');

  function setGroundTransparency(pct) {
    const c = Math.max(0, Math.min(100, pct)); sliderGround.value = c; state.goalGroundTrans = c / 100;
    valGround.textContent = c === 0 ? '实体' : `${Math.round(c)}%`;
  }
  function setExplode(pct) {
    const c = Math.max(0, Math.min(100, pct)); sliderExplode.value = c; state.goalExplode = c / 100;
    valExplode.textContent = `${Math.round(c)}%`;
  }
  function setShellCutaway(active) {
    state.shellCutaway = active; exteriorShellMeshes.forEach(m => { m.visible = !active; });
    const btn = document.getElementById('btn-shell-cutaway');
    btn.classList.toggle('bg-amber-400/30', active); btn.classList.toggle('border-amber-300', active);
    requestShadowUpdate();
  }

  function renderInspector(floorKey) {
    const info = FLOOR_INFO[floorKey] || FLOOR_INFO.all;
    document.getElementById('inspector-title').textContent = info.title;
    document.getElementById('inspector-badge').textContent = info.badge;
    document.getElementById('stat-area').textContent = info.area;
    document.getElementById('stat-height').textContent = info.height;
    document.getElementById('stat-elev').textContent = info.elev;
    document.getElementById('inspector-desc').textContent = info.desc;
    document.getElementById('inspector-rooms').innerHTML = info.rooms.map(r => `
      <li class="flex items-center justify-between gap-2 bg-white/[0.04] rounded-lg px-2.5 py-2 border border-white/5">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-2 h-2 rounded-full flex-shrink-0" style="background:${r.color}"></span>
          <span class="text-gray-200 truncate">${r.name}</span>
        </div>
        <span class="text-[11px] text-gray-400 flex-shrink-0">${r.spec}</span>
      </li>
    `).join('');
  }

  function syncFloorUi(floorKey) {
    state.activeFloor = floorKey;
    document.querySelectorAll('.floor-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.floor === floorKey));
    document.querySelectorAll('.fp-floor-btn').forEach((b) => {
      b.classList.toggle('bg-amber-400/30', b.dataset.fpFloor === floorKey);
      b.classList.toggle('text-amber-100', b.dataset.fpFloor === floorKey);
    });
    renderInspector(floorKey);
  }

  function selectFloor(floorKey) {
    if (fpState.active && onFpTeleport) {
      onFpTeleport(floorKey);
      return;
    }
    syncFloorUi(floorKey);
    if (typeof planState !== 'undefined' && planState.active) renderPlanView(floorKey);
    if (floorKey === 'all') {
      floorOrder.forEach(k => { floorGroups[k].visible = true; });
      setShellCutaway(false); setGroundTransparency(0);
      orbit.goalTarget.set(10, 6, 4); orbit.goalRadius = 142; orbit.goalPhi = 1.06;
    } else {
      const idx = floorOrder.indexOf(floorKey);
      floorOrder.forEach((k, i) => { floorGroups[k].visible = (i <= idx); });
      setShellCutaway(floorKey !== 'roof' && floorKey !== 'B1' && floorKey !== 'B2');
      if (floorKey === 'B1' || floorKey === 'B2') {
        setGroundTransparency(92);
        orbit.goalTarget.set(6, floorBaseY[floorKey] + 1.5, 0);
        orbit.goalRadius = 128; orbit.goalPhi = 0.72; orbit.goalTheta = 0.42;
      } else {
        setGroundTransparency(0);
        orbit.goalTarget.set(2, floorBaseY[floorKey] + 1.5, -1.5);
        orbit.goalRadius = 56; orbit.goalPhi = 0.65; orbit.goalTheta = 0.28;
      }
    }
    requestShadowUpdate();
  }

  document.querySelectorAll('.floor-btn').forEach(btn => btn.addEventListener('click', () => selectFloor(btn.dataset.floor)));
  sliderExplode.addEventListener('input', (e) => {
    const v = Number(e.target.value); setExplode(v);
    if (v > 0 && state.activeFloor !== 'all') {
      state.activeFloor = 'all';
      document.querySelectorAll('.floor-btn').forEach(b => b.classList.toggle('active', b.dataset.floor === 'all'));
      floorOrder.forEach(k => { floorGroups[k].visible = true; }); renderInspector('all');
    }
    if (v > 15 && state.goalGroundTrans < 0.78) setGroundTransparency(82);
  });
  sliderGround.addEventListener('input', (e) => setGroundTransparency(Number(e.target.value)));
  document.getElementById('btn-xray-quick').addEventListener('click', () => {
    if (state.goalGroundTrans > 0.5 && state.activeFloor === 'B1') { selectFloor('all'); setExplode(0); }
    else { selectFloor('B1'); setGroundTransparency(92); }
  });
  document.getElementById('btn-shell-cutaway').addEventListener('click', () => setShellCutaway(!state.shellCutaway));

  function updateAutoRotateBtn() {
    const btn = document.getElementById('btn-autorotate');
    btn.classList.toggle('bg-amber-400/20', orbit.autoRotate); btn.classList.toggle('border-amber-400/50', orbit.autoRotate); btn.classList.toggle('text-amber-200', orbit.autoRotate);
  }
  document.getElementById('btn-autorotate').addEventListener('click', () => { orbit.autoRotate = !orbit.autoRotate; updateAutoRotateBtn(); });

  document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = CAM_PRESETS[btn.dataset.cam]; if (!p) return;
      document.querySelectorAll('.cam-btn').forEach(b => {
        b.classList.remove('bg-white/10', 'text-amber-200', 'font-medium'); b.classList.add('text-gray-300');
      });
      btn.classList.add('bg-white/10', 'text-amber-200', 'font-medium'); btn.classList.remove('text-gray-300');
      setExplode(p.explode); selectFloor(p.floor); setGroundTransparency(p.ground);
      orbit.goalTarget.set(p.target[0], p.target[1], p.target[2]);
      orbit.goalTheta = p.theta; orbit.goalPhi = p.phi; orbit.goalRadius = p.radius;
    });
  });

  function setLighting(mode) {
    state.lighting = mode;
    applyEnvironmentMap(mode);
    setPostProcessingMode(mode);
    ['day', 'dusk', 'night'].forEach(m => {
      const btn = document.getElementById(`btn-light-${m}`), mbtn = document.getElementById(`btn-m-${m}`);
      if (btn) btn.classList.toggle('active', m === mode);
      if (btn && m !== mode) btn.classList.add('text-gray-300');
      if (mbtn) mbtn.className = m === mode ? 'flex-1 py-1 rounded-lg text-[11px] bg-amber-300 text-gray-900 font-medium' : 'flex-1 py-1 rounded-lg text-[11px] bg-white/10 text-gray-300';
    });
    if (mode === 'day') {
      scene.background.setHex(0xc8d8e8); scene.fog.color.setHex(0xc8d8e8); scene.fog.density = 0.00145;
      sunLight.color.setHex(0xfff4e0); sunLight.intensity = 1.28; setSunDirectionOffset(68, 96, 58);
      hemiLight.color.setHex(0xedf5ff); hemiLight.groundColor.setHex(0x5c5b50); hemiLight.intensity = 0.56;
      fillLight.intensity = 0.30;
      matWarmGlow.emissiveIntensity = 0.55; matCoveLight.emissiveIntensity = 0.72;
      nightPointLights.forEach(p => { p.light.intensity = p.base; });
    } else if (mode === 'dusk') {
      scene.background.setHex(0x3a2a38); scene.fog.color.setHex(0x4b3540); scene.fog.density = 0.00185;
      sunLight.color.setHex(0xff9654); sunLight.intensity = 1.12; setSunDirectionOffset(-82, 30, 50);
      hemiLight.color.setHex(0xffc9a3); hemiLight.groundColor.setHex(0x362a2c); hemiLight.intensity = 0.36;
      fillLight.intensity = 0.22;
      matWarmGlow.emissiveIntensity = 1.25; matCoveLight.emissiveIntensity = 1.35;
      nightPointLights.forEach(p => { p.light.intensity = p.base * 1.95; });
    } else {
      scene.background.setHex(0x0a1120); scene.fog.color.setHex(0x0c1528); scene.fog.density = 0.0021;
      sunLight.color.setHex(0x88b0e6); sunLight.intensity = 0.32; setSunDirectionOffset(45, 78, -50);
      hemiLight.color.setHex(0x3b5882); hemiLight.groundColor.setHex(0x161a24); hemiLight.intensity = 0.24;
      fillLight.intensity = 0.14;
      matWarmGlow.emissiveIntensity = 1.85; matCoveLight.emissiveIntensity = 1.95;
      nightPointLights.forEach(p => { p.light.intensity = p.base * 3.1; });
    }
    requestShadowUpdate();
  }
  ['day', 'dusk', 'night'].forEach(m => {
    document.getElementById(`btn-light-${m}`).addEventListener('click', () => setLighting(m));
    document.getElementById(`btn-m-${m}`).addEventListener('click', () => setLighting(m));
  });

  document.getElementById('btn-toggle-labels').addEventListener('click', (e) => {
    state.showLabels = !state.showLabels;
    if (typeof planState !== 'undefined' && planState.active) renderPlanView(state.activeFloor);
    e.currentTarget.classList.toggle('text-amber-200', state.showLabels); e.currentTarget.classList.toggle('text-gray-400', !state.showLabels);
  });
  const inspectorEl = document.getElementById('inspector-panel');
  const headerCardEl = document.getElementById('header-card');
  const floorPanelEl = document.getElementById('floor-panel');
  const camDockEl = document.getElementById('cam-dock');
  const toolsGroupEl = document.getElementById('tools-group');
  const lblAllHud = document.getElementById('lbl-all-hud');

  // Enforce ALL panels collapsed by default on entry
  inspectorEl.classList.add('collapsed');
  headerCardEl.classList.add('collapsed');
  floorPanelEl.classList.add('collapsed');
  camDockEl.classList.add('collapsed');
  toolsGroupEl.classList.add('hidden');
  toolsGroupEl.classList.remove('flex');

  function syncAllHudLabel() {
    const anyOpen = !inspectorEl.classList.contains('collapsed') || !headerCardEl.classList.contains('collapsed') || !floorPanelEl.classList.contains('collapsed') || !camDockEl.classList.contains('collapsed') || !toolsGroupEl.classList.contains('hidden');
    if (lblAllHud) lblAllHud.textContent = anyOpen ? '收起全部' : '展开面板';
  }
  function setAllPanels(open) {
    inspectorEl.classList.toggle('collapsed', !open);
    headerCardEl.classList.toggle('collapsed', !open);
    floorPanelEl.classList.toggle('collapsed', !open);
    camDockEl.classList.toggle('collapsed', !open);
    toolsGroupEl.classList.toggle('hidden', !open);
    toolsGroupEl.classList.toggle('flex', open);
    syncAllHudLabel();
  }

  document.getElementById('btn-toggle-header').addEventListener('click', () => { headerCardEl.classList.toggle('collapsed'); syncAllHudLabel(); });
  document.getElementById('btn-toggle-floors').addEventListener('click', () => { floorPanelEl.classList.toggle('collapsed'); syncAllHudLabel(); });
  document.getElementById('btn-toggle-cams').addEventListener('click', () => { camDockEl.classList.toggle('collapsed'); syncAllHudLabel(); });
  document.getElementById('btn-toggle-tools').addEventListener('click', () => {
    const opening = toolsGroupEl.classList.contains('hidden');
    toolsGroupEl.classList.toggle('hidden', !opening);
    toolsGroupEl.classList.toggle('flex', opening);
    syncAllHudLabel();
  });
  document.getElementById('btn-toggle-all-hud').addEventListener('click', () => {
    const anyOpen = !inspectorEl.classList.contains('collapsed') || !headerCardEl.classList.contains('collapsed') || !floorPanelEl.classList.contains('collapsed') || !camDockEl.classList.contains('collapsed') || !toolsGroupEl.classList.contains('hidden');
    setAllPanels(!anyOpen);
  });
  const tabRooms = document.getElementById('tab-rooms'), tabStaff = document.getElementById('tab-staff');
  const panelRoomsWrap = document.getElementById('panel-rooms-wrap'), panelStaffWrap = document.getElementById('panel-staff-wrap');
  function setInspectorTab(mode) {
    const isStaff = mode === 'staff';
    panelRoomsWrap.classList.toggle('hidden', isStaff);
    panelStaffWrap.classList.toggle('hidden', !isStaff);
    tabRooms.className = isStaff
      ? 'px-2 py-1 rounded-lg text-[11px] font-medium text-gray-300 hover:text-white border border-transparent transition'
      : 'px-2 py-1 rounded-lg text-[11px] font-medium bg-amber-400/20 text-amber-200 border border-amber-400/40 transition';
    tabStaff.className = isStaff
      ? 'px-2 py-1 rounded-lg text-[11px] font-medium bg-amber-400/20 text-amber-200 border border-amber-400/40 transition'
      : 'px-2 py-1 rounded-lg text-[11px] font-medium text-gray-300 hover:text-white border border-transparent transition';
  }
  tabRooms.addEventListener('click', () => setInspectorTab('rooms'));
  tabStaff.addEventListener('click', () => setInspectorTab('staff'));

  document.getElementById('btn-toggle-inspector').addEventListener('click', () => { inspectorEl.classList.toggle('collapsed'); syncAllHudLabel(); });

  function toggleStaffPanel(forceOpen) {
    const isCollapsed = inspectorEl.classList.contains('collapsed');
    const isOnStaff = !panelStaffWrap.classList.contains('hidden');
    const shouldOpen = forceOpen !== undefined ? forceOpen : (isCollapsed || !isOnStaff);
    if (shouldOpen) {
      setInspectorTab('staff');
      inspectorEl.classList.remove('collapsed');
    } else {
      inspectorEl.classList.add('collapsed');
    }
    syncAllHudLabel();
  }

  renderInspector('all');

  return {
    selectFloor,
    syncFloorUi,
    setExplode,
    setGroundTransparency,
    setShellCutaway,
    setLighting,
    updateAutoRotateBtn,
    setInspectorTab,
    toggleStaffPanel,
  };
}
