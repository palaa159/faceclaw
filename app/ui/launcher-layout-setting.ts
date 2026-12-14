import {
  DEFAULT_LAUNCHER_LAYOUT,
  LAUNCHER_LAYOUT_KEY,
  LAUNCHER_LAYOUTS,
  launcherLayoutLabel,
  type LauncherLayout,
} from "../apps/launcher/launcher-layout";
import { ConfigSettingEnum, enumSettingMenuItem } from "./dashboard-settings";
import type { MenuItem } from "./menu";

/**
 * Settings > Customization > Launcher: List or Grid. Kept out of
 * dashboard-settings.ts, like density-setting.ts; the launcher reads the
 * value through apps/launcher/launcher-layout.ts.
 */
export const launcherLayoutSetting = new ConfigSettingEnum<LauncherLayout>({
  id: "launcherLayout",
  label: "Launcher",
  storageKey: LAUNCHER_LAYOUT_KEY,
  defaultValue: DEFAULT_LAUNCHER_LAYOUT,
  values: LAUNCHER_LAYOUTS,
  formatValue: launcherLayoutLabel,
  description: "List puts every app one tap away, most used first. Grid shows icons, as upstream does.",
});

export function launcherLayoutMenuItem(): MenuItem {
  return enumSettingMenuItem(launcherLayoutSetting);
}
