/**
 * The "Next up" card, Wayfinding's glance strip: what the board would tell
 * you on the way past. One lit band with the time and Claude Code's state
 * cut out of it, then the next event as a sign row (left out when there is
 * none). Pure (no NativeScript), so tests paint it; next-up-widget.ts
 * feeds it.
 */
import type { GrayImage, UiFont } from "../../../graphics/image";
import { truncateText } from "../../../graphics/textwrap";
import { centeredTextY } from "../../../ui/metrics";
import { BAND_PADDING_X, BAND_PADDING_Y, CUT_OUT, INK, SIGN_RADIUS, STACK_GAP, TILE_GAP } from "../../../ui/theme/wayfinding";
import { isSessionRowActive, type TerminalSessionsSnapshot } from "../../terminal/session-list";

export type ClaudeSummary = { sessions: number; waiting: number; working: number };

export type NextUpEvent = { time: string; title: string };

export type NextUpModel = {
  time: string;
  claude: ClaudeSummary | null;
  event: NextUpEvent | null;
};

/** The label for the terminal sessions' state, which in this fork are Claude Code. */
export const CLAUDE_ROW_LABEL = "Claude";
const WAITING_WORD = "waiting";
const WORKING_WORD = "Working";
const IDLE_WORD = "Idle";

/** Counts across every host's sessions, or null when no session is live. */
export function summarizeSessions(snapshot: TerminalSessionsSnapshot | undefined, nowMs: number): ClaudeSummary | null {
  const rows = snapshot?.hosts.flatMap((host) => host.sessions) ?? [];
  if (!rows.length) return null;
  return {
    sessions: rows.length,
    waiting: rows.filter((row) => row.waiting).length,
    working: rows.filter((row) => isSessionRowActive(row, nowMs)).length,
  };
}

/** The state words for Claude in the band: how many prompts wait on you, else working or idle. */
export function claudeState(summary: ClaudeSummary): string {
  if (summary.waiting) return `${summary.waiting} ${WAITING_WORD}`;
  return summary.working ? WORKING_WORD : IDLE_WORD;
}

/** Paint the card; `large` sets the time, `small` Claude's state and the event row. */
export function paintNextUp(image: GrayImage, fonts: { small: UiFont; large: UiFont }, model: NextUpModel, padding: number): void {
  const { small, large } = fonts;
  const left = padding;
  const right = image.width - padding;
  const bandHeight = large.lineHeight + 2 * BAND_PADDING_Y;
  image.fillRoundedRect(left, padding, right - left, bandHeight, INK.band, SIGN_RADIUS);
  image.drawText(large, left + BAND_PADDING_X, centeredTextY(large, padding, bandHeight), model.time, CUT_OUT);
  if (model.claude) {
    // "Claude  1 waiting", right-aligned in the band.
    const state = claudeState(model.claude);
    const stateX = right - BAND_PADDING_X - small.measureText(state);
    const labelX = stateX - TILE_GAP - small.measureText(CLAUDE_ROW_LABEL);
    const y = centeredTextY(small, padding, bandHeight);
    image.drawText(small, labelX, y, CLAUDE_ROW_LABEL, CUT_OUT);
    image.drawText(small, stateX, y, state, CUT_OUT);
  }
  const y = padding + bandHeight + STACK_GAP;
  if (model.event && y + small.lineHeight <= image.height - padding) {
    image.drawText(small, left, y, model.event.time, INK.primary);
    const titleX = left + small.measureText(model.event.time) + TILE_GAP;
    image.drawText(small, titleX, y, truncateText(small, model.event.title, Math.max(0, right - titleX)), INK.text);
  }
}
