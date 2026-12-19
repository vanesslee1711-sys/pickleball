import { COURT } from './court.js';
import { rand } from './rng.js';

export const SHOTS = {
  bong: { name: 'Bổng', cost: 12 },
  tha: { name: 'Thả nhẹ', cost: 4 },
  bt: { name: 'Bình thường', cost: 8 },
  manh: { name: 'Mạnh', cost: 25 },
};
export const STAMINA_MAX = 100;

/** Player-chosen hit power (Cài đặt). Stronger = faster ball, more stamina, less accurate. */
export const POWER = {
  1: { name: 'Rất nhẹ', f: 0.75, err: -0.1 },
  2: { name: 'Nhẹ', f: 0.88, err: -0.05 },
  3: { name: 'Vừa', f: 1, err: 0 },
  4: { name: 'Mạnh', f: 1.15, err: 0.1 },
  5: { name: 'Rất mạnh', f: 1.3, err: 0.25 },
};
export const DEFAULT_POWER = 3;
export const clampPower = (n) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.max(1, Math.min(5, v)) : DEFAULT_POWER;
};
export const costFor = (kind, power = DEFAULT_POWER) => Math.round(SHOTS[kind].cost * POWER[clampPower(power)].f);

export const spend = (stamina, kind, power = DEFAULT_POWER) => Math.max(0, stamina - costFor(kind, power));
export const regen = (stamina, dt, inRally) => Math.min(STAMINA_MAX, stamina + dt * (inRally ? 4 : 12));
export const moveFactor = (stamina) => (stamina < 30 ? 0.75 : 1);

/**
 * Turn a chosen shot kind + base aim into a concrete target.
 * Depth ranges are written for side P (hitting toward y=0) and mirrored for A.
 */
/** `quality` 0..1: how well the body met the ball (1 = perfect, lower = less accurate and softer). */
export function planShot(kind, from, aim, stamina, rng, side, power = DEFAULT_POWER, quality = 1) {
  const m = (y) => (side === 'P' ? y : COURT.L - y);
  let { tx, ty, speed } = aim, err = 0, hard = false;
  if (kind === 'manh') { ty = m(rand(rng, 0.4, 2.4)); speed = rand(rng, 14, 16); err = 0.35; hard = true; }
  else if (kind === 'tha') { ty = m(rand(rng, 4.7, 6.0)); speed = Math.hypot(tx - from.x, ty - from.y) / 0.95; err = 0.15; }
  else if (kind === 'bong') { ty = m(rand(rng, 0.4, 1.8)); speed = Math.hypot(tx - from.x, ty - from.y) / 1.8; }
  const pw = POWER[clampPower(power)];
  speed *= pw.f; err = Math.max(0, err + pw.err);
  const q = Math.max(0, Math.min(1, quality));
  err += (1 - q) * 0.9; speed *= 0.85 + 0.15 * q;
  if (pw.f >= 1.3) hard = true;
  const cost = costFor(kind, power), tired = stamina < cost;
  if (tired) { err += 1.3; speed *= 0.7; hard = false; }
  if (err > 0) { tx += rand(rng, -err, err); ty += rand(rng, -err, err) * 0.6; }
  return { tx, ty, speed, minT: 0.45, cost, tired, hard };
}
