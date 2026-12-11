import test from 'node:test';
import assert from 'node:assert/strict';
import { initTelegram } from '../src/telegram.js';

function fakeWin() {
  const handlers = {};
  const props = {};
  return {
    handlers,
    document: { documentElement: { style: { setProperty: (k, v) => { props[k] = v; } } } },
    Telegram: { WebApp: { initData: 'x', ready() {}, expand() {}, onEvent: (n, f) => { handlers[n] = f; } } },
  };
}
test('minimising the Mini App pauses the game', () => {
  const w = fakeWin();
  let paused = 0;
  initTelegram(w, { onDeactivate: () => paused++ });
  w.handlers.deactivated();
  assert.equal(paused, 1);
});
test('outside Telegram nothing happens', () => {
  assert.deepEqual(initTelegram({}, { onDeactivate() {} }), { inTelegram: false });
});
