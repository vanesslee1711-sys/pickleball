import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../src/input.js';
import { controlsLayout, controlsPad, isLandscape } from '../src/controls.js';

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
  const inp = mk('ai'), b = btn('ai', 'P', 'lob');
  inp.onDown(ev(1, b.cx, b.cy));
  let t = inp.take();
  assert.equal(t.P.press, 'lob'); assert.equal(t.P.release, false);
  inp.onMove(ev(1, b.cx - 200, b.cy));
  t = inp.take();
  assert.equal(t.P.press, null); assert.equal(t.P.aim.x, -1);
  inp.onUp(ev(1, b.cx - 200, b.cy));
  assert.equal(inp.take().P.release, true);
});
test('top player has its own buttons', () => {
  const inp = mk(), b = btn('local2', 'A', 'flick');
  inp.onDown(ev(1, b.cx, b.cy));
  const t = inp.take();
  assert.equal(t.A.press, 'flick'); assert.equal(t.P.press, null);
});
test('keyboard: arrows run, space drives, 1-5 pick shots, H switches hand', () => {
  const inp = mk('ai');
  inp.keyDown('ArrowLeft'); inp.keyDown(' ');
  let t = inp.take();
  assert.deepEqual(t.P.joy, { x: -1, y: 0 }); assert.equal(t.P.press, 'drive');
  inp.keyUp(' '); inp.keyUp('ArrowLeft');
  t = inp.take();
  assert.equal(t.P.release, true); assert.equal(t.P.joy, null);
  inp.keyDown('4'); assert.equal(inp.take().P.press, 'lob');
  inp.keyDown('h'); t = inp.take(); assert.equal(t.P.hand, true); assert.equal(t.P.press, null);
});
test('cancel drops the pointer', () => {
  const inp = mk('ai');
  inp.onDown(ev(1, 100, 600)); inp.onCancel(ev(1, 100, 600)); inp.onMove(ev(1, 200, 600));
  assert.equal(inp.take().P.joy, null);
});
test('the Thuận tay / Trái tay button switches hand and does not pick a shot or serve', () => {
  const inp = mk('ai'), b = btn('ai', 'P', 'hand');
  inp.onDown(ev(1, b.cx, b.cy)); inp.onUp(ev(1, b.cx, b.cy));
  const t = inp.take();
  assert.equal(t.P.hand, true); assert.equal(t.P.press, null); assert.equal(t.P.tap, false); assert.equal(t.P.joy, null);
});
test('phone turned sideways: joystick bottom left, buttons bottom right, all on screen, court not pushed up', () => {
  const w = 844, h = 390;
  assert.ok(isLandscape(w, h)); assert.ok(!isLandscape(390, 844));
  const set = controlsLayout(w, h, 'ai').P;
  assert.ok(set.joy.cx < w * 0.2 && set.joy.cy > h * 0.6);
  for (const b of set.btns) {
    assert.ok(b.cx - b.r >= 0 && b.cx + b.r <= w && b.cy - b.r >= 0 && b.cy + b.r <= h, `${b.kind} on screen`);
    if (b.kind !== 'hand') assert.ok(b.cx > w * 0.7, `${b.kind} at the right`);
  }
  assert.ok(set.btns.find((b) => b.big).r >= 40, 'big enough for a thumb');
  assert.equal(controlsPad(w, h, 'ai').bot, 0);
});

test('mouse: a click on the court hits with the shot picked, aimed where the mouse points', () => {
  const inp = mk('ai');
  inp.setMouseAim(1.2);
  let t = inp.take();
  assert.deepEqual(t.P.aimLive, { x: 0, y: 0, tx: 1.2 });
  inp.onDown({ pointerId: 1, x: 200, y: 300, type: 'mouse' });
  t = inp.take();
  assert.equal(t.P.press, 'current'); assert.equal(t.P.tap, true); assert.equal(t.P.aim.tx, 1.2);
  inp.onMove({ pointerId: 1, x: 260, y: 300, type: 'mouse' });
  assert.equal(inp.take().P.aim, null, 'moving the mouse does not drag-aim');
  inp.onUp({ pointerId: 1, x: 260, y: 300, type: 'mouse' });
  assert.equal(inp.take().P.release, true);
  inp.setMouseAim(null);
  assert.equal(inp.take().P.aimLive, null);
});
test('mouse: a shot key aims where the mouse points; a touch on the court still serves only', () => {
  const inp = mk('ai');
  inp.setMouseAim(4.9);
  inp.keyDown('k');
  const t = inp.take();
  assert.equal(t.P.press, 'lob'); assert.equal(t.P.aim.tx, 4.9);
  inp.keyUp('k'); inp.take();
  inp.setMouseAim(null);
  inp.onDown({ pointerId: 2, x: 200, y: 300, type: 'touch' }); inp.onUp({ pointerId: 2, x: 200, y: 300, type: 'touch' });
  const u = inp.take();
  assert.equal(u.P.press, null); assert.equal(u.P.tap, true);
});
