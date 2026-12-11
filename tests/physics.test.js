import test from 'node:test';
import assert from 'node:assert/strict';
import { stepBall, aimShot, predictLanding } from '../src/physics.js';
import { COURT } from '../src/court.js';

const DT = 1 / 240;
function flyUntilBounce(b) {
  let minNetZ = Infinity;
  for (let i = 0; i < 4000; i++) {
    const py = b.y;
    const r = stepBall(b, DT);
    if ((py - COURT.NET) * (b.y - COURT.NET) <= 0) minNetZ = Math.min(minNetZ, b.z);
    if (r.bounced || r.net) return { r, minNetZ };
  }
  throw new Error('never landed');
}

test('aimShot lands at target', () => {
  const b = { x: 3, y: 12, z: 0.8, vx: 0, vy: 0, vz: 0 };
  aimShot(b, 2, 3, 10);
  flyUntilBounce(b);
  assert.ok(Math.abs(b.x - 2) < 0.1 && Math.abs(b.y - 3) < 0.1, `landed ${b.x},${b.y}`);
});
test('aimShot clears the net', () => {
  const b = { x: 3, y: 12, z: 0.3, vx: 0, vy: 0, vz: 0 };
  aimShot(b, 3, 1, 16);
  const { minNetZ, r } = flyUntilBounce(b);
  assert.equal(r.net, false);
  assert.ok(minNetZ > COURT.NET_H, `net z ${minNetZ}`);
});
test('slow drop shot still clears', () => {
  const b = { x: 3, y: 12, z: 0.3, vx: 0, vy: 0, vz: 0 };
  aimShot(b, 3, 5.5, 4.5);
  const { minNetZ, r } = flyUntilBounce(b);
  assert.equal(r.net, false);
  assert.ok(minNetZ > COURT.NET_H);
  assert.ok(Math.abs(b.y - 5.5) < 0.1);
});
test('net hit keeps ball on hitter side and it falls', () => {
  const b = { x: 3, y: 7, z: 0.3, vx: 0, vy: -8, vz: 0 };
  let net = false;
  for (let i = 0; i < 2000; i++) {
    const r = stepBall(b, DT);
    if (r.net) net = true;
    assert.ok(b.y > COURT.NET, `crossed at ${b.y}`);
    if (r.bounced) break;
  }
  assert.ok(net);
  assert.equal(b.z, 0);
});
test('predictLanding matches simulated landing', () => {
  const b = { x: 1, y: 8, z: 1, vx: 1.5, vy: 3, vz: 3 }; // stays on one side of the net
  const p = predictLanding(b);
  flyUntilBounce(b);
  assert.ok(Math.abs(p.x - b.x) < 0.05 && Math.abs(p.y - b.y) < 0.05);
});
