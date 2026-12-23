// Pointer + keyboard → per-side input. Pure: takes plain {pointerId, x, y} in canvas CSS px.
// Left side of your half: a floating joystick to run. Right side: shot buttons.
// Press a button to pick the shot (the player runs into position and hits when the ball arrives),
// keep holding and drag to aim, let go to lock the direction.
// With a mouse: arrow keys run, the pointer over the far court aims, a click hits with the shot picked.
import { buttonAt, inJoyZone } from './controls.js';

const TAP_PX = 15, DEAD = 0.12;
const empty = () => ({ joy: null, press: null, aim: null, aimLive: null, release: false, tap: false, hand: false });
const KEY_SHOT = { ' ': 'drive', j: 'drive', J: 'drive', l: 'dink', L: 'dink', u: 'drop', U: 'drop', k: 'lob', K: 'lob', i: 'flick', I: 'flick', 1: 'drive', 2: 'dink', 3: 'drop', 4: 'lob', 5: 'flick' };
const KEY_HAND = new Set(['h', 'H', 'Shift']);
const KEY_DIR = { ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0], ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1] };

export function createInput({ mode, layout, W = 400, H = 800 }) {
  let cfg = { mode, layout, W, H };
  const pointers = new Map(); // id -> {kind:'btn'|'joy'|'tap', side, sx, sy, x, y, travel, shot?}
  const keys = new Set();
  let acc = { P: empty(), A: empty() };
  let mouseAim = null; // {x, y, tx}: where the mouse points on the far court

  const sideFor = (y) => (cfg.mode === 'local2' && y < cfg.H / 2 ? 'A' : 'P');
  const aimOf = (p) => {
    const span = (cfg.layout?.[p.side]?.btns[0]?.r ?? 40) * 2.2;
    const c = (v) => Math.max(-1, Math.min(1, v / span));
    return { x: c(p.x - p.sx), y: c(p.y - p.sy) };
  };
  const joyOf = (p) => {
    const r = cfg.layout?.[p.side]?.joy.r ?? 50;
    let x = (p.x - p.sx) / r, y = (p.y - p.sy) / r;
    const l = Math.hypot(x, y);
    if (l < DEAD) return null;
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  };

  return {
    configure(next) { cfg = { ...cfg, ...next }; },
    onDown(e) {
      const side = sideFor(e.y);
      const b = cfg.layout && buttonAt(cfg.layout, side, e.x, e.y);
      const base = { side, sx: e.x, sy: e.y, x: e.x, y: e.y, travel: 0 };
      if (b?.kind === 'hand') { acc[side].hand = true; return; } // Thuận tay ↔ Trái tay
      if (!b && e.type === 'mouse' && side === 'P') { // a click on the court: hit with the shot picked, aimed by the mouse
        pointers.set(e.pointerId, { ...base, kind: 'btn', shot: 'current', mouse: true });
        acc.P.press = 'current'; acc.P.aim = mouseAim || { x: 0, y: 0 }; acc.P.tap = true;
        return;
      }
      if (b) {
        pointers.set(e.pointerId, { ...base, kind: 'btn', shot: b.kind });
        acc[side].press = b.kind; acc[side].aim = { x: 0, y: 0 };
        acc[side].tap = true; // a button also serves
        return;
      }
      const joy = cfg.layout ? inJoyZone(cfg.layout, side, e.x, cfg.W) : true;
      pointers.set(e.pointerId, { ...base, kind: joy ? 'joy' : 'tap' });
    },
    onMove(e) {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      p.travel += Math.hypot(e.x - p.x, e.y - p.y); p.x = e.x; p.y = e.y;
      if (p.kind === 'btn' && !p.mouse) acc[p.side].aim = aimOf(p);
    },
    onUp(e) {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      this.onMove(e);
      pointers.delete(e.pointerId);
      if (p.kind === 'btn') { acc[p.side].release = true; return; }
      if (p.travel < TAP_PX) acc[p.side].tap = true;
    },
    onCancel(e) {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (p?.kind === 'btn') acc[p.side].release = true;
    },
    keyDown(key) {
      if (KEY_DIR[key]) { keys.add(key); return true; }
      if (KEY_HAND.has(key)) { acc.P.hand = true; return true; }
      const shot = KEY_SHOT[key];
      if (!shot) return false;
      if (!keys.has(key)) { acc.P.press = shot; acc.P.aim = mouseAim || { x: 0, y: 0 }; acc.P.tap = true; }
      keys.add(key);
      return true;
    },
    keyUp(key) {
      if (KEY_SHOT[key] && keys.has(key)) acc.P.release = true;
      keys.delete(key);
    },
    /** The mouse points at court x `tx` on the far side (null: not over it). */
    setMouseAim(tx) { mouseAim = tx == null ? null : { x: 0, y: 0, tx }; },
    /** Old API kept for the shot keys: pick a shot without holding. */
    setShot(side, kind) { acc[side].press = kind; acc[side].release = true; },
    /** What to draw: the live joystick and the held button for each side. */
    visual() {
      const v = { P: { joy: null, held: null }, A: { joy: null, held: null } };
      for (const p of pointers.values()) {
        if (p.kind === 'joy') v[p.side].joy = { bx: p.sx, by: p.sy, v: joyOf(p) };
        if (p.kind === 'btn' && !p.mouse) v[p.side].held = { kind: p.shot, aim: aimOf(p) };
      }
      return v;
    },
    take() {
      const out = acc;
      acc = { P: empty(), A: empty() };
      for (const p of pointers.values()) if (p.kind === 'joy') { const j = joyOf(p); if (j) out[p.side].joy = j; }
      let kx = 0, ky = 0;
      for (const k of keys) if (KEY_DIR[k]) { kx += KEY_DIR[k][0]; ky += KEY_DIR[k][1]; }
      if (kx || ky) { const l = Math.hypot(kx, ky); out.P.joy = { x: kx / l, y: ky / l }; }
      if (mouseAim) out.P.aimLive = mouseAim;
      return out;
    },
  };
}
