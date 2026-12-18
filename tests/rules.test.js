import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, awardPoint, judgeBounce, netFault, serveSetup, serveTarget, serviceBox, canHit, inKitchen } from '../src/rules.js';
import { makeRng } from '../src/rng.js';

const at = (P, A) => { const m = createMatch(); m.score = { P, A }; return m; };

test('11-9 wins', () => { const m = at(10, 9); awardPoint(m, 'P'); assert.equal(m.winner, 'P'); });
test('11-10 does not win', () => { const m = at(10, 10); awardPoint(m, 'P'); assert.equal(m.winner, null); });
test('12-10 wins', () => { const m = at(11, 10); awardPoint(m, 'P'); assert.equal(m.winner, 'P'); });
test('receiver winning the rally takes the serve, no point', () => {
  const m = at(3, 5); assert.equal(awardPoint(m, 'A'), false);
  assert.equal(m.server, 'A'); assert.deepEqual(m.score, { P: 3, A: 5 });
});
test('server winning the rally scores and keeps serving', () => {
  const m = at(3, 5); assert.equal(awardPoint(m, 'P'), true);
  assert.equal(m.server, 'P'); assert.deepEqual(m.score, { P: 4, A: 5 });
});
test('receiver cannot win the game without serving', () => {
  const m = at(9, 10); awardPoint(m, 'A'); assert.equal(m.winner, null); assert.equal(m.score.A, 10);
});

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

test("serve side follows the server's own score, not the total", () => {
  const m = at(1, 0); assert.ok(serveSetup(m).P.x < 3.05, 'odd -> left');
  const m2 = at(0, 3); assert.ok(serveSetup(m2).P.x > 3.05, 'even -> right');
  const m3 = at(5, 2); m3.server = 'A'; assert.ok(serveSetup(m3).A.x < 3.05, 'A even -> its right (smaller x)');
  const m4 = at(2, 5); m4.server = 'A'; assert.ok(serveSetup(m4).A.x > 3.05, 'A odd -> its left');
});
test('serve must land in the diagonal box beyond the kitchen line', () => {
  const box = serviceBox(createMatch()); // P serves from the right at 0-0
  const j = (x, y) => judgeBounce({ x, y, lastHitter: 'P', bounces: 0, serveBox: box });
  assert.equal(j(1, 2), null);
  assert.equal(j(3.05, 2), null, 'centre line is in');
  assert.equal(j(1, 0), null, 'baseline is in');
  assert.deepEqual(j(1, 5), { winner: 'A', reason: 'giao bóng vào vùng bếp' });
  assert.deepEqual(j(1, 6.705 - 2.13), { winner: 'A', reason: 'giao bóng vào vùng bếp' }, 'kitchen line is a fault');
  assert.deepEqual(j(4.5, 2), { winner: 'A', reason: 'giao bóng sai ô' });
  assert.equal(judgeBounce({ x: 1, y: 5, lastHitter: 'P', bounces: 0 }), null, 'kitchen bounce fine in a rally');
});
test('serve targets always land in the service box', () => {
  const r = makeRng(5);
  for (let i = 0; i < 200; i++) {
    const m = at(Math.floor(r() * 11), Math.floor(r() * 11)); m.server = r() < 0.5 ? 'P' : 'A';
    const t = serveTarget(m, r), b = serviceBox(m);
    assert.ok(t.tx >= b.x0 && t.tx <= b.x1 && t.ty >= b.y0 && t.ty <= b.y1, JSON.stringify({ t, b }));
  }
});
const rally = { side: 'A', pos: { x: 3, y: 2 }, ball: { x: 3, y: 2.3, z: 0.5 }, lastHitter: 'P', reach: 1 };
test('two-bounce rule: third shot must bounce too', () => {
  assert.equal(canHit({ ...rally, bounces: 0, rallyHits: 1 }), false);
  assert.equal(canHit({ ...rally, bounces: 1, rallyHits: 1 }), true);
  assert.equal(canHit({ ...rally, bounces: 0, rallyHits: 2 }), true);
});
test('no volley from the kitchen', () => {
  const k = { ...rally, pos: { x: 3, y: 5 }, ball: { x: 3, y: 5.3, z: 0.5 } };
  assert.equal(inKitchen(k.pos), true); assert.equal(inKitchen({ y: 2 }), false);
  assert.equal(canHit({ ...k, bounces: 0, rallyHits: 3 }), false);
  assert.equal(canHit({ ...k, bounces: 1, rallyHits: 3 }), true);
  assert.equal(canHit({ ...k, bounces: 0, rallyHits: 3, kitchenOk: true }), true);
});
