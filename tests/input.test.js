import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../src/input.js';
import { controlsLayout } from '../src/controls.js';

const W = 400, H = 800;
const mk = (mode = 'local2') => createInput({ mode, layout: controlsLayout(W, H, mode), W, H });
const ev = (id, x, y) => ({ pointerId: id, x, y });
const btn = (mode, side, kind) => controlsLayout(W, H, mode)[side].btns.find((b) => b.kind === kind);

test('left side is a floating joystick: direction is held while the finger stays', () => {
  const inp = mk('ai');
  inp.onDown(ev(1, 100, 600)); inp.onMove(ev(1, 160, 600));
  assert.deepEqual(inp.take().P.joy, { x: 1, y: 0 });
  assert.deepEqual(inp.take().P.joy, { x: 1, y: 0 }, 'still held');
  inp.onUp(ev(1, 160, 600));
  assert.equal(inp.take().P.joy, null);
});
test('2 players: top half drives A with its joystick on the right', () => {
  const inp = mk();
  inp.onDown(ev(1, 100, 700)); inp.onMove(ev(1, 100, 640));
  inp.onDown(ev(2, 300, 100)); inp.onMove(ev(2, 300, 160));
  const t = inp.take();
  assert.deepEqual(t.P.joy, { x: 0, y: -1 });
  assert.deepEqual(t.A.joy, { x: 0, y: 1 });
});
test('a short touch is a tap (serves)', () => {
  const inp = mk('ai');
  inp.onDown(ev(1, 100, 600)); inp.onUp(ev(1, 104, 602));
  const t = inp.take();
  assert.equal(t.P.tap, true); assert.equal(t.P.joy, null);
});
test('press a shot button, drag to aim, release to lock', () => {
  const inp = mk('ai'), b = btn('ai', 'P', 'bong');
  inp.onDown(ev(1, b.cx, b.cy));
  let t = inp.take();
  assert.equal(t.P.press, 'bong'); assert.equal(t.P.release, false);
  inp.onMove(ev(1, b.cx - 200, b.cy));
  t = inp.take();
  assert.equal(t.P.press, null); assert.equal(t.P.aim.x, -1);
  inp.onUp(ev(1, b.cx - 200, b.cy));
  assert.equal(inp.take().P.release, true);
});
test('top player has its own buttons', () => {
  const inp = mk(), b = btn('local2', 'A', 'manh');
  inp.onDown(ev(1, b.cx, b.cy));
  const t = inp.take();
  assert.equal(t.A.press, 'manh'); assert.equal(t.P.press, null);
});
test('keyboard: arrows run, space hits, 1-4 pick shots', () => {
  const inp = mk('ai');
  inp.keyDown('ArrowLeft'); inp.keyDown(' ');
  let t = inp.take();
  assert.deepEqual(t.P.joy, { x: -1, y: 0 }); assert.equal(t.P.press, 'bt');
  inp.keyUp(' '); inp.keyUp('ArrowLeft');
  t = inp.take();
  assert.equal(t.P.release, true); assert.equal(t.P.joy, null);
  inp.keyDown('1'); assert.equal(inp.take().P.press, 'bong');
});
test('cancel drops the pointer', () => {
  const inp = mk('ai');
  inp.onDown(ev(1, 100, 600)); inp.onCancel(ev(1, 100, 600)); inp.onMove(ev(1, 200, 600));
  assert.equal(inp.take().P.joy, null);
});
