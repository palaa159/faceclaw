/**
 * A Claude Code permission prompt, shown on the glasses as one decision
 * point that takes the whole view: the question at display size on a lit
 * sign band at the top, black type cut out of it beside a pictogram tile;
 * under it what Claude wants to do (the title and, by density, the command);
 * then the answers as cards, each with its number on a tile.
 *
 * Gestures drive Claude Code's own cursor rather than answering outright,
 * so a stray swipe never approves a command: swipes send the arrow keys and
 * a tap sends Enter, and the cards always show the answer Claude has
 * selected (read back off the screen by claude-prompt.ts).
 * No platform imports: this runs under node in the tests.
 */
import type { GrayImage, UiFont } from "../../graphics/image";
import type { KeyEvent } from "../../g2/keyboard/keys";
import { listRowHeight, centeredTextY } from "../../ui/metrics";
import { BAND_PADDING_X, BAND_PADDING_Y, CUT_OUT, INK, SIGN_RADIUS, STACK_GAP, TILE_GAP } from "../../ui/theme/wayfinding";
import type { ClaudePrompt } from "./claude-prompt";

/** Gap between consecutive answer cards. */
const CARD_GAP = 2;
/** A card's tile is a square this much shorter than the card. */
const TILE_INSET = 2;
const ELLIPSIS = "…";
/** The pictogram in the band's tile: a decision waiting on you. */
const DECISION_MARK = "?";
/** Lines of the command shown whatever the density: never approve one unseen. */
const MIN_DETAIL_LINES = 1;
const ASCII_ELLIPSIS = "...";

export type DecisionBandOptions = {
  /** Lines of the command or path to show above the question (density.ts densityDetailLines). */
  detailLines: number;
};

export type DecisionBandLayout = {
  bandY: number;
  bandHeight: number;
  /** Where the title (and detail) lines start, or null when there is no title to show. */
  titleY: number | null;
  detailYs: number[];
  cardYs: number[];
  cardHeight: number;
};

/** The decision's two type sizes: `display` for the question, `body` for the rest. */
export type DecisionFonts = { body: UiFont; display: UiFont };

/**
 * Where each part of the decision goes in a `height`-tall view, from the top:
 * band, heading, cards. Detail lines that would push the cards off the view
 * are dropped, the last first; the title and at least one line stay.
 */
export function layoutDecisionBand(fonts: DecisionFonts, prompt: ClaudePrompt, height: number, options: DecisionBandOptions): DecisionBandLayout {
  const { body, display } = fonts;
  const bandY = BAND_PADDING_Y;
  const bandHeight = display.lineHeight + 2 * BAND_PADDING_Y;
  const cardHeight = listRowHeight(body);
  const cardsHeight = prompt.options.length * cardHeight + (prompt.options.length - 1) * CARD_GAP;
  const headingTop = bandY + bandHeight + STACK_GAP;
  const titleLines = prompt.title ? 1 : 0;
  const room = height - BAND_PADDING_Y - cardsHeight - STACK_GAP - headingTop;
  const fitting = Math.max(0, Math.floor(room / body.lineHeight) - titleLines);
  const detailCount = Math.min(prompt.detail.length, Math.max(MIN_DETAIL_LINES, options.detailLines), Math.max(MIN_DETAIL_LINES, fitting));
  const titleY = prompt.title ? headingTop : null;
  const detailTop = headingTop + titleLines * body.lineHeight;
  const detailYs = Array.from({ length: detailCount }, (_, index) => detailTop + index * body.lineHeight);
  const cardsTop = detailTop + detailCount * body.lineHeight + STACK_GAP;
  const cardYs = prompt.options.map((_, index) => cardsTop + index * (cardHeight + CARD_GAP));
  return { bandY, bandHeight, titleY, detailYs, cardYs, cardHeight };
}

/** `text` cut to fit `width`, ending in an ellipsis when cut. */
export function fitText(font: UiFont, text: string, width: number): string {
  if (font.measureText(text) <= width) return text;
  const ellipsis = font.hasGlyph(ELLIPSIS.codePointAt(0)!) ? ELLIPSIS : ASCII_ELLIPSIS;
  const chars = Array.from(text);
  let end = chars.length;
  while (end > 0 && font.measureText(chars.slice(0, end).join("").trimEnd() + ellipsis) > width) end--;
  return end > 0 ? chars.slice(0, end).join("").trimEnd() + ellipsis : "";
}

/** Paint the decision over the whole of `image`; returns its layout. */
export function paintDecisionBand(image: GrayImage, fonts: DecisionFonts, prompt: ClaudePrompt, options: DecisionBandOptions): DecisionBandLayout {
  const { body, display } = fonts;
  const layout = layoutDecisionBand(fonts, prompt, image.height, options);
  const width = image.width;
  const textWidth = width - 2 * BAND_PADDING_X;
  image.fillRect(0, 0, width, image.height, 0);
  image.fillRoundedRect(0, layout.bandY, width, layout.bandHeight, INK.band, SIGN_RADIUS);
  // The pictogram: a black tile cut out of the band's left end, its mark lit.
  const tile = display.lineHeight;
  const tileY = layout.bandY + BAND_PADDING_Y;
  image.fillRoundedRect(BAND_PADDING_X, tileY, tile, tile, CUT_OUT, SIGN_RADIUS);
  image.drawText(display, BAND_PADDING_X + Math.round((tile - display.measureText(DECISION_MARK)) / 2),
    tileY, DECISION_MARK, INK.band);
  const questionX = BAND_PADDING_X + tile + TILE_GAP;
  image.drawText(display, questionX, centeredTextY(display, layout.bandY, layout.bandHeight),
    fitText(display, prompt.question, width - questionX - BAND_PADDING_X), CUT_OUT);
  if (layout.titleY !== null) {
    image.drawText(body, BAND_PADDING_X, layout.titleY, fitText(body, prompt.title, textWidth), INK.past);
  }
  layout.detailYs.forEach((y, index) => {
    image.drawText(body, BAND_PADDING_X, y, fitText(body, prompt.detail[index]!, textWidth), INK.text);
  });
  prompt.options.forEach((option, index) => {
    paintCard(image, body, option.key, option.label, layout.cardYs[index]!, layout.cardHeight, index === prompt.selectedIndex);
  });
  return layout;
}

/** One answer: its number on a tile (lit when Claude's cursor is on it), then its label. */
function paintCard(image: GrayImage, font: UiFont, key: string, label: string, y: number, height: number, selected: boolean): void {
  const tile = height - 2 * TILE_INSET;
  const tileX = BAND_PADDING_X;
  const tileY = y + TILE_INSET;
  if (selected) image.fillRoundedRect(tileX, tileY, tile, tile, INK.band, SIGN_RADIUS);
  else image.drawRoundedRect(tileX, tileY, tile, tile, INK.rule, SIGN_RADIUS);
  const keyX = tileX + Math.round((tile - font.measureText(key)) / 2);
  image.drawText(font, keyX, centeredTextY(font, tileY, tile), key, selected ? CUT_OUT : INK.past);
  const labelX = tileX + tile + TILE_GAP;
  image.drawText(font, labelX, centeredTextY(font, y, height),
    fitText(font, label, image.width - labelX - BAND_PADDING_X), selected ? INK.band : INK.primary);
}

const NO_MODIFIERS = { shift: false, alt: false, ctrl: false, meta: false } as const;

/** The key a touchpad gesture sends to a live prompt, or null when the gesture is not one of its answers. */
export function decisionKey(eventType: string, timestampMs = Date.now()): KeyEvent | null {
  const key = eventType === "scroll-up" ? "ArrowUp" : eventType === "scroll-down" ? "ArrowDown" : eventType === "click" ? "Enter" : null;
  return key ? { phase: "down", key, code: key, modifiers: { ...NO_MODIFIERS }, repeat: false, timestampMs } : null;
}
