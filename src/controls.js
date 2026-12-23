// On-screen controls like a mobile sports game: a joystick on the left to run,
// the real pickleball shots on the right (big Drive plus Dink, Drop, Lob, Flick)
// and a Thuận tay / Trái tay switch above the joystick.
// Pure layout + prediction helpers so they can be tested without a canvas.
import { COURT } from './court.js';
import { stepBall } from './physics.js';

/** Shot buttons: kind, label, icon, angle (deg) from the big button's centre (none = the big button itself). */
export const BUTTONS = [
  { kind: 'drive', label: 'Drive', icon: 'paddle', big: true },
  { kind: 'dink', label: 'Dink', icon: 'down', deg: 180 },
  { kind: 'drop', label: 'Drop', icon: 'drop', deg: 144 },
  { kind: 'lob', label: 'Lob', icon: 'up', deg: 108 },
  { kind: 'flick', label: 'Flick', icon: 'bolt', deg: 72 },
];

const mirror = (W, H, c) => ({ ...c, cx: W - c.cx, cy: H - c.cy });

/**
 * Where the controls sit for each human side, in CSS px.
 * P: joystick bottom-left, buttons bottom-right. In 2-player mode the top
 * player (A) gets the same set turned 180° at the top of the screen.
 */
/** Phone turned sideways: the court fills the middle, thumbs at the two lower corners. */
export const isLandscape = (W, H) => W > H * 1.25;

export function controlsLayout(W, H, mode) {
  const u = isLandscape(W, H) ? H * 0.95 : Math.min(W, H * 0.6); // sideways: a little bigger for the thumbs
  const R = Math.max(32, Math.min(50, u * 0.11)), r = R * 0.6, pad = 12;
  const big = { cx: W - pad - R - 6, cy: H - pad - R };
  const btns = BUTTONS.map((b) => {
    if (b.big) return { ...b, cx: big.cx, cy: big.cy, r: R };
    const a = (b.deg * Math.PI) / 180, d = R + r + 14;
    return { ...b, cx: big.cx + Math.cos(a) * d, cy: big.cy - Math.sin(a) * d, r };
  });
  const jr = Math.max(40, Math.min(60, u * 0.14));
  const joy = { cx: pad + jr + 4, cy: H - pad - jr - 4, r: jr };
  const hr = r * 0.95; // forehand / backhand switch, above the joystick
  btns.push({ kind: 'hand', icon: 'hand', cx: joy.cx, cy: joy.cy - jr - hr - 16, r: hr });
  const out = { P: { side: 'P', joy, btns, flip: false } };
  if (mode === 'local2') out.A = { side: 'A', joy: mirror(W, H, joy), btns: btns.map((b) => mirror(W, H, b)), flip: true };
  return out;
}

/** Screen space to keep clear of the court so the buttons don't cover your player. */
export function controlsPad(W, H, mode) {
  const set = controlsLayout(W, H, mode).P, top = Math.min(...set.btns.filter((b) => b.kind !== 'hand').map((b) => b.cy - b.r));
  const pad = isLandscape(W, H) ? 0 : Math.max(0, H - top - 40); // the area behind the baseline may sit under the buttons (sideways they sit beside the court)
  return mode === 'local2' ? { top: pad * 0.8, bot: pad * 0.8 } : { top: 0, bot: pad };
}

/** The button under (x, y) for `side`, a little forgiving around the edge. */
export function buttonAt(layout, side, x, y) {
  const set = layout[side];
  if (!set) return null;
  return set.btns.find((b) => Math.hypot(x - b.cx, y - b.cy) <= b.r + 6) || null;
}

/** Does a touch at (x, y) belong to the joystick half of `side`'s controls? */
export function inJoyZone(layout, side, x, W) {
  const set = layout[side];
  if (!set) return false;
  return set.flip ? x > W * 0.45 : x < W * 0.55;
}

/**
 * The circle on the court where `side` should stand to meet the ball:
 * the ball's position a moment after its first bounce on that side.
 * Returns {x, y, z, t} (t = seconds from now) or null.
 */
export function predictSpot(ball, side) {
  const b = { ...ball }, dt = 1 / 120;
  let t = 0, bounced = -1;
  for (let i = 0; i < 600; i++) {
    const r = stepBall(b, dt); t += dt;
    if (r.net) return null;
    if (r.bounced && bounced < 0) {
      const onSide = side === 'P' ? b.y > COURT.NET : b.y < COURT.NET;
      if (!onSide) return null;
      bounced = t;
    }
    if (bounced >= 0 && t - bounced >= 0.2) {
      const y = side === 'P' ? Math.min(b.y, 15.2) : Math.max(b.y, -1.8);
      return { x: b.x, y, z: b.z, t };
    }
  }
  return null;
}

/** Highest contact for an overhead smash (arm and paddle fully up), and the lowest that still counts as overhead. */
export const SMASH_TOP = 2.6, SMASH_LOW = 1.5;
/**
 * Where `side` can smash a high ball out of the air before it bounces (a lob or a pop-up):
 * the point where it comes down through about 2.3 m over `side`'s half, outside the kitchen
 * (no volleys inside it). Null when the ball never gets that high or comes down in the kitchen.
 */
export function predictAirSpot(ball, side) {
  const b = { ...ball }, dt = 1 / 120;
  let t = 0, peak = b.z;
  for (let i = 0; i < 600; i++) {
    const r = stepBall(b, dt); t += dt; peak = Math.max(peak, b.z);
    if (r.net || r.bounced) return null;
    const mine = side === 'P' ? b.y > COURT.NET : b.y < COURT.NET;
    if (mine && b.vz < 0 && b.z <= 2.3 && peak > 2.5) {
      if (Math.abs(b.y - COURT.NET) <= COURT.KITCHEN + 0.2 || b.x < -1 || b.x > COURT.W + 1) return null;
      if (side === 'P' ? b.y > 15 : b.y < -1.6) return null;
      return { x: b.x, y: b.y, z: b.z, t, air: true };
    }
  }
  return null;
}
/**
 * Where `side` can volley the ball out of the air (no bounce): of the points where it flies through
 * waist-to-shoulder height over `side`'s half outside the kitchen, the one closest to `player`
 * that the player can still run to in time (`run` m/s). Null when there is none.
 */
export function predictVolleySpot(ball, side, player, run = 5.2) {
  const b = { ...ball }, dt = 1 / 120;
  let t = 0, best = null, bestD = Infinity;
  for (let i = 0; i < 600; i++) {
    const r = stepBall(b, dt); t += dt;
    if (r.net || r.bounced) break;
    const mine = side === 'P' ? b.y > COURT.NET : b.y < COURT.NET;
    if (!mine || Math.abs(b.y - COURT.NET) <= COURT.KITCHEN + 0.15 || b.z < 0.35 || b.z > 1.25) continue; // higher than that is a smash
    if (b.x < -0.8 || b.x > COURT.W + 0.8 || (side === 'P' ? b.y > 14.6 : b.y < -1.2)) continue;
    const d = Math.hypot(b.x - player.x, b.y - player.y);
    if (d < bestD && Math.max(0, d - 0.5) / run <= t - 0.08) { best = { x: b.x, y: b.y, z: b.z, t, volley: true }; bestD = d; }
  }
  return best;
}

/** For a smash, stand a little behind and left of the ball so it meets the paddle above the right shoulder, in front. */
export const smashStand = (side, spot) => {
  const s = side === 'P' ? 1 : -1;
  return { x: spot.x - s * 0.2, y: spot.y + s * 0.3 };
};
export const smashContact = (side, player) => {
  const s = side === 'P' ? 1 : -1;
  return { x: player.x + s * 0.2, y: player.y - s * 0.3 };
};

/** "Thuận tay" (forehand) when the ball is on the player's racket side. P faces up (+x is right), A faces down. */
export const handOf = (side, player, ball) => ((side === 'P' ? ball.x >= player.x : ball.x <= player.x) ? 'Thuận tay' : 'Trái tay');

/** How far to the side of the body a groundstroke meets the ball (m). */
export const SIDE_REACH = 0.45;
/** Where the ball should meet the player on the chosen hand: right of the body for a forehand (P faces up). */
export const contactPoint = (side, player, hand) => {
  const s = (side === 'P' ? 1 : -1) * (hand === 'bh' ? -1 : 1);
  return { x: player.x + s * SIDE_REACH, y: player.y };
};
/** Where to stand so the ball at `spot` comes to the chosen hand. */
export const standFor = (side, spot, hand) => {
  const s = (side === 'P' ? 1 : -1) * (hand === 'bh' ? -1 : 1);
  return { x: spot.x - s * SIDE_REACH, y: spot.y };
};

/** Hit quality 0..1 from the distance between the body and the ball at contact. */
export const qualityOf = (dist, reach) => Math.max(0.05, Math.min(1, 1 - (dist - 0.3) / (reach - 0.3) * 0.9));

/** Typical landing depth of each shot, metres from the far baseline. */
const DEPTH = { drive: 1.7, flick: 2.3, dink: 5.6, drop: 5.4, lob: 1.0 };
/** Where a drag on the button would send the ball (for the little target marker): direction from the drag, depth from the shot. */
export function aimPreview(game, side, aim, kind = 'drive') {
  const opp = game.players[side === 'P' ? 'A' : 'P'];
  const tx = aim?.tx != null ? Math.max(0.35, Math.min(COURT.W - 0.35, aim.tx)) : aim && Math.abs(aim.x) > 0.15 ? Math.max(0.35, Math.min(COURT.W - 0.35, 3.05 + aim.x * 2.75)) : (opp.x > 3.05 ? 1.45 : 4.65);
  const d = DEPTH[kind] ?? 2.4;
  return { x: tx, y: side === 'P' ? d : COURT.L - d };
}
