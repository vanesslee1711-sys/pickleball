import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game.js';
import { playMatch } from './helpers.js';

function series(level) {
  let wins = 0, margin = 0, longest = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const g = createGame({ mode: 'ai', level, control: 'B', seed });
    const t = playMatch(g);
    longest = Math.max(longest, t);
    assert.equal(g.phase, 'end', `${level} seed ${seed} did not finish`);
    if (g.match.winner === 'P') wins++;
    margin += g.match.score.P - g.match.score.A;
  }
  return { wins, margin: margin / 10, longest };
}
test('difficulty levels are ordered', () => {
  const tb = series('tb'), ht = series('ht');
  assert.ok(tb.wins >= 8, `tb wins ${tb.wins}`);
  assert.ok(tb.margin - ht.margin >= 4, `margins ${tb.margin} vs ${ht.margin}`);
  assert.ok(Math.max(tb.longest, ht.longest) < 1200);
});
