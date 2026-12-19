import { COURT, sideOf, other } from './court.js';
import { rand } from './rng.js';

export function createMatch(target = 11) {
  return { score: { P: 0, A: 0 }, server: 'P', winner: null, target };
}

/**
 * Traditional (side-out) scoring, singles: only the server scores.
 * If the receiver wins the rally the serve passes to them and nobody scores.
 * Game to match.target (11), win by 2. Returns true when a point was scored.
 */
export function awardPoint(match, side) {
  if (side !== match.server) { match.server = side; return false; }
  match.score[side]++;
  const a = match.score[side], b = match.score[other(side)];
  if (a >= (match.target ?? 11) && a - b >= 2) match.winner = side;
  return true;
}

/**
 * Judge a ground contact. `bounces` = count before this bounce.
 * `serveBox` is set while the ball in flight is the serve: it must land in that box.
 */
export function judgeBounce({ x, y, lastHitter, bounces, serveBox = null }) {
  if (bounces >= 1) return { winner: lastHitter, reason: 'không đỡ được' };
  const side = sideOf(y);
  if (side === lastHitter) return { winner: other(lastHitter), reason: 'bóng không qua lưới' };
  if (x < 0 || x > COURT.W || y < 0 || y > COURT.L) return { winner: side, reason: 'bóng ra ngoài' };
  if (serveBox && !inBox(serveBox, x, y)) {
    const kitchen = Math.abs(y - COURT.NET) <= COURT.KITCHEN;
    return { winner: side, reason: kitchen ? 'giao bóng vào vùng bếp' : 'giao bóng sai ô' };
  }
  return null;
}

const inBox = (b, x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
const MID = COURT.W / 2;

/**
 * The diagonal service court the serve must land in. Lines count as in,
 * except the kitchen (non-volley zone) line, which is a fault on the serve.
 */
export function serviceBox(match) {
  const s = serveSetup(match), eps = 1e-6;
  if (match.server === 'P') {
    const toLeftHalf = s.P.x > MID; // serve crosses to the other half
    return { x0: toLeftHalf ? 0 : MID, x1: toLeftHalf ? MID : COURT.W, y0: 0, y1: COURT.NET - COURT.KITCHEN - eps };
  }
  const toRightHalf = s.A.x < MID;
  return { x0: toRightHalf ? MID : 0, x1: toRightHalf ? COURT.W : MID, y0: COURT.NET + COURT.KITCHEN + eps, y1: COURT.L };
}

/** Standing in the non-volley zone (the kitchen line counts as inside). */
export const inKitchen = (pos) => Math.abs(pos.y - COURT.NET) <= COURT.KITCHEN;

export const netFault = (lastHitter) => ({ winner: other(lastHitter), reason: 'bóng vào lưới' });

const LEFT = 1.5, RIGHT = 4.6;
/** Singles: server's own score even -> serves from its right half; odd -> its left. */
export function serveSetup(match) {
  const even = match.score[match.server] % 2 === 0;
  if (match.server === 'P') {
    const px = even ? RIGHT : LEFT; // P faces up: right = larger x
    return { P: { x: px, y: 13.7 }, A: { x: px === RIGHT ? LEFT : RIGHT, y: 0.4 }, ball: { x: px - 0.3, y: 13.3, z: 0.8 } };
  }
  const ax = even ? LEFT : RIGHT; // A faces down: right = smaller x
  return { A: { x: ax, y: -0.3 }, P: { x: ax === LEFT ? RIGHT : LEFT, y: 13.0 }, ball: { x: ax + 0.3, y: 0.1, z: 0.8 } };
}

/** Diagonal service box target. */
export function serveTarget(match, rng) {
  const s = serveSetup(match);
  if (match.server === 'P') {
    const left = s.P.x > 3.05; // serve crosses to the other half
    return { tx: left ? rand(rng, 0.6, 2.6) : rand(rng, 3.5, 5.5), ty: rand(rng, 0.8, 3.8), speed: 8.5 };
  }
  const right = s.A.x < 3.05;
  return { tx: right ? rand(rng, 3.5, 5.5) : rand(rng, 0.6, 2.6), ty: rand(rng, 9.6, 12.6), speed: 8 };
}

/**
 * Can `side` legally hit the ball now?
 * Two-bounce rule: the return of serve (rallyHits 0) and the server's next shot
 * (rallyHits 1) must bounce first. No volleys while standing in the kitchen,
 * unless `kitchenOk` (used to detect a kitchen-volley fault instead).
 */
/** `zMax`: highest ball the player can reach (an overhead smash reaches higher than a normal swing). */
export function canHit({ side, pos, ball, lastHitter, bounces, rallyHits, reach, kitchenOk = false, zMax = 2.0 }) {
  if (sideOf(ball.y) !== side || lastHitter === side) return false;
  if (bounces === 0 && rallyHits < 2) return false;
  if (bounces === 0 && !kitchenOk && inKitchen(pos)) return false;
  return ball.z < zMax && Math.hypot(ball.x - pos.x, ball.y - pos.y) < reach;
}
