import { COURT } from './court.js';
import { rand } from './rng.js';

/**
 * The real pickleball shots the player picks on the buttons.
 *  drive: hard flat/topspin ball deep into the court (on a high ball it becomes a smash)
 *  dink:  soft shot from the kitchen line that drops into the other kitchen
 *  drop:  "third shot drop" from the back, a soft arc with backspin that dies in the kitchen
 *  lob:   high topspin ball over the opponent's head to the baseline
 *  flick: quick wrist attack from a low ball at the net, rising with topspin at the body
 */
export const SHOTS = {
  drive: { name: 'Drive', cost: 8 },
  dink: { name: 'Dink', cost: 3 },
  drop: { name: 'Drop', cost: 5 },
  lob: { name: 'Lob', cost: 10 },
  flick: { name: 'Flick', cost: 12 },
};
export const HANDS = { fh: 'Thuận tay', bh: 'Trái tay' };
/**
 * Power bar (hold the button to fill it, let go to set it), like a football game's shot meter.
 * Each shot has its own green zone: soft shots want a little, drives and lobs want more.
 * Short of the zone the ball falls short (into the net if far off); past it the ball flies long (out).
 */
export const CHARGE_TIME = 1.0; // seconds to fill the bar
export const SWEET = { drive: [0.5, 0.78], flick: [0.45, 0.75], dink: [0.22, 0.48], drop: [0.32, 0.58], lob: [0.5, 0.76] };
/** How far outside the green zone a charge is: < 0 short, > 0 long, 0 in the zone. */
export const chargeOff = (kind, c) => {
  const [lo, hi] = SWEET[kind] || SWEET.drive;
  return c < lo ? c - lo : c > hi ? c - hi : 0;
};
/** A drive or flick on a ball above this height (m) is an overhead smash. */
export const SMASH_Z = 1.3;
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
 * Turn a chosen shot kind + base aim (direction from the drag) into a concrete ball:
 * target, pace, flight time and spin. Depths are written for side P (hitting toward y=0)
 * and mirrored for A. `quality` 0..1: how well the body met the ball. `ballZ` = contact height.
 */
export function planShot(kind, from, aim, stamina, rng, side, power = DEFAULT_POWER, quality = 1, ballZ = 0.6, charge = null) {
  const m = (y) => (side === 'P' ? y : COURT.L - y);
  let { tx } = aim, ty, speed, minT = 0.3, spin = 0, err = 0, hard = false, smash = false, clear = 0.25;
  const T = (t) => { minT = t; speed = Math.hypot(tx - from.x, ty - from.y) / t; }; // soft shots are timed, not hit
  const soft = () => 0.6 + 0.07 * Math.hypot(tx - from.x, ty - from.y) + rand(rng, -0.06, 0.06); // ~0.85 s across the kitchens, ~1.3 s from the baseline
  if ((kind === 'drive' || kind === 'flick') && ballZ > SMASH_Z) {
    smash = true; ty = m(rand(rng, 1.2, 4.5)); speed = rand(rng, 17, 19); spin = 3; err = 0.3; hard = true;
  } else if (kind === 'drive') {
    ty = m(rand(rng, 0.6, 2.8)); speed = rand(rng, 14, 16); spin = 4; err = 0.3;
  } else if (kind === 'flick') {
    ty = m(rand(rng, 0.8, 3.8)); speed = rand(rng, 12.5, 14); spin = 5; err = 0.35; hard = true;
  } else if (kind === 'dink') {
    ty = m(rand(rng, 4.9, 6.3)); T(soft()); spin = -0.5; err = 0.15; clear = 0.1;
  } else if (kind === 'drop') {
    ty = m(rand(rng, 4.7, 6.1)); T(soft() + 0.05); spin = -1; err = 0.25; clear = 0.15;
  } else { // lob
    ty = m(rand(rng, 0.4, 1.7)); T(rand(rng, 1.9, 2.3)); spin = 1.5; err = 0.3;
  }
  // power bar: outside the green zone the ball goes short (toward the net) or long (past the baseline)
  const off = charge == null ? 0 : chargeOff(kind, charge);
  if (off) {
    const soft = kind === 'dink' || kind === 'drop';
    const d = m(ty) - off * (soft ? 7 : 8); // metres from the far baseline: smaller = deeper
    ty = m(d); speed *= 1 + off * (soft ? 0.9 : 0.7);
    if (minT > 0.3) minT *= 1 + off * 0.5;
  }
  const pw = POWER[clampPower(power)];
  speed *= pw.f; err = Math.max(0, err + pw.err);
  const q = Math.max(0, Math.min(1, quality));
  err += (1 - q) * 0.9; speed *= 0.85 + 0.15 * q;
  if (pw.f >= 1.3 && (kind === 'drive' || smash)) hard = true;
  const cost = costFor(kind, power), tired = stamina < cost;
  if (tired) { err += 1.3; speed *= 0.7; hard = false; }
  if (err > 0) { tx += rand(rng, -err, err); ty += rand(rng, -err, err) * 0.6; }
  return { tx, ty, speed, minT, spin, clear, cost, tired, hard, smash, off };
}
