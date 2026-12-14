import type { MenuHighlightAnimation } from '../ui/menu-highlight-motion';
import { DrawExpression as E } from './draw-expression';
import { DrawOp, type DisplayList, type ListCall } from './display-list';
import { SELECTION_MARKER } from '../ui/theme/wayfinding';

/**
 * A menu's selection box: a rounded rectangle over the selected row, which is
 * already drawn in the pixels beneath. Its fill max-blends with them, so the
 * row's content shows through; an animation slides it in from the previous
 * row. Menu policy and easing live in TypeScript; the bridge carries only
 * generic calls/expressions.
 */
export function menuHighlightList(width: number, height: number, background: number, border: number, radius: number, animation?: MenuHighlightAnimation, marker = 0): DisplayList {
  const coordinate = (delta: number) => {
    if (!animation || !delta) return 0;
    const progress = E.progress(animation.durationMs).ease();
    return progress.lerp(E.i32(delta).toFloat(), E.f32(0)).toInt();
  };
  const q = (n: number) => Math.min(15, (n + 8) >> 4);
  const x = coordinate(animation?.dx ?? 0), y = coordinate(animation?.dy ?? 0);
  const calls: ListCall[] = [
    { op: DrawOp.ROUNDED_RECT, x, y, width, height, radius, background: q(background), border: q(border) },
  ];
  if (marker) calls.push(...selectionMarkerCalls(x, y, height, q(marker)));
  return { resources: [], timeline: animation, calls };
}

/**
 * The selection's arrow (SELECTION_MARKER) at the left of a box whose top-left
 * is (x, y), moving with it: LINE calls tracing "›", vertically centred.
 * `level` is a lens level (0..15).
 */
export function selectionMarkerCalls(x: number | E<'i32'>, y: number | E<'i32'>, height: number, level: number): ListCall[] {
  const offset = (value: number | E<'i32'>, by: number) => typeof value === 'number' ? value + by : value.add(E.i32(by));
  const arrowHeight = Math.max(0, Math.min(SELECTION_MARKER.height, height - 2 * SELECTION_MARKER.inset));
  const top = Math.round((height - arrowHeight) / 2);
  const calls: ListCall[] = [];
  for (let stroke = 0; stroke < SELECTION_MARKER.strokes; stroke++) {
    const back = SELECTION_MARKER.inset + stroke;
    const tip = back + SELECTION_MARKER.depth;
    const mid = top + Math.round(arrowHeight / 2);
    calls.push(
      { op: DrawOp.LINE, x0: offset(x, back), y0: offset(y, top), x1: offset(x, tip), y1: offset(y, mid), color: level },
      { op: DrawOp.LINE, x0: offset(x, tip), y0: offset(y, mid), x1: offset(x, back), y1: offset(y, top + arrowHeight), color: level },
    );
  }
  return calls;
}
