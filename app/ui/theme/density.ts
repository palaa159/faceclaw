/**
 * How much the glasses show at once (Settings > Customization > Density):
 * Glanceable for reading on the move, Dense for sitting at a desk. Choosing a
 * density resizes the UI font, which every row height follows (ui/metrics.ts),
 * and sets how much context the Claude Code decision band shows. Pure, so
 * tests can import it; the setting itself is ui/density-setting.ts.
 */

export const DENSITIES = ["glanceable", "balanced", "dense"] as const;
export type Density = (typeof DENSITIES)[number];

export const DENSITY_KEY = "display.density";
export const DEFAULT_DENSITY: Density = "balanced";

const LABELS: Record<Density, string> = { glanceable: "Glanceable", balanced: "Balanced", dense: "Dense" };

/** Pixels added to the glasses' default UI font size. */
const FONT_SIZE_STEP: Record<Density, number> = { glanceable: 4, balanced: 0, dense: -2 };

/** The smallest TTF size a selection may have (ui-fonts.ts parseFontSelection). */
const MIN_FONT_SIZE = 6;

/** Glanceable's weight: a face's Regular file has its Medium sibling named alike. */
const REGULAR_FILE = "-Regular.";
const MEDIUM_FILE = "-Medium.";

/** Lines of the command or path shown above a decision's question. */
const DETAIL_LINES: Record<Density, number> = { glanceable: 1, balanced: 2, dense: 4 };

export function normalizeDensity(value: string | null | undefined): Density {
  return (DENSITIES as readonly string[]).includes(value ?? "") ? value as Density : DEFAULT_DENSITY;
}

export function densityLabel(density: Density): string {
  return LABELS[density];
}

/** The UI font size for a density, from the paired glasses' default size. */
export function densityFontSize(density: Density, defaultSize: number): number {
  return defaultSize + FONT_SIZE_STEP[density];
}

/** The shape of graphics/ui-fonts.ts's UiFontSelection that density touches (kept local: that module is native). */
type SizedSelection = { kind: string; file?: string; size?: number };

/** Whether a face file renders at a size within the UI's line-height bound (ui-fonts.ts uiFontSizeAllowed). */
export type FontSizeAllowed = (file: string, size: number) => boolean;

/** The largest size at most `target` that `file` allows, or null. */
function largestAllowedSize(file: string, target: number, allowed: FontSizeAllowed): number | null {
  for (let size = target; size >= MIN_FONT_SIZE; size--) {
    if (allowed(file, size)) return size;
  }
  return null;
}

/**
 * `selection` restyled for a density: the largest size up to the density's
 * step from `defaultSize` that the face allows, in its Medium weight for
 * Glanceable (Regular otherwise) where the face has both. A bitmap face has
 * one size, and a face that fits no size, are returned as they are.
 */
export function fontSelectionForDensity<T extends SizedSelection>(
  selection: T, density: Density, defaultSize: number, allowed: FontSizeAllowed,
): T {
  if (selection.kind !== "ttf" || !selection.file) return selection;
  const target = densityFontSize(density, defaultSize);
  const weighted = density === "glanceable"
    ? selection.file.replace(REGULAR_FILE, MEDIUM_FILE)
    : selection.file.replace(MEDIUM_FILE, REGULAR_FILE);
  for (const file of weighted === selection.file ? [selection.file] : [weighted, selection.file]) {
    const size = largestAllowedSize(file, target, allowed);
    if (size !== null) return { ...selection, file, size };
  }
  return selection;
}

export function densityDetailLines(density: Density): number {
  return DETAIL_LINES[density];
}
