import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../src/input.js';

// canvas 400x800 css px; 50 px per metre
const mk = (mode = 'local2', control = 'A') => createInput({ mode, control, metresPerPx: 1 / 50, canvasH: 800 });
const ev = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y, yFraction: y / 800 });

test('two pointers drive only their own side', () => {
  const inp = mk();
  inp.onDown(ev(1, 200, 700)); inp.onDown(ev(2, 200, 100));
  inp.onMove(ev(1, 250, 700)); inp.onMove(ev(2, 150, 150));
  const t = inp.take();
  assert.deepEqual(t.P.move, { dx: 1, dy: 0 });
  assert.deepEqual(t.A.move, { dx: -1, dy: 1 });
});
test('ai mode: every pointer is P', () => {
  const inp = mk('ai');
  inp.onDown(ev(1, 200, 100)); inp.onMove(ev(1, 250, 100));
  assert.deepEqual(inp.take().P.move, { dx: 1, dy: 0 });
});
test('take resets', () => {
  const inp = mk();
  inp.onDown(ev(1, 200, 700)); inp.onMove(ev(1, 250, 700)); inp.take();
  const t = inp.take();
  assert.equal(t.P.move, null);
});
test('tap', () => {
  const inp = mk();
  inp.onDown(ev(1, 200, 700)); inp.onMove(ev(1, 205, 702)); inp.onUp(ev(1, 205, 702));
  const t = inp.take();
  assert.equal(t.P.tap, true); assert.equal(t.P.swipe, null);
});
test('bottom player swipe up is toward the net', () => {
  const inp = mk('ai', 'B');
  inp.onDown(ev(1, 200, 700)); inp.onUp(ev(1, 220, 500));
  const s = inp.take().P.swipe;
  assert.ok(s.dy < 0 && s.dx === 20);
  assert.ok(Math.abs(s.power - Math.hypot(20, 200) / (0.32 * 800)) < 1e-9);
});
test('top player swipe down is toward the net', () => {
  const inp = mk('local2', 'B');
  inp.onDown(ev(2, 200, 100)); inp.onUp(ev(2, 180, 300));
  const s = inp.take().A.swipe;
  assert.ok(s.dy < 0, `dy ${s.dy}`); assert.equal(s.dx, -20);
});
test('selected shot is passed once', () => {
  const inp = mk();
  inp.setShot('A', 'bong');
  assert.equal(inp.take().A.shot, 'bong');
  assert.equal(inp.take().A.shot, null);
});
test('cancel drops the pointer', () => {
  const inp = mk();
  inp.onDown(ev(1, 200, 700)); inp.onCancel(ev(1, 200, 700)); inp.onMove(ev(1, 300, 700));
  assert.equal(inp.take().P.move, null);
});
test('control C: a press is a click, side of screen picks direction', () => {
  const inp = createInput({ mode: 'ai', control: 'C', metresPerPx: 1 / 50, canvasH: 800 });
  inp.onDown({ ...ev(1, 100, 700), xFraction: 0.25 });
  assert.deepEqual(inp.take().P.click, { left: true });
  inp.onDown({ ...ev(2, 300, 700), xFraction: 0.75 });
  assert.deepEqual(inp.take().P.click, { left: false });
});
test('control A: a press is not a click', () => {
  const inp = createInput({ mode: 'ai', control: 'A', metresPerPx: 1 / 50, canvasH: 800 });
  inp.onDown({ ...ev(1, 100, 700), xFraction: 0.25 });
  assert.equal(inp.take().P.click, null);
});
test('pressChip picks the shot and hits', () => {
  const i = createInput({ mode: 'ai', control: 'C', metresPerPx: 0.01, canvasH: 800 });
  i.pressChip('P', 'manh', true);
  const o = i.take().P;
  assert.equal(o.shot, 'manh'); assert.equal(o.tap, true); assert.deepEqual(o.click, { left: true });
});
