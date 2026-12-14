import { defaultUiFontSize, getUiFontSelection, setUiFontSelection, uiFontSizeAllowed } from "../graphics/ui-fonts";
import { ConfigSettingEnum, enumSettingMenuItem } from "./dashboard-settings";
import type { MenuItem } from "./menu";
import { DEFAULT_DENSITY, DENSITIES, DENSITY_KEY, densityLabel, fontSelectionForDensity, type Density } from "./theme/density";

/**
 * Settings > Customization > Density. Kept out of dashboard-settings.ts so
 * the modules that load it stay as they are; see ui/theme/density.ts.
 */
export const densitySetting = new ConfigSettingEnum<Density>({
  id: "density",
  label: "Density",
  storageKey: DENSITY_KEY,
  defaultValue: DEFAULT_DENSITY,
  values: DENSITIES,
  formatValue: densityLabel,
  description: "How much the glasses show at once. Sets the UI font size and how much of a Claude Code command shows with its question.",
});

/** Restyle the UI font for a newly chosen density (see fontSelectionForDensity). */
function applyDensity(density: Density): void {
  const current = getUiFontSelection();
  const next = fontSelectionForDensity(current, density, defaultUiFontSize(), uiFontSizeAllowed);
  if (next !== current) setUiFontSelection(next);
}

export function densityMenuItem(): MenuItem {
  return enumSettingMenuItem(densitySetting, { onChange: (_ctx, density) => applyDensity(density) });
}
