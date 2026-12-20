import test from 'node:test';
import assert from 'node:assert/strict';
import { reactionOf, faceOf, closeUpOf } from '../src/mood.js';
import { createGame } from '../src/game.js';
import { idle, inputs } from './helpers.js';

const pointGame = (lp, extra = {}) => ({ phase: 'point', clock: 10.5, lastPoint: { at: 10, hits: 3, ...lp }, match: { winner: null }, ...extra });
const WINNER = 'không đỡ được';

test('no reaction while the point is played', () => {
  assert.equal(reactionOf({ phase: 'rally', clock: 3, lastPoint: { side: 'P', at: 1 } }, 'P'), null);
  assert.equal(reactionOf({ phase: 'serve', clock: 3 }, 'A'), null);
});
test('winner of the point: cheer for a smash winner, fist for a winner, nod for the other side\'s error', () => {
  assert.equal(reactionOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER, smash: true }), 'A').kind, 'cheer');
  assert.equal(reactionOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER, hits: 9 }), 'A').kind, 'cheer');
  assert.equal(reactionOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER }), 'A').kind, 'fist');
  assert.equal(reactionOf(pointGame({ side: 'A', hitter: 'P', reason: 'bóng ra ngoài' }), 'A').kind, 'nod');
});
test('loser of the point: hands on hips after an own error, hand to head after a whiff, sad after a winner', () => {
  assert.equal(reactionOf(pointGame({ side: 'A', hitter: 'P', reason: 'bóng vào lưới' }), 'P').kind, 'hips');
  assert.equal(reactionOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER, whiff: 'P' }), 'P').kind, 'headInHand');
  assert.equal(reactionOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER }), 'P').kind, 'sad');
});
test('match over: the winner celebrates, the loser slumps; time counts from the last point', () => {
  const g = pointGame({ side: 'P', hitter: 'P', reason: WINNER }, { phase: 'end', match: { winner: 'P' } });
  assert.deepEqual(reactionOf(g, 'P'), { kind: 'champion', t: 0.5, won: true });
  assert.equal(reactionOf(g, 'A').kind, 'slump');
});
test('faces: smile when winning, frown after an own error, focus during a swing, relaxed between points', () => {
  const won = faceOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER, smash: true }), 'A', null);
  assert.ok(won.smile > 0.9 && won.open > 0.5);
  assert.ok(faceOf(pointGame({ side: 'A', hitter: 'P', reason: 'bóng vào lưới' }), 'P', null).frown > 0.5);
  assert.ok(faceOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER }), 'P', null).sad > 0.5);
  const swing = faceOf({ phase: 'rally', clock: 5 }, 'P', { style: 'drive', tau: 0.02 });
  assert.equal(swing.focus, 1); assert.ok(swing.open > 0.3, 'a grunt at contact');
  assert.equal(faceOf({ phase: 'rally', clock: 5 }, 'P', null).focus, 0.45);
  assert.ok(faceOf({ phase: 'serve', clock: 5 }, 'P', null).smile > 0);
});
test('the game records what the players react to when a point ends', () => {
  const g = createGame({ mode: 'ai', level: 'tb', control: 'A', seed: 1 });
  g.step(1 / 120, inputs({ ...idle(), tap: true }));
  Object.assign(g.ball, { x: 3, y: 7.5, z: 0.3, vx: 0, vy: -8, vz: 0 }); // into the net
  for (let t = 0; t < 1 && g.phase === 'rally'; t += 1 / 120) g.step(1 / 120, inputs());
  assert.equal(g.phase, 'point');
  assert.equal(g.lastPoint.side, 'A'); assert.equal(g.lastPoint.hitter, 'P');
  assert.equal(g.lastPoint.smash, false); assert.equal(g.lastPoint.whiff, null);
  assert.equal(reactionOf(g, 'P').kind, 'hips');
  assert.equal(reactionOf(g, 'A').kind, 'nod');
});
test('a point lost after a whiff is remembered as one', () => {
  const g = createGame({ mode: 'ai', level: 'tb', seed: 4 });
  g.phase = 'rally'; g.lastHitter = 'A'; g.rallyHits = 3; g.bounces = 1;
  Object.assign(g.ball, { x: 2.5, y: 11.2, z: 0.7, vx: 0, vy: 0.5, vz: 0 });
  Object.assign(g.players.P, { x: 3, y: 11.2, hand: 'fh' });
  g.step(1 / 120, inputs({ ...idle(), press: 'drive' }));
  for (let t = 0; t < 3 && g.phase === 'rally'; t += 1 / 120) g.step(1 / 120, inputs());
  assert.equal(g.phase, 'point');
  assert.equal(g.lastPoint.whiff, 'P');
  assert.equal(reactionOf(g, 'P').kind, 'headInHand');
  assert.equal(reactionOf(g, 'A').kind, 'fist');
});
test('close-up after a point: the bigger reaction, never right away, back before the serve', () => {
  const g = pointGame({ side: 'A', hitter: 'A', reason: WINNER }, { timer: 1 }); // A fist, P sad
  assert.equal(closeUpOf(g), 'A');
  assert.equal(closeUpOf({ ...g, clock: 10.2 }), null, 'see the ball land first');
  assert.equal(closeUpOf({ ...g, timer: 0.05 }), null, 'back to the court before the serve');
  assert.equal(closeUpOf(pointGame({ side: 'A', hitter: 'A', reason: WINNER, whiff: 'P' }, { timer: 1 })), 'P', 'a whiff beats a fist pump');
  assert.equal(closeUpOf(pointGame({ side: 'A', hitter: 'P', reason: 'bóng ra ngoài' }, { timer: 1 })), 'P', 'hands on hips beats a nod');
  const end = pointGame({ side: 'P', hitter: 'P', reason: WINNER }, { phase: 'end', match: { winner: 'P' } });
  assert.equal(closeUpOf({ ...end, clock: 11 }), 'P');
  assert.equal(closeUpOf({ ...end, clock: 13.5 }), 'A');
  assert.equal(closeUpOf({ phase: 'rally', clock: 3, lastPoint: { side: 'P', at: 1 } }), null);
});
