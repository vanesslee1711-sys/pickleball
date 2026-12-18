import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game.js';
import { idle, inputs, playMatch } from './helpers.js';
import { serviceBox } from '../src/rules.js';

const run = (g, seconds, inp = () => inputs()) => { for (let t = 0; t < seconds; t += 1 / 120) { g.step(1 / 120, inp(g)); g.events.length = 0; } };

test('starts in serve phase with P serving at 0-0', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 1 });
  assert.equal(g.phase, 'serve'); assert.equal(g.match.server, 'P');
  assert.deepEqual(g.match.score, { P: 0, A: 0 });
});
test('tap serves', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 1 });
  g.step(1 / 120, inputs({ ...idle(), tap: true }));
  assert.equal(g.phase, 'rally'); assert.equal(g.lastHitter, 'P');
});
test('after a net fault on serve: side out within 3 s, nobody scores', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 1 });
  g.step(1 / 120, inputs({ ...idle(), tap: true }));
  Object.assign(g.ball, { x: 3, y: 7.5, z: 0.3, vx: 0, vy: -8, vz: 0 });
  g.lastHitter = 'P';
  let t = 0, sawPoint = false;
  while (t < 3 && !(sawPoint && g.phase === 'serve')) { g.step(1 / 120, inputs()); if (g.phase === 'point') sawPoint = true; t += 1 / 120; }
  assert.ok(sawPoint, 'point never ended');
  assert.equal(g.phase, 'serve');
  assert.deepEqual(g.match.score, { P: 0, A: 0 });
  assert.equal(g.match.server, 'A');
  assert.ok(g.ball.y > 6.705 || g.phase === 'serve');
});
test('after end, a tap starts a new match at 0-0', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'B', seed: 2 });
  g.match.score = { P: 10, A: 0 };
  playMatch(g);
  assert.equal(g.phase, 'end');
  g.step(1 / 120, inputs({ ...idle(), tap: true }));
  assert.deepEqual(g.match.score, { P: 0, A: 0 });
  assert.equal(g.phase, 'serve');
});
test('stamina stays within 0..100', () => {
  const g = createGame({ mode: 'ai', level: 'hay', control: 'A', seed: 3 });
  const kinds = ['manh', 'bong', 'tha', 'bt'];
  let k = 0;
  run(g, 60, (gg) => {
    const p = gg.players.P;
    assert.ok(p.stamina >= 0 && p.stamina <= 100, `stamina ${p.stamina}`);
    return inputs({ move: { dx: (gg.ball.x - p.x) * 0.1, dy: (Math.max(gg.ball.y, 7.2) - p.y) * 0.1 }, swipe: null, tap: true, shot: kinds[k++ % 4] });
  });
});
test('inputs.A ignored in ai mode', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 1 });
  const x0 = g.players.A.x;
  g.step(1 / 120, inputs(idle(), { move: { dx: 2, dy: 0 }, swipe: null, tap: true, shot: null }));
  assert.equal(g.players.A.x, x0);
  assert.equal(g.phase, 'serve');
});
test('selected shot reverts to normal after a hit', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 4 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 2; g.bounces = 1;
  Object.assign(g.ball, { x: 3, y: 12.5, z: 0.6, vx: 0, vy: 1, vz: 0 });
  Object.assign(g.players.P, { x: 3, y: 12.8 });
  g.step(1 / 120, inputs({ ...idle(), shot: 'manh' }));
  assert.equal(g.lastHitter, 'P');
  assert.equal(g.players.P.shot, 'bt');
  assert.equal(g.players.P.stamina > 74 && g.players.P.stamina < 76, true);
});
test('swipe with no ball in reach floats "Hụt!"', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'B', seed: 4 });
  g.phase = 'rally'; g.lastHitter = 'P'; g.rallyHits = 1;
  Object.assign(g.ball, { x: 3, y: 2, z: 1, vx: 0, vy: -3, vz: 0 });
  g.step(1 / 120, inputs({ ...idle(), swipe: { dx: 0, dy: -100, power: 0.8 } }));
  assert.ok(g.events.some((e) => e.type === 'float' && e.text === 'Hụt!'));
});

test('swipe volley while standing in the kitchen is a fault', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'B', seed: 4 });
  g.match.server = 'A';
  g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 3; g.bounces = 0;
  Object.assign(g.ball, { x: 3, y: 7.6, z: 1, vx: 0, vy: 2, vz: 0 });
  Object.assign(g.players.P, { x: 3, y: 7.4 });
  g.step(1 / 120, inputs({ ...idle(), swipe: { dx: 0, dy: -100, power: 0.8 } }));
  assert.equal(g.phase, 'point');
  assert.deepEqual(g.match.score, { P: 0, A: 1 });
  assert.match(g.msg, /vô-lê trong vùng bếp/);
});
test('control A does not auto-volley from the kitchen, but hits after the bounce', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 4 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 3; g.bounces = 0;
  Object.assign(g.ball, { x: 3, y: 7.6, z: 0.8, vx: 0, vy: 0.5, vz: 0 });
  Object.assign(g.players.P, { x: 3, y: 7.4 });
  g.step(1 / 120, inputs());
  assert.equal(g.lastHitter, 'A');
  g.bounces = 1;
  g.step(1 / 120, inputs());
  assert.equal(g.lastHitter, 'P');
});
test('a serve into the kitchen is a fault', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 1 });
  g.match.server = 'A'; g.serveBox = serviceBox(g.match);
  Object.assign(g.ball, { x: 4, y: 7.5, z: 0.005, vx: 0, vy: 1, vz: -1 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 0; g.bounces = 0;
  g.step(1 / 120, inputs());
  assert.equal(g.phase, 'point');
  assert.equal(g.match.server, 'P');
  assert.match(g.msg, /giao bóng vào vùng bếp/);
});
