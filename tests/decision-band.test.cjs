const test = require('node:test');
const assert = require('node:assert/strict');
const { GrayImage } = require('../.test-build/app/graphics/image.js');
const { INK, CUT_OUT, BAND_PADDING_X } = require('../.test-build/app/ui/theme/wayfinding.js');
const { layoutDecisionBand, paintDecisionBand, fitText, decisionKey } = require('../.test-build/app/apps/terminal/decision-band.js');
const { encodeTerminalKey } = require('../.test-build/app/apps/terminal/terminal-keys.js');

/** An 8px-per-character font with a 16px line, recording what it draws. */
function fakeFont() {
  const drawn = [];
  return {
    drawn, lineHeight: 16, ascent: 12, descent: 4,
    measureText: (text) => Array.from(text).length * 8,
    hasGlyph: () => true,
    getGlyph: () => undefined,
    drawText: (image, x, y, text, value) => drawn.push({ x, y, text, value }),
  };
}

const PROMPT = {
  title: 'Bash command',
  detail: ['git push -u origin feat/version-and-selftest', 'Push the branch to origin'],
  question: 'Do you want to proceed?',
  options: [
    { key: '1', label: 'Yes' },
    { key: '2', label: "Yes, and don't ask again for git push commands" },
    { key: '3', label: 'No, and tell Claude what to do differently (esc)' },
  ],
  selectedIndex: 0, acceptIndex: 0, declineIndex: 2,
};

const fontsOf = () => ({ body: fakeFont(16), display: fakeFont(24) });

test('the decision reads top-down: the band, then what Claude wants to do, then the answers', () => {
  const layout = layoutDecisionBand(fontsOf(), PROMPT, 300, { detailLines: 2 });
  assert.ok(layout.bandY + layout.bandHeight < layout.titleY, 'the band comes first');
  assert.equal(layout.detailYs.length, 2);
  assert.ok(layout.titleY < layout.detailYs[0] && layout.detailYs[1] < layout.cardYs[0]);
  assert.ok(layout.cardYs[2] + layout.cardHeight <= 300, 'the last card fits');
  // Density sets how much of the command shows, but never none of it.
  assert.equal(layoutDecisionBand(fontsOf(), PROMPT, 300, { detailLines: 0 }).detailYs.length, 1);
  // A short view drops detail before it drops an answer.
  const short = layoutDecisionBand(fontsOf(), PROMPT, 170, { detailLines: 4 });
  assert.equal(short.detailYs.length, 1);
});

test('the question is cut out of a lit band at display size, beside a pictogram tile', () => {
  const fonts = fontsOf();
  const image = new GrayImage(320, 300, 90);
  const layout = paintDecisionBand(image, fonts, { ...PROMPT, selectedIndex: 1 }, { detailLines: 1 });
  const question = fonts.display.drawn.find((d) => d.text === PROMPT.question);
  assert.equal(question.value, CUT_OUT);
  const mark = fonts.display.drawn.find((d) => d.text === '?');
  assert.equal(mark.value, INK.band, 'the tile\'s mark is lit on black');
  assert.ok(mark.x < question.x);
  assert.equal(image.getPixel(316, layout.bandY + 1), INK.band, 'the band is lit');
  assert.equal(image.getPixel(300, 290), 0, 'nothing else competes: the view is cleared');
  const keys = fonts.body.drawn.filter((d) => /^[123]$/.test(d.text));
  assert.deepEqual(keys.map((d) => d.value), [INK.past, CUT_OUT, INK.past]);
  const labels = fonts.body.drawn.filter((d) => d.y >= layout.cardYs[0] && !/^[123]$/.test(d.text));
  assert.deepEqual(labels.map((d) => d.value), [INK.primary, INK.band, INK.primary]);
  for (const label of labels) assert.ok(label.x + fonts.body.measureText(label.text) <= 320 - BAND_PADDING_X);
  assert.ok(labels[2].text.endsWith('…'));
  assert.equal(fonts.body.drawn.find((d) => d.text === 'Bash command').value, INK.past);
});

test('fitText leaves short text alone and cuts long text with an ellipsis', () => {
  const font = fakeFont();
  assert.equal(fitText(font, 'Yes', 80), 'Yes');
  assert.equal(fitText(font, 'abcdefghij', 48), 'abcde…');
  assert.equal(fitText({ ...font, hasGlyph: () => false }, 'abcdefghij', 48), 'abc...');
  assert.equal(fitText(font, 'abcdefghij', 4), '');
});

test('swipes move Claude Code\'s cursor and a tap confirms; nothing else answers', () => {
  assert.equal(encodeTerminalKey(decisionKey('scroll-up'), false), '\x1b[A');
  assert.equal(encodeTerminalKey(decisionKey('scroll-down'), false), '\x1b[B');
  assert.equal(encodeTerminalKey(decisionKey('scroll-down'), true), '\x1bOB');
  assert.equal(encodeTerminalKey(decisionKey('click'), false), '\r');
  assert.equal(decisionKey('double-click'), null);
  assert.equal(decisionKey('short-then-long-press'), null);
});
