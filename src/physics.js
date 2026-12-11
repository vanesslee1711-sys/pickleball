import { COURT, G } from './court.js';

/** Advance the ball by dt seconds. Mutates ball. */
export function stepBall(ball, dt) {
  const py = ball.y;
  ball.vz -= G * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  let net = false, bounced = false;
  const crossed = (py - COURT.NET) * (ball.y - COURT.NET) <= 0 && py !== COURT.NET;
  if (crossed && ball.z < COURT.NET_H && ball.x > -0.3 && ball.x < COURT.W + 0.3) {
    ball.y = py > COURT.NET ? COURT.NET + 0.05 : COURT.NET - 0.05;
    ball.vy *= -0.2;
    ball.vx *= -0.1;
    net = true;
  }
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = -ball.vz * 0.58;
    ball.vx *= 0.85;
    ball.vy *= 0.85;
    bounced = true;
  }
  return { net, bounced };
}

/** Set velocities so the ball lands at (tx,ty), clearing the net. */
export function aimShot(ball, tx, ty, speed, minT = 0.45) {
  const z0 = Math.max(ball.z, 0.5);
  const d = Math.hypot(tx - ball.x, ty - ball.y);
  let T = Math.max(d / speed, minT);
  for (let i = 0; i < 14; i++) {
    const vy = (ty - ball.y) / T, vz = (0.5 * G * T * T - z0) / T;
    const tn = (COURT.NET - ball.y) / vy;
    if (!(tn > 0 && tn < T)) break;
    const zn = z0 + vz * tn - 0.5 * G * tn * tn;
    if (zn > COURT.NET_H + 0.25) break;
    T *= 1.1;
  }
  ball.z = z0;
  ball.vx = (tx - ball.x) / T;
  ball.vy = (ty - ball.y) / T;
  ball.vz = (0.5 * G * T * T - z0) / T;
}

/** First ground contact from the current state. */
export function predictLanding(ball) {
  const z = Math.max(ball.z, 0);
  const t = (ball.vz + Math.sqrt(ball.vz * ball.vz + 2 * G * z)) / G;
  return { x: ball.x + ball.vx * t, y: ball.y + ball.vy * t, t };
}
