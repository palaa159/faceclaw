const test = require('node:test');
const assert = require('node:assert/strict');
const { detectClaudePrompt } = require('../.test-build/app/apps/terminal/claude-prompt.js');

// Synthetic screens in the shape of Claude Code's permission prompt. They are
// reconstructed from its known layout, not captured from a live session:
// check them against a real capture before relying on edge cases.
const BOXED = [
  '● I\'ll push the branch now.',
  '',
  '╭──────────────────────────────────────────────────────╮',
  '│ Bash command                                         │',
  '│                                                      │',
  '│   git push -u origin feat/version-and-selftest       │',
  '│   Push the branch to origin                          │',
  '│                                                      │',
  '│ Do you want to proceed?                              │',
  '│ ❯ 1. Yes                                             │',
  '│   2. Yes, and don\'t ask again for git push commands  │',
  '│      in /Users/me/even-g2-thai                       │',
  '│   3. No, and tell Claude what to do differently (esc)│',
  '╰──────────────────────────────────────────────────────╯',
];

const UNBOXED = [
  'Edit file',
  'tools/generate_patch.py',
  '',
  'Do you want to make this edit to generate_patch.py?',
  '  1. Yes',
  '❯ 2. Yes, allow all edits during this session (shift+tab)',
  '  3. No, and tell Claude what to do differently (esc)',
  '',
];

test('a boxed permission prompt yields its title, detail, question and options', () => {
  const prompt = detectClaudePrompt(BOXED);
  assert.ok(prompt);
  assert.equal(prompt.title, 'Bash command');
  assert.deepEqual(prompt.detail, ['git push -u origin feat/version-and-selftest', 'Push the branch to origin']);
  assert.equal(prompt.question, 'Do you want to proceed?');
  assert.deepEqual(prompt.options.map((o) => o.key), ['1', '2', '3']);
  assert.equal(prompt.options[0].label, 'Yes');
  // A wrapped option is joined into one label.
  assert.equal(prompt.options[1].label, "Yes, and don't ask again for git push commands in /Users/me/even-g2-thai");
  assert.equal(prompt.options[2].label, 'No, and tell Claude what to do differently (esc)');
  assert.equal(prompt.selectedIndex, 0);
  assert.equal(prompt.startRow, 2, 'the prompt starts at its box\'s top border');
});

test('an unboxed prompt and a moved cursor are understood', () => {
  const prompt = detectClaudePrompt(UNBOXED);
  assert.ok(prompt);
  assert.equal(prompt.title, 'Edit file');
  assert.deepEqual(prompt.detail, ['tools/generate_patch.py']);
  assert.equal(prompt.question, 'Do you want to make this edit to generate_patch.py?');
  assert.equal(prompt.options.length, 3);
  assert.equal(prompt.selectedIndex, 1);
  assert.equal(prompt.startRow, 0, 'an unboxed prompt starts at its title');
});

test('the decline option is the one starting with No', () => {
  const prompt = detectClaudePrompt(BOXED);
  assert.equal(prompt.declineIndex, 2);
  assert.equal(prompt.acceptIndex, 0);
});

test('ordinary output, numbered lists and half-drawn prompts are not prompts', () => {
  assert.equal(detectClaudePrompt([]), null);
  assert.equal(detectClaudePrompt(['$ make check', 'Ran 173 tests', 'OK']), null);
  // A numbered list without a question and cursor is just output.
  assert.equal(detectClaudePrompt(['Steps:', '1. Build', '2. Test', '3. Ship']), null);
  // A question whose options have scrolled off is not actionable.
  assert.equal(detectClaudePrompt(['Do you want to proceed?']), null);
});

test('only the last prompt on screen counts, and old prompts above output do not', () => {
  const answered = [...BOXED, '', '● Pushed. Branch is up to date.', '> '];
  assert.equal(detectClaudePrompt(answered), null);
});
