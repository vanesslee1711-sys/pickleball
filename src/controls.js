// On-screen controls like a mobile sports game: a joystick on the left to run,
// a cluster of shot buttons on the right (big "Đánh" plus Bổng, Thả nhẹ, Đập mạnh).
// Pure layout + prediction helpers so they can be tested without a canvas.
import { COURT } from './court.js';
import { stepBall } from './physics.js';

/** Buttons: kind, label, icon, angle (deg) from the big button's centre (0 = the big button itself). */
export const BUTTONS = [
  { kind: 'bt', label: 'Đánh', icon: 'paddle', big: true },
  { kind: 'tha', label: 'Thả nhẹ', icon: 'down', deg: 180 },
  { kind: 'bong', label: 'Bổng', icon: 'up', deg: 132 },
  { kind: 'manh', label: 'Đập mạnh', icon: 'bolt', deg: 88 },
];

const mirror = (W, H, c) => ({ ...c, cx: W - c.cx, cy: H - c.cy });

/**
 * Where the controls sit for each human side, in CSS px.
 * P: joystick bottom-left, buttons bottom-right. In 2-player mode the top
 * player (A) gets the same set turned 180° at the top of the screen.
 */
export function controlsLayout(W, H, mode) {
  const u = Math.min(W, H * 0.6);
  const R = Math.max(32, Math.min(50, u * 0.11)), r = R * 0.66, pad = 12;
  const big = { cx: W - pad - R, cy: H - pad - R };
  const btns = BUTTONS.map((b) => {
    if (b.big) return { ...b, cx: big.cx, cy: big.cy, r: R };
    const a = (b.deg * Math.PI) / 180, d = R + r + 7;
    return { ...b, cx: big.cx + Math.cos(a) * d, cy: big.cy - Math.sin(a) * d, r };
  });
  const jr = Math.max(40, Math.min(60, u * 0.14));
  const joy = { cx: pad + jr + 4, cy: H - pad - jr - 4, r: jr };
  const out = { P: { side: 'P', joy, btns, flip: false } };
  if (mode === 'local2') out.A = { side: 'A', joy: mirror(W, H, joy), btns: btns.map((b) => mirror(W, H, b)), flip: true };
  return out;
}

/** Screen space to keep clear of the court so the buttons don't cover your player. */
export function controlsPad(W, H, mode) {
  const set = controlsLayout(W, H, mode).P, top = Math.min(...set.btns.map((b) => b.cy - b.r));
  const pad = Math.max(0, H - top - 40); // the area behind the baseline may sit under the buttons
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

/** "Thuận tay" (forehand) when the ball is on the player's racket side. P faces up (+x is right), A faces down. */
export const handOf = (side, player, ball) => ((side === 'P' ? ball.x >= player.x : ball.x <= player.x) ? 'Thuận tay' : 'Trái tay');

/** Hit quality 0..1 from the distance between the body and the ball at contact. */
export const qualityOf = (dist, reach) => Math.max(0.05, Math.min(1, 1 - (dist - 0.3) / (reach - 0.3) * 0.9));

/** Where a drag on the button would send the ball (for the little target marker). */
export function aimPreview(game, side, aim) {
  const opp = game.players[side === 'P' ? 'A' : 'P'];
  const tx = aim && Math.abs(aim.x) > 0.15 ? Math.max(0.35, Math.min(COURT.W - 0.35, 3.05 + aim.x * 2.75)) : (opp.x > 3.05 ? 1.45 : 4.65);
  const d = aim && Math.abs(aim.y) > 0.15 ? Math.max(0.5, Math.min(4.4, 2.4 - (side === 'P' ? -aim.y : aim.y) * 1.9)) : 2.4;
  return { x: tx, y: side === 'P' ? d : COURT.L - d };
}
