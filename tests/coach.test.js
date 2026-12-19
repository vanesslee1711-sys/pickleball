import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestShot } from '../src/coach.js';

const g = (o = {}) => ({
  phase: 'rally', lastHitter: 'A', rallyHits: 4, bounces: 0,
  ball: { x: 3, y: 9, z: 0.6, vx: 0, vy: 5, vz: 0 },
  players: { P: { x: 3, y: 12.5, stamina: 100, power: 3 }, A: { x: 3, y: 1, stamina: 100, power: 3 } },
  ...o,
});
test('no hint when it is not my ball', () => {
  assert.equal(suggestShot(g({ lastHitter: 'P' }), 'P'), null);
  assert.equal(suggestShot(g({ phase: 'serve' }), 'P'), null);
});
test('return of serve deep, third shot drop', () => {
  assert.equal(suggestShot(g({ rallyHits: 0 }), 'P').kind, 'drive');
  assert.equal(suggestShot(g({ rallyHits: 1 }), 'P').kind, 'drop');
});
test('high ball near the net: smash', () => {
  const s = g(); s.ball.z = 1.8; s.players.P.y = 9.5;
  assert.equal(suggestShot(s, 'P').kind, 'drive');
});
test('both at the kitchen line: dink', () => {
  const s = g(); s.players.P.y = 9.1; s.players.A.y = 4.3;
  assert.equal(suggestShot(s, 'P').kind, 'dink');
});
test('opponent at the net: drop from deep, lob from mid-court', () => {
  const s = g(); s.players.A.y = 4.3;
  assert.equal(suggestShot(s, 'P').kind, 'drop');
  s.players.P.y = 10.8;
  assert.equal(suggestShot(s, 'P').kind, 'lob');
});
test('opponent deep: drop', () => { assert.equal(suggestShot(g(), 'P').kind, 'drop'); });
test('tired: never suggests a shot you cannot afford', () => {
  const s = g(); s.ball.z = 1.8; s.players.P.y = 9.5; s.players.P.stamina = 5;
  assert.equal(suggestShot(s, 'P').kind, 'dink');
});
test('works for the top player too', () => {
  const s = g({ lastHitter: 'P' }); s.ball.vy = -5; s.ball.y = 4;
  assert.ok(suggestShot(s, 'A'));
});
