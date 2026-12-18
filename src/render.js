import { COURT } from './court.js';
import { inKitchen } from './rules.js';
import { suggestShot } from './coach.js';
import { drawPerson, charById, LOOKS } from './people.js';

const WORLD = { x0: -1.5, y0: -1.8, w: 9.1, h: 17.0 };
const COL = { grass: '#3d9a5e', grass2: '#2f8550', apron: '#4f7fb0', court: '#2f6fb5', kitchen: '#4b95d8', ball: '#f5e03b', ballEdge: '#b8a21a', P: '#ff6b4a', A: '#6c5ce7' };
const FONT = '"Baloo 2", system-ui, sans-serif';

export function fitView(cssW, cssH) {
  const scale = Math.min(cssW / WORLD.w, cssH / WORLD.h);
  return { W: cssW, H: cssH, scale, ox: (cssW - WORLD.w * scale) / 2, oy: (cssH - WORLD.h * scale) / 2 };
}
export const toScreen = (v, x, y) => [v.ox + (x - WORLD.x0) * v.scale, v.oy + (y - WORLD.y0) * v.scale];

/** Shot-kind chips in a ring around each human player (10, 2, 4 and 8 o'clock). */
const CHIPS = [['bong', 'Bổng', 150], ['tha', 'Nhẹ', 30], ['bt', 'Thường', -150], ['manh', 'Mạnh', -30]];
export function chipLayout(v, game) {
  const out = [];
  const sides = game.mode === 'local2' ? ['P', 'A'] : ['P'];
  const w = Math.max(50, Math.min(64, v.scale * 1.1)), h = 26;
  const rx = Math.max(52, v.scale * 1.15), ry = Math.max(40, v.scale * 0.85);
  for (const side of sides) {
    const [px, py] = toScreen(v, game.players[side].x, game.players[side].y);
    const flip = side === 'A' ? -1 : 1, cy = py - flip * v.scale * 0.7; // around the body, not the feet
    for (const [kind, label, deg] of CHIPS) {
      const a = (deg * Math.PI) / 180;
      const x = Math.max(2, Math.min(v.W - w - 2, px + flip * rx * Math.cos(a) - w / 2));
      const y = Math.max(2, Math.min(v.H - h - 2, cy - flip * ry * Math.sin(a) - h / 2));
      out.push({ side, kind, label, x, y, w, h });
    }
  }
  return out;
}
export const chipAt = (chips, sx, sy) => chips.find((c) => sx >= c.x - 3 && sx <= c.x + c.w + 3 && sy >= c.y - 4 && sy <= c.y + c.h + 4);

function chips(ctx, v, game) {
  ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const hint = { P: suggestShot(game, 'P')?.kind, A: suggestShot(game, 'A')?.kind };
  const blink = 0.5 + 0.5 * Math.sin(performance.now() / 110);
  for (const c of chipLayout(v, game)) {
    const on = game.players[c.side].shot === c.kind;
    ctx.fillStyle = on ? '#ffd65a' : 'rgba(20, 40, 30, 0.72)';
    rr(ctx, c.x, c.y, c.w, c.h, 9); ctx.fill();
    if (hint[c.side] === c.kind) { // suggested shot: blinking green
      ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * blink;
      ctx.fillStyle = on ? 'rgba(46, 204, 113, 0.55)' : '#2ecc71'; rr(ctx, c.x, c.y, c.w, c.h, 9); ctx.fill();
      ctx.strokeStyle = '#b8ffd0'; ctx.lineWidth = 2.5; rr(ctx, c.x - 2, c.y - 2, c.w + 4, c.h + 4, 11); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = on ? '#1b1b1b' : '#fff';
    ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2 + 1);
    if (c.side === 'A') ctx.rotate(Math.PI);
    ctx.fillText(c.label, 0, 0); ctx.restore();
  }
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
  if (game.phase !== 'end') chips(ctx, v, game);

  // HUD (soft shadow keeps text readable on the light beach sand)
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 3;
  const local2 = game.mode === 'local2';
  staminaBar(ctx, v, game.players.P.stamina, v.W - 10, local2 ? v.H - 22 : 10);
  if (local2) {
    ctx.save(); ctx.translate(v.W, v.H); ctx.rotate(Math.PI);
    staminaBar(ctx, v, game.players.A.stamina, v.W - 10, v.H - 22);
    ctx.restore();
  }
  ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(255,255,255,.9)';
  const who = local2 ? '2 người' : `Máy: ${game.levelName}`;
  ctx.fillText(`${who} · Chuỗi ${game.rallyHits} · Kỷ lục ${fx.best}`, 10, local2 ? v.H - 44 : 28, v.W - 20);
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
  if (game.phase === 'rally' && fx.canSwipeHit) {
    const [x, y] = toScreen(v, game.players.P.x, game.players.P.y);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, v.scale, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}
