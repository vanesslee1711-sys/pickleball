import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOTS, planShot, spend, regen, moveFactor, POWER, costFor, clampPower } from '../src/shots.js';
import { makeRng } from '../src/rng.js';

test('costs', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(SHOTS).map(([k, v]) => [k, v.cost])), { bong: 12, tha: 4, bt: 8, manh: 25 });
  assert.equal(SHOTS.tha.name, 'Thả nhẹ');
});
test('spend floors at 0', () => { assert.equal(spend(10, 'manh'), 0); assert.equal(spend(50, 'bt'), 42); });
test('regen', () => { assert.equal(regen(50, 1, true), 54); assert.equal(regen(95, 1, false), 100); });
test('moveFactor', () => { assert.equal(moveFactor(29), 0.75); assert.equal(moveFactor(30), 1); });

const from = { x: 3, y: 12 }, aim = { tx: 2, ty: 3, speed: 10 };
test('drop shot lands in kitchen', () => {
  const r = makeRng(5);
  for (let i = 0; i < 100; i++) {
    const s = planShot('tha', from, aim, 100, r, 'P');
    assert.ok(s.ty >= 4.7 - 0.09 && s.ty <= 6.0 + 0.09, `ty ${s.ty}`);
  }
});
test('tired power shot is weak', () => {
  const s = planShot('manh', from, aim, 10, makeRng(1), 'P');
  assert.equal(s.tired, true); assert.equal(s.hard, false);
  assert.ok(s.speed <= 16 * 0.7);
});
test('fresh power shot is hard', () => {
  const s = planShot('manh', from, aim, 100, makeRng(1), 'P');
  assert.equal(s.hard, true); assert.ok(s.speed >= 14);
  assert.equal(s.cost, 25);
});
test('side A lob mirrors depth', () => {
  const r = makeRng(9);
  for (let i = 0; i < 50; i++) {
    const s = planShot('bong', { x: 3, y: 1 }, { tx: 3, ty: 10, speed: 10 }, 100, r, 'A');
    assert.ok(s.ty > 13.41 - 1.8 - 0.1, `ty ${s.ty}`);
  }
});
test('normal shot keeps aim', () => {
  const s = planShot('bt', from, aim, 100, makeRng(1), 'P');
  assert.deepEqual([s.tx, s.ty, s.speed], [2, 3, 10]);
});

test('power: costs scale with hit power', () => {
  assert.equal(costFor('manh', 3), 25);
  assert.equal(costFor('manh', 5), 33);
  assert.equal(costFor('manh', 1), 19);
  assert.equal(spend(50, 'bt', 5), 40);
  assert.equal(spend(50, 'bt'), 42);
});
test('power: clampPower keeps 1..5, default 3', () => {
  assert.equal(clampPower(9), 5); assert.equal(clampPower(0), 1); assert.equal(clampPower('x'), 3); assert.equal(clampPower('4'), 4);
  assert.deepEqual(Object.keys(POWER).map(Number), [1, 2, 3, 4, 5]);
});
test('power: stronger setting hits faster, very strong counts as hard', () => {
  const soft = planShot('bt', from, aim, 100, makeRng(1), 'P', 1);
  const mid = planShot('bt', from, aim, 100, makeRng(1), 'P', 3);
  const strong = planShot('bt', from, aim, 100, makeRng(1), 'P', 5);
  assert.ok(soft.speed < mid.speed && mid.speed < strong.speed);
  assert.equal(mid.hard, false); assert.equal(strong.hard, true);
  assert.equal(strong.cost, 10);
});
test('power: very strong when tired is weak and not hard', () => {
  const s = planShot('manh', from, aim, 30, makeRng(1), 'P', 5);
  assert.equal(s.tired, true); assert.equal(s.hard, false);
});
