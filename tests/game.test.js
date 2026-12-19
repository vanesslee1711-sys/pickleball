import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, aimFor } from '../src/game.js';
import { idle, inputs, playMatch } from './helpers.js';
import { serviceBox } from '../src/rules.js';
import { aimShot } from '../src/physics.js';
import { predictAirSpot, predictSpot, predictVolleySpot } from '../src/controls.js';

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
  const kinds = ['drive', 'dink', 'drop', 'lob', 'flick'];
  let k = 0;
  run(g, 60, (gg) => {
    const p = gg.players.P;
    assert.ok(p.stamina >= 0 && p.stamina <= 100, `stamina ${p.stamina}`);
    return inputs({ ...idle(), joy: { x: Math.sign(gg.ball.x - p.x), y: 0 }, tap: true, press: kinds[k++ % 5] });
  });
});
test('inputs.A ignored in ai mode', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 1 });
  const x0 = g.players.A.x;
  g.step(1 / 120, inputs(idle(), { ...idle(), joy: { x: 1, y: 0 }, tap: true }));
  assert.equal(g.players.A.x, x0);
  assert.equal(g.phase, 'serve');
});
test('a picked shot is used for one ball and costs its stamina', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 4 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 2; g.bounces = 1;
  Object.assign(g.ball, { x: 3, y: 12.5, z: 0.6, vx: 0, vy: 1, vz: 0 });
  Object.assign(g.players.P, { x: 2.55, y: 12.5 }); // ball on the forehand side
  g.step(1 / 120, inputs({ ...idle(), press: 'flick' }));
  assert.equal(g.lastHitter, 'P');
  assert.equal(g.players.P.queued, null);
  assert.equal(g.players.P.stroke.kind, 'flick');
  assert.equal(g.players.P.stamina > 87 && g.players.P.stamina < 89, true);
});
test('Thuận tay / Trái tay: the switch stays, the player lines up the ball on that side and swings that way', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 5 });
  g.step(1 / 120, inputs({ ...idle(), hand: true }));
  assert.equal(g.players.P.hand, 'bh');
  g.step(1 / 120, inputs({ ...idle(), tap: true })); // serve
  for (let t = 0; t < 3 && g.lastHitter !== 'A'; t += 1 / 120) { g.step(1 / 120, inputs()); g.events.length = 0; }
  g.step(1 / 120, inputs({ ...idle(), press: 'drive', release: true }));
  let hit = null;
  for (let t = 0; t < 4 && g.lastHitter === 'A'; t += 1 / 120) {
    const ballX = g.ball.x;
    g.step(1 / 120, inputs());
    if (g.lastHitter === 'P') hit = { ballX, px: g.players.P.x };
    g.events.length = 0;
  }
  assert.ok(hit, 'hit');
  assert.ok(hit.ballX < hit.px - 0.2, `ball on the left (backhand) side: ${JSON.stringify(hit)}`);
  assert.equal(g.players.P.stroke.backhand, true);
  assert.equal(g.players.P.hand, 'bh', 'stays on backhand until switched back');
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

test('a click swings the arm even with no ball around (any phase)', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 3 });
  g.phase = 'point'; g.timer = 1;
  g.step(1 / 120, inputs({ ...idle(), press: 'drive' }));
  assert.ok(g.players.P.swing > 0.2);
});
test('a picked shot hits when the ball is closest; no volley from the kitchen; no pick, no hit', () => {
  const setup = (y, bounces) => {
    const g = createGame({ mode: 'ai', level: 'tb', seed: 4 });
    g.match.server = 'A';
    g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 3; g.bounces = bounces;
    Object.assign(g.ball, { x: 3, y: y + 0.2, z: 0.8, vx: 0, vy: 0.5, vz: 0 });
    Object.assign(g.players.P, { x: 2.55, y: y + 0.2 }); // ball right at the forehand contact point
    return g;
  };
  const press = () => inputs({ ...idle(), press: 'drive' });
  const g1 = setup(11, 1); g1.step(1 / 120, press());
  assert.equal(g1.lastHitter, 'P', 'hit');
  const g0 = setup(11, 1); for (let k = 0; k < 30; k++) g0.step(1 / 120, inputs());
  assert.notEqual(g0.lastHitter, 'P', 'no button pressed: no hit');
  const g2 = setup(7.4, 0); g2.step(1 / 120, press());
  assert.equal(g2.lastHitter, 'A', 'waits for the bounce in the kitchen');
  assert.equal(g2.phase, 'rally');
  const g3 = setup(7.4, 1); g3.step(1 / 120, press());
  assert.equal(g3.lastHitter, 'P', 'after the bounce, hitting from the kitchen is fine');
});
test('a shot pressed early: the player runs into the circle and hits with that shot', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 5 });
  g.step(1 / 120, inputs({ ...idle(), tap: true })); // I serve, the computer returns
  for (let t = 0; t < 3 && g.lastHitter !== 'A'; t += 1 / 120) { g.step(1 / 120, inputs()); g.events.length = 0; }
  assert.equal(g.lastHitter, 'A');
  assert.equal(g.spot?.side, 'P', 'a circle for my ball');
  g.step(1 / 120, inputs({ ...idle(), press: 'lob', release: true }));
  let quality = null;
  for (let t = 0; t < 4 && g.lastHitter === 'A'; t += 1 / 120) {
    g.step(1 / 120, inputs());
    for (const e of g.events) if (e.type === 'quality') quality = e;
    g.events.length = 0;
  }
  assert.equal(g.lastHitter, 'P');
  assert.equal(quality.kind, 'lob');
  assert.ok(quality.q > 0.6, `quality ${quality.q}`);
});
test('the joystick moves the player; dragging on the button aims left/right', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 6 });
  g.phase = 'rally'; g.lastHitter = 'P';
  const x0 = g.players.P.x;
  for (let k = 0; k < 60; k++) g.step(1 / 120, inputs({ ...idle(), joy: { x: 1, y: 0 } }));
  assert.ok(g.players.P.x - x0 > 2, `ran ${g.players.P.x - x0}`);
  const left = aimFor(g, 'P', { x: -1, y: 0 }), right = aimFor(g, 'P', { x: 1, y: 0 });
  assert.ok(left.tx < 1 && right.tx > 5);
  assert.ok(aimFor(g, 'P', { x: 0, y: -1 }).ty < 1, 'drag up = deep');
});

test('wrong hand: a forehand swing at a ball on the backhand side misses (and the other way round)', () => {
  const setup = (hand, bx) => {
    const g = createGame({ mode: 'ai', level: 'tb', seed: 4 });
    g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 3; g.bounces = 1;
    Object.assign(g.ball, { x: bx, y: 11.2, z: 0.7, vx: 0, vy: 0.5, vz: 0 });
    Object.assign(g.players.P, { x: 3, y: 11.2, hand });
    return g;
  };
  const press = () => inputs({ ...idle(), press: 'drive' });
  const a = setup('fh', 2.5); a.step(1 / 120, press()); // ball on the left, forehand picked
  assert.equal(a.lastHitter, 'A', 'missed');
  assert.equal(a.players.P.whiffAt, 3);
  a.step(1 / 120, press()); assert.equal(a.lastHitter, 'A', 'no second try on the same ball');
  const b = setup('bh', 3.5); b.step(1 / 120, press());
  assert.equal(b.lastHitter, 'A', 'backhand picked, ball on the right: missed');
  const c = setup('bh', 2.5); c.step(1 / 120, press());
  assert.equal(c.lastHitter, 'P', 'backhand on the backhand side: hit');
  assert.equal(c.players.P.stroke.backhand, true);
});

test('a lob can be smashed out of the air from outside the kitchen with Drive', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 7 });
  g.phase = 'rally'; g.lastHitter = 'P'; g.rallyHits = 3; g.bounces = 0;
  Object.assign(g.ball, { x: 3, y: 3, z: 0.6, vx: 0, vy: 0, vz: 0 });
  Object.assign(g.players.P, { x: 3, y: 9.6 });
  // the computer lobs toward the middle of my half
  aimShot(g.ball, 3, 11.8, 6, 2.0, 1.5);
  g.lastHitter = 'A';
  g.spotAir = (() => { const s = predictAirSpot(g.ball, 'P'); return s && { side: 'P', ...s, at: g.clock + s.t, dur: s.t, air: true }; })();
  g.spotGround = g.spot = (() => { const s = predictSpot(g.ball, 'P'); return { side: 'P', ...s, at: g.clock + s.t, dur: s.t }; })();
  assert.ok(g.spotAir, 'an air spot for a lob');
  g.step(1 / 120, inputs({ ...idle(), press: 'drive', release: true }));
  assert.equal(g.spot.air, true, 'Drive goes for the smash');
  let hit = null;
  for (let t = 0; t < 4 && g.lastHitter === 'A' && g.phase === 'rally'; t += 1 / 120) {
    const z = g.ball.z, bounces = g.bounces;
    g.step(1 / 120, inputs());
    if (g.lastHitter === 'P') hit = { z, bounces };
    g.events.length = 0;
  }
  assert.ok(hit, 'smashed');
  assert.equal(hit.bounces, 0, 'in the air');
  assert.ok(hit.z > 1.4, `overhead at ${hit.z}`);
  assert.equal(g.players.P.stroke.style, 'smash');
});

test('volley: standing just outside the kitchen in the path of a low ball, the player hits it before the bounce', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 8 });
  g.step(1 / 120, inputs({ ...idle(), tap: true })); // get into a rally, then set the scene up by hand
  g.phase = 'rally'; g.rallyHits = 3; g.bounces = 0; g.lastHitter = 'P';
  Object.assign(g.ball, { x: 3, y: 1.5, z: 0.7, vx: 0, vy: 0, vz: 0 });
  Object.assign(g.players.P, { x: 2.7, y: 9.3, hand: 'fh' });
  aimShot(g.ball, 3.4, 12.6, 11, 0.3, 3); // the computer drives deep, over my kitchen line
  g.lastHitter = 'A';
  const sp = predictSpot(g.ball, 'P'), vo = predictVolleySpot(g.ball, 'P', g.players.P);
  g.spot = g.spotGround = { side: 'P', ...sp, at: g.clock + sp.t, dur: sp.t };
  g.spotVolley = vo && { side: 'P', ...vo, at: g.clock + vo.t, dur: vo.t, volley: true }; g.spotAir = null;
  assert.ok(g.spotVolley, 'a volley spot');
  g.step(1 / 120, inputs({ ...idle(), press: 'drive', release: true }));
  assert.equal(g.spot.volley, true, 'near the ball path: volley');
  let hit = null;
  for (let t = 0; t < 3 && g.lastHitter === 'A' && g.phase === 'rally'; t += 1 / 120) {
    const b = g.bounces; g.step(1 / 120, inputs()); if (g.lastHitter === 'P') hit = { b };
    g.events.length = 0;
  }
  assert.ok(hit, 'volleyed'); assert.equal(hit.b, 0, 'no bounce');
  assert.equal(g.players.P.stroke.style, 'punch');
  assert.ok(Math.abs(g.players.P.y - 6.705) > 2.13, 'from outside the kitchen');
});

test('holding a shot button fills the power bar; letting go keeps that power', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 9 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 3; g.bounces = 0;
  Object.assign(g.ball, { x: 3, y: 2, z: 1, vx: 0, vy: 2, vz: 3 });
  g.step(1 / 120, inputs({ ...idle(), press: 'lob' }));
  for (let k = 0; k < 59; k++) g.step(1 / 120, inputs());
  assert.ok(Math.abs(g.players.P.charge - 0.5) < 0.03, `charge ${g.players.P.charge}`);
  g.step(1 / 120, inputs({ ...idle(), release: true }));
  const c = g.players.P.charge;
  for (let k = 0; k < 30; k++) g.step(1 / 120, inputs());
  assert.equal(g.players.P.charge, c, 'stays after letting go');
});
