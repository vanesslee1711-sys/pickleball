import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, ladderLevel, LADDER_STAGES } from '../src/ai.js';
import { createMatch, awardPoint } from '../src/rules.js';
import { createGame } from '../src/game.js';
import { playMatch } from './helpers.js';

const pick = (L) => ({ speed: L.speed, miss: L.miss, err: L.err, dink: L.dink, attack: L.attack, deepMin: L.deepMin });

test('10 stages, first = Trung bình, last = Huyền thoại', () => {
  assert.equal(LADDER_STAGES, 10);
  assert.deepEqual(pick(ladderLevel(1)), pick(LEVELS.tb));
  assert.deepEqual(pick(ladderLevel(10)), pick(LEVELS.ht));
  assert.equal(ladderLevel(3).name, 'Bậc 3/10');
});
test('each stage is at least as hard as the one before', () => {
  for (let s = 2; s <= 10; s++) {
    const a = ladderLevel(s - 1), b = ladderLevel(s);
    assert.ok(b.speed >= a.speed && b.miss <= a.miss && b.attack >= a.attack && b.v[1] >= a.v[1], `stage ${s}`);
  }
});
test('stage is clamped to 1..10', () => {
  assert.equal(ladderLevel(0).name, 'Bậc 1/10');
  assert.equal(ladderLevel(99).name, 'Bậc 10/10');
});
test('a match can be played to 7', () => {
  const m = createMatch(7); m.score = { P: 6, A: 4 };
  awardPoint(m, 'P'); assert.equal(m.winner, 'P');
  const m2 = createMatch(7); m2.score = { P: 6, A: 6 };
  awardPoint(m2, 'P'); assert.equal(m2.winner, null);
});
test('ladder game: computer opponent, games to 7, stage name', () => {
  const g = createGame({ mode: 'ladder', stage: 4, control: 'B', seed: 1 });
  assert.equal(g.match.target, 7);
  assert.equal(g.levelName, 'Bậc 4/10');
  playMatch(g);
  assert.equal(g.phase, 'end');
  assert.equal(Math.max(g.match.score.P, g.match.score.A) >= 7, true);
});
test('ladder win and loss messages', () => {
  const g = createGame({ mode: 'ladder', stage: 2, control: 'B', seed: 3 });
  playMatch(g);
  assert.match(g.msg, g.match.winner === 'P' ? /Lên bậc 3/ : /Thử lại bậc 2/);
});
test('normal ai mode still uses named levels', () => {
  const g = createGame({ mode: 'ai', level: 'hay', control: 'A', seed: 1 });
  assert.equal(g.levelName, 'Hay'); assert.equal(g.match.target, 11);
});
