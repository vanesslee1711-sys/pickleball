import { createGame } from './game.js';
import { createInput } from './input.js';
import { fitView, camView, draw } from './render.js';
import { controlsLayout, controlsPad } from './controls.js';

const canvas = document.getElementById('c'), wrap = document.getElementById('wrap'), ctx = canvas.getContext('2d');
const debug = new URLSearchParams(location.search).has('debug');
let view = fitView(1, 1), game = null, input = null;
const fx = { floats: [], paused: false, best: 0, view: 'cam', camX: 3.05 };
// camera behind your back for 1 player; 2 players on one phone keep the top-down view
const useCam = () => game && game.mode !== 'local2' && fx.view !== 'top';

function resize() {
  const dpr = window.devicePixelRatio || 1, w = wrap.clientWidth, h = wrap.clientHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = game ? controlsPad(w, h, game.mode) : { top: 0, bot: 0 };
  view = useCam() ? camView(w, h, fx.camX) : fitView(w, h, pad.top, pad.bot);
  if (game) input?.configure({ layout: controlsLayout(w, h, game.mode), W: w, H: h });
}
const ro = new ResizeObserver(resize);
ro.observe(wrap);

export function startGame(opts) {
  game = createGame({ ...opts, seed: Date.now() });
  resize();
  input = createInput({ mode: game.mode, layout: controlsLayout(view.W, view.H, game.mode), W: view.W, H: view.H });
  fx.floats = []; fx.paused = false;
  if (debug) window.__game = game;
  return game;
}
export const getInput = () => input;
export const getGame = () => game;
export const fxState = fx;
export const hooks = { onEvents: null };

const ptr = (e) => { const r = canvas.getBoundingClientRect(); return { pointerId: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top }; };
canvas.addEventListener('pointerdown', (e) => {
  if (!input) return;
  canvas.setPointerCapture(e.pointerId);
  if (fx.paused) { fx.paused = false; return; }
  input.onDown(ptr(e));
});
canvas.addEventListener('pointermove', (e) => input?.onMove(ptr(e)));
canvas.addEventListener('pointerup', (e) => input?.onUp(ptr(e)));
canvas.addEventListener('pointercancel', (e) => input?.onCancel(ptr(e)));
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !fx.paused) { fx.paused = true; hooks.onHidden?.(); } });
export const pause = (on) => { fx.paused = on; };
export const setView = (v) => { fx.view = v === 'top' ? 'top' : 'cam'; resize(); };

let last = performance.now();
function frame(t) {
  let dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (game && !fx.paused) {
    const inputs = input.take();
    let first = true;
    while (dt > 1e-6) {
      const d = Math.min(dt, 1 / 120);
      game.step(d, first ? inputs : { P: { ...inputs.P, press: null, release: false, tap: false }, A: { ...inputs.A, press: null, release: false, tap: false } });
      first = false; dt -= d;
    }
    for (const ev of game.events) if (ev.type === 'float') fx.floats.push({ text: ev.text, x: ev.x, y: ev.y, t: 1.1 });
    hooks.onEvents?.(game.events, game);
    game.events.length = 0;
    fx.best = Math.max(fx.best, game.best);
  }
  const step = Math.min(0.05, 1 / 60);
  for (const f of fx.floats) { f.t -= step; f.y -= step * 0.8; }
  fx.floats = fx.floats.filter((f) => f.t > 0);
  if (game && useCam()) { // the camera drifts a little after your player, like on TV
    fx.camX += (3.05 + (game.players.P.x - 3.05) * 0.45 - fx.camX) * Math.min(1, step * 4);
    view = camView(view.W, view.H, fx.camX);
  }
  if (game && !document.hidden) { fx.ctl = input.visual(); draw(ctx, game, view, fx); }
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
