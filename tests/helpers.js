import { canHit } from '../src/rules.js';
import { makeRng } from '../src/rng.js';
export const idle = () => ({ move: null, swipe: null, tap: false, shot: null });
export const inputs = (P = idle(), A = idle()) => ({ P, A });

/**
 * A scripted good player on side P using control B and normal shots.
 * Human-like: fumbles 6% of the balls it could hit (decided once per ball).
 */
export function botInput(game) {
  game._bot ??= { rng: makeRng(99), ball: null, fumble: false };
  const bot = game._bot;
  const i = idle();
  if (game.phase === 'serve' || game.phase === 'end') { i.tap = true; return i; }
  const p = game.players.P, b = game.ball;
  if (game.phase === 'rally' && canHit({ side: 'P', pos: p, ball: b, lastHitter: game.lastHitter, bounces: game.bounces, rallyHits: game.rallyHits, reach: 1.2 })) {
    const id = `${game.match.score.P}-${game.match.score.A}-${game.rallyHits}`;
    if (bot.ball !== id) { bot.ball = id; bot.fumble = bot.rng() < 0.06; }
    if (bot.fumble) return i;
    const ty = 6.705 - (1.3 + 0.8 * 4.9);
    const tx = game.players.A.x > 3.05 ? 1.3 : 4.8;
    const dy = -100, dx = ((tx - b.x) / (b.y - ty)) * -dy;
    i.swipe = { dx, dy, power: 0.8 };
  }
  return i;
}
export function playMatch(game, maxSeconds = 1200) {
  const dt = 1 / 120;
  let t = 0;
  while (game.phase !== 'end' && t < maxSeconds) { game.step(dt, inputs(botInput(game))); game.events.length = 0; t += dt; }
  return t;
}
