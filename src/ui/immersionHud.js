import { fpState } from '../core/state.js';
import {
  staffEntities,
  DEPT_META,
  detectFloorKeyFromFeetY,
  worldToFloorLocal,
  resolveRoomLabel,
  getStaffWorldPos,
} from '../world/staff.js';
import { yuanyuan, getYuanyuanWorldPos } from '../world/hostess.js';
import * as THREE from 'three';

let bannerEl = null;
let bannerTitleEl = null;
let bannerSubEl = null;
let minimapWrapEl = null;
let minimapCanvas = null;
let minimapCtx = null;
let minimapFloorEl = null;

let _lastRoomKey = '';
let _bannerTimer = 0;
let _mapAccum = 0;
const _tmpStaffPos = new THREE.Vector3();

const FLOOR_SUBTITLES = {
  all:  '10,000㎡ 有机理性主义私家园林',
  '1F': '礼宾玄关 · 客厅宴会与双厨',
  '2F': '椭圆光廊 · 钢琴圆厅与五卧套房',
  '3F': '45°艺术长廊 · 藏书阁与董事沙龙',
  '4F': '空中双微院 · 康养手作休闲层',
  '5F': '同心弧云端主卧 · 270°空中露台',
  roof: '屋顶星空廊架与高空生态花园',
  B1:   '8,280㎡ 68车位全域超跑地库',
  B2:   '8,280㎡ 泳池球馆影院酒窖综合馆',
};

export function showToastBanner(title, subtitle = '', duration = 2.6) {
  if (!bannerEl) return;
  if (bannerTitleEl) bannerTitleEl.textContent = title;
  if (bannerSubEl) bannerSubEl.textContent = subtitle;
  bannerEl.classList.remove('opacity-0', '-translate-y-3', 'pointer-events-none');
  bannerEl.classList.add('opacity-100', 'translate-y-0');
  _bannerTimer = duration;
}

function drawMinimap(floorKey) {
  if (!minimapCtx || !minimapCanvas) return;
  const ctx = minimapCtx;
  const size = minimapCanvas.width;
  const r = size * 0.5;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r - 2, 0, Math.PI * 2);
  ctx.clip();

  // Dark translucent radar backdrop
  ctx.fillStyle = 'rgba(11, 15, 22, 0.78)';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric range rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  [r * 0.36, r * 0.70].forEach((rr) => {
    ctx.beginPath();
    ctx.arc(r, r, rr, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Scale: meters -> radar pixels (wider range in courtyard / underground)
  const rangeMeters = (floorKey === 'all' || floorKey === 'B1' || floorKey === 'B2') ? 46 : 24;
  const scale = (r - 8) / rangeMeters;

  // Player-centered rotated frame (forward = UP!)
  const px = fpState.pos.x;
  const pz = fpState.pos.z;
  const yaw = fpState.yaw;

  const toMap = (wx, wz) => {
    const dx = wx - px;
    const dz = wz - pz;
    // Camera forward is (-sin(yaw), -cos(yaw)); right is (cos(yaw), -sin(yaw))
    const rx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const ry = dx * Math.sin(yaw) + dz * Math.cos(yaw); // negative forward -> up (-y)
    return [r + rx * scale, r + ry * scale];
  };

  // Draw villa main footprint outline (world x ∈ [-20, 20], z ∈ [-14, 11])
  const corners = [[-20, -14], [20, -14], [20, 11], [-20, 11]].map(([x, z]) => toMap(x, z));
  ctx.fillStyle = 'rgba(216, 181, 124, 0.12)';
  ctx.strokeStyle = 'rgba(216, 181, 124, 0.50)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(corners[0][0], corners[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i][0], corners[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // If courtyard/B1/B2, also draw outer estate boundary
  if (floorKey === 'all' || floorKey === 'B1' || floorKey === 'B2') {
    const bLim = floorKey === 'all' ? 50 : 46;
    const outer = [[-bLim, -bLim], [bLim, -bLim], [bLim, bLim], [-bLim, bLim]].map(([x, z]) => toMap(x, z));
    ctx.strokeStyle = floorKey === 'all' ? 'rgba(74, 222, 128, 0.35)' : 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(outer[0][0], outer[0][1]);
    for (let i = 1; i < 4; i++) ctx.lineTo(outer[i][0], outer[i][1]);
    ctx.closePath();
    ctx.stroke();
  }

  // Spiral staircase marker at world (0, -1.5)
  const [sx, sy] = toMap(0, -1.5);
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(4, 2.9 * scale), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 200, 107, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#f5c86b';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Panoramic elevator marker at world (-4.5, -4.0)
  const [ex, ey] = toMap(-4.5, -4.0);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.2;
  ctx.fillRect(ex - 3.5, ey - 3.5, 7, 7);
  ctx.strokeRect(ex - 3.5, ey - 3.5, 7, 7);

  // Staff dots on current floor
  for (let i = 0; i < staffEntities.length; i++) {
    const st = staffEntities[i];
    if (!st.grp.visible) continue;
    if (st.floorKey !== floorKey && !(floorKey === '1F' && st.floorKey === 'all')) continue;
    getStaffWorldPos(st, _tmpStaffPos);
    const [nx, ny] = toMap(_tmpStaffPos.x, _tmpStaffPos.z);
    ctx.beginPath();
    ctx.arc(nx, ny, st.status === 'following' ? 3.8 : 2.8, 0, Math.PI * 2);
    ctx.fillStyle = st.status === 'following' ? '#fcd34d' : (DEPT_META[st.dept]?.color || '#fff');
    ctx.fill();
  }

  // Hostess Yuanyuan rose-gold star dot on current floor (or when co-riding!)
  if (yuanyuan.grp.visible && (yuanyuan.floorKey === floorKey || yuanyuan.status === 'following' || (floorKey === '1F' && yuanyuan.floorKey === 'all'))) {
    getYuanyuanWorldPos(_tmpStaffPos);
    const [yx, yy] = toMap(_tmpStaffPos.x, _tmpStaffPos.z);
    ctx.beginPath();
    ctx.arc(yx, yy, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(249, 168, 212, 0.32)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(yx, yy, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#f472b6';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // Player FOV cone (pointing UP)
  ctx.fillStyle = 'rgba(245, 208, 138, 0.18)';
  ctx.beginPath();
  ctx.moveTo(r, r);
  ctx.arc(r, r, 26, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.closePath();
  ctx.fill();

  // Player center arrow
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(r, r - 6);
  ctx.lineTo(r + 4.2, r + 4.5);
  ctx.lineTo(r, r + 2);
  ctx.lineTo(r - 4.2, r + 4.5);
  ctx.closePath();
  ctx.fill();

  // North compass indicator rotating around bezel
  const northAng = -yaw - Math.PI / 2;
  const nx = r + Math.cos(northAng) * (r - 10);
  const ny = r + Math.sin(northAng) * (r - 10);
  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 9px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', nx, ny);

  ctx.restore();

  // Outer subtle gold ring
  ctx.strokeStyle = 'rgba(216, 181, 124, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(r, r, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  if (minimapFloorEl) {
    minimapFloorEl.textContent = floorKey === 'all' ? '庭院' : floorKey;
  }
}

export function initImmersionHud({ onTouchInteract } = {}) {
  if (typeof document === 'undefined') return;
  bannerEl = document.getElementById('fp-room-banner');
  bannerTitleEl = document.getElementById('fp-room-banner-title');
  bannerSubEl = document.getElementById('fp-room-banner-sub');
  minimapWrapEl = document.getElementById('fp-minimap-wrap');
  minimapCanvas = document.getElementById('fp-minimap-canvas');
  minimapFloorEl = document.getElementById('fp-minimap-floor');
  if (minimapCanvas) minimapCtx = minimapCanvas.getContext('2d');

  // Virtual touch joystick for mobile/tablet immersion
  const joyZone = document.getElementById('fp-touch-joy');
  const joyKnob = document.getElementById('fp-touch-knob');
  const touchActBtn = document.getElementById('fp-touch-interact');
  if (joyZone && joyKnob) {
    let activeId = null;
    let cx = 0;
    let cy = 0;
    const maxR = 36;
    joyZone.addEventListener('touchstart', (e) => {
      if (activeId !== null) return;
      const t = e.changedTouches[0];
      activeId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      cx = rect.left + rect.width * 0.5;
      cy = rect.top + rect.height * 0.5;
    }, { passive: true });
    joyZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== activeId) continue;
        const dx = Math.max(-maxR, Math.min(maxR, t.clientX - cx));
        const dy = Math.max(-maxR, Math.min(maxR, t.clientY - cy));
        fpState.touchMoveX = dx / maxR;
        fpState.touchMoveZ = -dy / maxR;
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      }
    }, { passive: true });
    const resetJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== activeId) continue;
        activeId = null;
        fpState.touchMoveX = 0;
        fpState.touchMoveZ = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      }
    };
    joyZone.addEventListener('touchend', resetJoy, { passive: true });
    joyZone.addEventListener('touchcancel', resetJoy, { passive: true });
  }
  if (touchActBtn && onTouchInteract) {
    touchActBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onTouchInteract();
    });
  }
}

export function updateImmersionHud(dt) {
  const isTouch = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const touchControls = document.getElementById('fp-touch-controls');
  if (touchControls) {
    touchControls.classList.toggle('hidden', !fpState.active || !isTouch);
  }

  if (!fpState.active) {
    if (minimapWrapEl) minimapWrapEl.classList.add('hidden');
    if (bannerEl) bannerEl.classList.add('opacity-0', '-translate-y-3', 'pointer-events-none');
    _lastRoomKey = '';
    return;
  }

  if (minimapWrapEl) minimapWrapEl.classList.remove('hidden');

  // Detect room arrival transitions -> show calm architectural room arrival banner
  const floorKey = detectFloorKeyFromFeetY(fpState.pos.x, fpState.feetY, fpState.pos.z);
  const lp = worldToFloorLocal(floorKey, fpState.pos.x, fpState.pos.z);
  const roomName = resolveRoomLabel(floorKey, lp.x, lp.z);
  const roomKey = `${floorKey}|${roomName}`;

  if (roomKey !== _lastRoomKey && !fpState.inElevator) {
    _lastRoomKey = roomKey;
    const fLabel = floorKey === 'all' ? '庄园庭院' : floorKey;
    showToastBanner(`${fLabel} · ${roomName}`, FLOOR_SUBTITLES[floorKey] || '', 2.6);
  }

  if (_bannerTimer > 0) {
    _bannerTimer -= dt;
    if (_bannerTimer <= 0 && bannerEl) {
      bannerEl.classList.add('opacity-0', '-translate-y-3', 'pointer-events-none');
      bannerEl.classList.remove('opacity-100', 'translate-y-0');
    }
  }

  // Redraw radar minimap at ~16 Hz
  _mapAccum += dt;
  if (_mapAccum >= 0.06) {
    _mapAccum = 0;
    drawMinimap(floorKey);
  }
}
