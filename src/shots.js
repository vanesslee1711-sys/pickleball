import { COURT } from './court.js';
import { rand } from './rng.js';

export const SHOTS = {
  bong: { name: 'Bổng', cost: 12 },
  tha: { name: 'Thả nhẹ', cost: 4 },
  bt: { name: 'Bình thường', cost: 8 },
  manh: { name: 'Mạnh', cost: 25 },
};
export const STAMINA_MAX = 100;

export const spend = (stamina, kind) => Math.max(0, stamina - SHOTS[kind].cost);
export const regen = (stamina, dt, inRally) => Math.min(STAMINA_MAX, stamina + dt * (inRally ? 4 : 12));
export const moveFactor = (stamina) => (stamina < 30 ? 0.75 : 1);

/**
 * Turn a chosen shot kind + base aim into a concrete target.
 * Depth ranges are written for side P (hitting toward y=0) and mirrored for A.
 */
export function planShot(kind, from, aim, stamina, rng, side) {
  const m = (y) => (side === 'P' ? y : COURT.L - y);
  let { tx, ty, speed } = aim, err = 0, hard = false;
  if (kind === 'manh') { ty = m(rand(rng, 0.4, 2.4)); speed = rand(rng, 14, 16); err = 0.35; hard = true; }
  else if (kind === 'tha') { ty = m(rand(rng, 4.7, 6.0)); speed = Math.hypot(tx - from.x, ty - from.y) / 0.95; err = 0.15; }
  else if (kind === 'bong') { ty = m(rand(rng, 0.4, 1.8)); speed = Math.hypot(tx - from.x, ty - from.y) / 1.8; }
  const cost = SHOTS[kind].cost, tired = stamina < cost;
  if (tired) { err += 1.3; speed *= 0.7; hard = false; }
  if (err > 0) { tx += rand(rng, -err, err); ty += rand(rng, -err, err) * 0.6; }
  return { tx, ty, speed, minT: 0.45, cost, tired, hard };
}
