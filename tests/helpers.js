import { moveTarget } from '../src/ai.js';
import { makeRng } from '../src/rng.js';
export const idle = () => ({ move: null, swipe: null, tap: false, shot: null });
export const inputs = (P = idle(), A = idle()) => ({ P, A });

/**
 * A scripted good player on side P: drags toward where the ball is going
 * (as fast as a quick finger), the game hits automatically.
 * Human-like: freezes on 6% of the balls (decided once per ball).
 */
export function botInput(game) {
  game._bot ??= { rng: makeRng(99), ball: null, fumble: false };
  const bot = game._bot;
  const i = idle();
  if (game.phase === 'serve' || game.phase === 'end') { i.tap = true; return i; }
  if (game.phase !== 'rally') return i;
  const id = `${game.match.score.P}-${game.match.score.A}-${game.rallyHits}`;
  if (bot.ball !== id) { bot.ball = id; bot.fumble = bot.rng() < 0.06; }
  if (bot.fumble && game.lastHitter === 'A') return i;
  const p = game.players.P, t = moveTarget('P', game.ball, game);
  const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy), step = Math.min(d, 4.3 / 120) / 1.4;
  if (d > 0.02) i.move = { dx: (dx / d) * step, dy: (dy / d) * step };
  return i;
}
export function playMatch(game, maxSeconds = 1200) {
  const dt = 1 / 120;
  let t = 0;
  while (game.phase !== 'end' && t < maxSeconds) { game.step(dt, inputs(botInput(game))); game.events.length = 0; t += dt; }
  return t;
}
