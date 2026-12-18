// Pointer events → per-side input. Pure: takes plain {pointerId, clientX, clientY, yFraction}.
const TAP_PX = 15;
const empty = () => ({ move: null, swipe: null, tap: false, shot: null, click: null });

export function createInput({ mode, control, metresPerPx, canvasH }) {
  let cfg = { mode, control, metresPerPx, canvasH };
  const pointers = new Map(); // id -> {side, sx, sy, x, y, travel}
  let acc = { P: empty(), A: empty() };

  const sideFor = (e) => (cfg.mode === 'local2' && e.yFraction < 0.5 ? 'A' : 'P');
  const addMove = (side, dx, dy) => {
    const m = acc[side].move ?? (acc[side].move = { dx: 0, dy: 0 });
    m.dx += dx * cfg.metresPerPx; m.dy += dy * cfg.metresPerPx;
  };

  return {
    configure(next) { cfg = { ...cfg, ...next }; },
    onDown(e) {
      // control C: the press itself is the swing (left/right half of the screen picks the side)
      if (cfg.control === 'C') acc[sideFor(e)].click = { left: (e.xFraction ?? 0.5) < 0.5 };
      pointers.set(e.pointerId, { side: sideFor(e), sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, travel: 0 });
    },
    onMove(e) {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.travel += Math.hypot(dx, dy); p.x = e.clientX; p.y = e.clientY;
      addMove(p.side, dx, dy); // the screen is the court: the player follows the finger
    },
    onUp(e) {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      this.onMove(e);
      pointers.delete(e.pointerId);
      const dx = e.clientX - p.sx, dy = e.clientY - p.sy, len = Math.hypot(dx, dy);
      if (p.travel < TAP_PX && len < TAP_PX) { acc[p.side].tap = true; return; }
      // dy < 0 means "toward the net" for whichever side swiped
      acc[p.side].swipe = { dx, dy: p.side === 'P' ? dy : -dy, power: len / (0.32 * cfg.canvasH) };
    },
    onCancel(e) { pointers.delete(e.pointerId); },
    setShot(side, kind) { acc[side].shot = kind; },
    /** A press on a shot chip: pick that shot and hit with it at once. */
    pressChip(side, kind, left) {
      acc[side].shot = kind;
      if (cfg.control === 'C') acc[side].click = { left };
      acc[side].tap = true; // serves in the serve phase; hits in controls A and B
    },
    take() { const out = acc; acc = { P: empty(), A: empty() }; return out; },
  };
}
