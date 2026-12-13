import { COURT, sideOf, other } from './court.js';
import { rand } from './rng.js';

export function createMatch(target = 11) {
  return { score: { P: 0, A: 0 }, server: 'P', winner: null, target };
}

/** Rally scoring to match.target (11), win by 2; point winner serves next. */
export function awardPoint(match, side) {
  match.score[side]++;
  match.server = side;
  const a = match.score[side], b = match.score[other(side)];
  if (a >= (match.target ?? 11) && a - b >= 2) match.winner = side;
}

/** Judge a ground contact. `bounces` = count before this bounce. */
export function judgeBounce({ x, y, lastHitter, bounces }) {
  if (bounces >= 1) return { winner: lastHitter, reason: 'không đỡ được' };
  const side = sideOf(y);
  if (side === lastHitter) return { winner: other(lastHitter), reason: 'bóng không qua lưới' };
  if (x < 0 || x > COURT.W || y < 0 || y > COURT.L) return { winner: side, reason: 'bóng ra ngoài' };
  return null;
}

export const netFault = (lastHitter) => ({ winner: other(lastHitter), reason: 'bóng vào lưới' });

const LEFT = 1.5, RIGHT = 4.6;
/** Even total score: server serves from its right half; odd: its left. */
export function serveSetup(match) {
  const even = (match.score.P + match.score.A) % 2 === 0;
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

export function canHit({ side, pos, ball, lastHitter, bounces, rallyHits, reach }) {
  if (sideOf(ball.y) !== side || lastHitter === side) return false;
  if (bounces === 0 && rallyHits === 0) return false; // return of serve must bounce
  return ball.z < 2.0 && Math.hypot(ball.x - pos.x, ball.y - pos.y) < reach;
}
