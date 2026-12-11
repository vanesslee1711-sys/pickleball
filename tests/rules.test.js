import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, awardPoint, judgeBounce, netFault, serveSetup, serveTarget, canHit } from '../src/rules.js';
import { makeRng } from '../src/rng.js';

const at = (P, A) => { const m = createMatch(); m.score = { P, A }; return m; };

test('11-9 wins', () => { const m = at(10, 9); awardPoint(m, 'P'); assert.equal(m.winner, 'P'); });
test('11-10 does not win', () => { const m = at(10, 10); awardPoint(m, 'P'); assert.equal(m.winner, null); });
test('12-10 wins', () => { const m = at(11, 10); awardPoint(m, 'P'); assert.equal(m.winner, 'P'); });
test('server follows point winner', () => { const m = createMatch(); awardPoint(m, 'A'); assert.equal(m.server, 'A'); });

test('first bounce on hitter side', () => {
  assert.deepEqual(judgeBounce({ x: 3, y: 10, lastHitter: 'P', bounces: 0 }), { winner: 'A', reason: 'bóng không qua lưới' });
});
test('first bounce out', () => {
  assert.deepEqual(judgeBounce({ x: -0.2, y: 3, lastHitter: 'P', bounces: 0 }), { winner: 'A', reason: 'bóng ra ngoài' });
  assert.deepEqual(judgeBounce({ x: 3, y: -0.5, lastHitter: 'P', bounces: 0 }), { winner: 'A', reason: 'bóng ra ngoài' });
});
test('first bounce in is fine', () => { assert.equal(judgeBounce({ x: 3, y: 3, lastHitter: 'P', bounces: 0 }), null); });
test('second bounce', () => {
  assert.deepEqual(judgeBounce({ x: 3, y: 2, lastHitter: 'P', bounces: 1 }), { winner: 'P', reason: 'không đỡ được' });
});
test('net fault', () => { assert.deepEqual(netFault('A'), { winner: 'P', reason: 'bóng vào lưới' }); });

test('serve setup at 0-0', () => {
  const s = serveSetup(createMatch());
  assert.ok(s.P.x > 3.05 && s.A.x < 3.05);
  assert.equal(s.P.y, 13.7); assert.equal(s.A.y, 0.4);
  assert.equal(s.ball.z, 0.8);
});
test('serve target is diagonal service box', () => {
  const r = makeRng(1);
  for (let i = 0; i < 50; i++) {
    const t = serveTarget(createMatch(), r);
    assert.ok(t.tx < 3.05 && t.ty > 0 && t.ty < 6.705 - 2.13);
    assert.equal(t.speed, 8.5);
  }
});

const base = { side: 'A', pos: { x: 3, y: 2 }, ball: { x: 3, y: 2.3, z: 0.5 }, lastHitter: 'P', reach: 1 };
test('serve return must bounce', () => { assert.equal(canHit({ ...base, bounces: 0, rallyHits: 0 }), false); });
test('serve return after bounce', () => { assert.equal(canHit({ ...base, bounces: 1, rallyHits: 0 }), true); });
test('cannot hit own shot', () => { assert.equal(canHit({ ...base, lastHitter: 'A', bounces: 1, rallyHits: 2 }), false); });
