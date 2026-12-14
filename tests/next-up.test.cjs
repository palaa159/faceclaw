const test = require('node:test');
const assert = require('node:assert/strict');
const { GrayImage } = require('../.test-build/app/graphics/image.js');
const { INK, CUT_OUT } = require('../.test-build/app/ui/theme/wayfinding.js');
const { summarizeSessions, claudeState, paintNextUp, CLAUDE_ROW_LABEL } = require('../.test-build/app/apps/glanceboard/widgets/next-up.js');

function fakeFont(lineHeight) {
  const drawn = [];
  return {
    drawn, lineHeight, ascent: lineHeight - 4, descent: 4,
    measureText: (text) => Array.from(text).length * 8,
    hasGlyph: () => true, getGlyph: () => undefined,
    drawText: (_image, x, y, text, value) => drawn.push({ x, y, text, value }),
  };
}

const row = (key, extra = {}) => ({ key, label: key, activeUntilMs: 0, openGlyph: null, ...extra });
const snapshot = (rows) => ({ hosts: [{ name: 'mac', sessions: rows }], status: '', configured: true });

test('sessions sum up across hosts; no live session means no Claude row', () => {
  assert.equal(summarizeSessions(undefined, 0), null);
  assert.equal(summarizeSessions(snapshot([]), 0), null);
  const summary = summarizeSessions(snapshot([row('a', { waiting: true }), row('b', { activeUntilMs: 50 }), row('c')]), 10);
  assert.deepEqual(summary, { sessions: 3, waiting: 1, working: 1 });
});

test('waiting comes first; otherwise working or idle', () => {
  assert.equal(claudeState({ sessions: 3, waiting: 2, working: 1 }), '2 waiting');
  assert.equal(claudeState({ sessions: 3, waiting: 0, working: 1 }), 'Working');
  assert.equal(claudeState({ sessions: 1, waiting: 0, working: 0 }), 'Idle');
});

test('the time and Claude\'s state are cut out of one lit band, then the next event', () => {
  const small = fakeFont(16), large = fakeFont(28);
  const image = new GrayImage(288, 144, 0);
  paintNextUp(image, { small, large }, {
    time: '14:32', claude: { sessions: 2, waiting: 1, working: 0 }, event: { time: '15:00', title: 'Design review with the team' },
  }, 8);
  assert.equal(large.drawn[0].text, '14:32');
  assert.equal(large.drawn[0].value, CUT_OUT);
  assert.equal(image.getPixel(144, 12), INK.band);
  for (const text of [CLAUDE_ROW_LABEL, '1 waiting']) {
    const word = small.drawn.find((d) => d.text === text);
    assert.equal(word.value, CUT_OUT, `${text} is cut out of the band`);
    assert.ok(word.y < 8 + 28 + 16, 'inside the band');
  }
  assert.equal(small.drawn.find((d) => d.text === '15:00').value, INK.primary);
});

test('without sessions or events the band holds only the time', () => {
  const small = fakeFont(16), large = fakeFont(28);
  paintNextUp(new GrayImage(288, 144, 0), { small, large }, { time: '9:05', claude: null, event: null }, 8);
  assert.deepEqual(small.drawn, []);
});
