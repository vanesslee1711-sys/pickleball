import test from 'node:test';
import assert from 'node:assert/strict';
import { createFullscreen } from '../src/fullscreen.js';

function fakeTg() {
  const h = {};
  const tg = { isFullscreen: false, isVersionAtLeast: (v) => v <= '8.0', onEvent: (n, f) => { h[n] = f; },
    requestFullscreen() { tg.isFullscreen = true; h.fullscreenChanged?.(); }, exitFullscreen() { tg.isFullscreen = false; h.fullscreenChanged?.(); } };
  return tg;
}
function fakeDoc() {
  const h = {};
  const doc = { fullscreenElement: null, fullscreenEnabled: true, addEventListener: (n, f) => { h[n] = f; },
    documentElement: { requestFullscreen: async () => { doc.fullscreenElement = doc.documentElement; h.fullscreenchange?.(); } },
    exitFullscreen: async () => { doc.fullscreenElement = null; h.fullscreenchange?.(); } };
  return doc;
}

test('Telegram fullscreen toggles and reports changes', () => {
  const tg = fakeTg(); const seen = [];
  const fs = createFullscreen({ tg, doc: fakeDoc(), onChange: (on) => seen.push(on) });
  assert.equal(fs.supported, true);
  fs.toggle(); assert.equal(fs.isOn(), true);
  fs.toggle(); assert.equal(fs.isOn(), false);
  assert.deepEqual(seen, [true, false]);
});
test('old Telegram without fullscreen falls back to the browser API', async () => {
  const tg = { ...fakeTg(), isVersionAtLeast: () => false };
  const doc = fakeDoc();
  const fs = createFullscreen({ tg, doc });
  await fs.set(true);
  assert.equal(fs.isOn(), true);
  assert.ok(doc.fullscreenElement);
});
test('browser fullscreen outside Telegram', async () => {
  const doc = fakeDoc(); const fs = createFullscreen({ tg: null, doc });
  await fs.set(true); assert.equal(fs.isOn(), true);
  await fs.set(false); assert.equal(fs.isOn(), false);
});
test('unsupported (e.g. iPhone Safari) says so and never throws', async () => {
  const doc = { ...fakeDoc(), fullscreenEnabled: false, documentElement: {} };
  const fs = createFullscreen({ tg: null, doc });
  assert.equal(fs.supported, false);
  await fs.set(true); assert.equal(fs.isOn(), false);
});
test('a refused request does not throw', async () => {
  const doc = fakeDoc(); doc.documentElement.requestFullscreen = async () => { throw new Error('denied'); };
  const fs = createFullscreen({ tg: null, doc });
  await assert.doesNotReject(fs.set(true));
  assert.equal(fs.isOn(), false);
});
