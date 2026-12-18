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
  g.step(1 / 120, inputs({ ...idle(), shot: 'manh', tap: true }));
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
test('control A: no hit without a tap; tap in reach hits; tap volley in the kitchen is a fault', () => {
  const setup = (y, bounces) => {
    const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 4 });
    g.match.server = 'A';
    g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 3; g.bounces = bounces;
    Object.assign(g.ball, { x: 3, y: y + 0.2, z: 0.8, vx: 0, vy: 0.5, vz: 0 });
    Object.assign(g.players.P, { x: 3, y });
    return g;
  };
  const g1 = setup(11, 1); g1.step(1 / 120, inputs());
  assert.equal(g1.lastHitter, 'A', 'no auto-hit');
  const g2 = setup(11, 1); g2.step(1 / 120, inputs({ ...idle(), tap: true }));
  assert.equal(g2.lastHitter, 'P');
  const g3 = setup(7.4, 0); g3.step(1 / 120, inputs({ ...idle(), tap: true }));
  assert.equal(g3.phase, 'point'); assert.match(g3.msg, /vô-lê trong vùng bếp/);
  const g4 = setup(7.4, 1); g4.step(1 / 120, inputs({ ...idle(), tap: true }));
  assert.equal(g4.lastHitter, 'P', 'after the bounce, hitting from the kitchen is fine');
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

test('hit power setting: stored on players, changeable mid-game, drains more stamina', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', power: 5, seed: 1 });
  assert.equal(g.players.P.power, 5);
  g.setPower(2); assert.equal(g.players.P.power, 2);
  g.setPower(5);
  g.step(1 / 120, inputs({ ...idle(), tap: true }));
  const before = g.players.P.stamina;
  let hitSeen = false;
  for (let t = 0; t < 6 && !hitSeen; t += 1 / 120) {
    const last = g.lastHitter;
    g.step(1 / 120, inputs());
    if (last === 'A' && g.lastHitter === 'P') hitSeen = true;
    g.events.length = 0;
  }
  if (hitSeen) assert.ok(before - g.players.P.stamina >= 10 - 1, 'strong normal shot costs ~10');
});

test('control C: no hit without a click, a click in reach hits toward the chosen side', () => {
  const setup = () => {
    const g = createGame({ mode: 'ai', level: 'tb', control: 'C', seed: 3 });
    g.phase = 'rally'; g.lastHitter = 'A'; g.bounces = 1; g.rallyHits = 2;
    Object.assign(g.players.P, { x: 3, y: 11 });
    Object.assign(g.ball, { x: 3, y: 10.8, z: 0.6, vx: 0, vy: 0.1, vz: 0 });
    return g;
  };
  const g1 = setup(); g1.step(1 / 120, inputs());
  assert.equal(g1.lastHitter, 'A', 'auto-hit must not happen in control C');
  const g2 = setup(); g2.step(1 / 120, inputs({ ...idle(), click: { left: true } }));
  assert.equal(g2.lastHitter, 'P');
  assert.ok(g2.ball.vx < 0, 'left click sends the ball left');
});
test('control C: a click with the ball far away is a miss', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'C', seed: 3 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.bounces = 0; g.rallyHits = 2;
  Object.assign(g.players.P, { x: 3, y: 12 });
  Object.assign(g.ball, { x: 3, y: 3, z: 1, vx: 0, vy: 5, vz: 0 });
  g.step(1 / 120, inputs({ ...idle(), click: { left: false } }));
  assert.equal(g.lastHitter, 'A');
  assert.ok(g.events.some((e) => e.text === 'Hụt!'));
});
test('control C: clicking a volley while in the kitchen is a fault', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'C', seed: 3 });
  g.match.server = 'A';
  g.phase = 'rally'; g.lastHitter = 'A'; g.bounces = 0; g.rallyHits = 3;
  Object.assign(g.players.P, { x: 3, y: 7.4 });
  Object.assign(g.ball, { x: 3, y: 7.6, z: 1, vx: 0, vy: 2, vz: 0 });
  g.step(1 / 120, inputs({ ...idle(), click: { left: true } }));
  assert.equal(g.phase, 'point');
  assert.match(g.msg, /vô-lê trong vùng bếp/);
});
test('a click that misses still swings the arm', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'C', seed: 3 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.bounces = 0; g.rallyHits = 2;
  Object.assign(g.players.P, { x: 3, y: 12 });
  Object.assign(g.ball, { x: 3, y: 3, z: 1, vx: 0, vy: 5, vz: 0 });
  g.step(1 / 120, inputs({ ...idle(), click: { left: false } }));
  assert.ok(g.players.P.swing > 0.2);
});
test('a click swings the arm even with no ball around (any phase)', () => {
  for (const control of ['A', 'B', 'C']) {
    const g = createGame({ mode: 'ai', level: 'tb', control, seed: 3 });
    g.phase = 'point'; g.timer = 1;
    g.step(1 / 120, inputs({ ...idle(), tap: true, click: { left: true } }));
    assert.ok(g.players.P.swing > 0.2, control);
  }
});
test('a shot chip hits at once in every control mode', () => {
  for (const control of ['A', 'B', 'C']) {
    const g = createGame({ mode: 'ai', level: 'tb', control, seed: 4 });
    g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 2; g.bounces = 1;
    Object.assign(g.ball, { x: 3, y: 12.5, z: 0.6, vx: 0, vy: 1, vz: 0 });
    Object.assign(g.players.P, { x: 3, y: 12.8 });
    const inp = { ...idle(), shot: 'bong', tap: true, click: control === 'C' ? { left: true } : null };
    g.step(1 / 120, inputs(inp));
    assert.equal(g.lastHitter, 'P', control);
  }
});
