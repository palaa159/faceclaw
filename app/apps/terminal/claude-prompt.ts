/**
 * Recognizes a Claude Code permission prompt on a mirrored terminal screen, so
 * the glasses can show it as one decision band with answers mapped to
 * gestures instead of making the user read the menu off the terminal.
 *
 * Claude Code draws the prompt as an optional box: a title ("Bash command",
 * "Edit file"), detail lines (the command or path), a question ending in "?",
 * then numbered options with a cursor ("❯ 1. Yes"). Options can wrap onto
 * indented continuation lines. The layout varies between Claude Code
 * versions, so this reads it loosely and returns null for anything that is
 * not clearly a live prompt at the bottom of the screen. Pure, so it can be
 * tested without NativeScript.
 */

export type ClaudePromptOption = {
  /** The key that chooses this option (its number). */
  key: string;
  label: string;
};

export type ClaudePrompt = {
  title: string;
  detail: string[];
  question: string;
  options: ClaudePromptOption[];
  /** The option the terminal cursor is on. */
  selectedIndex: number;
  /** The option to send for "allow" (the first "Yes"). */
  acceptIndex: number;
  /** The option to send for "deny" (the last "No"). */
  declineIndex: number;
  /** The first screen row the prompt occupies (its box's top border, or its title). */
  startRow: number;
};

/** Box-drawing borders and cursor glyphs Claude Code uses around the prompt. */
const BOX_SIDE = /^[│┃|]\s?|\s?[│┃|]$/g;
const BORDER_LINE = /^[\s╭╮╰╯─━┌┐└┘═]+$/;
const BOX_TOP = /^[\s]*[╭┌]/;
const OPTION_LINE = /^(?:([❯>›▶])\s*)?(\d+)\.\s+(.+)$/;
const MIN_OPTIONS = 2;
const ACCEPT_PREFIX = /^yes\b/i;
const DECLINE_PREFIX = /^no\b/i;

type Line = { text: string; boxed: boolean; border: boolean; boxTop: boolean };

function normalize(raw: string): Line {
  const trimmedEnd = raw.replace(/\s+$/, "");
  const border = trimmedEnd.length > 0 && BORDER_LINE.test(trimmedEnd);
  const boxed = /^[│┃]/.test(trimmedEnd);
  const text = border ? "" : trimmedEnd.replace(BOX_SIDE, "").trim();
  return { text, boxed, border, boxTop: border && BOX_TOP.test(trimmedEnd) };
}

/** Parse the numbered options starting at `start`; null unless they look like a live menu. */
function parseOptions(lines: Line[], start: number): { options: ClaudePromptOption[]; selected: number; end: number } | null {
  const options: ClaudePromptOption[] = [];
  let selected = -1;
  let index = start;
  for (; index < lines.length; index++) {
    const line = lines[index]!;
    if (!line.text) break;
    const match = OPTION_LINE.exec(line.text);
    if (match) {
      if (Number(match[2]) !== options.length + 1) return null;
      if (match[1]) selected = options.length;
      options.push({ key: match[2]!, label: match[3]!.trim() });
    } else if (options.length > 0) {
      const last = options[options.length - 1]!;
      options[options.length - 1] = { ...last, label: `${last.label} ${line.text}` };
    } else {
      return null;
    }
  }
  if (options.length < MIN_OPTIONS || selected < 0) return null;
  return { options, selected, end: index };
}

/** The title and detail lines above the question, and the row the prompt starts on. */
function heading(lines: Line[], questionIndex: number): { title: string; detail: string[]; startRow: number } {
  const collected: string[] = [];
  let startRow = questionIndex;
  if (lines[questionIndex]!.boxed) {
    let i = questionIndex - 1;
    for (; i >= 0 && !lines[i]!.boxTop && (lines[i]!.boxed || lines[i]!.border); i--) {
      if (lines[i]!.text) collected.unshift(lines[i]!.text);
    }
    startRow = i >= 0 && lines[i]!.boxTop ? i : i + 1;
  } else {
    let i = questionIndex - 1;
    while (i >= 0 && !lines[i]!.text && !lines[i]!.border) i--;
    for (; i >= 0 && lines[i]!.text; i--) collected.unshift(lines[i]!.text);
    startRow = collected.length ? i + 1 : questionIndex;
  }
  return { title: collected[0] ?? "", detail: collected.slice(1), startRow };
}

/** The live Claude Code prompt at the bottom of `rows` (the visible screen), or null. */
export function detectClaudePrompt(rows: readonly string[]): ClaudePrompt | null {
  const lines = rows.map(normalize);
  for (let q = lines.length - 1; q >= 0; q--) {
    const question = lines[q]!.text;
    if (!question.endsWith("?")) continue;
    const parsed = parseOptions(lines, q + 1);
    if (!parsed) return null;
    // Anything printed after the menu means it was already answered.
    for (let i = parsed.end; i < lines.length; i++) {
      if (lines[i]!.text) return null;
    }
    const { title, detail, startRow } = heading(lines, q);
    const accept = parsed.options.findIndex((option) => ACCEPT_PREFIX.test(option.label));
    let decline = -1;
    parsed.options.forEach((option, index) => {
      if (DECLINE_PREFIX.test(option.label)) decline = index;
    });
    return {
      title,
      detail,
      question,
      options: parsed.options,
      selectedIndex: parsed.selected,
      acceptIndex: accept >= 0 ? accept : 0,
      declineIndex: decline >= 0 ? decline : parsed.options.length - 1,
      startRow,
    };
  }
  return null;
}
