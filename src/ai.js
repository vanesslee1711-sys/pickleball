import { COURT, clamp } from './court.js';
import { rand } from './rng.js';
import { predictLanding } from './physics.js';

export const LEVELS = {
  tb: { name: 'Trung bình', speed: 3.4, miss: 0.11, v: [8, 10.5], err: 0.4, dink: 0, attack: 0, deepMin: 8.6, tight: false },
  hay: { name: 'Hay', speed: 4.3, miss: 0.05, v: [9.5, 12], err: 0.25, dink: 0.12, attack: 0.15, deepMin: 10, tight: false },
  ht: { name: 'Huyền thoại', speed: 5.4, miss: 0.015, v: [11, 13.5], err: 0.1, dink: 0.25, attack: 0.35, deepMin: 10, tight: true },
};

export const LADDER_STAGES = 10;
/** "Khó dần": stage 1 plays like Trung bình, stage 10 like Huyền thoại, evenly in between. */
export function ladderLevel(stage) {
  const s = Math.max(1, Math.min(LADDER_STAGES, Math.round(stage) || 1));
  const t = (s - 1) / (LADDER_STAGES - 1), a = LEVELS.tb, b = LEVELS.ht;
  const mix = (x, y) => (s === 1 ? x : s === LADDER_STAGES ? y : x + (y - x) * t);
  return {
    name: `Bậc ${s}/${LADDER_STAGES}`, speed: mix(a.speed, b.speed), miss: mix(a.miss, b.miss),
    v: [mix(a.v[0], b.v[0]), mix(a.v[1], b.v[1])], err: mix(a.err, b.err), dink: mix(a.dink, b.dink),
    attack: mix(a.attack, b.attack), deepMin: mix(a.deepMin, b.deepMin), tight: t >= 0.75,
  };
}

const HOME = { P: { x: 3.05, y: 12.9 }, A: { x: 3.05, y: 0.5 } };

/** Where a computer-driven player on `side` should run to. */
export function moveTarget(side, ball, game) {
  const isP = side === 'P';
  const coming = isP ? ball.vy > 0 : ball.vy < 0;
  if (game.phase !== 'rally' || !coming) return { ...HOME[side] };
  let tx, ty;
  if (game.bounces === 0) {
    const p = predictLanding(ball);
    tx = p.x + ball.vx * 0.25;
    ty = p.y + ball.vy * 0.3 + (isP ? 0.5 : -0.5);
  } else {
    tx = ball.x + ball.vx * 0.2;
    ty = ball.y + (isP ? 0.1 : -0.1);
  }
  ty = isP ? clamp(ty, COURT.NET + 0.6, 15) : clamp(ty, -1.5, COURT.NET - 0.6);
  // Before the bounce, wait behind the kitchen line (no volleys allowed inside it),
  // unless the ball is going to land in the kitchen anyway.
  if (game.bounces === 0) {
    const land = predictLanding(ball), edge = COURT.KITCHEN + 0.15;
    if (Math.abs(land.y - COURT.NET) > COURT.KITCHEN) ty = isP ? Math.max(ty, COURT.NET + edge) : Math.min(ty, COURT.NET - edge);
  }
  return { x: clamp(tx + (isP ? 0.35 : -0.35), -1, 7.1), y: ty };
}

/** The computer's reply from side A, or null when it whiffs this ball. */
export function aiShot(level, ball, opponent, incomingHard, rng) {
  const L = typeof level === 'string' ? LEVELS[level] : level;
  if (rng() < L.miss + (incomingHard ? 0.22 : 0)) return null;
  const left = opponent.x > 3.05, tight = L.tight;
  const tx = (left ? rand(rng, tight ? 0.3 : 0.4, tight ? 1.4 : 2.2) : rand(rng, tight ? 4.7 : 3.9, tight ? 5.8 : 5.7)) + rand(rng, -L.err, L.err);
  if (rng() < L.attack) { // sharp angle away from the opponent
    return { tx: left ? rand(rng, 0.15, 0.6) : rand(rng, 5.5, 5.95), ty: rand(rng, 9.5, 11.5), speed: L.v[1] + 1.5 };
  }
  if (opponent.y > 11 && rng() < L.dink) return { tx, ty: rand(rng, 7.1, 8.2), speed: rand(rng, 6, 7) };
  return { tx, ty: rand(rng, L.deepMin, 12.9), speed: rand(rng, L.v[0], L.v[1]) };
}
