import { COURT } from './court.js';
import { LEVELS } from './ai.js';

const WORLD = { x0: -1.5, y0: -1.8, w: 9.1, h: 17.0 };
const COL = { grass: '#3d9a5e', grass2: '#2f8550', apron: '#4f7fb0', court: '#2f6fb5', kitchen: '#3b82c4', ball: '#f5e03b', ballEdge: '#b8a21a', P: '#ff6b4a', A: '#6c5ce7' };
const FONT = '"Baloo 2", system-ui, sans-serif';

export function fitView(cssW, cssH) {
  const scale = Math.min(cssW / WORLD.w, cssH / WORLD.h);
  return { W: cssW, H: cssH, scale, ox: (cssW - WORLD.w * scale) / 2, oy: (cssH - WORLD.h * scale) / 2 };
}
export const toScreen = (v, x, y) => [v.ox + (x - WORLD.x0) * v.scale, v.oy + (y - WORLD.y0) * v.scale];

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function court(ctx, v) {
  const s = v.scale, [cx, cy] = toScreen(v, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, v.H); g.addColorStop(0, COL.grass); g.addColorStop(1, COL.grass2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, v.W, v.H);
  ctx.fillStyle = COL.apron; rr(ctx, cx - s, cy - 1.2 * s, (COURT.W + 2) * s, (COURT.L + 2.4) * s, 10); ctx.fill();
  ctx.fillStyle = COL.court; ctx.fillRect(cx, cy, COURT.W * s, COURT.L * s);
  ctx.fillStyle = COL.kitchen; ctx.fillRect(cx, cy + (COURT.NET - COURT.KITCHEN) * s, COURT.W * s, COURT.KITCHEN * 2 * s);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.strokeRect(cx, cy, COURT.W * s, COURT.L * s);
  ctx.beginPath();
  for (const y of [COURT.NET - COURT.KITCHEN, COURT.NET + COURT.KITCHEN]) { ctx.moveTo(cx, cy + y * s); ctx.lineTo(cx + COURT.W * s, cy + y * s); }
  const mx = cx + (COURT.W / 2) * s;
  ctx.moveTo(mx, cy); ctx.lineTo(mx, cy + (COURT.NET - COURT.KITCHEN) * s);
  ctx.moveTo(mx, cy + (COURT.NET + COURT.KITCHEN) * s); ctx.lineTo(mx, cy + COURT.L * s);
  ctx.stroke();
}

function net(ctx, v) {
  const s = v.scale, [x0, y] = toScreen(v, -0.3, COURT.NET), w = (COURT.W + 0.6) * s, h = COURT.NET_H * s * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x0, y + 2, w, 5);
  ctx.fillStyle = '#1d2b36'; ctx.fillRect(x0, y - h, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 0; x < w; x += 0.18 * s) { ctx.moveTo(x0 + x, y - h); ctx.lineTo(x0 + x, y); }
  ctx.stroke();
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x0, y - h - 3, w, 4);
}

function player(ctx, v, p, color, facingUp) {
  const [x, y] = toScreen(v, p.x, p.y), r = v.scale * 0.36;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 1.1, r * 0.45, 0, 0, 7); ctx.fill();
  const sw = p.swing > 0 ? Math.sin((1 - p.swing / 0.25) * Math.PI) * 1.2 : 0;
  const ang = (facingUp ? -0.6 : 2.5) + (facingUp ? -sw : sw);
  ctx.save(); ctx.translate(x + Math.cos(ang) * r * 1.5, y + Math.sin(ang) * r * 1.5); ctx.rotate(ang + Math.PI / 2);
  ctx.fillStyle = '#22313f'; ctx.fillRect(-r * 0.08, 0, r * 0.16, r * 0.5);
  ctx.fillStyle = facingUp ? '#ffd23f' : '#8ef0c8'; rr(ctx, -r * 0.32, -r * 0.55, r * 0.64, r * 0.6, r * 0.25); ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff66'); g.addColorStop(0.35, color); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2; ctx.stroke();
  const ey = facingUp ? -r * 0.2 : r * 0.15, look = facingUp ? -r * 0.05 : r * 0.05;
  for (const k of [-1, 1]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + k * r * 0.32, y + ey, r * 0.17, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(x + k * r * 0.32, y + ey + look, r * 0.08, 0, 7); ctx.fill();
  }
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
  court(ctx, v);
  const far = game.ball.y < COURT.NET;
  player(ctx, v, game.players.A, COL.A, false);
  if (far) ball(ctx, v, game.ball);
  net(ctx, v);
  if (!far) ball(ctx, v, game.ball);
  player(ctx, v, game.players.P, COL.P, true);

  // HUD
  const local2 = game.mode === 'local2';
  staminaBar(ctx, v, game.players.P.stamina, v.W - 10, local2 ? v.H - 22 : 10);
  if (local2) {
    ctx.save(); ctx.translate(v.W, v.H); ctx.rotate(Math.PI);
    staminaBar(ctx, v, game.players.A.stamina, v.W - 10, v.H - 22);
    ctx.restore();
  }
  ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(255,255,255,.9)';
  const who = local2 ? '2 người' : `Máy: ${LEVELS[game.level].name}`;
  ctx.fillText(`${who} · Chuỗi ${game.rallyHits} · Kỷ lục ${fx.best}`, 10, local2 ? v.H - 44 : 28, v.W - 20);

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
  if (game.control === 'B' && game.phase === 'rally' && fx.canSwipeHit) {
    const [x, y] = toScreen(v, game.players.P.x, game.players.P.y);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, v.scale, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}
