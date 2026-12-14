/**
 * Wayfinding: this fork's glasses visual system, after airport sign systems.
 * Every screen is a decision point; the next decision is a lit sign band with
 * black type cut out of it, and everything else steps down a fixed ink ramp.
 *
 * The lens shows 16 levels (gray8 >> 4) and black is clear glass, so light is
 * the only ink: the ramp is the whole palette. Values are gray8 on the shell
 * and frame images. Pure (no NativeScript), so tests can import it.
 */

/** The five inks. Nothing on the glasses uses a shade outside this ramp. */
export const INK = {
  /** A sign band or tile: the brightest fill, for the one thing that needs you. */
  band: 255,
  /** The current choice and primary text. */
  primary: 224,
  /** Ordinary text. */
  text: 176,
  /** What already happened: earlier output, secondary details. */
  past: 112,
  /** Rules, tracks, and outlines that structure the screen. */
  rule: 64,
} as const;

export type InkRole = keyof typeof INK;

/**
 * Black type cut out of a band. 0 is transparent on the color-key surfaces, so
 * intentional black on a lit band is the darkest opaque shade; keep in sync
 * with SHELL_OPAQUE_BLACK (ui/shell/geometry.ts) and COLOR_KEY_BLACK
 * (graphics/image.ts).
 */
export const CUT_OUT = 1;

/** Text drawn on a disabled row: at the rules' step, below past, so it never reads as a choice. */
export const DISABLED_INK = INK.rule;

/** Sign panel corners: nearly square, the way sign panels are cut. */
export const SIGN_RADIUS = 2;

/** Padding inside a band, in pixels at the 640x480 scale. */
export const BAND_PADDING_X = 12;
export const BAND_PADDING_Y = 8;

/** Gap between a pictogram tile and the text beside it. */
export const TILE_GAP = 10;

/** Gap between stacked bands, cards and rows. */
export const STACK_GAP = 8;

/**
 * A focused selection's faint wash: the lowest visible lens level. The box
 * max-blends over its row, so a brighter fill would wash out the row's text;
 * the marker below carries the emphasis instead.
 */
export const SELECTION_WASH = 16;

/**
 * The edge-locked arrow ("›") at the left of the selected row, the way a sign
 * points to the way you are going: lit when the menu has focus, past otherwise.
 */
export const SELECTION_MARKER = {
  /** How far the arrow reaches right from its back edge. */
  depth: 4,
  /** Its height, at most; a shorter row gets a shorter arrow. */
  height: 8,
  /** Strokes side by side, for a lens-visible weight. */
  strokes: 2,
  /** Gap from the row box's left edge, and at least from its top and bottom. */
  inset: 3,
  focused: INK.band,
  unfocused: INK.past,
} as const;
