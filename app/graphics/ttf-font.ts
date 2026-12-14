/**
 * TTF/OTF fonts for on-glasses UI text, rendered per-codepoint through the
 * native font renderer (Android Paint / iOS Core Text) and cached as 4bpp coverage rasters that ride the
 * texture-cache glyph pipeline (CFW mode 14; see
 * notes/texture-cache-display-list-design.md and graphics/glyph-wire.ts).
 *
 * Layout model: the font owns drawText (like EvenHubFont) because TTF
 * advances are fractional and kerned, which GrayImage.drawText's integer
 * cursor walk can't express. Each glyph is recorded as a deferred
 * PlacedGlyph at an integer pen x, so the wire path and the phone-side bake
 * (rasterizeGlyph's coverage branch, firmware-LUT-exact) see identical
 * positions; the fractional pen accumulates across the line so rounding
 * never drifts.
 *
 * Kerning uses memoized per-pair measurements (measure("ab") - a - b);
 * ligatures are disabled native-side so per-codepoint rasters plus pairwise
 * kerning fully describe a line. Glyph rasters and advances come from one
 * native render per (font, size, codepoint) per JS context, memoized forever.
 *
 * Cross-context determinism: worker threads and the main thread each build
 * their own TtfFont, but the Java GlyphAtlas dedupes by atlasKey and treats
 * rasters as immutable — safe because renderGlyphCell is deterministic for a
 * given (path, size, gamma), all of which are baked into the atlasKey.
 */
import { allocateFontFingerprintId, type Glyph } from "./bdffont";
import { GrayImage, coverageToNibble, type GlyphFont } from "./image";
import { toUint8Array } from "../util/array-util";
import { fontRenderer } from "../native/font-renderer";
import { isThaiClusterId, renderUnitText, toRenderUnits } from "./thai-text";

declare const global: any;
declare const console: { warn(message: string): void };

/** Header bytes of a renderGlyphCell packet: advance, bearingX, inkTop, width, height (u16 each). */
const GLYPH_CELL_HEADER_BYTES = 10;
/** Header bytes of a renderText image packet: width, height (u16 each). */
const IMAGE_HEADER_BYTES = 4;
/** 26.6 fixed point used by renderGlyphCell advances. */
const ADVANCE_FIXED_ONE = 64;
/**
 * The letter that calibrates where renderText puts the pen and the line top:
 * its single-glyph render gives the true bearing and ink top, its line image
 * the same ink's column and row. A Thai consonant, so the same face (or the
 * same system fallback) draws it as draws the clusters.
 */
const CLUSTER_CALIBRATION_CODE_POINT = 0x0e01;

/** Where renderText draws the pen origin and the line top, in its image. */
type TextImageOrigin = { penColumn: number; lineTopRow: number };

/**
 * Coverage-to-shade gamma (out = coverage^gamma). The native rasterizers emit
 * linear area coverage and the lenses are roughly linear in light, so 1.0;
 * part of the atlas identity, so changing it per-font is safe but changing it
 * per-draw is not possible.
 */
const DEFAULT_TTF_GAMMA = 1.0;

const loadedFonts = new Map<string, TtfFont | null>();

export class TtfFont implements GlyphFont {
  readonly fingerprintId = allocateFontFingerprintId();
  /** Stable cross-context atlas identity: face + size + gamma. */
  readonly atlasKey: string;
  readonly ascent: number;
  readonly descent: number;
  readonly lineHeight: number;
  private readonly glyphCache = new Map<number, Glyph | null>();
  private readonly kernCache = new Map<number, number>();
  /** Calibrated renderText origin; null when it can't be derived (clusters then fall back). */
  private textImageOrigin: TextImageOrigin | null | undefined;

  private constructor(
    readonly path: string,
    readonly sizePx: number,
    readonly gamma: number,
    ascent: number,
    descent: number,
  ) {
    this.ascent = ascent;
    this.descent = descent;
    this.lineHeight = ascent + descent;
    const basename = path.slice(path.lastIndexOf("/") + 1).replace(/\.[^.]+$/, "");
    this.atlasKey = `ttf:${basename}:${fnv32(path).toString(36)}@${sizePx}g${gamma}`;
  }

  /**
   * Load (or return the memoized) font at a pixel size. Null when the font
   * file is missing/unloadable or the platform has no renderer — callers fall back to a BDF
   * face.
   */
  static load(path: string, sizePx: number, gamma = DEFAULT_TTF_GAMMA): TtfFont | null {
    const key = `${path}@${sizePx}g${gamma}`;
    const cached = loadedFonts.get(key);
    if (cached !== undefined) return cached;
    let font: TtfFont | null = null;
    if ((global.isAndroid || global.isIOS) && Number.isFinite(sizePx) && sizePx > 0) {
      try {
        const raw = String(fontRenderer.getFontMetrics(path, sizePx) ?? "");
        const parts = raw.split(" ").map((part) => parseInt(part, 10));
        if (parts.length === 3 && parts.every((part) => Number.isFinite(part))) {
          const [ascent, descent] = parts as [number, number, number];
          if (ascent + descent > 0 && ascent + descent <= 255) {
            font = new TtfFont(path, sizePx, gamma, ascent, descent);
          }
        }
      } catch (error) {
        console.warn(`TtfFont.load failed for ${path}: ${error}`);
      }
    }
    loadedFonts.set(key, font);
    return font;
  }

  /**
   * The codepoint's glyph (rendered and memoized on first use), or undefined
   * when the render fails outright. Android renders SOMETHING for any
   * codepoint the face covers or tofu otherwise, so undefined is rare.
   * Ink-free glyphs (space) have bbxWidth 0 and no coverage.
   */
  getGlyph(codePoint: number): Glyph | undefined {
    let glyph = this.glyphCache.get(codePoint);
    if (glyph === undefined) {
      glyph = this.loadGlyph(codePoint);
      this.glyphCache.set(codePoint, glyph);
    }
    return glyph ?? undefined;
  }

  hasGlyph(codePoint: number): boolean {
    return this.getGlyph(codePoint) !== undefined;
  }

  /**
   * Pixel width of the widest line in `text` (fractional; kerning included),
   * for wrapping and truncation.
   */
  measureText(text: string): number {
    const cps = this.layoutUnits(text);
    let width = 0;
    let maxWidth = 0;
    for (let i = 0; i < cps.length; i++) {
      const cp = cps[i]!;
      if (cp === 10) {
        maxWidth = Math.max(maxWidth, width);
        width = 0;
        continue;
      }
      width += this.advanceOf(cp);
      const next = cps[i + 1];
      if (next !== undefined && next !== 10) {
        width += this.kernBetween(cp, next);
      }
    }
    return Math.max(maxWidth, width);
  }

  /**
   * Draw text with the font's own (fractional, kerned) layout, recording
   * each inked glyph as a deferred draw on the image. y is the top of the
   * line (baseline at y + ascent), matching GrayImage.drawText.
   */
  drawText(image: GrayImage, x: number, y: number, text: string, value: number): void {
    const cps = this.layoutUnits(text);
    let penX = x;
    let lineY = y;
    for (let i = 0; i < cps.length; i++) {
      const cp = cps[i]!;
      if (cp === 10) {
        penX = x;
        lineY += this.lineHeight;
        continue;
      }
      const glyph = this.getGlyph(cp);
      if (!glyph) continue;
      if (glyph.coverage && glyph.bbxWidth > 0) {
        image.drawGlyph(this, glyph, Math.round(penX), lineY, value);
      }
      penX += glyph.advance ?? glyph.dwidthX;
      const next = cps[i + 1];
      if (next !== undefined && next !== 10) {
        penX += this.kernBetween(cp, next);
      }
    }
  }

  private advanceOf(codePoint: number): number {
    const glyph = this.getGlyph(codePoint);
    return glyph ? (glyph.advance ?? glyph.dwidthX) : 0;
  }

  /**
   * Kerning between two adjacent codepoints: measure(ab) - a - b, memoized.
   * One native measurement per distinct pair per JS context.
   */
  private kernBetween(a: number, b: number): number {
    const key = a * 0x200000 + b;
    const cached = this.kernCache.get(key);
    if (cached !== undefined) return cached;
    let kern = 0;
    try {
      const pair = Number(
        fontRenderer.measureTextExact(
          this.path,
          renderUnitText(a) + renderUnitText(b),
          this.sizePx,
        ),
      );
      if (pair > 0) {
        kern = pair - this.advanceOf(a) - this.advanceOf(b);
        // A kern larger than the em size means the decomposition failed
        // (e.g. the pair shaped into something we can't represent).
        if (!Number.isFinite(kern) || Math.abs(kern) > this.sizePx) kern = 0;
      }
    } catch {
      kern = 0;
    }
    this.kernCache.set(key, kern);
    return kern;
  }

  /** Render + quantize one glyph via renderGlyphCell (see FontFileRenderer). */
  private loadGlyph(codePoint: number): Glyph | null {
    if (isThaiClusterId(codePoint)) return this.loadClusterGlyph(codePoint);
    let bytes: Uint8Array;
    try {
      bytes = toUint8Array(
        fontRenderer.renderGlyphCell(this.path, this.sizePx, codePoint, this.gamma),
      );
    } catch (error) {
      console.warn(`renderGlyphCell failed for U+${codePoint.toString(16)}: ${error}`);
      return null;
    }
    if (bytes.length < GLYPH_CELL_HEADER_BYTES) return null;
    const u16 = (offset: number) => bytes[offset]! | (bytes[offset + 1]! << 8);
    const s16 = (offset: number) => {
      const value = u16(offset);
      return value & 0x8000 ? value - 0x10000 : value;
    };
    const advance = u16(0) / ADVANCE_FIXED_ONE;
    const bearingX = s16(2);
    const inkTop = s16(4);
    const width = u16(6);
    const height = u16(8);
    const base: Glyph = {
      encoding: codePoint,
      dwidthX: Math.round(advance),
      bbxWidth: 0,
      bbxHeight: 0,
      bbxX: 0,
      bbxY: 0,
      bitmapRows: [],
      advance,
    };
    if (width <= 0 || height <= 0 || bytes.length < GLYPH_CELL_HEADER_BYTES + width * height) {
      return base; // ink-free (space) or malformed: advance-only
    }
    // Quantize 8-bit coverage to 4bpp levels in proportion (the levels are
    // linear in light); faint fringe (< 9) quantizes to 0 = transparent.
    const coverage = new Uint8Array(width * height);
    let hasInk = false;
    for (let i = 0; i < coverage.length; i++) {
      const nibble = coverageToNibble(bytes[GLYPH_CELL_HEADER_BYTES + i]!);
      coverage[i] = nibble;
      if (nibble !== 0) hasInk = true;
    }
    if (!hasInk) return base;
    return {
      ...base,
      bbxWidth: width,
      bbxHeight: height,
      bbxX: bearingX,
      bbxY: this.ascent - inkTop - height,
      coverage,
    };
  }

  /**
   * Text as layout units (see thai-text.ts): Thai clusters as shaped cluster
   * glyphs where they render, and code points otherwise, so a cluster whose
   * whole-string render fails still draws as its letters.
   */
  private layoutUnits(text: string): number[] {
    const units: number[] = [];
    for (const unit of toRenderUnits(text)) {
      if (isThaiClusterId(unit) && this.getGlyph(unit) === undefined) {
        for (const char of renderUnitText(unit)) units.push(char.codePointAt(0)!);
      } else {
        units.push(unit);
      }
    }
    return units;
  }

  /**
   * A Thai cluster shaped as one string by renderText, so the font's own mark
   * placement applies, then cropped to its ink and placed with the calibrated
   * pen and line-top origin. The id is derived from the letters, so every JS
   * context renders the same raster for it (the atlas identity rule above).
   */
  private loadClusterGlyph(unit: number): Glyph | null {
    const origin = this.clusterTextOrigin();
    if (!origin) return null;
    const text = renderUnitText(unit);
    const image = this.renderTextImage(text);
    const advance = this.measureExact(text);
    if (!image || advance === null) return null;
    const base: Glyph = {
      encoding: unit,
      dwidthX: Math.round(advance),
      bbxWidth: 0,
      bbxHeight: 0,
      bbxX: 0,
      bbxY: 0,
      bitmapRows: [],
      advance,
    };
    const ink = inkBox(image);
    if (!ink) return base;
    const width = ink.right - ink.left + 1;
    const height = ink.bottom - ink.top + 1;
    const coverage = new Uint8Array(width * height);
    let hasInk = false;
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const nibble = coverageToNibble(image.pixels[(ink.top + row) * image.width + ink.left + col]!);
        coverage[row * width + col] = nibble;
        if (nibble !== 0) hasInk = true;
      }
    }
    if (!hasInk) return base;
    const inkTop = ink.top - origin.lineTopRow;
    return {
      ...base,
      bbxWidth: width,
      bbxHeight: height,
      bbxX: ink.left - origin.penColumn,
      bbxY: this.ascent - inkTop - height,
      coverage,
    };
  }

  /**
   * Where renderText puts the pen and the line top, from one letter rendered
   * both ways. Null (clusters fall back to code points) when either render
   * fails, e.g. on a platform without renderText.
   */
  private clusterTextOrigin(): TextImageOrigin | null {
    if (this.textImageOrigin !== undefined) return this.textImageOrigin;
    this.textImageOrigin = null;
    const cell = this.getGlyph(CLUSTER_CALIBRATION_CODE_POINT);
    const image = this.renderTextImage(String.fromCodePoint(CLUSTER_CALIBRATION_CODE_POINT));
    const ink = image ? inkBox(image) : null;
    if (cell?.coverage && cell.bbxHeight > 0 && ink) {
      const cellInkTop = this.ascent - cell.bbxY - cell.bbxHeight;
      this.textImageOrigin = { penColumn: ink.left - cell.bbxX, lineTopRow: ink.top - cellInkTop };
    }
    return this.textImageOrigin;
  }

  private renderTextImage(text: string): TextImage | null {
    let bytes: Uint8Array;
    try {
      bytes = toUint8Array(fontRenderer.renderText(this.path, text, this.sizePx, this.gamma));
    } catch (error) {
      console.warn(`renderText failed for ${text}: ${error}`);
      return null;
    }
    if (bytes.length < IMAGE_HEADER_BYTES) return null;
    const width = bytes[0]! | (bytes[1]! << 8);
    const height = bytes[2]! | (bytes[3]! << 8);
    if (width <= 0 || height <= 0 || bytes.length < IMAGE_HEADER_BYTES + width * height) return null;
    return { width, height, pixels: bytes.subarray(IMAGE_HEADER_BYTES, IMAGE_HEADER_BYTES + width * height) };
  }

  private measureExact(text: string): number | null {
    try {
      const width = Number(fontRenderer.measureTextExact(this.path, text, this.sizePx));
      return Number.isFinite(width) && width >= 0 ? width : null;
    } catch {
      return null;
    }
  }
}

/** A renderText line image: gamma-mapped 8-bit coverage, row-major. */
type TextImage = { width: number; height: number; pixels: Uint8Array };

type InkBox = { left: number; top: number; right: number; bottom: number };

/** The inclusive box of non-zero pixels, or null for an ink-free image. */
function inkBox(image: TextImage): InkBox | null {
  let left = image.width;
  let top = image.height;
  let right = -1;
  let bottom = -1;
  for (let row = 0; row < image.height; row++) {
    for (let col = 0; col < image.width; col++) {
      if (image.pixels[row * image.width + col] === 0) continue;
      if (col < left) left = col;
      if (col > right) right = col;
      if (row < top) top = row;
      bottom = row;
    }
  }
  return right < 0 ? null : { left, top, right, bottom };
}

function fnv32(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
