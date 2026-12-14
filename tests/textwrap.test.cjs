const test = require('node:test');
const assert = require('node:assert/strict');
const { wrapText } = require('../.test-build/app/graphics/textwrap.js');

// Monospace: every character is one unit wide, so widths count characters.
const mono = {
  measureText: (text) => [...text].length,
  getGlyph: () => ({ dwidthX: 1 }),
};

test('breakLongWords keeps words that fit on a line whole', () => {
  const text = 'Spotify plays on whichever of your devices is open';
  const expected = ['Spotify plays on', 'whichever of your', 'devices is open'];
  assert.deepEqual(wrapText(mono, text, 18), expected);
  assert.deepEqual(wrapText(mono, text, 18, { breakLongWords: true }), expected);
});

test('breakLongWords splits a word wider than a line, starting it on the current line', () => {
  assert.deepEqual(
    wrapText(mono, 'see abcdefghijklmnop end', 8, { breakLongWords: true }),
    ['see abcd', 'efghijkl', 'mnop end'],
  );
});

test('a word wider than a line is split when nothing else fits', () => {
  assert.deepEqual(wrapText(mono, 'abcdefghij', 4), ['abcd', 'efgh', 'ij']);
  assert.deepEqual(wrapText(mono, 'abcdefghij', 4, { breakLongWords: true }), ['abcd', 'efgh', 'ij']);
});

test('wrapping still breaks after slashes and hyphens', () => {
  assert.deepEqual(
    wrapText(mono, 'URI: http://127.0.0.1:43823/spotify-callback', 20, { breakLongWords: true }),
    ['URI: http://', '127.0.0.1:43823/', 'spotify-callback'],
  );
});

// Thai: combining marks take no width, every other character one unit.
const THAI_MARKS = /[ัิ-ฺ็-๎]/u;
const thaiFont = {
  measureText: (text) => [...text].filter((char) => !THAI_MARKS.test(char)).length,
  getGlyph: (cp) => ({ dwidthX: THAI_MARKS.test(String.fromCodePoint(cp)) ? 0 : 1 }),
};
const LEADING_VOWELS = /[เ-ไ]$/u;
const NO_LINE_START = /^[ะาำๅๆฯัิ-ฺ็-๎]/u;

function assertThaiLinesSafe(lines, text) {
  assert.equal(lines.join(''), text);
  lines.forEach((line, index) => {
    if (index > 0) assert.doesNotMatch(line, NO_LINE_START, `line ${index} starts with a mark: ${lines.join('|')}`);
    if (index < lines.length - 1) assert.doesNotMatch(line, LEADING_VOWELS, `line ${index} ends on a leading vowel: ${lines.join('|')}`);
  });
}

test('Thai without spaces wraps without stranding vowels or marks', () => {
  const text = 'สวัสดีครับวันนี้อากาศดีมากเราจะไปเที่ยวทะเลกันไหมเมื่อวานนี้ฉันไปซื้อแอปเปิ้ล';
  for (const width of [6, 8, 10, 13]) {
    for (const opts of [{}, { breakLongWords: true }]) {
      const lines = wrapText(thaiFont, text, width, opts);
      assertThaiLinesSafe(lines, text);
      for (const line of lines) assert.ok(thaiFont.measureText(line) <= width, `${line} wider than ${width}`);
    }
  }
});

test('Thai wraps at word boundaries when a dictionary segmenter is available', { skip: typeof Intl.Segmenter !== 'function' }, () => {
  const text = 'สวัสดีครับวันนี้อากาศดีมาก';
  const lines = wrapText(thaiFont, text, 10);
  const words = new Set([...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)].map((s) => s.index));
  let offset = 0;
  for (const line of lines.slice(0, -1)) {
    offset += line.length;
    assert.ok(words.has(offset), `break at ${offset} is not a word boundary: ${lines.join('|')}`);
  }
});

test('Latin wrapping is unchanged next to Thai', () => {
  assert.deepEqual(wrapText(mono, 'see abcdefghijklmnop end', 8, { breakLongWords: true }), ['see abcd', 'efghijkl', 'mnop end']);
});
