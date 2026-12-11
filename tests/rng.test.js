import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, rand } from '../src/rng.js';
import { COURT, sideOf, other } from '../src/court.js';

test('same seed gives same sequence', () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});
test('values are in [0,1)', () => {
  const r = makeRng(7);
  for (let i = 0; i < 1000; i++) { const v = r(); assert.ok(v >= 0 && v < 1); }
});
test('rand stays in range', () => {
  const r = makeRng(3);
  for (let i = 0; i < 200; i++) { const v = rand(r, 2, 3); assert.ok(v >= 2 && v < 3); }
});
test('court sides', () => {
  assert.equal(COURT.NET, 6.705);
  assert.equal(sideOf(10), 'P'); assert.equal(sideOf(2), 'A');
  assert.equal(other('P'), 'A');
});
