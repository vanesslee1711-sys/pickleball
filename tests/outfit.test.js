import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, OUTFITS, withOutfit, charById } from '../src/people.js';

test('own clothes leave the character as is', () => {
  for (const c of CHARACTERS) assert.equal(withOutfit(c, 'goc'), c);
});
test('an outfit changes the clothes, not the person', () => {
  const linh = charById('linh'), red = withOutfit(linh, 'do');
  assert.equal(red.shirt, OUTFITS.find((o) => o.id === 'do').shirt);
  assert.equal(red.hairStyle, linh.hairStyle); assert.equal(red.skin, linh.skin); assert.equal(red.name, 'Linh');
});
test('men never get a skirt or crop top', () => {
  for (const o of OUTFITS) for (const id of ['khang', 'tuan']) {
    const l = withOutfit(charById(id), o.id);
    assert.notEqual(l.bottom, 'skirt'); assert.notEqual(l.top, 'crop');
  }
});
test('unknown outfit falls back to own clothes', () => { assert.equal(withOutfit(charById('mai'), 'nope'), charById('mai')); });
