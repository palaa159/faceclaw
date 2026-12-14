const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

/** Transpile one app module into a sandbox with explicit imports (as ai-chat.test.cjs does). */
function load(file, deps, globals = {}) {
  const exports = {};
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports, console, ...globals, require(name) {
    assert.ok(name in deps, `Unexpected import ${name} in ${file}`);
    return deps[name];
  } });
  return exports;
}

// A fake native renderer: one font, ascent 12, descent 4. Its renderText line
// image puts the font's top two rows above the line top (ascent), so a glyph
// whose ink starts at inkTop sits at image row LINE_TOP_ROW + inkTop.
const ASCENT = 12;
const DESCENT = 4;
const LINE_TOP_ROW = 2;
const IMAGE_HEIGHT = LINE_TOP_ROW + ASCENT + DESCENT;
const ADVANCE = 8;
const INK = 255;
const CELL_INK_TOP = 4;

const calls = { glyphCells: [], texts: [] };
let renderTextEnabled = true;
const isMark = (char) => /[ัิ-ฺ็-๎]/u.test(char);

function u16(value) {
  return [value & 0xff, (value >> 8) & 0xff];
}

/** Glyph cell: [advance*64 u16][bearingX s16][inkTop s16][w u16][h u16] + coverage. */
function glyphCell(advance, bearingX, inkTop, width, height) {
  return Uint8Array.from([...u16(advance * 64), ...u16(bearingX), ...u16(inkTop), ...u16(width), ...u16(height),
    ...new Array(width * height).fill(INK)]);
}

/** Image region: [w u16][h u16] + rows; ink fills columns 1..6 from `inkRow` to the baseline. */
function textImage(inkRow) {
  const width = ADVANCE;
  const pixels = new Array(width * IMAGE_HEIGHT).fill(0);
  for (let row = inkRow; row < LINE_TOP_ROW + ASCENT; row++) {
    for (let col = 1; col <= 6; col++) pixels[row * width + col] = INK;
  }
  return Uint8Array.from([...u16(width), ...u16(IMAGE_HEIGHT), ...pixels]);
}

const fontRenderer = {
  getFontMetrics: () => `${ASCENT} ${DESCENT} 0`,
  renderGlyphCell: (_path, _size, cp) => {
    calls.glyphCells.push(cp);
    // Every glyph inks a 6x8 box from line top + CELL_INK_TOP, bearing 1;
    // Thai combining marks take no advance, as in a real Thai font.
    return glyphCell(isMark(String.fromCodePoint(cp)) ? 0 : ADVANCE, 1, CELL_INK_TOP, 6, ASCENT - CELL_INK_TOP);
  },
  renderText: (_path, text) => {
    calls.texts.push(text);
    if (!renderTextEnabled) return new Uint8Array(0);
    // ก alone inks like its glyph cell; a stacked cluster from the line top.
    return textImage(text === 'ก' ? LINE_TOP_ROW + CELL_INK_TOP : LINE_TOP_ROW);
  },
  measureTextExact: (_path, text) => [...text].filter((c) => !isMark(c)).length * ADVANCE,
};

const thaiText = require('../.test-build/app/graphics/thai-text.js');
const image = require('../.test-build/app/graphics/image.js');
const { TtfFont } = load('app/graphics/ttf-font.ts', {
  './bdffont': load('app/graphics/bdffont.ts', { '@nativescript/core': {} }),
  './image': image,
  '../util/array-util': require('../.test-build/app/util/array-util.js'),
  '../native/font-renderer': { fontRenderer },
  './thai-text': thaiText,
}, { global: { isAndroid: true } });
const { GrayImage } = image;
const { isThaiClusterId, renderUnitText } = thaiText;

let nextSize = 20;
function freshFont() {
  // A new size each time: TtfFont.load memoizes per path and size.
  const font = TtfFont.load('/fonts/Test.ttf', nextSize++);
  assert.ok(font, 'font loads');
  return font;
}

function glyphDraws(text, font) {
  const target = new GrayImage(64, 32);
  font.drawText(target, 0, 0, text, 15);
  return target.draws.filter((draw) => draw.kind === 'glyph');
}

test('a stacked Thai cluster is drawn as one shaped glyph', () => {
  renderTextEnabled = true;
  const font = freshFont();
  const draws = glyphDraws('ที่', font);
  assert.equal(draws.length, 1);
  const glyph = draws[0].glyph;
  assert.ok(isThaiClusterId(glyph.encoding));
  assert.equal(renderUnitText(glyph.encoding), 'ที่');
  assert.ok(calls.texts.includes('ที่'), 'rendered as a whole string');
  // Calibrated from ก: pen at column 0, line top at image row LINE_TOP_ROW,
  // so the cluster's ink (line top to baseline) sits exactly on the line.
  assert.equal(glyph.bbxX, 1);
  assert.equal(glyph.bbxWidth, 6);
  assert.equal(glyph.bbxHeight, ASCENT);
  assert.equal(glyph.bbxY, 0);
  assert.equal(glyph.advance, ADVANCE);
});

test('a single letter keeps the same placement either way', () => {
  renderTextEnabled = true;
  const font = freshFont();
  const cell = font.getGlyph(0x0e01);
  // ก's single-glyph box: ink top 4 below the line top, ascent 12, so bbxY 0.
  assert.equal(cell.bbxY, ASCENT - CELL_INK_TOP - (ASCENT - CELL_INK_TOP));
  assert.equal(cell.bbxX, 1);
});

test('a cluster measures with the shaped string advance', () => {
  renderTextEnabled = true;
  const font = freshFont();
  assert.equal(font.measureText('ที่'), ADVANCE);
  assert.equal(font.measureText('ที่ก'), 2 * ADVANCE);
});

test('Latin text keeps per-code-point glyphs', () => {
  renderTextEnabled = true;
  const font = freshFont();
  calls.glyphCells.length = 0;
  calls.texts.length = 0;
  const draws = glyphDraws('Ab', font);
  assert.deepEqual(draws.map((draw) => draw.glyph.encoding), [0x41, 0x62]);
  assert.deepEqual(calls.glyphCells, [0x41, 0x62]);
  assert.deepEqual(calls.texts, []);
});

test('when whole-string rendering is unavailable, a cluster falls back to its code points', () => {
  renderTextEnabled = false;
  const font = freshFont();
  const draws = glyphDraws('ที่', font);
  assert.deepEqual(draws.map((draw) => draw.glyph.encoding), [...'ที่'].map((c) => c.codePointAt(0)));
  assert.equal(font.measureText('ที่'), ADVANCE);
});
