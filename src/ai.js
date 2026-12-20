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
  if (game.phase !== 'rally' || !coming) {
    // like real players: after the serve, return and third shot, the good ones move up to the kitchen line
    if (game.phase === 'rally' && game.ai?.dink > 0 && game.rallyHits >= 2) {
      const y = isP ? COURT.NET + COURT.KITCHEN + 0.3 : COURT.NET - COURT.KITCHEN - 0.3;
      return { x: clamp(3.05 + (ball.x - 3.05) * 0.4, 1.2, 4.9), y };
    }
    return { ...HOME[side] };
  }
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

/**
 * The computer's reply from side A, or null when it whiffs this ball.
 * Returns { kind, tx, ty, speed, minT, spin, clear, hard } with a real shot for the situation:
 * put away a high ball, dink when both are at the net (sometimes a flick or a lob),
 * drop or lob from the back when the opponent is at the net, otherwise drive deep.
 */
export function aiShot(level, ball, opponent, incomingHard, rng, me = { x: 3.05, y: 1 }) {
  const L = typeof level === 'string' ? LEVELS[level] : level;
  if (rng() < L.miss + (incomingHard ? 0.22 : 0)) return null;
  const left = opponent.x > 3.05, tight = L.tight, N = COURT.NET, K = COURT.KITCHEN;
  const tx = (left ? rand(rng, tight ? 0.3 : 0.4, tight ? 1.4 : 2.2) : rand(rng, tight ? 4.7 : 3.9, tight ? 5.8 : 5.7)) + rand(rng, -L.err, L.err);
  const myNet = Math.abs(me.y - N), oppNet = Math.abs(opponent.y - N);
  const drive = (ty, speed) => ({ kind: 'drive', tx, ty, speed, minT: 0.3, spin: 3, clear: 0.25, hard: false });
  const dink = () => ({ kind: 'dink', tx: clamp(tx, 0.5, 5.6), ty: rand(rng, N + 0.4, N + K - 0.3), speed: 4, minT: rand(rng, 0.8, 0.95), spin: -0.5, clear: 0.1, hard: false });
  const drop = () => ({ kind: 'drop', tx: clamp(tx, 0.5, 5.6), ty: rand(rng, N + 0.5, N + K - 0.2), speed: 6, minT: rand(rng, 1.15, 1.35), spin: -1, clear: 0.15, hard: false });
  const lob = () => ({ kind: 'lob', tx, ty: rand(rng, 11.6, 12.9), speed: 6, minT: rand(rng, 1.9, 2.2), spin: 1.5, clear: 0.25, hard: false });
  // a high ball near the net: smash it
  if (ball.z > 1.3 && myNet < 6 && rng() < 0.4 + L.attack) return { ...drive(rand(rng, 8.5, 11), L.v[1] + 4), hard: true };
  // both at the kitchen line: the dink battle; the good ones speed it up with a flick or lob over
  if (L.dink > 0 && myNet < K + 1.2 && oppNet < K + 1.4) {
    const r = rng();
    if (r < L.attack * 0.45 && ball.z < 1) return { kind: 'flick', tx, ty: rand(rng, 10, 12.4), speed: L.v[1] + 0.5, minT: 0.3, spin: 5, clear: 0.2, hard: true };
    if (r < L.attack * 0.45 + 0.05) return lob();
    return dink();
  }
  // opponent at the net, computer at the back: third-shot drop, a lob, or a drive at the feet
  if (L.dink > 0 && oppNet < K + 1.4 && myNet > 4) {
    const r = rng();
    if (r < L.dink * 2) return drop();
    if (r < L.dink * 2 + 0.08) return lob();
    return drive(rand(rng, 9, 10.5), rand(rng, L.v[0], L.v[1]));
  }
  if (rng() < L.attack) { // sharp angle away from the opponent
    return { ...drive(rand(rng, 9.5, 11.5), L.v[1] + 1.5), tx: left ? rand(rng, 0.15, 0.6) : rand(rng, 5.5, 5.95) };
  }
  if (opponent.y > 11 && rng() < L.dink) return drop();
  return drive(rand(rng, L.deepMin, 12.9), rand(rng, L.v[0], L.v[1]));
}
