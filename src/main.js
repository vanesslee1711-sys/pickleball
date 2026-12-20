import { createGame } from './game.js';
import { createInput } from './input.js';
import { fitView, camView, draw, courtById } from './render.js';
import { charById, withOutfit, LOOKS } from './people.js';
import { controlsLayout, controlsPad } from './controls.js';
import { VIEWS } from './storage.js';
import { COURT } from './court.js';

const canvas3 = document.getElementById('c3'), canvas = document.getElementById('c'), wrap = document.getElementById('wrap'), ctx = canvas.getContext('2d');
const debug = new URLSearchParams(location.search).has('debug');
let view = fitView(1, 1), game = null, input = null;
const fx = { floats: [], paused: false, best: 0, view: 'tv', camX: 3.05 };
// camera behind your back for 1 player; 2 players on one phone keep the top-down view
const useCam = () => game && game.mode !== 'local2' && fx.view !== 'top';
// real 3D (WebGL) for the camera view; loaded on first use, the 2D camera is the fallback
let r3d = null, r3dTried = false;
function want3d() {
  if (r3dTried || !useCam()) return;
  r3dTried = true;
  import('./render3d.js').then((m) => { r3d = m.createRenderer3D(canvas3); if (debug) window.__r3d = r3d; resize(); }).catch(() => { r3d = null; });
}

function resize() {
  const dpr = window.devicePixelRatio || 1, w = wrap.clientWidth, h = wrap.clientHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = game ? controlsPad(w, h, game.mode) : { top: 0, bot: 0 };
  view = useCam() ? camView(w, h, fx.camX) : fitView(w, h, pad.top, pad.bot);
  r3d?.resize(w, h, dpr);
  canvas3.hidden = !(r3d && useCam());
  if (game) input?.configure({ layout: controlsLayout(w, h, game.mode), W: w, H: h });
}
const ro = new ResizeObserver(resize);
ro.observe(wrap);

export function startGame(opts) {
  game = createGame({ ...opts, seed: Date.now() });
  want3d();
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

const ptr = (e) => { const r = canvas.getBoundingClientRect(); return { pointerId: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, type: e.pointerType }; };
canvas.addEventListener('pointerdown', (e) => {
  if (!input) return;
  canvas.setPointerCapture(e.pointerId);
  if (fx.paused) { fx.paused = false; return; }
  input.onDown(ptr(e));
});
canvas.addEventListener('pointermove', (e) => {
  if (!input) return;
  const pt = ptr(e);
  input.onMove(pt);
  if (e.pointerType === 'mouse' && game?.mode !== 'local2') { // the mouse over the far court aims (3D views)
    const c = r3d && useCam() ? r3d.toCourt(pt.x, pt.y) : null;
    input.setMouseAim(c && c.y < COURT.NET && c.y > -1.5 && c.x > -1 && c.x < COURT.W + 1 ? c.x : null);
  }
});
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') input?.setMouseAim(null); });
canvas.addEventListener('pointerup', (e) => input?.onUp(ptr(e)));
canvas.addEventListener('pointercancel', (e) => input?.onCancel(ptr(e)));
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !fx.paused) { fx.paused = true; hooks.onHidden?.(); } });
export const pause = (on) => { fx.paused = on; };
export const setView = (v) => { fx.view = VIEWS.includes(v) ? v : 'tv'; want3d(); resize(); };

let last = performance.now();
function frame(t) {
  let dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (game && !fx.paused) {
    const inputs = input.take();
    let first = true;
    while (dt > 1e-6) {
      const d = Math.min(dt, 1 / 120);
      game.step(d, first ? inputs : { P: { ...inputs.P, press: null, release: false, tap: false, hand: false }, A: { ...inputs.A, press: null, release: false, tap: false, hand: false } });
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
  if (game && useCam() && !r3d) { // the camera drifts a little after your player, like on TV
    fx.camX += (3.05 + (game.players.P.x - 3.05) * 0.45 - fx.camX) * Math.min(1, step * 4);
    view = camView(view.W, view.H, fx.camX);
  }
  if (game && !document.hidden) {
    fx.ctl = input.visual();
    if (r3d && useCam()) {
      const pick = (side, ch, out) => { const id = fx.chars?.[side]; return { look: withOutfit(id ? charById(id) : LOOKS[side], out), key: `${id}|${out}` }; };
      const a = pick('P', null, fx.outfits?.P), b = pick('A', null, fx.outfits?.A);
      r3d.draw(game, fx, step, { P: a.look, A: b.look, keyP: a.key, keyA: b.key }, courtById(fx.court));
      const v3 = { W: view.W, H: view.H, cam: true, horizon: 0, proj: r3d.project, scale: r3d.scale() };
      draw(ctx, game, v3, { ...fx, overlay: true });
    } else draw(ctx, game, view, fx);
  }
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
