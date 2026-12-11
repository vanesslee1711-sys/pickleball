import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../src/storage.js';

test('throwing localStorage falls back quietly', () => {
  const bad = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  const s = createStorage(bad);
  assert.equal(s.get('pb.best', 0), 0);
  assert.doesNotThrow(() => s.set('pb.best', 5));
});
test('missing localStorage falls back quietly', () => {
  const s = createStorage(undefined);
  assert.deepEqual(s.get('pb.settings', { a: 1 }), { a: 1 });
  s.set('x', 1);
});
test('round trip', () => {
  const mem = new Map();
  const s = createStorage({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) });
  s.set('pb.settings', { control: 'B', sound: false, level: 'ht' });
  assert.deepEqual(s.get('pb.settings', null), { control: 'B', sound: false, level: 'ht' });
});
test('corrupt json returns fallback', () => {
  const s = createStorage({ getItem: () => '{oops', setItem() {} });
  assert.equal(s.get('pb.best', 0), 0);
});
