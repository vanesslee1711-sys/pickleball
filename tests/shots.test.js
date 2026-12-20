import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOTS, planShot, spend, regen, moveFactor, POWER, costFor, clampPower, chargeOff } from '../src/shots.js';
import { makeRng } from '../src/rng.js';
import { aimShot, stepBall } from '../src/physics.js';

test('costs', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(SHOTS).map(([k, v]) => [k, v.cost])), { drive: 8, dink: 3, drop: 5, lob: 10, flick: 12 });
  assert.deepEqual(Object.values(SHOTS).map((s) => s.name), ['Drive', 'Dink', 'Drop', 'Lob', 'Flick']);
});
test('spend floors at 0', () => { assert.equal(spend(10, 'flick'), 0); assert.equal(spend(50, 'drive'), 42); });
test('regen', () => { assert.equal(regen(50, 1, true), 54); assert.equal(regen(95, 1, false), 100); });
test('moveFactor', () => { assert.equal(moveFactor(29), 0.75); assert.equal(moveFactor(30), 1); });

const from = { x: 3, y: 12 }, aim = { tx: 2, ty: 3, speed: 10 };
/** Fly a planned shot and report where it lands, how high it goes and how high it crosses the net. */
function fly(plan, from, z = 0.6) {
  const b = { x: from.x, y: from.y, z, vx: 0, vy: 0, vz: 0 };
  aimShot(b, plan.tx, plan.ty, plan.speed, plan.minT, plan.spin, plan.clear);
  let apex = 0, netZ = null, t = 0;
  for (let i = 0; i < 2000; i++) {
    const py = b.y, r = stepBall(b, 1 / 240); t += 1 / 240; apex = Math.max(apex, b.z);
    if (netZ === null && (py - 6.705) * (b.y - 6.705) <= 0) netZ = b.z;
    if (r.net) return { net: true };
    if (r.bounced) return { y: b.y, apex, netZ, t, vy: b.vy };
  }
  return null;
}
test('drop from the baseline lands in the kitchen, with backspin', () => {
  const r = makeRng(5);
  for (let i = 0; i < 100; i++) {
    const s = planShot('drop', from, aim, 100, r, 'P');
    assert.ok(s.ty >= 4.7 - 0.16 && s.ty <= 6.1 + 0.16, `ty ${s.ty}`);
    assert.ok(s.spin < 0);
  }
});
test('each shot flies like the real one', () => {
  const net = { x: 3, y: 9.1 }, r = makeRng(3), p = (k, f, z) => fly(planShot(k, f, aim, 100, r, 'P', 3, 1, z), f, z);
  const drive = p('drive', from, 0.7), dink = p('dink', net, 0.3), drop = p('drop', from, 0.5), lob = p('lob', net, 0.4), flick = p('flick', net, 0.5);
  for (const f of [drive, dink, drop, lob, flick]) assert.ok(f && !f.net);
  assert.ok(drive.y < 3.2 && drive.t < 0.9 && drive.netZ < 1.6, `drive ${JSON.stringify(drive)}`); // deep, fast, low over the net
  assert.ok(dink.y > 4.5 && dink.netZ < 1.15 && dink.apex < 1.6, `dink ${JSON.stringify(dink)}`); // skims the net into the kitchen
  assert.ok(drop.y > 4.5 && drop.t > 1.1, `drop ${JSON.stringify(drop)}`);
  assert.ok(lob.y < 2.2 && lob.apex > 4, `lob ${JSON.stringify(lob)}`); // high over the head to the baseline
  assert.ok(flick.y < 4.6 && flick.t < 0.9, `flick ${JSON.stringify(flick)}`);
});
test('topspin keeps its pace off the bounce, backspin dies', () => {
  const a = { x: 3, y: 10, z: 0.02, vx: 0, vy: -6, vz: -1, spin: 4 }, b = { ...a, spin: -1 };
  stepBall(a, 0.05); stepBall(b, 0.05);
  assert.ok(Math.abs(a.vy) > Math.abs(b.vy) + 0.8);
});
test('drive or flick on a high ball is a smash', () => {
  const s = planShot('drive', { x: 3, y: 9.3 }, aim, 100, makeRng(1), 'P', 3, 1, 1.8);
  assert.equal(s.smash, true); assert.equal(s.hard, true); assert.ok(s.speed >= 16);
  assert.equal(planShot('lob', { x: 3, y: 9.3 }, aim, 100, makeRng(1), 'P', 3, 1, 1.8).smash, false);
});
test('tired flick is weak', () => {
  const s = planShot('flick', from, aim, 10, makeRng(1), 'P');
  assert.equal(s.tired, true); assert.equal(s.hard, false);
  assert.ok(s.speed <= 14 * 0.7);
});
test('fresh flick is hard', () => {
  const s = planShot('flick', from, aim, 100, makeRng(1), 'P');
  assert.equal(s.hard, true); assert.ok(s.speed >= 12);
  assert.equal(s.cost, 12);
});
test('side A lob mirrors depth', () => {
  const r = makeRng(9);
  for (let i = 0; i < 50; i++) {
    const s = planShot('lob', { x: 3, y: 1 }, { tx: 3, ty: 10, speed: 10 }, 100, r, 'A');
    assert.ok(s.ty > 13.41 - 1.7 - 0.2, `ty ${s.ty}`);
  }
});
test('the drag direction is kept', () => {
  const s = planShot('drive', from, aim, 100, makeRng(1), 'P', 1, 1);
  assert.ok(Math.abs(s.tx - 2) < 0.25, `tx ${s.tx}`);
});

test('power: costs scale with hit power', () => {
  assert.equal(costFor('flick', 3), 12);
  assert.equal(costFor('flick', 5), 16);
  assert.equal(costFor('flick', 1), 9);
  assert.equal(spend(50, 'drive', 5), 40);
  assert.equal(spend(50, 'drive'), 42);
});
test('power: clampPower keeps 1..5, default 3', () => {
  assert.equal(clampPower(9), 5); assert.equal(clampPower(0), 1); assert.equal(clampPower('x'), 3); assert.equal(clampPower('4'), 4);
  assert.deepEqual(Object.keys(POWER).map(Number), [1, 2, 3, 4, 5]);
});
test('power: stronger setting hits faster, very strong counts as hard', () => {
  const soft = planShot('drive', from, aim, 100, makeRng(1), 'P', 1);
  const mid = planShot('drive', from, aim, 100, makeRng(1), 'P', 3);
  const strong = planShot('drive', from, aim, 100, makeRng(1), 'P', 5);
  assert.ok(soft.speed < mid.speed && mid.speed < strong.speed);
  assert.equal(mid.hard, false); assert.equal(strong.hard, true);
  assert.equal(strong.cost, 10);
});
test('power: very strong when tired is weak and not hard', () => {
  const s = planShot('drive', from, aim, 5, makeRng(1), 'P', 5);
  assert.equal(s.tired, true); assert.equal(s.hard, false);
});

test('power bar: in the green zone the shot is as planned, short of it lands short, past it flies long', () => {
  const from = { x: 3, y: 12 }, aim = { tx: 3, ty: 0, speed: 10 };
  const at = (c) => planShot('drive', from, aim, 100, makeRng(4), 'P', 3, 1, 0.6, c);
  const good = at(0.64), short = at(0.2), long = at(1);
  assert.equal(good.off, 0);
  assert.ok(short.off < 0 && short.ty > good.ty + 2, `short ${short.ty} vs ${good.ty}`);
  assert.ok(long.off > 0 && long.ty < good.ty - 1.2, `long ${long.ty} vs ${good.ty}`);
  assert.ok(long.speed > good.speed && short.speed < good.speed);
  const dinkLong = planShot('dink', { x: 3, y: 9 }, aim, 100, makeRng(4), 'P', 3, 1, 0.4, 1);
  assert.ok(dinkLong.ty < 4.575, `a dink hit too hard leaves the kitchen: ${dinkLong.ty}`);
  assert.deepEqual([chargeOff('dink', 0.3), chargeOff('dink', 0.1) < 0, chargeOff('lob', 0.9) > 0], [0, true, true]);
});
