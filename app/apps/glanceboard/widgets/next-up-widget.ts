import { type GrayImage } from "../../../graphics/image";
import { hasCalendarPermission } from "../../../native/calendar-permissions";
import { onCalendarChanged, readUpcomingEvents } from "../../../native/calendar";
import { formatClockTime } from "../../../ui/clock-format";
import { onWorkerStateChanged, readWorkerState } from "../../../ui/shell/worker-state";
import { eventTimeLabel } from "../../calendar/calendar";
import { TERMINAL_SESSIONS_STATE_KEY, type TerminalSessionsSnapshot } from "../../terminal/session-list";
import { glanceFont } from "../glance-font";
import { type GlanceCard, type GlanceWidget } from "../widget";
import { paintNextUp, summarizeSessions, type NextUpEvent } from "./next-up";

const MINUTE_MS = 60_000;
const UNTITLED_EVENT = "(untitled)";

/**
 * The Next up card (next-up.ts): the clock, Claude Code's state from the
 * Terminal worker's session snapshot, and the next calendar event. A minute
 * tick keeps the clock and the event current.
 */
export class NextUpWidget implements GlanceWidget {
  private tick: ReturnType<typeof setInterval> | null = null;
  private unsubscribers: Array<() => void> = [];
  private snapshot = readWorkerState(TERMINAL_SESSIONS_STATE_KEY) as TerminalSessionsSnapshot | undefined;

  start(requestRender: () => void): void {
    this.stop();
    this.snapshot = readWorkerState(TERMINAL_SESSIONS_STATE_KEY) as TerminalSessionsSnapshot | undefined;
    this.unsubscribers = [
      onWorkerStateChanged(TERMINAL_SESSIONS_STATE_KEY, (snapshot) => {
        this.snapshot = snapshot as TerminalSessionsSnapshot;
        requestRender();
      }),
      onCalendarChanged(requestRender),
    ];
    this.tick = setInterval(requestRender, MINUTE_MS);
  }

  stop(): void {
    if (this.tick !== null) clearInterval(this.tick);
    this.tick = null;
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
  }

  paint(image: GrayImage, card: GlanceCard): void {
    const nowMs = Date.now();
    paintNextUp(image, { small: glanceFont.small(), large: glanceFont.large() }, {
      time: formatClockTime(new Date(nowMs)),
      claude: summarizeSessions(this.snapshot, nowMs),
      event: nextEvent(nowMs),
    }, card.padding);
  }
}

/** The event on now or next, or null without calendar access or events. */
function nextEvent(nowMs: number): NextUpEvent | null {
  if (!hasCalendarPermission()) return null;
  const event = readUpcomingEvents().find((candidate) => candidate.endMs > nowMs);
  return event ? { time: eventTimeLabel(event, nowMs), title: event.title || UNTITLED_EVENT } : null;
}
