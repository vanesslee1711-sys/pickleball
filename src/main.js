import { createGame } from './game.js';
import { createInput } from './input.js';
import { fitView, draw, chipLayout, chipAt } from './render.js';
import { canHit } from './rules.js';

const canvas = document.getElementById('c'), wrap = document.getElementById('wrap'), ctx = canvas.getContext('2d');
const debug = new URLSearchParams(location.search).has('debug');
let view = fitView(1, 1), game = null, input = null;
const fx = { floats: [], paused: false, best: 0, canSwipeHit: false };

function resize() {
  const dpr = window.devicePixelRatio || 1, w = wrap.clientWidth, h = wrap.clientHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = fitView(w, h);
  input?.configure({ metresPerPx: 1 / view.scale, canvasH: h });
}
const ro = new ResizeObserver(resize);
ro.observe(wrap);

export function startGame(opts) {
  game = createGame({ ...opts, seed: Date.now() });
  input = createInput({ mode: game.mode, control: game.control, metresPerPx: 1 / view.scale, canvasH: view.H });
  fx.floats = []; fx.paused = false;
  if (debug) window.__game = game;
  return game;
}
export const getInput = () => input;
export const getGame = () => game;
export const fxState = fx;
export const hooks = { onEvents: null };

const ptr = (e) => { const r = canvas.getBoundingClientRect(); return { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, yFraction: (e.clientY - r.top) / r.height, xFraction: (e.clientX - r.left) / r.width }; };
canvas.addEventListener('pointerdown', (e) => {
  if (!input) return;
  canvas.setPointerCapture(e.pointerId);
  if (fx.paused) { fx.paused = false; return; }
  // a press on a shot chip around the player picks that shot and hits with it
  const r = canvas.getBoundingClientRect();
  const chip = game && chipAt(chipLayout(view, game), e.clientX - r.left, e.clientY - r.top);
  if (chip) { canvas.releasePointerCapture(e.pointerId); input.pressChip(chip.side, chip.kind, chip.x + chip.w / 2 < view.W / 2); return; }
  input.onDown(ptr(e));
});
canvas.addEventListener('pointermove', (e) => input?.onMove(ptr(e)));
canvas.addEventListener('pointerup', (e) => input?.onUp(ptr(e)));
canvas.addEventListener('pointercancel', (e) => input?.onCancel(ptr(e)));
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !fx.paused) { fx.paused = true; hooks.onHidden?.(); } });
export const pause = (on) => { fx.paused = on; };

let last = performance.now();
function frame(t) {
  let dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (game && !fx.paused) {
    const inputs = input.take();
    let first = true;
    while (dt > 1e-6) {
      const d = Math.min(dt, 1 / 120);
      game.step(d, first ? inputs : { P: { move: null, swipe: null, tap: false, shot: null }, A: { move: null, swipe: null, tap: false, shot: null } });
      first = false; dt -= d;
    }
    for (const ev of game.events) if (ev.type === 'float') fx.floats.push({ text: ev.text, x: ev.x, y: ev.y, t: 1.1 });
    hooks.onEvents?.(game.events, game);
    game.events.length = 0;
    fx.best = Math.max(fx.best, game.best);
    fx.canSwipeHit = game.phase === 'rally' && canHit({ side: 'P', pos: game.players.P, ball: game.ball, lastHitter: game.lastHitter, bounces: game.bounces, rallyHits: game.rallyHits, reach: 1.5 });
  }
  const step = Math.min(0.05, 1 / 60);
  for (const f of fx.floats) { f.t -= step; f.y -= step * 0.8; }
  fx.floats = fx.floats.filter((f) => f.t > 0);
  if (game && !document.hidden) draw(ctx, game, view, fx);
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
