const test = require('node:test');
const assert = require('node:assert/strict');
const { GrayImage } = require('../.test-build/app/graphics/image.js');
const { INK, CUT_OUT } = require('../.test-build/app/ui/theme/wayfinding.js');
const { drawSessionRow, sessionWaitingTagWidth, SESSION_WAITING_LABEL } = require('../.test-build/app/apps/terminal/session-list.js');

/** An 8px-per-character font with a 16px line, recording what it draws. */
function fakeFont() {
  const drawn = [];
  return {
    drawn, lineHeight: 16, ascent: 12, descent: 4,
    measureText: (text) => Array.from(text).length * 8,
    hasGlyph: () => true, getGlyph: () => undefined,
    drawText: (_image, x, y, text, value) => drawn.push({ x, y, text, value }),
  };
}

const row = (font, image, waiting) => drawSessionRow(image, font, {
  x: 0, y: 2, width: 200, label: 'claude: feat/wayfinding-redesign in faceclaw', openGlyph: '1',
  active: false, phase: 0, value: 200, waiting,
});

test('a waiting session ends in a lit tag with its word cut out, and its label makes room', () => {
  const font = fakeFont();
  const image = new GrayImage(200, 20, 0);
  row(font, image, true);
  const tag = font.drawn.find((d) => d.text === SESSION_WAITING_LABEL);
  assert.equal(tag.value, CUT_OUT);
  assert.equal(image.getPixel(200 - sessionWaitingTagWidth(font) / 2, 10), INK.band);
  const label = font.drawn.find((d) => d.text.startsWith('claude'));
  assert.ok(label.x + font.measureText(label.text) < 200 - sessionWaitingTagWidth(font));
});

test('a session that is not waiting has no tag', () => {
  const font = fakeFont();
  const image = new GrayImage(200, 20, 0);
  row(font, image, false);
  assert.equal(font.drawn.some((d) => d.text === SESSION_WAITING_LABEL), false);
  assert.equal(image.getPixel(195, 10), 0);
});
