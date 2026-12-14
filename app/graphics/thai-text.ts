/**
 * Thai support for the per-code-point text pipeline (ttf-font.ts, textwrap.ts).
 *
 * Rendering: TTF text is rasterized one code point at a time, which drops the
 * font's contextual mark placement (a tone stacked over an upper vowel in ที่,
 * marks clearing the tall ป in ปั้น, the tone before SARA AM in น้ำ). A Thai
 * consonant and the marks on it are instead drawn as one shaped "cluster" unit.
 * Each cluster gets an id in Supplementary Private Use Area-B that is built
 * from its letters, not allocated: every JS context (main thread and workers)
 * computes the same id for the same cluster, which the shared glyph atlas
 * relies on (see ttf-font.ts). Clusters the encoding does not cover keep their
 * code points and render as before.
 *
 * Wrapping: Thai has no spaces between words. Line breaks fall at word
 * boundaries from Intl.Segmenter when the runtime has a Thai dictionary, and
 * otherwise at cluster-safe points that never strand a vowel or mark.
 */

/** First cluster id: start of Supplementary Private Use Area-B. */
export const THAI_CLUSTER_ID_FIRST = 0x100000;

const CONSONANT_FIRST = 0x0e01;
const CONSONANT_LAST = 0x0e2e;
const SARA_AM = 0x0e33;
/** Above or below vowels a cluster may carry (at most one). Slot = index + 1. */
const VOWEL_MARKS = [0x0e31, 0x0e34, 0x0e35, 0x0e36, 0x0e37, 0x0e38, 0x0e39, 0x0e3a, 0x0e47] as const;
/** Tone marks and other top marks a cluster may carry (at most one). Slot = index + 1. */
const TOP_MARKS = [0x0e48, 0x0e49, 0x0e4a, 0x0e4b, 0x0e4c, 0x0e4d, 0x0e4e] as const;

const AM_BITS = 1;
const TOP_BITS = 3;
const VOWEL_BITS = 4;
const TOP_SHIFT = AM_BITS;
const VOWEL_SHIFT = TOP_SHIFT + TOP_BITS;
const CONSONANT_SHIFT = VOWEL_SHIFT + VOWEL_BITS;
const TOP_MASK = (1 << TOP_BITS) - 1;
const VOWEL_MASK = (1 << VOWEL_BITS) - 1;
const AM_FLAG = 1;

/** Last possible cluster id (the last consonant with every slot set). */
export const THAI_CLUSTER_ID_LAST =
  THAI_CLUSTER_ID_FIRST +
  (((CONSONANT_LAST - CONSONANT_FIRST) << CONSONANT_SHIFT) |
    (VOWEL_MARKS.length << VOWEL_SHIFT) |
    (TOP_MARKS.length << TOP_SHIFT) |
    AM_FLAG);

const THAI_LETTER_FIRST = 0x0e01;
const THAI_LETTER_LAST = 0x0e5b;
/** Any Thai letter (THAI_LETTER_FIRST..THAI_LETTER_LAST). */
const THAI_LETTER_PATTERN = /[ก-๛]/;
const LEADING_VOWEL_FIRST = 0x0e40;
const LEADING_VOWEL_LAST = 0x0e44;
/** Letters that never start a line: they belong to what precedes them. */
const NO_BREAK_BEFORE = new Set<number>([
  ...VOWEL_MARKS,
  ...TOP_MARKS,
  0x0e2f, // PAIYANNOI
  0x0e30, // SARA A
  0x0e32, // SARA AA
  SARA_AM,
  0x0e45, // LAKKHANGYAO
  0x0e46, // MAIYAMOK
]);
/** Marks that attach to the preceding letter, and SARA AM, which carries one. */
const COMBINING = new Set<number>([...VOWEL_MARKS, ...TOP_MARKS, SARA_AM]);
/** MAI HAN-AKAT and MAITAIKHU always take a final consonant. */
const NO_BREAK_AFTER_MARKS = new Set<number>([0x0e31, 0x0e47]);

function isConsonant(cp: number): boolean {
  return cp >= CONSONANT_FIRST && cp <= CONSONANT_LAST;
}

function isThaiLetter(cp: number): boolean {
  return cp >= THAI_LETTER_FIRST && cp <= THAI_LETTER_LAST;
}

export function isThaiClusterId(unit: number): boolean {
  return unit >= THAI_CLUSTER_ID_FIRST && unit <= THAI_CLUSTER_ID_LAST;
}

/**
 * The cluster starting at cps[start], as [id, code points consumed], or null
 * when there is none: a consonant followed, in this order, by an optional
 * vowel mark, an optional top mark and an optional SARA AM, at least one of
 * them present.
 */
function clusterAt(cps: readonly number[], start: number): [number, number] | null {
  const consonant = cps[start];
  if (consonant === undefined || !isConsonant(consonant)) return null;
  let index = start + 1;
  const vowelSlot = VOWEL_MARKS.indexOf(cps[index] as (typeof VOWEL_MARKS)[number]) + 1;
  if (vowelSlot > 0) index++;
  const topSlot = TOP_MARKS.indexOf(cps[index] as (typeof TOP_MARKS)[number]) + 1;
  if (topSlot > 0) index++;
  const am = cps[index] === SARA_AM ? AM_FLAG : 0;
  if (am) index++;
  if (index === start + 1) return null;
  // A mark left over after the cluster (e.g. a tone typed before its vowel)
  // means an order the encoding cannot represent: keep the code points.
  const after = cps[index];
  if (after !== undefined && COMBINING.has(after)) return null;
  const id = THAI_CLUSTER_ID_FIRST +
    (((consonant - CONSONANT_FIRST) << CONSONANT_SHIFT) | (vowelSlot << VOWEL_SHIFT) | (topSlot << TOP_SHIFT) | am);
  return [id, index - start];
}

/**
 * Text as layout units: Thai clusters as cluster ids, everything else as its
 * code point. Newlines stay code point 10.
 */
export function toRenderUnits(text: string): number[] {
  const cps: number[] = [];
  for (const char of text) cps.push(char.codePointAt(0)!);
  const units: number[] = [];
  for (let i = 0; i < cps.length; ) {
    const cluster = clusterAt(cps, i);
    if (cluster) {
      units.push(cluster[0]);
      i += cluster[1];
    } else {
      units.push(cps[i]!);
      i++;
    }
  }
  return units;
}

/** The text a layout unit stands for: a cluster's letters, or the code point. */
export function renderUnitText(unit: number): string {
  if (!isThaiClusterId(unit)) return String.fromCodePoint(unit);
  const bits = unit - THAI_CLUSTER_ID_FIRST;
  const vowelSlot = (bits >> VOWEL_SHIFT) & VOWEL_MASK;
  const topSlot = (bits >> TOP_SHIFT) & TOP_MASK;
  let text = String.fromCodePoint(CONSONANT_FIRST + (bits >> CONSONANT_SHIFT));
  if (vowelSlot) text += String.fromCodePoint(VOWEL_MARKS[vowelSlot - 1]!);
  if (topSlot) text += String.fromCodePoint(TOP_MARKS[topSlot - 1]!);
  if (bits & AM_FLAG) text += String.fromCodePoint(SARA_AM);
  return text;
}

function codePointBefore(text: string, offset: number): number | undefined {
  if (offset <= 0) return undefined;
  const low = text.charCodeAt(offset - 1);
  if (low >= 0xdc00 && low <= 0xdfff && offset >= 2) return text.codePointAt(offset - 2);
  return low;
}

/**
 * Whether a line may end at UTF-16 `offset` of `text` as far as Thai is
 * concerned: it never separates a mark or following vowel from what precedes
 * it, and never leaves a leading vowel, MAI HAN-AKAT or MAITAIKHU at a line
 * end. Offsets not between two Thai letters are always safe here.
 */
export function isThaiSplitSafe(text: string, offset: number): boolean {
  const before = codePointBefore(text, offset);
  const after = text.codePointAt(offset);
  if (before === undefined || after === undefined) return true;
  if (NO_BREAK_BEFORE.has(after) && isThaiLetter(before)) return false;
  if (isThaiLetter(after) && ((before >= LEADING_VOWEL_FIRST && before <= LEADING_VOWEL_LAST)
    || NO_BREAK_AFTER_MARKS.has(before))) {
    return false;
  }
  return true;
}

/** What thaiLineBreakOffsets needs from Intl.Segmenter. */
export type WordSegmenter = {
  segment(text: string): Iterable<{ index: number }>;
};

type SegmenterConstructor = new (locale: string, options: { granularity: "word" }) => WordSegmenter;

let defaultSegmenter: WordSegmenter | null | undefined;

/**
 * A Thai word segmenter when the runtime has one (Intl.Segmenter with ICU data), else null.
 * NativeScript's Android V8 is built without ICU, so there `Intl` itself is undefined.
 */
export function thaiWordSegmenter(): WordSegmenter | null {
  if (defaultSegmenter !== undefined) return defaultSegmenter;
  defaultSegmenter = null;
  if (typeof Intl === "undefined") return defaultSegmenter;
  const Segmenter = (Intl as unknown as { Segmenter?: SegmenterConstructor }).Segmenter;
  if (typeof Segmenter === "function") {
    try {
      defaultSegmenter = new Segmenter("th", { granularity: "word" });
    } catch {
      defaultSegmenter = null;
    }
  }
  return defaultSegmenter;
}

/**
 * UTF-16 offsets inside runs of Thai letters where a line may break, sorted.
 * With a segmenter they are its word boundaries (kept only where cluster-safe);
 * without one, every cluster-safe point between two Thai letters.
 */
export function thaiLineBreakOffsets(text: string, segmenter?: WordSegmenter | null): number[] {
  // Wrapping runs on every paragraph: skip the segmenter for text without Thai.
  if (!THAI_LETTER_PATTERN.test(text)) return [];
  if (segmenter === undefined) segmenter = thaiWordSegmenter();
  const between = (offset: number) => {
    const before = codePointBefore(text, offset);
    const after = text.codePointAt(offset);
    return before !== undefined && after !== undefined && isThaiLetter(before) && isThaiLetter(after);
  };
  const offsets: number[] = [];
  if (segmenter) {
    for (const segment of segmenter.segment(text)) {
      const offset = segment.index;
      if (offset > 0 && between(offset) && isThaiSplitSafe(text, offset)) offsets.push(offset);
    }
    return offsets;
  }
  for (let offset = 1; offset < text.length; offset++) {
    if (between(offset) && isThaiSplitSafe(text, offset)) offsets.push(offset);
  }
  return offsets;
}
