const test = require('node:test');
const assert = require('node:assert/strict');
const {
  THAI_CLUSTER_ID_FIRST,
  THAI_CLUSTER_ID_LAST,
  isThaiClusterId,
  renderUnitText,
  toRenderUnits,
  thaiLineBreakOffsets,
  isThaiSplitSafe,
} = require('../.test-build/app/graphics/thai-text.js');

const cps = (text) => [...text].map((char) => char.codePointAt(0));

test('a consonant with its marks becomes one deterministic render unit', () => {
  for (const cluster of ['ที่', 'น้ำ', 'ปั้น'.slice(0, 3), 'กำ', 'ฐ์', 'กี้', 'ญุ']) {
    const units = toRenderUnits(cluster);
    assert.equal(units.length, 1, cluster);
    assert.ok(isThaiClusterId(units[0]), cluster);
    assert.ok(units[0] >= THAI_CLUSTER_ID_FIRST && units[0] <= THAI_CLUSTER_ID_LAST);
    assert.equal(renderUnitText(units[0]), cluster);
    // The id depends only on the cluster, so every JS context agrees on it.
    assert.deepEqual(toRenderUnits(cluster), units);
  }
});

test('ids stay inside the private-use plane for every encodable cluster', () => {
  assert.ok(THAI_CLUSTER_ID_LAST <= 0x10fffd);
  assert.ok(THAI_CLUSTER_ID_FIRST >= 0x100000);
});

test('text outside a cluster keeps its code points', () => {
  assert.deepEqual(toRenderUnits('Ab ก'), cps('Ab ก'));
  // A lone mark or a leading vowel is not a cluster.
  assert.deepEqual(toRenderUnits('่'), cps('่'));
  assert.deepEqual(toRenderUnits('เก'), cps('เก'));
  // Marks in an order the encoding does not cover fall back to code points.
  assert.deepEqual(toRenderUnits('ก่ี'), cps('ก่ี'));
});

test('a mixed line splits into clusters and plain code points', () => {
  const units = toRenderUnits('เที่ยว A');
  assert.equal(units.length, 6);
  assert.equal(units[0], 'เ'.codePointAt(0));
  assert.equal(renderUnitText(units[1]), 'ที่');
  assert.deepEqual(units.slice(2), cps('ยว A'));
});

test('renderUnitText of a plain code point is that character', () => {
  assert.equal(renderUnitText(0x41), 'A');
  assert.equal(renderUnitText(0x0e01), 'ก');
});

const noSegmenter = null;

test('without a dictionary, breaks fall only at cluster-safe points', () => {
  const text = 'เราจะไปเที่ยว';
  const offsets = thaiLineBreakOffsets(text, noSegmenter);
  for (const offset of offsets) {
    assert.ok(isThaiSplitSafe(text, offset), `unsafe break at ${offset}`);
  }
  // Never after a leading vowel, before a following vowel, or inside a cluster.
  const unsafe = ['เ|รา', 'เร|า', 'ไ|ป', 'ที|่ย'];
  for (const sample of unsafe) {
    const offset = sample.indexOf('|');
    const plain = sample.replace('|', '');
    assert.equal(isThaiSplitSafe(plain, offset), false, sample);
  }
  assert.equal(isThaiSplitSafe('ราจะ', 2), true);
});

test('with a dictionary segmenter, breaks fall at word boundaries', { skip: typeof Intl.Segmenter !== 'function' }, () => {
  const text = 'สวัสดีครับวันนี้อากาศดีมาก';
  const offsets = thaiLineBreakOffsets(text);
  for (const word of ['ครับ', 'อากาศ', 'มาก']) {
    assert.ok(offsets.includes(text.indexOf(word)), `expected a break before ${word}`);
  }
  // Nothing inside a word.
  const inside = text.indexOf('ครับ') + 2;
  assert.ok(!offsets.includes(inside));
  for (const offset of offsets) assert.ok(isThaiSplitSafe(text, offset));
});

test('breaks are only reported between two Thai letters', () => {
  assert.deepEqual(thaiLineBreakOffsets('hello world', noSegmenter), []);
  const offsets = thaiLineBreakOffsets('abcกขคdef', noSegmenter);
  for (const offset of offsets) {
    assert.ok(offset > 3 && offset < 6, `offset ${offset} outside the Thai run`);
  }
});

test('wrapping works when the runtime has no Intl at all (NativeScript Android V8)', () => {
  const modulePath = require.resolve('../.test-build/app/graphics/thai-text.js');
  const savedIntl = globalThis.Intl;
  const savedModule = require.cache[modulePath];
  delete require.cache[modulePath];
  delete globalThis.Intl;
  try {
    const fresh = require(modulePath);
    assert.deepEqual(fresh.thaiLineBreakOffsets('no Thai here'), []);
    const text = 'เราจะไปเที่ยว';
    const offsets = fresh.thaiLineBreakOffsets(text);
    assert.ok(offsets.length > 0);
    for (const offset of offsets) assert.ok(fresh.isThaiSplitSafe(text, offset), `unsafe break at ${offset}`);
  } finally {
    globalThis.Intl = savedIntl;
    delete require.cache[modulePath];
    if (savedModule) require.cache[modulePath] = savedModule;
  }
});
