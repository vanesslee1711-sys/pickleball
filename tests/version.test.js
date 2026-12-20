import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Telegram on iPhone can keep old copies of the game's files. index.html loads
// every file with ?v=<version>, so a new version is always a fresh download.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const live = JSON.parse(readFileSync(new URL('../src/version.json', import.meta.url), 'utf8'));
const jsIn = (dir, prefix = '') =>
  readdirSync(new URL(dir, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => prefix + f.slice(0, -3));

test('index.html and src/version.json carry the same version', () => {
  const m = html.match(/var V = '([^']+)'/);
  assert.ok(m, 'index.html has the loader version');
  assert.equal(m[1], live.v);
});

test('the loader versions every module in src', () => {
  const m = html.match(/var JS = (\[[^\]]*\])/);
  assert.ok(m, 'index.html lists the modules');
  const listed = JSON.parse(m[1].replace(/'/g, '"')).sort();
  const files = [...jsIn('../src/'), ...jsIn('../src/vendor/', 'vendor/')].sort();
  assert.deepEqual(listed, files);
});

test('the stylesheet carries the version and no module loads unversioned', () => {
  const css = html.match(/href="style\.css\?v=([^"]+)"/);
  assert.ok(css, 'style.css is versioned');
  assert.equal(css[1], live.v);
  assert.doesNotMatch(html, /<script type="module"/);
});
