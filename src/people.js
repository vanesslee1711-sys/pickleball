// Draws a player as a small person seen from a high camera behind the near baseline.
// The feet sit on the player's court position; the body rises up the screen.
// The near player (facingUp) shows their back, the far player faces the camera.

export const LOOKS = {
  P: { skin: '#f1c7a3', skinShade: '#d9a57f', hair: '#2a1b14', shirt: '#ff6b4a', shirtDark: '#d94a2c', shorts: '#26323f', shoe: '#ffffff', sole: '#3a3a3a', paddle: '#ffd23f', paddleEdge: '#b88f12', ponytail: true },
  A: { skin: '#c98c62', skinShade: '#a8704a', hair: '#1b1410', shirt: '#6c5ce7', shirtDark: '#4c3cc4', shorts: '#f2f2f2', shoe: '#ffffff', sole: '#3a3a3a', paddle: '#8ef0c8', paddleEdge: '#3aa77c', headband: '#ffffff' },
};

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

/**
 * @param x,y screen position of the feet
 * @param H   screen height of the person in px
 * @param p   player state ({x,y,swing})
 */
export function drawPerson(ctx, x, y, H, p, look, facingUp) {
  const w = stride(p), moving = Math.min(1, w.speed / 2.5);
  const step = Math.sin(w.phase) * moving, bob = Math.abs(Math.cos(w.phase)) * moving * H * 0.02;
  const swingT = p.swing > 0 ? 1 - p.swing / 0.25 : -1;           // 0..1 during a swing
  const lw = Math.max(2, H * 0.085);                                 // limb thickness
  const hipY = y - H * 0.47 - bob, shY = y - H * 0.78 - bob, headY = y - H * 0.885 - bob, headR = H * 0.085;
  // Racket hand: the right hand. Seen from behind it is on screen right; facing us it is on screen left.
  const side = facingUp ? 1 : -1;
  const lean = Math.max(-1, Math.min(1, (w.dx || 0) * 20)) * moving * H * 0.03;

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(x, y, H * 0.2, H * 0.06, 0, 0, 7); ctx.fill();

  // legs and shoes
  for (const k of [-1, 1]) {
    const fx = x + k * H * 0.075, fy = y - H * 0.01 + k * step * H * 0.045;
    limb(ctx, x + k * H * 0.06 + lean * 0.5, hipY + H * 0.05, fx, fy - H * 0.04, lw, look.skin);
    ctx.fillStyle = look.sole; ctx.beginPath(); ctx.ellipse(fx, fy, H * 0.05, H * 0.026, 0, 0, 7); ctx.fill();
    ctx.fillStyle = look.shoe; ctx.beginPath(); ctx.ellipse(fx, fy - H * 0.01, H * 0.045, H * 0.024, 0, 0, 7); ctx.fill();
  }

  // shorts
  ctx.fillStyle = look.shorts;
  ctx.beginPath();
  ctx.moveTo(x - H * 0.13 + lean, hipY - H * 0.02);
  ctx.lineTo(x + H * 0.13 + lean, hipY - H * 0.02);
  ctx.lineTo(x + H * 0.14 + lean * 0.7, hipY + H * 0.12);
  ctx.lineTo(x + H * 0.015 + lean * 0.7, hipY + H * 0.12);
  ctx.lineTo(x + lean * 0.7, hipY + H * 0.06);
  ctx.lineTo(x - H * 0.015 + lean * 0.7, hipY + H * 0.12);
  ctx.lineTo(x - H * 0.14 + lean * 0.7, hipY + H * 0.12);
  ctx.closePath(); ctx.fill();

  // free arm (behind the body when seen from behind, so draw first)
  const fsX = x - side * H * 0.14 + lean, fArmSwing = -step * H * 0.06;
  const freeHand = [fsX - side * H * 0.04, shY + H * 0.27 + fArmSwing];
  if (swingT >= 0) { freeHand[0] = fsX - side * H * 0.1; freeHand[1] = shY + H * 0.12; }

  // racket arm: rests low and forward, swings up and across while hitting
  const rsX = x + side * H * 0.14 + lean;
  let armAng, padAng;
  if (swingT >= 0) {
    const a = Math.sin(swingT * Math.PI);
    armAng = side * (0.5 + 1.9 * a);                       // radians from straight down
    padAng = armAng + side * 0.3;
  } else {
    armAng = side * (0.55 + step * 0.15);
    padAng = armAng + side * 0.35;
  }
  const armL = H * 0.29;
  const rHand = [rsX + Math.sin(armAng) * armL, shY + Math.cos(armAng) * armL];

  const drawFree = () => limb(ctx, fsX, shY + H * 0.02, freeHand[0], freeHand[1], lw * 0.85, look.skin);
  const drawRacket = () => {
    limb(ctx, rsX, shY + H * 0.02, rHand[0], rHand[1], lw * 0.85, look.skin);
    paddle(ctx, rHand[0], rHand[1], -padAng, H, look);
  };
  if (facingUp) drawFree();

  // torso (shirt)
  const tg = ctx.createLinearGradient(x - H * 0.16, 0, x + H * 0.16, 0);
  tg.addColorStop(0, look.shirtDark); tg.addColorStop(0.35, look.shirt); tg.addColorStop(1, look.shirtDark);
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.roundRect(x - H * 0.15 + lean, shY - H * 0.02, H * 0.3, hipY - shY + H * 0.02, [H * 0.08, H * 0.08, H * 0.03, H * 0.03]); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillRect(x - H * 0.15 + lean, shY + H * 0.12, H * 0.3, H * 0.022);           // sporty stripe
  if (!facingUp) {                                                                   // collar facing us
    ctx.fillStyle = look.skin; ctx.beginPath(); ctx.moveTo(x - H * 0.04 + lean, shY - H * 0.02); ctx.lineTo(x + H * 0.04 + lean, shY - H * 0.02); ctx.lineTo(x + lean, shY + H * 0.04); ctx.closePath(); ctx.fill();
  }

  if (!facingUp) drawFree();

  // neck and head
  const hx = x + lean * 1.2;
  ctx.fillStyle = look.skinShade; ctx.fillRect(hx - H * 0.03, headY + headR * 0.6, H * 0.06, H * 0.06);
  ctx.fillStyle = look.skin; ctx.beginPath(); ctx.arc(hx, headY, headR, 0, 7); ctx.fill();
  // ears
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * headR * 0.98, headY + headR * 0.1, headR * 0.18, headR * 0.26, 0, 0, 7); ctx.fill(); }

  ctx.fillStyle = look.hair;
  if (facingUp) {
    // back of the head: mostly hair
    ctx.beginPath(); ctx.arc(hx, headY - headR * 0.05, headR * 1.03, Math.PI * 0.92, Math.PI * 2.08); ctx.lineTo(hx + headR * 0.9, headY + headR * 0.55); ctx.quadraticCurveTo(hx, headY + headR * 0.8, hx - headR * 0.9, headY + headR * 0.55); ctx.closePath(); ctx.fill();
    if (look.ponytail) {
      const sway = Math.sin(w.phase * 0.5) * moving * headR * 0.4;
      ctx.beginPath(); ctx.ellipse(hx + sway, headY + headR * 0.95, headR * 0.32, headR * 0.6, sway * 0.02, 0, 7); ctx.fill();
      ctx.fillStyle = look.shirt; ctx.fillRect(hx - headR * 0.2, headY + headR * 0.45, headR * 0.4, headR * 0.16);
    }
  } else {
    // hair on top, face below
    ctx.beginPath(); ctx.arc(hx, headY - headR * 0.08, headR * 1.04, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(hx + headR * 0.5, headY - headR * 0.45, hx, headY - headR * 0.5); ctx.quadraticCurveTo(hx - headR * 0.6, headY - headR * 0.4, hx - headR * 1.02, headY - headR * 0.1); ctx.closePath(); ctx.fill();
    if (look.headband) { ctx.fillStyle = look.headband; ctx.fillRect(hx - headR * 1.0, headY - headR * 0.48, headR * 2.0, headR * 0.2); }
    ctx.fillStyle = '#1b1b1b';
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * headR * 0.38, headY + headR * 0.05, headR * 0.11, headR * 0.15, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = look.skinShade; ctx.lineWidth = Math.max(1, headR * 0.12);
    ctx.beginPath(); ctx.moveTo(hx, headY + headR * 0.12); ctx.lineTo(hx - headR * 0.06, headY + headR * 0.32); ctx.stroke();
    ctx.strokeStyle = '#8a3b2e'; ctx.beginPath(); ctx.arc(hx, headY + headR * 0.38, headR * 0.25, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  }

  drawRacket();
}
