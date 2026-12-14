/**
 * How often each app has been launched from the launcher, so the list layout
 * can put the most-used destinations first. Stored as one JSON string
 * (appId -> launch count) in the settings store, like launcher-folders.ts, so
 * it persists across restarts.
 */
import { getStringSetting, setStringSetting } from "../../native/settings-store";

const STORAGE_KEY = "launcher.usage";

/** appId -> launches. Malformed stored JSON, or a non-count value, reads as none. */
export function getLaunchCounts(): Record<string, number> {
  const raw = getStringSetting(STORAGE_KEY, "");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const counts: Record<string, number> = {};
    for (const appId of Object.keys(parsed)) {
      const count = parsed[appId];
      if (typeof count === "number" && Number.isFinite(count) && count > 0) counts[appId] = Math.floor(count);
    }
    return counts;
  } catch {
    return {};
  }
}

/** Count one launch of `appId`. */
export function recordLaunch(appId: string): void {
  const counts = getLaunchCounts();
  counts[appId] = (counts[appId] ?? 0) + 1;
  setStringSetting(STORAGE_KEY, JSON.stringify(counts));
}

/**
 * `entries` most-used first: by `uses` descending, then by label, so apps
 * never launched keep the alphabetical order the grid shows.
 */
export function orderByUse<T>(entries: readonly T[], uses: (entry: T) => number, label: (entry: T) => string): T[] {
  return [...entries].sort((a, b) => uses(b) - uses(a) || label(a).localeCompare(label(b)));
}
