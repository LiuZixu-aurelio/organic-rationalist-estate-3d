import { state, planState } from '../core/state.js';
import { PLAN_DATA } from '../data/cadFloorplans.js';

const planLayer = document.getElementById('plan-view-layer');
const planSvg = document.getElementById('plan-svg');
const planTooltip = document.getElementById('plan-tooltip');
const ptName = document.getElementById('pt-name'), ptArea = document.getElementById('pt-area');
const ptMeta = document.getElementById('pt-meta'), ptExtra = document.getElementById('pt-extra');
const btnTogglePlan = document.getElementById('btn-toggle-plan');
const lblPlanMode = document.getElementById('lbl-plan-mode');

let _selectFloor = () => {};

export function renderPlanView(floorKey) {
  const data = PLAN_DATA[floorKey] || PLAN_DATA.all;
  document.querySelectorAll('.plan-floor-btn').forEach(b => {
    const on = b.dataset.planFloor === floorKey;
    b.classList.toggle('bg-amber-400/25', on);
    b.classList.toggle('text-amber-200', on);
    b.classList.toggle('border', on);
    b.classList.toggle('border-amber-400/50', on);
  });

  const vw = data.w + 10, vh = data.h + 10;
  const vbW = vw / planState.zoom, vbH = vh / planState.zoom;
  const vbX = data.cx - vbW / 2 - planState.panX;
  const vbY = data.cz - vbH / 2 - planState.panY;
  planSvg.setAttribute('viewBox', `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`);

  const isLarge = data.w > 60;
  const gridStep = isLarge ? 10 : 2;
  const fontBase = isLarge ? 1.85 : 0.82;
  const strokeBase = isLarge ? 0.22 : 0.09;

  let out = `<defs>
    <pattern id="cadGrid" width="${gridStep}" height="${gridStep}" patternUnits="userSpaceOnUse">
      <path d="M ${gridStep} 0 L 0 0 0 ${gridStep}" fill="none" stroke="rgba(148,163,184,0.11)" stroke-width="${isLarge ? 0.12 : 0.04}"/>
    </pattern>
  </defs>`;
  out += `<rect x="${data.cx - data.w}" y="${data.cz - data.h}" width="${data.w * 2}" height="${data.h * 2}" fill="url(#cadGrid)"/>`;

  // Main building outer slab outline for 1F-5F & roof
  if (data.isMain) {
    out += `<rect x="-20" y="-12.5" width="40" height="25" rx="1.6" fill="#171d26" stroke="#d8b57c" stroke-width="0.22" stroke-dasharray="0.6 0.35"/>`;
    out += `<rect x="-19.2" y="-11.8" width="38.4" height="23.6" fill="rgba(26,32,42,0.72)" stroke="rgba(125,211,252,0.55)" stroke-width="0.14"/>`;
  }

  // Rooms
  (data.rooms || []).forEach(r => {
    const sel = planState.selectedId === r.id ? ' selected' : '';
    if (r.circle) {
      const rcx = r.x + r.w / 2, rcz = r.z + r.d / 2;
      out += `<ellipse data-rid="${r.id}" class="plan-room${sel}" cx="${rcx}" cy="${rcz}" rx="${r.w / 2}" ry="${r.d / 2}" fill="${r.fill}" fill-opacity="0.72" stroke="${r.stroke}" stroke-width="${strokeBase * 1.4}"/>`;
    } else {
      const isCor = r.kind === 'corridor';
      const dashAttr = isCor ? ` stroke-dasharray="${isLarge ? '1.1 0.65' : '0.36 0.22'}"` : '';
      out += `<rect data-rid="${r.id}" class="plan-room${sel}" x="${r.x}" y="${r.z}" width="${r.w}" height="${r.d}" rx="${isLarge ? 0.35 : 0.10}" fill="${r.fill}" fill-opacity="${isCor ? '0.45' : '0.78'}" stroke="${r.stroke}" stroke-width="${strokeBase * (isCor ? 1.0 : 1.35)}"${dashAttr}/>`;
    }
  });

  // Structural 5m rational column grid + Central spiral staircase & elevator core on main building floors
  if (data.isMain && floorKey !== 'roof') {
    [-19.2, -10, 0, 10, 19.2].forEach(cx => {
      [-11.8, 0, 11.8].forEach(cz => {
        if (cx === 0 && cz === 0) return;
        out += `<rect x="${cx - 0.18}" y="${cz - 0.18}" width="0.36" height="0.36" fill="#d8b57c" opacity="0.85"/>`;
      });
    });
    // Spiral staircase + Elevator shaft
    out += `<circle cx="0" cy="0" r="2.6" fill="rgba(216,181,124,0.16)" stroke="#d8b57c" stroke-width="0.14"/>`;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      out += `<line x1="${(Math.cos(a) * 0.55).toFixed(2)}" y1="${(Math.sin(a) * 0.55).toFixed(2)}" x2="${(Math.cos(a) * 2.55).toFixed(2)}" y2="${(Math.sin(a) * 2.55).toFixed(2)}" stroke="rgba(216,181,124,0.5)" stroke-width="0.06"/>`;
    }
    out += `<text x="0" y="0.25" text-anchor="middle" fill="#f5d08a" font-size="0.62" font-weight="600">螺旋梯</text>`;
    out += `<rect x="-5.8" y="-3.8" width="2.6" height="2.6" fill="#1e242d" stroke="#d8b57c" stroke-width="0.14"/>`;
    out += `<line x1="-5.8" y1="-3.8" x2="-3.2" y2="-1.2" stroke="rgba(216,181,124,0.45)" stroke-width="0.08"/>`;
    out += `<line x1="-3.2" y1="-3.8" x2="-5.8" y2="-1.2" stroke="rgba(216,181,124,0.45)" stroke-width="0.08"/>`;
    out += `<text x="-4.5" y="-2.25" text-anchor="middle" fill="#cbd5e1" font-size="0.58">电梯</text>`;
  }

  // Special 3F 45° diagonal sculptural walls
  (data.diags || []).forEach(([x1, z1, x2, z2]) => {
    out += `<line x1="${x1}" y1="${z1}" x2="${x2}" y2="${z2}" stroke="#f5c86b" stroke-width="0.26" stroke-linecap="round"/>`;
  });

  // Special 1F Sunken Circular Pit
  (data.arcs || []).forEach(a => {
    out += `<circle cx="${a.cx}" cy="${a.cz}" r="${a.r}" fill="rgba(216,181,124,0.12)" stroke="#f5d08a" stroke-width="0.16" stroke-dasharray="0.45 0.25"/>`;
  });

  // Architectural CAD Door Swings (Amber 90° arcs & Cyan pocket tracks!)
  (data.doors || []).forEach(d => {
    const dx = d.x2 - d.x1, dz = d.z2 - d.z1;
    const dw = Math.hypot(dx, dz);
    const sw = isLarge ? 0.26 : 0.10;
    if (d.type === 'pocket') {
      out += `<line x1="${d.x1}" y1="${d.z1}" x2="${d.x2}" y2="${d.z2}" stroke="#56ccf2" stroke-width="${sw * 1.8}" stroke-dasharray="${isLarge ? '0.9 0.5' : '0.32 0.18'}"/>`;
    } else if (d.type === 'double') {
      const mx = (d.x1 + d.x2) / 2, mz = (d.z1 + d.z2) / 2;
      const hw = dw / 2;
      const nx = d.swing[0], nz = d.swing[1];
      const p1x = d.x1 + nx * hw, p1z = d.z1 + nz * hw;
      const p2x = d.x2 + nx * hw, p2z = d.z2 + nz * hw;
      out += `<line x1="${d.x1}" y1="${d.z1}" x2="${p1x.toFixed(2)}" y2="${p1z.toFixed(2)}" stroke="#f5c86b" stroke-width="${sw * 1.3}"/>`;
      out += `<path d="M ${mx.toFixed(2)} ${mz.toFixed(2)} Q ${(mx + nx * hw * 0.72).toFixed(2)} ${(mz + nz * hw * 0.72).toFixed(2)} ${p1x.toFixed(2)} ${p1z.toFixed(2)}" fill="none" stroke="#f5c86b" stroke-width="${sw}" stroke-dasharray="${isLarge ? '0.6 0.4' : '0.22 0.16'}"/>`;
      out += `<line x1="${d.x2}" y1="${d.z2}" x2="${p2x.toFixed(2)}" y2="${p2z.toFixed(2)}" stroke="#f5c86b" stroke-width="${sw * 1.3}"/>`;
      out += `<path d="M ${mx.toFixed(2)} ${mz.toFixed(2)} Q ${(mx + nx * hw * 0.72).toFixed(2)} ${(mz + nz * hw * 0.72).toFixed(2)} ${p2x.toFixed(2)} ${p2z.toFixed(2)}" fill="none" stroke="#f5c86b" stroke-width="${sw}" stroke-dasharray="${isLarge ? '0.6 0.4' : '0.22 0.16'}"/>`;
    } else {
      const isStart = (d.hinge || 'start') === 'start';
      const hx = isStart ? d.x1 : d.x2, hz = isStart ? d.z1 : d.z2;
      const ox = isStart ? d.x2 : d.x1, oz = isStart ? d.z2 : d.z1;
      const nx = d.swing[0], nz = d.swing[1];
      const px = hx + nx * dw, pz = hz + nz * dw;
      out += `<line x1="${hx}" y1="${hz}" x2="${px.toFixed(2)}" y2="${pz.toFixed(2)}" stroke="#f5c86b" stroke-width="${sw * 1.3}"/>`;
      out += `<path d="M ${ox} ${oz} Q ${(ox + nx * dw * 0.72).toFixed(2)} ${(oz + nz * dw * 0.72).toFixed(2)} ${px.toFixed(2)} ${pz.toFixed(2)}" fill="none" stroke="#f5c86b" stroke-width="${sw}" stroke-dasharray="${isLarge ? '0.6 0.4' : '0.22 0.16'}"/>`;
    }
  });

  // Circulation flow lines when state.showFlows is enabled
  if (state.showFlows && data.flows) {
    data.flows.forEach(fl => {
      const dStr = fl.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
      out += `<path d="${dStr}" fill="none" stroke="${fl.color}" stroke-width="${isLarge ? 0.55 : 0.2}" stroke-dasharray="${isLarge ? '1.8 1.0' : '0.6 0.35'}" opacity="0.88"/>`;
    });
  }

  // Per-zone Name + Area (㎡) labels when state.showLabels is enabled
  if (state.showLabels) {
    (data.rooms || []).forEach(r => {
      const lx = r.x + r.w / 2;
      const ly = r.z + r.d / 2;
      const tinyStrip = !isLarge && (r.w < 2.2 || r.d < 2.5);
      if (tinyStrip) return;
      const smallRoom = !isLarge && (r.w < 4.2 || r.d < 4.0);
      const fName = smallRoom ? fontBase * 0.68 : fontBase;
      const fArea = smallRoom ? fontBase * 0.64 : fontBase * 0.86;
      out += `<g pointer-events="none">`;
      out += `<text x="${lx.toFixed(2)}" y="${(ly - fName * 0.25).toFixed(2)}" text-anchor="middle" fill="#f8fafc" font-size="${fName.toFixed(2)}" font-weight="600" style="text-shadow:0 1px 3px rgba(0,0,0,0.9)">${r.name}</text>`;
      out += `<text x="${lx.toFixed(2)}" y="${(ly + fArea * 0.95).toFixed(2)}" text-anchor="middle" fill="#f5d08a" font-size="${fArea.toFixed(2)}" font-weight="700" font-family="ui-monospace,monospace" style="text-shadow:0 1px 3px rgba(0,0,0,0.9)">${r.area}</text>`;
      out += `</g>`;
    });
  }

  // Architectural Title + North Arrow + Metric Scale Bar inside SVG
  const titleY = data.cz - data.h / 2 - (isLarge ? 2.2 : 1.1);
  out += `<text x="${data.cx}" y="${titleY.toFixed(2)}" text-anchor="middle" fill="#d8b57c" font-size="${(fontBase * 1.15).toFixed(2)}" font-weight="600">${data.title}</text>`;
  const compassX = data.cx + data.w / 2 + (isLarge ? 1.8 : 0.9), compassY = data.cz - data.h / 2 + (isLarge ? 3.5 : 1.8);
  const cr = isLarge ? 2.2 : 0.95;
  out += `<g transform="translate(${compassX.toFixed(2)},${compassY.toFixed(2)})">
    <circle r="${cr}" fill="rgba(14,17,22,0.75)" stroke="#d8b57c" stroke-width="${strokeBase}"/>
    <polygon points="0,${-cr * 0.75} ${cr * 0.3},${cr * 0.4} 0,${cr * 0.15} ${-cr * 0.3},${cr * 0.4}" fill="#d8b57c"/>
    <text y="${-cr - (isLarge ? 0.7 : 0.3)}" text-anchor="middle" fill="#d8b57c" font-size="${(fontBase * 0.95).toFixed(2)}" font-weight="700">N</text>
  </g>`;

  // Exterior CAD Dimension Lines (datum width & depth)
  if (data.isMain) {
    const dx1 = -19.2, dx2 = 19.2, dy = 13.4;
    const vy1 = -11.8, vy2 = 11.8, vx = -21.2;
    out += `<g stroke="rgba(216,181,124,0.7)" stroke-width="0.09" fill="none">
      <line x1="${dx1}" y1="${dy}" x2="${dx2}" y2="${dy}"/>
      <line x1="${dx1}" y1="${dy-0.45}" x2="${dx1}" y2="${dy+0.45}"/>
      <line x1="${dx2}" y1="${dy-0.45}" x2="${dx2}" y2="${dy+0.45}"/>
      <line x1="${vx}" y1="${vy1}" x2="${vx}" y2="${vy2}"/>
      <line x1="${vx-0.45}" y1="${vy1}" x2="${vx+0.45}" y2="${vy1}"/>
      <line x1="${vx-0.45}" y1="${vy2}" x2="${vx+0.45}" y2="${vy2}"/>
    </g>`;
    out += `<text x="0" y="${dy + 1.05}" text-anchor="middle" fill="#d8b57c" font-size="0.72" font-family="ui-monospace,monospace">38.4m (外廓40.0m)</text>`;
    out += `<text x="${vx - 0.85}" y="0" text-anchor="middle" fill="#d8b57c" font-size="0.72" font-family="ui-monospace,monospace" transform="rotate(-90 ${(vx-0.85).toFixed(2)} 0)">23.6m (外廓25.0m)</text>`;
  } else {
    const hw = (floorKey === 'all' ? 50 : 46);
    const hh = (floorKey === 'all' ? 50 : 45);
    const dy = hh + 3.2, vx = -hw - 3.2;
    out += `<g stroke="rgba(216,181,124,0.7)" stroke-width="0.22" fill="none">
      <line x1="${-hw}" y1="${dy}" x2="${hw}" y2="${dy}"/>
      <line x1="${-hw}" y1="${dy-1.2}" x2="${-hw}" y2="${dy+1.2}"/>
      <line x1="${hw}" y1="${dy-1.2}" x2="${hw}" y2="${dy+1.2}"/>
      <line x1="${vx}" y1="${-hh}" x2="${vx}" y2="${hh}"/>
      <line x1="${vx-1.2}" y1="${-hh}" x2="${vx+1.2}" y2="${-hh}"/>
      <line x1="${vx-1.2}" y1="${hh}" x2="${vx+1.2}" y2="${hh}"/>
    </g>`;
    out += `<text x="0" y="${dy + 2.4}" text-anchor="middle" fill="#d8b57c" font-size="1.9" font-family="ui-monospace,monospace">${(hw*2).toFixed(1)}m</text>`;
    out += `<text x="${vx - 2.2}" y="0" text-anchor="middle" fill="#d8b57c" font-size="1.9" font-family="ui-monospace,monospace" transform="rotate(-90 ${(vx-2.2).toFixed(2)} 0)">${(hh*2).toFixed(1)}m</text>`;
  }

  planSvg.innerHTML = out;

  // Bind hover & click detail tooltip on every room polygon
  planSvg.querySelectorAll('.plan-room').forEach(el => {
    const r = (data.rooms || []).find(rm => rm.id === el.dataset.rid);
    if (!r) return;
    const showTip = () => {
      ptName.textContent = r.name;
      ptArea.textContent = r.area;
      ptMeta.textContent = `${r.note || ''}${r.door ? ' · 门向：' + r.door : ''}`;
      ptExtra.textContent = r.staff ? `运维对应：${r.staff}` : '滚轮缩放 · 拖拽平移 · 点击锁定该区域';
      planTooltip.classList.remove('hidden-tip');
    };
    el.addEventListener('mouseenter', showTip);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      planState.selectedId = r.id;
      showTip();
      renderPlanView(state.activeFloor);
    });
  });
}

export function setPlanMode(enabled) {
  planState.active = enabled;
  planLayer.classList.toggle('active', enabled);
  btnTogglePlan.classList.toggle('active-mode', enabled);
  lblPlanMode.textContent = enabled ? '返回3D' : '平面模式';
  if (enabled) {
    planState.zoom = 1; planState.panX = 0; planState.panY = 0; planState.selectedId = null;
    renderPlanView(state.activeFloor);
  } else {
    planTooltip.classList.add('hidden-tip');
  }
}


export function initPlanView({ selectFloor } = {}) {
  if (selectFloor) _selectFloor = selectFloor;
  btnTogglePlan.addEventListener('click', () => setPlanMode(!planState.active));
  document.querySelectorAll('.plan-floor-btn').forEach(b => {
    b.addEventListener('click', () => {
      planState.zoom = 1; planState.panX = 0; planState.panY = 0; planState.selectedId = null;
      planTooltip.classList.add('hidden-tip');
      _selectFloor(b.dataset.planFloor);
    });
  });

  planLayer.addEventListener('wheel', (e) => {
    if (!planState.active) return;
    e.preventDefault();
    planState.zoom = Math.max(0.65, Math.min(3.5, planState.zoom * (e.deltaY > 0 ? 0.9 : 1.11)));
    renderPlanView(state.activeFloor);
  }, { passive: false });
  planLayer.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#plan-floor-strip')) return;
    planState.isDragging = true; planState.lastX = e.clientX; planState.lastY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (!planState.active || !planState.isDragging) return;
    const data = PLAN_DATA[state.activeFloor] || PLAN_DATA.all;
    const scale = ((data.w + 10) / planState.zoom) / Math.max(400, window.innerWidth);
    planState.panX += (e.clientX - planState.lastX) * scale;
    planState.panY += (e.clientY - planState.lastY) * scale;
    planState.lastX = e.clientX; planState.lastY = e.clientY;
    renderPlanView(state.activeFloor);
  });
  window.addEventListener('pointerup', () => { planState.isDragging = false; });
  planLayer.addEventListener('dblclick', () => {
    planState.zoom = 1; planState.panX = 0; planState.panY = 0;
    renderPlanView(state.activeFloor);
  });

}
