// Draws a player as a small person seen from a high camera behind the near baseline.
// The feet sit on the player's court position; the body rises up the screen.
// The near player (facingUp) shows their back, the far player faces the camera.

const SHOE = { shoe: '#ffffff', sole: '#3a3a3a' };

/** The selectable characters (faces from real people, see person3d.js). Outfits are sporty and fitted, like real pro players. */
export const CHARACTERS = [
  { id: 'linh', name: 'Linh', tag: 'Nữ · tóc dài', build: 'f', ...SHOE,
    skin: '#f3cfb0', skinShade: '#dcab86', hair: '#2a1712', hairStyle: 'ponytail', lips: '#d9546b',
    top: 'crop', shirt: '#ff4f8b', shirtDark: '#d12f69', bottom: 'skirt', shorts: '#ffffff', shortsDark: '#d9dde3',
    paddle: '#ffd23f', paddleEdge: '#b88f12', wrist: '#ff4f8b' },
  { id: 'mai', name: 'Mai', tag: 'Nữ · tóc ngắn', build: 'f', ...SHOE,
    skin: '#e9b892', skinShade: '#c99671', hair: '#1c1512', hairStyle: 'bob', lips: '#c8465c',
    top: 'tank', shirt: '#c6f432', shirtDark: '#94bf16', bottom: 'skirt', shorts: '#20242c', shortsDark: '#0f1217',
    paddle: '#7ad7ff', paddleEdge: '#2b8fbf', visor: '#ffffff' },
  { id: 'vy', name: 'Vy', tag: 'Nữ · tóc bob', build: 'f', ...SHOE,
    skin: '#ecc19f', skinShade: '#cf9c78', hair: '#18120f', hairStyle: 'bob', lips: '#cf4a64',
    top: 'tee', shirt: '#ffffff', shirtDark: '#d6dbe2', bottom: 'skirt', shorts: '#1f3b73', shortsDark: '#132550', trim: '#1f3b73',
    paddle: '#ff6b9a', paddleEdge: '#c23a66' },
  { id: 'thao', name: 'Thảo', tag: 'Nữ · tóc vàng', build: 'f', ...SHOE,
    skin: '#f1cdb0', skinShade: '#d6a986', hair: '#c9a35a', hairStyle: 'ponytail', lips: '#d9546b',
    top: 'tank', shirt: '#2fc4b2', shirtDark: '#1f9488', bottom: 'skirt', shorts: '#ffffff', shortsDark: '#d9dde3',
    paddle: '#ffffff', paddleEdge: '#2fc4b2' },
  { id: 'khang', name: 'Khang', tag: 'Nam · cơ bắp, áo ba lỗ', build: 'm', ...SHOE,
    skin: '#c98c62', skinShade: '#a8704a', hair: '#15100c', hairStyle: 'quiff',
    top: 'tank', shirt: '#1f2a44', shirtDark: '#111829', bottom: 'shorts', shorts: '#e8553a', shortsDark: '#b83c25',
    paddle: '#ff8a3d', paddleEdge: '#b8561a', headband: '#e8553a', muscle: true },
  { id: 'tuan', name: 'Tuấn', tag: 'Nam · tóc ngắn', build: 'm', ...SHOE,
    skin: '#e0a985', skinShade: '#bf8662', hair: '#24170f', hairStyle: 'quiff',
    top: 'tee', shirt: '#2f6fb5', shirtDark: '#1f4f86', bottom: 'shorts', shorts: '#f2f2f2', shortsDark: '#cfd3d8',
    paddle: '#8ef0c8', paddleEdge: '#3aa77c', wrist: '#ffffff', muscle: true },
  { id: 'minh', name: 'Minh', tag: 'Nam · tóc xoăn', build: 'm', ...SHOE,
    skin: '#e6b08c', skinShade: '#c48c68', hair: '#3a2416', hairStyle: 'curly',
    top: 'tee', shirt: '#ffffff', shirtDark: '#d6dbe2', bottom: 'shorts', shorts: '#1f2a44', shortsDark: '#111829', trim: '#e8553a',
    paddle: '#e8553a', paddleEdge: '#9e2f1c', muscle: true },
  { id: 'nam', name: 'Nam', tag: 'Nam · tóc nâu', build: 'm', ...SHOE,
    skin: '#ebb593', skinShade: '#c9916e', hair: '#4a2e1c', hairStyle: 'quiff',
    top: 'tee', shirt: '#2a9d8f', shirtDark: '#1d7268', bottom: 'shorts', shorts: '#20242c', shortsDark: '#0f1217',
    paddle: '#ffd23f', paddleEdge: '#b88f12', muscle: true },
];
export const charById = (id) => CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];

/**
 * Clothes you can put on any character. Skirts and crop tops are for the women's build;
 * on a man's build they become shorts and a tank top.
 */
export const OUTFITS = [
  { id: 'goc', name: 'Đồ gốc' },
  { id: 'do', name: 'Đỏ thi đấu', top: 'tee', shirt: '#e0262f', shirtDark: '#a5151c', bottom: 'shorts', shorts: '#1b1b1f', shortsDark: '#000000' },
  { id: 'trang', name: 'Trắng', top: 'tee', shirt: '#f7f7f7', shirtDark: '#cdd2d8', bottom: 'shorts', shorts: '#1f3b73', shortsDark: '#132550' },
  { id: 'xanh', name: 'Xanh biển', top: 'tank', shirt: '#2f6fb5', shirtDark: '#1f4f86', bottom: 'shorts', shorts: '#ffffff', shortsDark: '#d9dde3' },
  { id: 'den', name: 'Đen cam', top: 'tank', shirt: '#22252b', shirtDark: '#0f1115', bottom: 'shorts', shorts: '#ff7a2f', shortsDark: '#c85414' },
  { id: 'hong', name: 'Hồng váy', top: 'crop', shirt: '#ff4f8b', shirtDark: '#d12f69', bottom: 'skirt', shorts: '#ffffff', shortsDark: '#d9dde3' },
  { id: 'tim', name: 'Tím váy', top: 'tank', shirt: '#8a5cf0', shirtDark: '#6236c9', bottom: 'skirt', shorts: '#f4f0ff', shortsDark: '#d4cbef' },
  { id: 'chanh', name: 'Xanh chanh', top: 'tee', shirt: '#c6f432', shirtDark: '#94bf16', bottom: 'skirt', shorts: '#20242c', shortsDark: '#0f1217' },
];
export const outfitById = (id) => OUTFITS.find((o) => o.id === id) || OUTFITS[0];
/** A character wearing an outfit ('goc' = their own clothes). */
export function withOutfit(ch, id) {
  const o = outfitById(id);
  if (o.id === 'goc') return ch;
  const { id: _i, name: _n, ...clothes } = o;
  const look = { ...ch, ...clothes };
  if (ch.build === 'm') { if (look.bottom === 'skirt') look.bottom = 'shorts'; if (look.top === 'crop') look.top = 'tank'; }
  if (look.wrist) look.wrist = look.shirt;
  return look;
}

/** Default looks: you play Linh, the computer plays Khang. */
export const LOOKS = { P: CHARACTERS[0], A: CHARACTERS[4] };

// Walk state lives only in the renderer: it is keyed by the player object.
const walk = new WeakMap();
function stride(p) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let w = walk.get(p);
  if (!w) { w = { x: p.x, y: p.y, t: now, phase: 0, speed: 0 }; walk.set(p, w); }
  const dt = Math.min(0.1, Math.max(0, (now - w.t) / 1000));
  if (dt > 0) {
    const d = Math.hypot(p.x - w.x, p.y - w.y), v = d / dt;
    w.speed += (Math.min(v, 6) - w.speed) * Math.min(1, dt * 12);
    w.phase += d * 5.5;
    w.dx = p.x - w.x;
  }
  w.x = p.x; w.y = p.y; w.t = now;
  return w;
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function paddle(ctx, hx, hy, ang, H, look) {
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
  ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.roundRect(-H * 0.018, -H * 0.02, H * 0.036, H * 0.09, H * 0.01); ctx.fill();
  ctx.fillStyle = look.paddle; ctx.strokeStyle = look.paddleEdge; ctx.lineWidth = Math.max(1, H * 0.018);
  ctx.beginPath(); ctx.roundRect(-H * 0.075, H * 0.06, H * 0.15, H * 0.17, H * 0.06); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** An arm from shoulder to hand; sleeves and muscles depend on the outfit. */
function arm(ctx, sx, sy, hx, hy, lw, look) {
  const m = look.muscle ? 1.18 : look.build === 'f' ? 0.85 : 1, ang = Math.atan2(hy - sy, hx - sx) + Math.PI / 2;
  limb(ctx, sx, sy, hx, hy, lw * m, look.skin);
  if (look.muscle) { // biceps
    ctx.fillStyle = look.skin; ctx.beginPath();
    ctx.ellipse(sx + (hx - sx) * 0.3, sy + (hy - sy) * 0.3, lw * 0.75, lw * 0.95, ang, 0, 7); ctx.fill();
  }
  if (look.top === 'tee') { // short sleeve
    ctx.fillStyle = look.shirt; ctx.beginPath();
    ctx.ellipse(sx + (hx - sx) * 0.14, sy + (hy - sy) * 0.14, lw * 0.62 * m, lw * 0.85, ang, 0, 7); ctx.fill();
  }
  if (look.wrist) { ctx.fillStyle = look.wrist; ctx.beginPath(); ctx.arc(sx + (hx - sx) * 0.88, sy + (hy - sy) * 0.88, lw * 0.55, 0, 7); ctx.fill(); }
}

function hair(ctx, hx, headY, headR, look, facingUp, w, moving) {
  ctx.fillStyle = look.hair;
  const st = look.hairStyle;
  if (facingUp) {
    // back of the head: mostly hair
    const low = st === 'bob' ? 0.95 : st === 'ponytail' ? 0.55 : 0.4, wide = st === 'bob' ? 1.08 : 0.9;
    ctx.beginPath(); ctx.arc(hx, headY - headR * 0.05, headR * (st === 'curly' ? 1.12 : 1.04), Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(hx + headR * wide, headY + headR * low);
    ctx.quadraticCurveTo(hx, headY + headR * (low + 0.25), hx - headR * wide, headY + headR * low); ctx.closePath(); ctx.fill();
    if (st === 'curly') for (let i = 0; i < 7; i++) { const a = Math.PI * (0.95 + i * 0.18); ctx.beginPath(); ctx.arc(hx + Math.cos(a) * headR * 1.05, headY + Math.sin(a) * headR * 1.05, headR * 0.3, 0, 7); ctx.fill(); }
    if (st === 'ponytail') {
      const sway = Math.sin(w.phase * 0.5) * moving * headR * 0.4;
      ctx.beginPath(); ctx.moveTo(hx - headR * 0.25, headY + headR * 0.4);
      ctx.quadraticCurveTo(hx + sway - headR * 0.5, headY + headR * 1.4, hx + sway, headY + headR * 2.0);
      ctx.quadraticCurveTo(hx + sway + headR * 0.5, headY + headR * 1.4, hx + headR * 0.25, headY + headR * 0.4); ctx.fill();
      ctx.fillStyle = look.shirt; ctx.fillRect(hx - headR * 0.22, headY + headR * 0.4, headR * 0.44, headR * 0.16);
    }
  } else {
    // hair on top, face below
    ctx.beginPath(); ctx.arc(hx, headY - headR * 0.08, headR * 1.05, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(hx + headR * 0.5, headY - headR * 0.45, hx, headY - headR * 0.5);
    ctx.quadraticCurveTo(hx - headR * 0.6, headY - headR * 0.4, hx - headR * 1.03, headY - headR * 0.1); ctx.closePath(); ctx.fill();
    if (st === 'bob' || st === 'ponytail') { // side locks framing the face
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * headR * 0.92, headY + headR * (st === 'bob' ? 0.25 : 0.05), headR * 0.26, headR * (st === 'bob' ? 0.75 : 0.55), 0, 0, 7); ctx.fill(); }
    }
    if (st === 'ponytail') { ctx.beginPath(); ctx.ellipse(hx + headR * 1.05, headY + headR * 0.6, headR * 0.28, headR * 0.7, -0.3, 0, 7); ctx.fill(); }
    if (st === 'curly') for (let i = 0; i < 7; i++) { const a = Math.PI * (1.0 + i * 0.167); ctx.beginPath(); ctx.arc(hx + Math.cos(a) * headR * 0.95, headY - headR * 0.1 + Math.sin(a) * headR * 0.95, headR * 0.3, 0, 7); ctx.fill(); }
  }
  if (st === 'quiff') { ctx.beginPath(); ctx.ellipse(hx + headR * 0.15, headY - headR * 0.95, headR * 0.6, headR * 0.32, -0.25, 0, 7); ctx.fill(); }
}

/**
 * @param x,y screen position of the feet
 * @param H   screen height of the person in px
 * @param p   player state ({x,y,swing})
 */
export function drawPerson(ctx, x, y, H, p, look, facingUp) {
  const w = stride(p), moving = Math.min(1, w.speed / 2.5);
  const step = Math.sin(w.phase) * moving, bob = Math.abs(Math.cos(w.phase)) * moving * H * 0.02;
  const swingT = p.swing > 0 ? 1 - Math.min(1, p.swing / 0.32) : -1;           // 0..1 during a swing
  const f = look.build === 'f';
  const lw = Math.max(2, H * (f ? 0.072 : 0.085));                   // limb thickness
  const hipY = y - H * 0.47 - bob, waistY = y - H * (f ? 0.6 : 0.58) - bob, shY = y - H * 0.78 - bob;
  const headY = y - H * 0.885 - bob, headR = H * (f ? 0.082 : 0.085);
  const shW = H * (f ? 0.13 : 0.18), waistW = H * (f ? 0.085 : 0.135), hipW = H * (f ? 0.125 : 0.135);
  // Racket hand: the right hand. Seen from behind it is on screen right; facing us it is on screen left.
  const side = facingUp ? 1 : -1;
  const lean = Math.max(-1, Math.min(1, (w.dx || 0) * 20)) * moving * H * 0.03;

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(x, y, H * 0.2, H * 0.06, 0, 0, 7); ctx.fill();

  // legs, socks and shoes
  for (const k of [-1, 1]) {
    const fx = x + k * H * (f ? 0.06 : 0.075), fy = y - H * 0.01 + k * step * H * 0.045;
    limb(ctx, x + k * H * (f ? 0.055 : 0.065) + lean * 0.5, hipY + H * 0.05, fx, fy - H * 0.04, lw * (look.muscle ? 1.1 : 1), look.skin);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(fx - lw * 0.45, fy - H * 0.06, lw * 0.9, H * 0.025);
    ctx.fillStyle = look.sole; ctx.beginPath(); ctx.ellipse(fx, fy, H * 0.05, H * 0.026, 0, 0, 7); ctx.fill();
    ctx.fillStyle = look.shoe; ctx.beginPath(); ctx.ellipse(fx, fy - H * 0.01, H * 0.045, H * 0.024, 0, 0, 7); ctx.fill();
    ctx.fillStyle = look.shirt; ctx.fillRect(fx - H * 0.03, fy - H * 0.016, H * 0.06, H * 0.008);
  }

  // skirt or shorts
  const bx = x + lean * 0.7;
  ctx.fillStyle = look.shorts;
  ctx.beginPath();
  if (look.bottom === 'skirt') {
    ctx.moveTo(bx - hipW, hipY - H * 0.04); ctx.lineTo(bx + hipW, hipY - H * 0.04);
    ctx.lineTo(bx + hipW * 1.35, hipY + H * 0.09); ctx.quadraticCurveTo(bx, hipY + H * 0.115, bx - hipW * 1.35, hipY + H * 0.09);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = look.shortsDark; ctx.lineWidth = Math.max(1, H * 0.008); ctx.beginPath(); // pleats
    for (const k of [-0.6, -0.2, 0.2, 0.6]) { ctx.moveTo(bx + k * hipW, hipY - H * 0.02); ctx.lineTo(bx + k * hipW * 1.35, hipY + H * 0.1); }
    ctx.stroke();
  } else {
    ctx.moveTo(bx - hipW, hipY - H * 0.03); ctx.lineTo(bx + hipW, hipY - H * 0.03);
    ctx.lineTo(bx + hipW * 1.05, hipY + H * 0.13); ctx.lineTo(bx + H * 0.015, hipY + H * 0.13);
    ctx.lineTo(bx, hipY + H * 0.07); ctx.lineTo(bx - H * 0.015, hipY + H * 0.13);
    ctx.lineTo(bx - hipW * 1.05, hipY + H * 0.13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = look.shortsDark; ctx.fillRect(bx - hipW * 1.05, hipY + H * 0.11, hipW * 2.1, H * 0.02);
  }

  // free arm (behind the body when seen from behind, so draw first)
  const tx = x + lean;
  const fsX = tx - side * (shW - lw * 0.4), fArmSwing = -step * H * 0.06;
  const freeHand = [fsX - side * H * 0.04, shY + H * 0.27 + fArmSwing];
  if (swingT >= 0) { freeHand[0] = fsX - side * H * 0.1; freeHand[1] = shY + H * 0.12; }

  // racket arm: rests low and forward, swings up and across while hitting
  const rsX = tx + side * (shW - lw * 0.4);
  let armAng, padAng;
  if (swingT >= 0) {
    const a = Math.sin(swingT * Math.PI);
    if (p.backhand) { armAng = side * (0.5 - 2.3 * a); padAng = armAng - side * 0.4; } // across the body
    else { armAng = side * (0.5 + 1.9 * a); padAng = armAng + side * 0.3; }           // radians from straight down
  } else {
    armAng = side * (0.55 + step * 0.15);
    padAng = armAng + side * 0.35;
  }
  const armL = H * 0.29;
  const rHand = [rsX + Math.sin(armAng) * armL, shY + Math.cos(armAng) * armL];

  const drawFree = () => arm(ctx, fsX, shY + H * 0.02, freeHand[0], freeHand[1], lw * 0.85, look);
  const drawRacket = () => {
    arm(ctx, rsX, shY + H * 0.02, rHand[0], rHand[1], lw * 0.85, look);
    paddle(ctx, rHand[0], rHand[1], -padAng, H, look);
  };
  if (facingUp) drawFree();

  // torso: bare midriff for a crop top, then the shirt (shoulders → waist → hips)
  const crop = look.top === 'crop', strap = look.top === 'tank' || crop;
  if (crop) {
    ctx.fillStyle = look.skin; ctx.beginPath();
    ctx.moveTo(tx - waistW * 1.05, waistY - H * 0.03); ctx.lineTo(tx + waistW * 1.05, waistY - H * 0.03);
    ctx.lineTo(tx + hipW * 0.98, hipY - H * 0.03); ctx.lineTo(tx - hipW * 0.98, hipY - H * 0.03); ctx.closePath(); ctx.fill();
    if (!facingUp) { ctx.fillStyle = look.skinShade; ctx.beginPath(); ctx.ellipse(tx, (waistY + hipY) / 2 - H * 0.01, H * 0.006, H * 0.01, 0, 0, 7); ctx.fill(); }
  }
  const tg = ctx.createLinearGradient(tx - shW, 0, tx + shW, 0);
  tg.addColorStop(0, look.shirtDark); tg.addColorStop(0.35, look.shirt); tg.addColorStop(1, look.shirtDark);
  ctx.fillStyle = tg;
  const sTop = shY - H * 0.02, edge = shW * (strap ? 0.72 : 1), bottom = crop ? waistY - H * 0.015 : hipY - H * 0.015;
  const waistAt = crop ? bottom : waistY;
  ctx.beginPath();
  ctx.moveTo(tx - edge, sTop + H * 0.025);
  ctx.quadraticCurveTo(tx - shW * (strap ? 0.6 : 0.95), sTop, tx - shW * 0.45, sTop);
  ctx.lineTo(tx + shW * 0.45, sTop);
  ctx.quadraticCurveTo(tx + shW * (strap ? 0.6 : 0.95), sTop, tx + edge, sTop + H * 0.025);
  ctx.quadraticCurveTo(tx + shW * 0.97, waistAt - H * 0.07, tx + waistW, waistAt);
  if (!crop) ctx.quadraticCurveTo(tx + hipW * (f ? 0.95 : 1), (waistY + bottom) / 2, tx + hipW, bottom);
  if (!crop) ctx.lineTo(tx - hipW, bottom); else ctx.lineTo(tx - waistW, waistAt);
  if (!crop) ctx.quadraticCurveTo(tx - hipW * (f ? 0.95 : 1), (waistY + bottom) / 2, tx - waistW, waistY);
  ctx.quadraticCurveTo(tx - shW * 0.97, waistAt - H * 0.07, tx - edge, sTop + H * 0.025);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';                          // sporty stripe
  ctx.fillRect(tx - shW * 0.8, shY + H * 0.1, shW * 1.6, H * 0.018);
  if (!facingUp) {                                                   // neckline facing us
    ctx.fillStyle = look.skin; ctx.beginPath();
    const nw = strap ? H * 0.055 : H * 0.04, nd = strap ? H * 0.045 : H * 0.035;
    ctx.moveTo(tx - nw, sTop - 0.5); ctx.lineTo(tx + nw, sTop - 0.5); ctx.quadraticCurveTo(tx, sTop + nd * 1.6, tx - nw, sTop - 0.5); ctx.fill();
  } else if (strap) {                                                // racer back seen from behind
    ctx.fillStyle = look.skin; ctx.beginPath();
    ctx.moveTo(tx - shW * 0.45, sTop - 0.5); ctx.lineTo(tx + shW * 0.45, sTop - 0.5); ctx.lineTo(tx + shW * 0.12, sTop + H * 0.07); ctx.lineTo(tx - shW * 0.12, sTop + H * 0.07); ctx.closePath(); ctx.fill();
  }

  if (!facingUp) drawFree();

  // neck and head
  const hx = x + lean * 1.2;
  ctx.fillStyle = look.skinShade; ctx.fillRect(hx - H * (f ? 0.025 : 0.035), headY + headR * 0.6, H * (f ? 0.05 : 0.07), H * 0.06);
  ctx.fillStyle = look.skin; ctx.beginPath();
  if (f) ctx.ellipse(hx, headY + headR * 0.05, headR * 0.92, headR * 1.05, 0, 0, 7); else ctx.arc(hx, headY, headR, 0, 7);
  ctx.fill();
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * headR * 0.95, headY + headR * 0.1, headR * 0.18, headR * 0.26, 0, 0, 7); ctx.fill(); }

  if (!facingUp) {
    // face
    if (look.beard) {
      ctx.fillStyle = look.hair; ctx.globalAlpha = 0.85; ctx.beginPath();
      ctx.arc(hx, headY + headR * 0.05, headR * 0.98, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.quadraticCurveTo(hx, headY + headR * 0.35, hx + headR * 0.97, headY + headR * 0.2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (f) { // blush
      ctx.fillStyle = 'rgba(255,120,140,.35)';
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * headR * 0.55, headY + headR * 0.35, headR * 0.18, headR * 0.1, 0, 0, 7); ctx.fill(); }
    }
    for (const k of [-1, 1]) {
      ctx.fillStyle = '#1b1b1b';
      ctx.beginPath(); ctx.ellipse(hx + k * headR * 0.38, headY + headR * 0.05, headR * 0.11, headR * 0.15, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = look.hair; ctx.lineWidth = Math.max(1, headR * (f ? 0.08 : 0.14)); ctx.beginPath(); // eyebrows
      ctx.moveTo(hx + k * headR * 0.22, headY - headR * 0.2); ctx.lineTo(hx + k * headR * 0.55, headY - headR * (f ? 0.26 : 0.2)); ctx.stroke();
      if (f) { ctx.strokeStyle = '#1b1b1b'; ctx.beginPath(); ctx.moveTo(hx + k * headR * 0.45, headY - headR * 0.06); ctx.lineTo(hx + k * headR * 0.6, headY - headR * 0.13); ctx.stroke(); } // lashes
    }
    ctx.strokeStyle = look.skinShade; ctx.lineWidth = Math.max(1, headR * 0.12);
    ctx.beginPath(); ctx.moveTo(hx, headY + headR * 0.12); ctx.lineTo(hx - headR * 0.06, headY + headR * 0.32); ctx.stroke();
    ctx.strokeStyle = look.lips || '#8a3b2e'; ctx.lineWidth = Math.max(1, headR * (f ? 0.16 : 0.12));
    ctx.beginPath(); ctx.arc(hx, headY + headR * 0.38, headR * 0.25, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  }
  hair(ctx, hx, headY, headR, look, facingUp, w, moving);
  if (look.headband) { ctx.fillStyle = look.headband; ctx.fillRect(hx - headR * 1.02, headY - headR * 0.5, headR * 2.04, headR * 0.22); }
  if (look.visor) {
    ctx.fillStyle = look.visor; ctx.fillRect(hx - headR * 1.04, headY - headR * 0.55, headR * 2.08, headR * 0.24);
    if (!facingUp) { ctx.beginPath(); ctx.ellipse(hx, headY - headR * 0.32, headR * 0.95, headR * 0.22, 0, Math.PI, 0, true); ctx.fill(); }
  }

  drawRacket();
}
