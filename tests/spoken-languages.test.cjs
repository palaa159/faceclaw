const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SPOKEN_LANGUAGES,
  resolveCaptureLanguage,
} = require('../.test-build/app/native/spoken-languages.js');

test('the spoken-language list includes Thai', () => {
  assert.equal(SPOKEN_LANGUAGES.th, 'Thai');
});

const base = { choice: undefined, provider: 'soniox', whisperServerLanguage: '', voiceLanguage: 'auto' };

test('a window that sets its own language wins, even when it asks to auto-detect', () => {
  assert.equal(resolveCaptureLanguage({ ...base, choice: { language: 'ja' }, voiceLanguage: 'th' }), 'ja');
  assert.equal(resolveCaptureLanguage({ ...base, choice: { language: '' }, voiceLanguage: 'th' }), '');
});

test('the Voice setting reaches every cloud provider', () => {
  for (const provider of ['soniox', 'whisper', 'elevenlabs', 'whisper-server']) {
    assert.equal(resolveCaptureLanguage({ ...base, provider, voiceLanguage: 'th' }), 'th', provider);
  }
});

test('Auto-detect sends no language', () => {
  assert.equal(resolveCaptureLanguage(base), '');
});

test("the Whisper server's own language setting still takes precedence when set", () => {
  assert.equal(
    resolveCaptureLanguage({ ...base, provider: 'whisper-server', whisperServerLanguage: 'sk', voiceLanguage: 'th' }),
    'sk',
  );
});
