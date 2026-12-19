import { COURT } from './court.js';
import { inKitchen } from './rules.js';
/** A player in their kitchen with a ball still in the air coming to them: a volley there would be a fault. */
export const volleyBanned = (game, side) => inKitchen(game.players[side]) && game.phase === 'rally' && game.lastHitter !== side && game.bounces === 0;
import { suggestShot } from './coach.js';
import { SWEET } from './shots.js';
import { controlsLayout, aimPreview, standFor, smashStand } from './controls.js';
import { drawPerson, charById, LOOKS, withOutfit } from './people.js';

const WORLD = { x0: -1.5, y0: -1.8, w: 9.1, h: 17.0 };
const COL = { grass: '#3d9a5e', grass2: '#2f8550', apron: '#4f7fb0', court: '#2f6fb5', kitchen: '#4b95d8', ball: '#f5e03b', ballEdge: '#b8a21a', P: '#ff6b4a', A: '#6c5ce7' };
const FONT = '"Baloo 2", system-ui, sans-serif';

/** padTop / padBot: screen space kept free for the on-screen controls (top-down view). */
export function fitView(cssW, cssH, padTop = 0, padBot = 0) {
  const h = Math.max(1, cssH - padTop - padBot);
  const scale = Math.min(cssW / WORLD.w, h / WORLD.h);
  const ox = (cssW - WORLD.w * scale) / 2, oy = padTop + (h - WORLD.h * scale) / 2;
  // proj(x, y, z) -> [screenX, screenY, px per metre there]; height is drawn as a lift
  const proj = (x, y, z = 0) => [ox + (x - WORLD.x0) * scale, oy + (y - WORLD.y0) * scale - z * scale * 0.55, scale];
  return { W: cssW, H: cssH, scale, ox, oy, proj, cam: false };
}

/** Camera low behind your baseline, tilted down, like a TV / console sports game. */
export const CAM = { back: 3.5, height: 6.5, pitch: 0.62, widthM: 5.6, gap: 0.15 };
export function camView(cssW, cssH, camX = COURT.W / 2) {
  const { back, height, pitch } = CAM, cs = Math.cos(pitch), sn = Math.sin(pitch), Yc = COURT.L + back;
  const raw = (x, y, z) => { const dy = Yc - y, dz = z - height, f = dy * cs - dz * sn; return [(x - camX) / f, (dy * sn + dz * cs) / f, 1 / f]; };
  const F = Math.min(cssW / CAM.widthM / raw(0, COURT.L, 0)[2], cssH * 1.25); // near baseline (plus a little) fills the width
  const nearY = raw(0, COURT.L, 0)[1], bottomGap = Math.max(100, cssH * CAM.gap);
  const cy = cssH - bottomGap + F * nearY, cx = cssW / 2;
  const proj = (x, y, z = 0) => { const [a, b, k] = raw(x, y, z); return [cx + F * a, cy - F * b, F * k]; };
  const horizon = cy - F * Math.tan(pitch);
  return { W: cssW, H: cssH, scale: proj(3, COURT.NET, 0)[2], proj, cam: true, camX, horizon };
}
export const toScreen = (v, x, y) => v.proj(x, y, 0);

/** Fill a polygon of court points (x, y, z?). */
function poly(ctx, v, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => { const [x, y] = v.proj(p[0], p[1], p[2] || 0); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.closePath();
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function seg(ctx, v, a, b) { const p = v.proj(...a), q = v.proj(...b); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
/** A circle lying on the court, as a projected outline. */
function groundCircle(ctx, v, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, [sx, sy] = v.proj(x + Math.cos(a) * r, y + Math.sin(a) * r * (v.cam ? 1 : 0.62), 0); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }
  ctx.closePath();
}

const NAMES = { drive: 'Drive', dink: 'Dink', drop: 'Drop', lob: 'Lob', flick: 'Flick' };

function icon(ctx, kind, x, y, k) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2.2 * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'up') { ctx.moveTo(-6 * k, 1 * k); ctx.lineTo(0, -5 * k); ctx.lineTo(6 * k, 1 * k); ctx.moveTo(-6 * k, 6 * k); ctx.lineTo(0, 0); ctx.lineTo(6 * k, 6 * k); ctx.stroke(); }
  else if (kind === 'down') { ctx.moveTo(0, -6 * k); ctx.lineTo(0, 3 * k); ctx.moveTo(-5 * k, -1 * k); ctx.lineTo(0, 4 * k); ctx.lineTo(5 * k, -1 * k); ctx.moveTo(-6 * k, 7 * k); ctx.lineTo(6 * k, 7 * k); ctx.stroke(); }
  else if (kind === 'drop') { ctx.moveTo(-7 * k, 5 * k); ctx.quadraticCurveTo(-2 * k, -9 * k, 5 * k, 3 * k); ctx.moveTo(1.5 * k, 3 * k); ctx.lineTo(5 * k, 3.5 * k); ctx.lineTo(5.5 * k, 0); ctx.moveTo(-8 * k, 7 * k); ctx.lineTo(8 * k, 7 * k); ctx.stroke(); }
  else if (kind === 'hand') { ctx.moveTo(-7 * k, -2 * k); ctx.lineTo(7 * k, -2 * k); ctx.lineTo(3.5 * k, -5.5 * k); ctx.moveTo(7 * k, 3 * k); ctx.lineTo(-7 * k, 3 * k); ctx.lineTo(-3.5 * k, 6.5 * k); ctx.stroke(); }
  else if (kind === 'bolt') { ctx.moveTo(2 * k, -8 * k); ctx.lineTo(-5 * k, 1 * k); ctx.lineTo(0, 1 * k); ctx.lineTo(-2 * k, 8 * k); ctx.lineTo(5 * k, -1 * k); ctx.lineTo(0, -1 * k); ctx.closePath(); ctx.fill(); }
  else { ctx.rotate(-0.6); ctx.ellipse(0, -3 * k, 5 * k, 6.5 * k, 0, 0, 7); ctx.fill(); ctx.fillRect(-1.5 * k, 3 * k, 3 * k, 7 * k); }
  ctx.restore();
}

/** Joystick + shot buttons for one side, drawn in P's screen frame (A's are drawn turned 180°). */
function controlSet(ctx, v, game, set, side, vis, mirrorPt) {
  const p = game.players[side], sp = game.spot, mine = game.phase === 'rally' && sp?.side === side && game.lastHitter !== side;
  const hint = suggestShot(game, side)?.kind, blink = 0.5 + 0.5 * Math.sin(performance.now() / 110);
  const high = mine && (sp.z > 0.95 || sp.air || (game.spotAir?.side === side && game.bounces === 0) || (game.ball.z > 1.3 && (side === 'P' ? game.ball.y > COURT.NET : game.ball.y < COURT.NET)));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const b of set.btns) {
    const k = b.r / 30;
    if (b.kind === 'hand') { // Thuận tay / Trái tay switch: stays until tapped again
      const bh = p.hand === 'bh';
      ctx.fillStyle = bh ? 'rgba(122, 92, 230, .88)' : 'rgba(18, 28, 40, .74)';
      ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, 7); ctx.fill();
      ctx.strokeStyle = bh ? '#cbb9ff' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle = '#fff';
      icon(ctx, 'hand', b.cx, b.cy - b.r * 0.3, k * 0.75);
      ctx.font = `800 ${Math.round(b.r * 0.3)}px ${FONT}`;
      ctx.fillText(bh ? 'Trái tay' : 'Thuận tay', b.cx, b.cy + b.r * 0.38, b.r * 1.75);
      continue;
    }
    const queued = p.queued === b.kind, smash = (b.kind === 'drive' || b.kind === 'flick') && high;
    ctx.fillStyle = queued ? '#62efa0' : smash ? 'rgba(160, 82, 30, .9)' : b.big && mine && !p.queued ? '#4fdc8b' : 'rgba(18, 28, 40, .74)';
    ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = smash ? '#ffb26b' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
    if (hint === b.kind && !queued) { // suggested shot: blinking green ring
      ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * blink; ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r + 4, 0, 7); ctx.stroke(); ctx.restore();
    }
    if (queued && mine) { // ring fills up until the ball reaches the circle
      const f = Math.max(0, Math.min(1, 1 - (sp.at - game.clock) / Math.max(0.1, sp.dur)));
      ctx.strokeStyle = '#eafff2'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r + 5, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
    }
    const dark = queued || (b.big && mine && !p.queued);
    ctx.fillStyle = ctx.strokeStyle = dark ? '#10241a' : '#fff';
    icon(ctx, b.icon, b.cx, b.cy - b.r * 0.28, k * (b.big ? 0.95 : 0.8));
    ctx.font = `800 ${Math.round(b.big ? b.r * 0.42 : b.r * 0.36)}px ${FONT}`;
    ctx.fillText(b.big && high ? 'Smash' : b.label, b.cx, b.cy + b.r * 0.38, b.r * 1.8);
  }
  // joystick: floating base where the thumb went down, faded at its home spot otherwise
  const j = set.joy, live = vis?.joy;
  const [bx, by] = live ? mirrorPt(live.bx, live.by) : [j.cx, j.cy];
  ctx.globalAlpha = live ? 0.9 : 0.55;
  ctx.fillStyle = 'rgba(18, 28, 40, .45)'; ctx.beginPath(); ctx.arc(bx, by, j.r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2; ctx.stroke();
  let kx = 0, ky = 0;
  if (live?.v) { kx = live.v.x * j.r * 0.6; ky = live.v.y * j.r * 0.6; if (set.flip) { kx = -kx; ky = -ky; } }
  ctx.fillStyle = p.auto ? 'rgba(98, 239, 160, .85)' : 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(bx + kx, by + ky, j.r * 0.42, 0, 7); ctx.fill();
  ctx.fillStyle = p.auto ? '#10241a' : '#fff'; ctx.font = `700 ${Math.round(j.r * 0.24)}px ${FONT}`;
  ctx.fillText(p.auto ? 'Vào vị trí' : 'Di chuyển', bx + kx, by + ky + 1, j.r * 0.8);
  ctx.globalAlpha = 1;
  // hint line above the buttons, like "Lob thuận tay · Thả để chốt"
  let msg = '';
  if (p.queued && game.phase === 'rally' && p.charging) msg = 'Giữ nút để lấy lực · Thả tay ở vùng xanh';
  else if (p.queued && game.phase === 'rally') msg = `${sp?.air && game.bounces === 0 ? 'Smash' : `${sp?.volley && game.bounces === 0 ? 'Vô-lê ' : ''}${NAMES[p.queued]} ${p.hand === 'bh' ? 'trái tay' : 'thuận tay'}`} · ${p.locked ? 'Đã chốt hướng' : 'Kéo để ngắm · Thả để chốt'}`;
  else if (mine && game.spotAir?.side === side && game.bounces === 0) msg = 'Bóng bổng! Bấm Smash để đập trên không';
  else if (mine && sp.volley && game.bounces === 0) msg = 'Vô-lê: bấm nút để đánh luôn trên không';
  else if (mine) msg = 'Bấm nút đánh · Di chuyển vào vòng tròn';
  const top = Math.min(...set.btns.filter((b) => b.kind !== 'hand').map((b) => b.cy - b.r));
  // power bar: fills while the button is held; the green zone is the right power for that shot
  const lc = p.lastCharge, recent = lc && lc.c != null && game.clock - lc.at < 0.9;
  const bar = p.queued && p.charge != null ? { kind: p.queued, c: p.charge, live: p.charging } : recent ? { kind: lc.kind, c: lc.c, live: false, off: lc.off } : null;
  if (bar) {
    const [lo, hi] = SWEET[bar.kind] || SWEET.drive, bw = Math.min(190, v.W * 0.46), bh = 14, bx = v.W - 10 - bw, by = top - (msg ? 50 : 30);
    ctx.fillStyle = 'rgba(12, 20, 28, .8)'; rr(ctx, bx - 4, by - 4, bw + 8, bh + 8, 9); ctx.fill();
    ctx.fillStyle = 'rgba(98, 239, 160, .35)'; ctx.fillRect(bx + lo * bw, by, (hi - lo) * bw, bh);
    const inZone = bar.c >= lo && bar.c <= hi;
    ctx.fillStyle = bar.live ? '#ffffff' : inZone ? '#62efa0' : bar.c > hi ? '#ff7a59' : '#ffd166';
    ctx.fillRect(bx, by + 3, bar.c * bw, bh - 6);
    ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 2; ctx.strokeRect(bx + lo * bw, by, (hi - lo) * bw, bh);
    ctx.font = `800 11px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    ctx.fillText(bar.live ? 'Lực' : inZone ? 'Chuẩn' : bar.c > hi ? 'Quá tay' : 'Non tay', bx - 2, by - 10);
  }
  if (msg) {
    ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'right';
    const w = ctx.measureText(msg).width + 16, x = v.W - 8, y = top - 16;
    ctx.fillStyle = 'rgba(12, 20, 28, .78)'; rr(ctx, x - w, y - 11, w, 22, 11); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(msg, x - 8, y + 1);
  }
  return top;
}

/** The circle to run into and the aim marker on the other side. */
function courtMarks(ctx, v, game, side) {
  const sp = game.spot, p = game.players[side];
  if (game.phase !== 'rally' || !sp || sp.side !== side || game.lastHitter === side) return;
  const st = sp.air ? smashStand(side, sp) : sp.z > 1.3 ? sp : standFor(side, sp, p.hand); // stand so the ball comes to the chosen hand
  const inside = Math.hypot(p.x - st.x, p.y - st.y) < 0.5;
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
  ctx.save();
  const air = game.spotAir;
  if (air && air.side === side && !sp.air && game.bounces === 0) { // a high ball: an orange circle where it can be smashed out of the air
    const a = smashStand(side, air);
    ctx.strokeStyle = `rgba(255, 178, 107, ${0.5 + 0.5 * pulse})`; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    groundCircle(ctx, v, a.x, a.y, 0.5); ctx.stroke(); ctx.setLineDash([]);
  }
  if (sp.air || sp.volley) { ctx.strokeStyle = sp.air ? '#ffb26b' : '#8fd3ff'; ctx.lineWidth = 3.5; groundCircle(ctx, v, st.x, st.y, 0.55); ctx.stroke(); }
  ctx.strokeStyle = inside ? '#b8ffd6' : `rgba(120, 255, 180, ${0.55 + 0.45 * pulse})`; ctx.lineWidth = inside ? 4 : 2.5;
  ctx.fillStyle = inside ? 'rgba(98, 239, 160, .28)' : 'rgba(98, 239, 160, .1)';
  groundCircle(ctx, v, st.x, st.y, 0.55); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 240, 120, .9)'; groundCircle(ctx, v, sp.x, sp.y, 0.09); ctx.fill(); // where the ball meets the paddle
  if (p.queued) {
    const t = aimPreview(game, side, p.aim, p.queued), [ax, ay] = toScreen(v, t.x, t.y);
    ctx.strokeStyle = p.locked ? '#ffffff' : '#7dffb0'; ctx.lineWidth = 2;
    groundCircle(ctx, v, t.x, t.y, 0.3); ctx.stroke();
    ctx.fillStyle = p.locked ? '#ffffff' : '#7dffb0'; ctx.beginPath(); ctx.arc(ax, ay, 3, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

/** The three selectable courts. */
export const COURTS = [
  { id: 'park', name: 'Công viên', tag: 'Cỏ xanh, sân xanh dương', apron: '#4f7fb0', court: '#2f6fb5', kitchen: '#4b95d8', net: '#1d2b36' },
  { id: 'beach', name: 'Bãi biển', tag: 'Cát vàng, biển xanh', apron: '#e07a5f', court: '#1f9e8f', kitchen: '#35b9a8', net: '#24323a' },
  { id: 'arena', name: 'Nhà thi đấu', tag: 'Sàn gỗ, đèn sân khấu', apron: '#2f855a', court: '#6b46c1', kitchen: '#8a63dd', net: '#151520' },
];
export const courtById = (id) => COURTS.find((c) => c.id === id) || COURTS[0];

function surround(ctx, v, t, s, cx, cy) {
  if (t.id === 'beach') {
    const g = ctx.createLinearGradient(0, 0, 0, v.H); g.addColorStop(0, '#f4dca6'); g.addColorStop(1, '#e8c587');
    ctx.fillStyle = g; ctx.fillRect(0, 0, v.W, v.H);
    ctx.fillStyle = 'rgba(160,120,60,.18)'; // grains of sand, same spots every frame
    for (let i = 0; i < 90; i++) { const x = ((i * 97) % 101) / 101 * v.W, y = ((i * 61) % 103) / 103 * v.H; ctx.fillRect(x, y, 2, 2); }
    const seaY = cy - 1.45 * s; // the sea behind the far end
    if (seaY > 4) {
      const sg = ctx.createLinearGradient(0, 0, 0, seaY); sg.addColorStop(0, '#0f6fa8'); sg.addColorStop(1, '#38b6d8');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, v.W, seaY);
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath();
      for (let x = 0; x <= v.W; x += 6) ctx.lineTo(x, seaY + Math.sin(x / 14 + performance.now() / 600) * 3);
      ctx.stroke();
    }
    for (const [ux, uy, c] of [[0.06, 0.62, '#ff5d73'], [0.94, 0.34, '#ffd23f'], [0.93, 0.86, '#3ec1ff']]) { // beach umbrellas
      const x = ux * v.W, y = uy * v.H, r = Math.max(10, s * 0.55);
      if (x > cx - s - r * 0.5 && x < cx + (COURT.W + 1) * s + r * 0.5) continue;
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.arc(x + 4, y + 4, r, 0, 7); ctx.fill();
      for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#fff' : c; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, (k * Math.PI) / 4, ((k + 1) * Math.PI) / 4); ctx.fill(); }
    }
  } else if (t.id === 'arena') {
    const pw = Math.max(14, s * 0.45);
    for (let x = 0, i = 0; x < v.W; x += pw, i++) { ctx.fillStyle = i % 2 ? '#c88a4e' : '#b97b41'; ctx.fillRect(x, 0, pw, v.H); }
    ctx.strokeStyle = 'rgba(80,45,15,.25)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 0, i = 0; x < v.W; x += pw, i++) for (let y = (i * 37) % 90; y < v.H; y += 90) { ctx.moveTo(x, y); ctx.lineTo(x + pw, y); }
    ctx.stroke();
    const lg = ctx.createRadialGradient(v.W / 2, v.H / 2, Math.min(v.W, v.H) * 0.2, v.W / 2, v.H / 2, Math.max(v.W, v.H) * 0.75);
    lg.addColorStop(0, 'rgba(255,240,200,.12)'); lg.addColorStop(1, 'rgba(10,5,30,.55)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, v.W, v.H);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, v.H); g.addColorStop(0, COL.grass); g.addColorStop(1, COL.grass2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, v.W, v.H);
    for (const [ux, uy] of [[0.05, 0.3], [0.95, 0.55], [0.05, 0.8], [0.95, 0.12]]) { // trees beside the court
      const x = ux * v.W, y = uy * v.H, r = Math.max(10, s * 0.6);
      if (x > cx - s - r * 0.5 && x < cx + (COURT.W + 1) * s + r * 0.5) continue;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(x + 5, y + 5, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#25703f'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#3c9a57'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, 7); ctx.fill();
    }
  }
}

/** Behind the court in camera view: an arena with stands, lights and a sky or sea for the outdoor courts. */
function backdrop(ctx, v, t) {
  const hz = v.horizon, now = performance.now();
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, hz));
  if (t.id === 'arena') { sky.addColorStop(0, '#0b0a1a'); sky.addColorStop(1, '#2a1f4a'); }
  else if (t.id === 'beach') { sky.addColorStop(0, '#5fb8ef'); sky.addColorStop(1, '#bfe8ff'); }
  else { sky.addColorStop(0, '#76b9ea'); sky.addColorStop(1, '#d4efff'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, v.W, v.H);
  // ground below the horizon
  const g = ctx.createLinearGradient(0, hz, 0, v.H);
  if (t.id === 'beach') { g.addColorStop(0, '#e9cf96'); g.addColorStop(1, '#f2dcab'); }
  else if (t.id === 'arena') { g.addColorStop(0, '#6a4a2e'); g.addColorStop(1, '#b97b41'); }
  else { g.addColorStop(0, '#2f7a48'); g.addColorStop(1, '#3d9a5e'); }
  ctx.fillStyle = g; ctx.fillRect(0, hz, v.W, v.H - hz);
  // back wall / stands: a band standing up behind the far end
  const [, wallTop] = v.proj(3, -5, 4.2), [, wallBot] = v.proj(3, -5, 0);
  if (t.id === 'arena') {
    ctx.fillStyle = '#1b1636'; ctx.fillRect(0, wallTop, v.W, wallBot - wallTop);
    for (let r = 0; r < 6; r++) { // crowd: rows of little heads
      const y = wallTop + (r + 0.5) * (wallBot - wallTop) / 7;
      for (let i = 0; i < 70; i++) { const x = ((i * 37 + r * 13) % 101) / 101 * v.W; ctx.fillStyle = ['#e8b48a', '#c98d62', '#7d5236', '#f1c9a5'][(i + r) % 4]; ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, (wallBot - wallTop) / 26), 0, 7); ctx.fill(); }
    }
    for (let i = 0; i < 9; i++) { const x = (i + 0.5) / 9 * v.W, y = Math.max(6, wallTop - 14); ctx.fillStyle = 'rgba(255,250,220,.9)'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); } // lights
    const lg = ctx.createRadialGradient(v.W / 2, wallBot, 10, v.W / 2, wallBot, v.W);
    lg.addColorStop(0, 'rgba(255,240,200,.18)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, v.W, v.H);
  } else if (t.id === 'beach') {
    const [, seaY] = v.proj(3, -14, 0);
    ctx.fillStyle = '#1b8fc7'; ctx.fillRect(0, hz, v.W, Math.max(0, seaY - hz));
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= v.W; x += 6) ctx.lineTo(x, seaY + Math.sin(x / 14 + now / 600) * 1.5);
    ctx.stroke();
  } else {
    for (let i = 0; i < 12; i++) { // tree line far away
      const x = ((i * 53) % 97) / 97 * v.W, [, ty, k] = v.proj(3, -9, 0), r = k * 2.2;
      ctx.fillStyle = i % 2 ? '#2d7a44' : '#25703f'; ctx.beginPath(); ctx.arc(x, ty - r * 0.6, r, 0, 7); ctx.fill();
    }
  }
  // banner with the court name at the far end
  const [bx, by, bk] = v.proj(COURT.W / 2, -3.2, 0.55);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(bx - bk * 4.2, by - bk * 0.45, bk * 8.4, bk * 0.9);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.max(8, Math.round(bk * 0.55))}px ${FONT}`;
  ctx.fillText('PICKLEBALL THƯ GIÃN', bx, by + 1, bk * 8);
}

function court(ctx, v, t = COURTS[0]) {
  if (v.cam) backdrop(ctx, v, t);
  else { const s = v.scale, [cx, cy] = toScreen(v, 0, 0); surround(ctx, v, t, s, cx, cy); }
  const s = v.scale;
  ctx.fillStyle = t.apron;
  if (v.cam) poly(ctx, v, rect(-1.6, -2.6, COURT.W + 1.6, COURT.L + 3.5)); else { const [cx, cy] = toScreen(v, 0, 0); rr(ctx, cx - s, cy - 1.2 * s, (COURT.W + 2) * s, (COURT.L + 2.4) * s, 10); }
  ctx.fill();
  ctx.fillStyle = t.court; poly(ctx, v, rect(0, 0, COURT.W, COURT.L)); ctx.fill();
  ctx.fillStyle = t.kitchen; poly(ctx, v, rect(0, COURT.NET - COURT.KITCHEN, COURT.W, COURT.NET + COURT.KITCHEN)); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.lineJoin = 'round';
  poly(ctx, v, rect(0, 0, COURT.W, COURT.L)); ctx.stroke();
  ctx.beginPath();
  for (const y of [COURT.NET - COURT.KITCHEN, COURT.NET + COURT.KITCHEN]) seg(ctx, v, [0, y, 0], [COURT.W, y, 0]);
  const mx = COURT.W / 2;
  seg(ctx, v, [mx, 0, 0], [mx, COURT.NET - COURT.KITCHEN, 0]);
  seg(ctx, v, [mx, COURT.NET + COURT.KITCHEN, 0], [mx, COURT.L, 0]);
  ctx.stroke();
  if (v.cam) return;
  // court name painted on the surround at both ends, like a real venue logo
  const [cx, cy] = toScreen(v, 0, 0);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(Math.max(11, s * 0.42))}px ${FONT}`;
  const mid = cx + (COURT.W / 2) * s;
  ctx.fillText('PICKLEBALL THƯ GIÃN', mid, cy + COURT.L * s + 0.62 * s, (COURT.W + 1.6) * s);
  ctx.translate(mid, cy - 0.62 * s); ctx.rotate(Math.PI);
  ctx.fillText('PICKLEBALL THƯ GIÃN', 0, 0, (COURT.W + 1.6) * s);
  ctx.restore();
}

function net(ctx, v, t = COURTS[0]) {
  if (v.cam) {
    const x0 = -0.3, x1 = COURT.W + 0.3, y = COURT.NET, h = COURT.NET_H;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; poly(ctx, v, [[x0, y], [x1, y], [x1, y + 0.5], [x0, y + 0.5]]); ctx.fill(); // shadow
    ctx.fillStyle = 'rgba(20,28,36,.55)'; poly(ctx, v, [[x0, y, 0], [x1, y, 0], [x1, y, h], [x0, y, h]]); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = x0; x <= x1; x += 0.15) seg(ctx, v, [x, y, 0], [x, y, h]);
    for (let z = 0.15; z < h; z += 0.15) seg(ctx, v, [x0, y, z], [x1, y, z]);
    ctx.stroke();
    ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = Math.max(2, v.scale * 0.06); ctx.beginPath(); seg(ctx, v, [x0, y, h], [x1, y, h]); ctx.stroke();
    ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = Math.max(2, v.scale * 0.07); ctx.beginPath(); seg(ctx, v, [x0, y, 0], [x0, y, h + 0.05]); seg(ctx, v, [x1, y, 0], [x1, y, h + 0.05]); ctx.stroke();
    return;
  }
  const s = v.scale, [x0, y] = toScreen(v, -0.3, COURT.NET), w = (COURT.W + 0.6) * s, h = COURT.NET_H * s * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x0, y + 2, w, 5);
  ctx.fillStyle = t.net; ctx.fillRect(x0, y - h, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 0; x < w; x += 0.18 * s) { ctx.moveTo(x0 + x, y - h); ctx.lineTo(x0 + x, y); }
  ctx.stroke();
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x0, y - h - 3, w, 4);
}

function player(ctx, v, p, look, facingUp) {
  const [x, y, k] = v.proj(p.x, p.y, 0);
  drawPerson(ctx, x, y, v.cam ? k * 1.75 : v.scale * 1.5, p, look, facingUp);
}

/** Small picture of a court for the picker. */
export function drawCourtThumb(ctx, w, h, id) {
  const v = fitView(w, h);
  ctx.clearRect(0, 0, w, h);
  court(ctx, v, courtById(id));
  net(ctx, v, courtById(id));
}

function ball(ctx, v, b) {
  const [x, y, k] = v.proj(b.x, b.y, 0), r = v.cam ? Math.max(3, k * 0.1) : Math.max(5, v.scale * 0.13);
  ctx.fillStyle = `rgba(0,0,0,${0.3 - Math.min(b.z, 3) * 0.06})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, 7); ctx.fill();
  const [bx2, by] = v.proj(b.x, b.y, b.z);
  ctx.fillStyle = COL.ball; ctx.beginPath(); ctx.arc(bx2, by, r, 0, 7); ctx.fill();
  ctx.strokeStyle = COL.ballEdge; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = COL.ballEdge;
  for (const [a, c] of [[-0.35, -0.3], [0.35, -0.2], [0, 0.4]]) { ctx.beginPath(); ctx.arc(bx2 + a * r, by + c * r, r * 0.16, 0, 7); ctx.fill(); }
}

function staminaBar(ctx, v, stamina, x, y) {
  const bw = Math.min(150, v.W * 0.34);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, x - bw, y, bw, 12, 6); ctx.fill();
  ctx.fillStyle = stamina < 30 ? '#ff7a59' : stamina < 60 ? '#ffd23f' : '#5fe08f';
  rr(ctx, x - bw, y, Math.max(6, (bw * stamina) / 100), 12, 6); ctx.fill();
  ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillStyle = '#fff';
  ctx.fillText(`Thể lực ${Math.round(stamina)}`, x - bw - 6, y - 1);
}

function pill(ctx, v, text, y) {
  ctx.font = `800 ${Math.round(Math.max(17, v.scale * 0.45))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = Math.min(v.W - 16, ctx.measureText(text).width + 32), h = Math.max(40, v.scale * 0.85);
  ctx.fillStyle = 'rgba(15,42,28,.85)'; rr(ctx, v.W / 2 - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(text, v.W / 2, y + 2, v.W - 40);
}

/** fx: {floats:[{text,x,y,t}], paused:boolean} owned by main.js */
export function draw(ctx, game, v, fx) {
  ctx.clearRect(0, 0, v.W, v.H);
  const theme = courtById(fx.court);
  const look = { P: withOutfit(fx.chars?.P ? charById(fx.chars.P) : LOOKS.P, fx.outfits?.P), A: withOutfit(fx.chars?.A ? charById(fx.chars.A) : LOOKS.A, fx.outfits?.A) };
  if (!fx.overlay) court(ctx, v, theme); // in 3D the scene is drawn by WebGL underneath; this canvas is only the overlay
  // light up a kitchen while a player stands in it and the ball coming to them hasn't bounced yet:
  // no volleys from there (once it has bounced, playing it from the kitchen is legal)
  for (const side of ['P', 'A']) if (!fx.overlay && volleyBanned(game, side)) {
    const y0 = side === 'P' ? COURT.NET : COURT.NET - COURT.KITCHEN;
    ctx.fillStyle = 'rgba(255, 214, 64, 0.28)'; poly(ctx, v, rect(0, y0, COURT.W, y0 + COURT.KITCHEN)); ctx.fill();
  }
  const local2 = game.mode === 'local2';
  if (!fx.overlay) for (const side of local2 ? ['P', 'A'] : ['P']) courtMarks(ctx, v, game, side);
  // far things first: sort by distance from the camera (court y)
  const items = [
    [game.players.A.y, () => player(ctx, v, game.players.A, look.A, false)],
    [COURT.NET, () => net(ctx, v, theme)],
    [game.ball.y + (game.ball.y < COURT.NET ? 0 : 0.01), () => ball(ctx, v, game.ball)],
    [game.players.P.y, () => player(ctx, v, game.players.P, look.P, true)],
  ];
  if (!v.cam) items[2][0] = game.ball.y < COURT.NET ? COURT.NET - 0.01 : 99; // top view: ball over the people, like before
  if (!fx.overlay) items.sort((a, b) => a[0] - b[0]).forEach((it) => it[1]());
  const lay = controlsLayout(v.W, v.H, game.mode);
  let topP = v.H - 22;
  if (game.phase !== 'end') {
    topP = controlSet(ctx, v, game, lay.P, 'P', fx.ctl?.P, (x, y) => [x, y]);
    if (local2) { // the top player's set: the same drawing turned 180°
      ctx.save(); ctx.translate(v.W, v.H); ctx.rotate(Math.PI);
      controlSet(ctx, v, game, { ...lay.P, flip: true }, 'A', fx.ctl?.A, (x, y) => [v.W - x, v.H - y]);
      ctx.restore();
    }
  }

  // HUD (soft shadow keeps text readable on the light beach sand)
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 3;
  const barY = topP - 46;
  staminaBar(ctx, v, game.players.P.stamina, v.W - 10, local2 ? barY : 10);
  if (local2) {
    ctx.save(); ctx.translate(v.W, v.H); ctx.rotate(Math.PI);
    staminaBar(ctx, v, game.players.A.stamina, v.W - 10, barY);
    ctx.restore();
  }
  ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(255,255,255,.9)';
  const who = local2 ? '2 người' : `Máy: ${game.levelName}`;
  ctx.fillText(`${who} · Chuỗi ${game.rallyHits} · Kỷ lục ${fx.best}`, 10, local2 ? lay.P.joy.cy - lay.P.joy.r - 26 : 28, v.W - 20);
  ctx.restore();

  for (const f of fx.floats) {
    let [x, y] = v.proj(f.x, f.y, v.cam ? 2.1 : 0);
    ctx.globalAlpha = Math.min(1, f.t * 2);
    ctx.font = `800 ${v.scale ? Math.round(Math.max(16, v.scale * 0.42)) : 19}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const half = Math.min(v.W / 2 - 6, ctx.measureText(f.text).width / 2 + 8);
    x = Math.max(half, Math.min(v.W - half, x)); // keep the whole text on screen
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillText(f.text, x + 1, y + 2);
    ctx.fillStyle = '#fff'; ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
  const msgY = v.cam ? v.proj(0, COURT.NET + 1.2, 0)[1] : toScreen(v, 0, COURT.NET + 1.6)[1];
  if (fx.paused) pill(ctx, v, 'Tạm dừng · chạm để chơi tiếp', msgY);
  else if (game.phase !== 'rally' && game.msg && game.phase !== 'end') pill(ctx, v, game.msg, msgY);
}
