import { COURT } from './court.js';
import { inKitchen } from './rules.js';
import { suggestShot } from './coach.js';
import { controlsLayout, aimPreview } from './controls.js';
import { drawPerson, charById, LOOKS } from './people.js';

const WORLD = { x0: -1.5, y0: -1.8, w: 9.1, h: 17.0 };
const COL = { grass: '#3d9a5e', grass2: '#2f8550', apron: '#4f7fb0', court: '#2f6fb5', kitchen: '#4b95d8', ball: '#f5e03b', ballEdge: '#b8a21a', P: '#ff6b4a', A: '#6c5ce7' };
const FONT = '"Baloo 2", system-ui, sans-serif';

/** padTop / padBot: screen space kept free for the on-screen controls. */
export function fitView(cssW, cssH, padTop = 0, padBot = 0) {
  const h = Math.max(1, cssH - padTop - padBot);
  const scale = Math.min(cssW / WORLD.w, h / WORLD.h);
  return { W: cssW, H: cssH, scale, ox: (cssW - WORLD.w * scale) / 2, oy: padTop + (h - WORLD.h * scale) / 2 };
}
export const toScreen = (v, x, y) => [v.ox + (x - WORLD.x0) * v.scale, v.oy + (y - WORLD.y0) * v.scale];

const NAMES = { bt: 'Đánh', tha: 'Thả nhẹ', bong: 'Bổng', manh: 'Đập mạnh' };

function icon(ctx, kind, x, y, k) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2.2 * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'up') { ctx.moveTo(-6 * k, 1 * k); ctx.lineTo(0, -5 * k); ctx.lineTo(6 * k, 1 * k); ctx.moveTo(-6 * k, 6 * k); ctx.lineTo(0, 0); ctx.lineTo(6 * k, 6 * k); ctx.stroke(); }
  else if (kind === 'down') { ctx.moveTo(0, -6 * k); ctx.lineTo(0, 3 * k); ctx.moveTo(-5 * k, -1 * k); ctx.lineTo(0, 4 * k); ctx.lineTo(5 * k, -1 * k); ctx.moveTo(-6 * k, 7 * k); ctx.lineTo(6 * k, 7 * k); ctx.stroke(); }
  else if (kind === 'bolt') { ctx.moveTo(2 * k, -8 * k); ctx.lineTo(-5 * k, 1 * k); ctx.lineTo(0, 1 * k); ctx.lineTo(-2 * k, 8 * k); ctx.lineTo(5 * k, -1 * k); ctx.lineTo(0, -1 * k); ctx.closePath(); ctx.fill(); }
  else { ctx.rotate(-0.6); ctx.ellipse(0, -3 * k, 5 * k, 6.5 * k, 0, 0, 7); ctx.fill(); ctx.fillRect(-1.5 * k, 3 * k, 3 * k, 7 * k); }
  ctx.restore();
}

/** Joystick + shot buttons for one side, drawn in P's screen frame (A's are drawn turned 180°). */
function controlSet(ctx, v, game, set, side, vis, mirrorPt) {
  const p = game.players[side], sp = game.spot, mine = game.phase === 'rally' && sp?.side === side && game.lastHitter !== side;
  const hint = suggestShot(game, side)?.kind, blink = 0.5 + 0.5 * Math.sin(performance.now() / 110);
  const high = mine && (sp.z > 0.95 || (game.ball.z > 1.3 && (side === 'P' ? game.ball.y > COURT.NET : game.ball.y < COURT.NET)));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const b of set.btns) {
    const queued = p.queued === b.kind, k = b.r / 30;
    ctx.fillStyle = queued ? '#62efa0' : b.kind === 'manh' && high ? 'rgba(160, 82, 30, .9)' : b.big && mine && !p.queued ? '#4fdc8b' : 'rgba(18, 28, 40, .74)';
    ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = b.kind === 'manh' && high ? '#ffb26b' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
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
    ctx.fillText(b.label, b.cx, b.cy + b.r * 0.38, b.r * 1.8);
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
  // hint line above the buttons, like "Bổng · Thả để chốt hướng"
  let msg = '';
  if (p.queued && game.phase === 'rally') msg = `${NAMES[p.queued]} · ${p.locked ? 'Đã chốt hướng đánh' : 'Kéo để ngắm · Thả để chốt hướng'}`;
  else if (mine) msg = 'Bấm nút đánh · Di chuyển vào vòng tròn';
  const top = Math.min(...set.btns.map((b) => b.cy - b.r));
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
  const [x, y] = toScreen(v, sp.x, sp.y), r = v.scale * 0.55, inside = Math.hypot(p.x - sp.x, p.y - sp.y) < 0.5;
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
  ctx.save();
  ctx.strokeStyle = inside ? '#b8ffd6' : `rgba(120, 255, 180, ${0.55 + 0.45 * pulse})`; ctx.lineWidth = inside ? 4 : 2.5;
  ctx.fillStyle = inside ? 'rgba(98, 239, 160, .28)' : 'rgba(98, 239, 160, .1)';
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, 0, 7); ctx.fill(); ctx.stroke();
  if (p.queued) {
    const t = aimPreview(game, side, p.aim), [ax, ay] = toScreen(v, t.x, t.y);
    ctx.strokeStyle = p.locked ? '#ffffff' : '#7dffb0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ax, ay, v.scale * 0.22, 0, 7); ctx.stroke();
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

function court(ctx, v, t = COURTS[0]) {
  const s = v.scale, [cx, cy] = toScreen(v, 0, 0);
  surround(ctx, v, t, s, cx, cy);
  ctx.fillStyle = t.apron; rr(ctx, cx - s, cy - 1.2 * s, (COURT.W + 2) * s, (COURT.L + 2.4) * s, 10); ctx.fill();
  ctx.fillStyle = t.court; ctx.fillRect(cx, cy, COURT.W * s, COURT.L * s);
  ctx.fillStyle = t.kitchen; ctx.fillRect(cx, cy + (COURT.NET - COURT.KITCHEN) * s, COURT.W * s, COURT.KITCHEN * 2 * s);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.strokeRect(cx, cy, COURT.W * s, COURT.L * s);
  ctx.beginPath();
  for (const y of [COURT.NET - COURT.KITCHEN, COURT.NET + COURT.KITCHEN]) { ctx.moveTo(cx, cy + y * s); ctx.lineTo(cx + COURT.W * s, cy + y * s); }
  const mx = cx + (COURT.W / 2) * s;
  ctx.moveTo(mx, cy); ctx.lineTo(mx, cy + (COURT.NET - COURT.KITCHEN) * s);
  ctx.moveTo(mx, cy + (COURT.NET + COURT.KITCHEN) * s); ctx.lineTo(mx, cy + COURT.L * s);
  ctx.stroke();
  // court name painted on the surround at both ends, like a real venue logo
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
  const s = v.scale, [x0, y] = toScreen(v, -0.3, COURT.NET), w = (COURT.W + 0.6) * s, h = COURT.NET_H * s * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x0, y + 2, w, 5);
  ctx.fillStyle = t.net; ctx.fillRect(x0, y - h, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 0; x < w; x += 0.18 * s) { ctx.moveTo(x0 + x, y - h); ctx.lineTo(x0 + x, y); }
  ctx.stroke();
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x0, y - h - 3, w, 4);
}

function player(ctx, v, p, look, facingUp) {
  const [x, y] = toScreen(v, p.x, p.y);
  drawPerson(ctx, x, y, v.scale * 1.5, p, look, facingUp);
}

/** Small picture of a court for the picker. */
export function drawCourtThumb(ctx, w, h, id) {
  const v = fitView(w, h);
  ctx.clearRect(0, 0, w, h);
  court(ctx, v, courtById(id));
  net(ctx, v, courtById(id));
}

function ball(ctx, v, b) {
  const [x, y] = toScreen(v, b.x, b.y), r = Math.max(5, v.scale * 0.13);
  ctx.fillStyle = `rgba(0,0,0,${0.3 - Math.min(b.z, 3) * 0.06})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, 7); ctx.fill();
  const by = y - b.z * v.scale * 0.55;
  ctx.fillStyle = COL.ball; ctx.beginPath(); ctx.arc(x, by, r, 0, 7); ctx.fill();
  ctx.strokeStyle = COL.ballEdge; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = COL.ballEdge;
  for (const [a, c] of [[-0.35, -0.3], [0.35, -0.2], [0, 0.4]]) { ctx.beginPath(); ctx.arc(x + a * r, by + c * r, r * 0.16, 0, 7); ctx.fill(); }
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
  const look = { P: fx.chars?.P ? charById(fx.chars.P) : LOOKS.P, A: fx.chars?.A ? charById(fx.chars.A) : LOOKS.A };
  court(ctx, v, theme);
  // light up a kitchen while a player's feet are in it: no volleys from there
  for (const side of ['P', 'A']) if (inKitchen(game.players[side])) {
    const s = v.scale, [cx, cy] = toScreen(v, 0, side === 'P' ? COURT.NET : COURT.NET - COURT.KITCHEN);
    ctx.fillStyle = 'rgba(255, 214, 64, 0.28)'; ctx.fillRect(cx, cy, COURT.W * s, COURT.KITCHEN * s);
  }
  const far = game.ball.y < COURT.NET;
  player(ctx, v, game.players.A, look.A, false);
  if (far) ball(ctx, v, game.ball);
  net(ctx, v, theme);
  if (!far) ball(ctx, v, game.ball);
  player(ctx, v, game.players.P, look.P, true);
  const local2 = game.mode === 'local2';
  for (const side of local2 ? ['P', 'A'] : ['P']) courtMarks(ctx, v, game, side);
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
    const [x, y] = toScreen(v, f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.t * 2);
    ctx.font = `800 ${Math.round(Math.max(16, v.scale * 0.42))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillText(f.text, x + 1, y + 2);
    ctx.fillStyle = '#fff'; ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
  const msgY = toScreen(v, 0, COURT.NET + 1.6)[1];
  if (fx.paused) pill(ctx, v, 'Tạm dừng · chạm để chơi tiếp', msgY);
  else if (game.phase !== 'rally' && game.msg && game.phase !== 'end') pill(ctx, v, game.msg, msgY);
}
