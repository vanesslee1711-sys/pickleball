import { makeRng } from '../src/rng.js';
export const idle = () => ({ joy: null, press: null, aim: null, release: false, tap: false, power: null });
export const inputs = (P = idle(), A = idle()) => ({ P, A });

/**
 * A scripted human on side P: presses "Drive" once the circle for its ball
 * appears, after a human reaction delay, then lets the player run into position.
 * Freezes on 6% of the balls (decided once per ball).
 */
export function botInput(game) {
  game._bot ??= { rng: makeRng(99), ball: null, fumble: false, seen: 0 };
  const bot = game._bot;
  const i = idle();
  if (game.phase === 'serve' || game.phase === 'end') { i.tap = true; return i; }
  if (game.phase !== 'rally') return i;
  const id = `${game.match.score.P}-${game.match.score.A}-${game.rallyHits}`;
  if (bot.ball !== id) { bot.ball = id; bot.fumble = bot.rng() < 0.06; bot.seen = game.clock; }
  if (bot.fumble || game.lastHitter !== 'A' || game.players.P.queued) return i;
  if (game.clock - bot.seen < 0.25) return i; // reaction time
  i.press = 'drive'; i.release = true; i.power = 0.64; // a held press that lands in the green zone
  return i;
}
export function playMatch(game, maxSeconds = 1200) {
  const dt = 1 / 120;
  let t = 0;
  while (game.phase !== 'end' && t < maxSeconds) { game.step(dt, inputs(botInput(game))); game.events.length = 0; t += dt; }
  return t;
}
