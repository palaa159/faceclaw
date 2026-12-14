/**
 * How the launcher lays out its apps (Settings > Customization > Launcher):
 * a list of destinations, one row per app or folder, or upstream's icon grid.
 *
 * The list is the default because the glasses' own inputs are one-dimensional:
 * a temple swipe moves one row and a tap opens it, so every app is a single
 * tap away. The grid needs a tap to pick a row and another to open a cell.
 * Pure (settings store only), so tests can import it; the setting's menu row
 * is ui/launcher-layout-setting.ts.
 */
import { getStringSetting } from "../../native/settings-store";

export const LAUNCHER_LAYOUTS = ["list", "grid"] as const;
export type LauncherLayout = (typeof LAUNCHER_LAYOUTS)[number];

export const LAUNCHER_LAYOUT_KEY = "launcher.layout";
export const DEFAULT_LAUNCHER_LAYOUT: LauncherLayout = "list";

const LABELS: Record<LauncherLayout, string> = { list: "List", grid: "Grid" };

export function normalizeLauncherLayout(value: string | null | undefined): LauncherLayout {
  return (LAUNCHER_LAYOUTS as readonly string[]).includes(value ?? "") ? value as LauncherLayout : DEFAULT_LAUNCHER_LAYOUT;
}

export function launcherLayoutLabel(layout: LauncherLayout): string {
  return LABELS[layout];
}

/** The layout as set now, read fresh so a change applies at the launcher's next paint. */
export function getLauncherLayout(): LauncherLayout {
  return normalizeLauncherLayout(getStringSetting(LAUNCHER_LAYOUT_KEY, DEFAULT_LAUNCHER_LAYOUT));
}
