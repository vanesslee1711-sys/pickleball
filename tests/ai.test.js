import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, moveTarget, aiShot } from '../src/ai.js';
import { aimShot } from '../src/physics.js';
import { makeRng } from '../src/rng.js';

test('level names', () => { assert.deepEqual(Object.values(LEVELS).map((l) => l.name), ['Trung bình', 'Hay', 'Huyền thoại']); });
test('drop shot pulls the AI toward the net', () => {
  const ball = { x: 3, y: 12, z: 0.5, vx: 0, vy: 0, vz: 0 };
  aimShot(ball, 3, 5.5, 4.5);
  const t = moveTarget('A', ball, { phase: 'rally', bounces: 0 });
  assert.ok(t.y > 3, `target y ${t.y}`);
});
test('after the bounce the AI moves toward the ball, not away', () => {
  const ball = { x: 3, y: 5.3, z: 0.4, vx: 0, vy: -3.8, vz: 2 };
  const t = moveTarget('A', ball, { phase: 'rally', bounces: 1 });
  assert.ok(t.y > 4.8, `target y ${t.y}`);
});
test('home when the ball goes away', () => {
  const ball = { x: 3, y: 5, z: 1, vx: 0, vy: 8, vz: 0 };
  assert.deepEqual(moveTarget('A', ball, { phase: 'rally', bounces: 0 }), { x: 3.05, y: 0.5 });
});
test('trung binh whiff rate', () => {
  const r = makeRng(11);
  let miss = 0;
  for (let i = 0; i < 2000; i++) if (aiShot('tb', { x: 3, y: 1, z: 0.5 }, { x: 3, y: 12 }, false, r) === null) miss++;
  assert.ok(miss / 2000 >= 0.08 && miss / 2000 <= 0.14, `rate ${miss / 2000}`);
});
test('hard incoming ball raises misses', () => {
  const r = makeRng(12);
  let miss = 0;
  for (let i = 0; i < 2000; i++) if (aiShot('ht', { x: 3, y: 1, z: 0.5 }, { x: 3, y: 12 }, true, r) === null) miss++;
  assert.ok(miss / 2000 > 0.18);
});
test('AI aims away from the opponent half', () => {
  const r = makeRng(13);
  for (let i = 0; i < 100; i++) {
    const s = aiShot('hay', { x: 3, y: 1, z: 0.5 }, { x: 5, y: 12 }, false, r);
    if (s) assert.ok(s.tx < 3.05, `tx ${s.tx}`);
  }
});
test('before the bounce, auto-move waits behind the kitchen line for a deep ball', () => {
  const ball = { x: 3, y: 3, z: 1.5, vx: 0, vy: 9, vz: 1 }; // flying deep into P's half
  const t = moveTarget('P', ball, { phase: 'rally', bounces: 0 });
  assert.ok(t.y > 6.705 + 2.13, `target y ${t.y}`);
});
