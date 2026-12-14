const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DENSITIES, DEFAULT_DENSITY, normalizeDensity, densityLabel, densityFontSize, fontSelectionForDensity, densityDetailLines,
} = require('../.test-build/app/ui/theme/density.js');

test('three densities, balanced by default, and anything unknown reads as the default', () => {
  assert.deepEqual([...DENSITIES], ['glanceable', 'balanced', 'dense']);
  assert.equal(DEFAULT_DENSITY, 'balanced');
  assert.equal(normalizeDensity('dense'), 'dense');
  assert.equal(normalizeDensity('huge'), 'balanced');
  assert.equal(normalizeDensity(null), 'balanced');
  assert.deepEqual(DENSITIES.map(densityLabel), ['Glanceable', 'Balanced', 'Dense']);
});

test('density steps the default font size up for glancing and down for density', () => {
  assert.equal(densityFontSize('balanced', 14), 14);
  assert.equal(densityFontSize('glanceable', 14), 18);
  assert.equal(densityFontSize('dense', 14), 12);
  // The RayNeo iO's smaller default steps the same way.
  assert.equal(densityFontSize('dense', 12), 10);
});

// Line heights cap a face's size; this stands in for ui-fonts.ts uiFontSizeAllowed.
const files = new Set(['NotoSans-Regular.ttf', 'NotoSans-Medium.ttf', 'Roboto-Light.ttf']);
const allowed = (file, size) => files.has(file) && size <= (file.startsWith('Noto') ? 14 : 17);

test('choosing a density resizes a TTF face to the largest size that fits, without mutating it', () => {
  const roboto = { kind: 'ttf', file: 'Roboto-Light.ttf', size: 14 };
  assert.deepEqual(fontSelectionForDensity(roboto, 'glanceable', 14, allowed), { kind: 'ttf', file: 'Roboto-Light.ttf', size: 17 });
  assert.deepEqual(fontSelectionForDensity(roboto, 'dense', 14, allowed), { kind: 'ttf', file: 'Roboto-Light.ttf', size: 12 });
  assert.equal(roboto.size, 14);
  const bitmap = { kind: 'bitmap', face: 'terminus' };
  assert.equal(fontSelectionForDensity(bitmap, 'dense', 14, allowed), bitmap, 'bitmap faces have one size');
});

test('glanceable reads heavier where the face has a Medium weight, and leaving it goes back to Regular', () => {
  const noto = { kind: 'ttf', file: 'NotoSans-Regular.ttf', size: 14 };
  const glance = fontSelectionForDensity(noto, 'glanceable', 14, allowed);
  assert.deepEqual(glance, { kind: 'ttf', file: 'NotoSans-Medium.ttf', size: 14 }, 'capped at the size that fits');
  assert.deepEqual(fontSelectionForDensity(glance, 'balanced', 14, allowed), noto);
  // No Medium sibling: the face stays.
  assert.equal(fontSelectionForDensity({ kind: 'ttf', file: 'Roboto-Light.ttf', size: 14 }, 'glanceable', 14, allowed).file, 'Roboto-Light.ttf');
});

test('detail shown with a decision grows with density', () => {
  assert.ok(densityDetailLines('glanceable') < densityDetailLines('balanced'));
  assert.ok(densityDetailLines('balanced') < densityDetailLines('dense'));
  assert.equal(densityDetailLines('glanceable'), 1, 'even glanceable shows the command it asks about');
});
