import type { Element } from '../elements/element';
import { getElementBounds, rotatePoint } from '../rendering/draw_selection';

/**
 * Snap to objects while moving, as in Excalidraw (`packages/excalidraw/snapping.ts`):
 * the corners and center of the moved selection snap to the corners and
 * centers of the other elements on screen when they come within
 * {@link SNAP_DISTANCE_PX}, each axis on its own.
 *
 * Pure geometry: SelectTool owns the drag, the canvas draws {@link SnapLine}s.
 */

/** Snap distance in screen pixels (Excalidraw's `SNAP_DISTANCE`). */
export const SNAP_DISTANCE_PX = 8;

/** Two coordinates closer than this count as aligned (world units). */
const ALIGNED_EPSILON = 0.01;

export type SnapPoint = readonly [number, number];

/**
 * Points sharing one coordinate after a snap: `axis: 'x'` is a vertical line
 * (same x), `axis: 'y'` a horizontal one. Drawn from the first to the last
 * point, with a marker on each.
 */
export interface SnapLine {
  readonly axis: 'x' | 'y';
  readonly points: readonly SnapPoint[];
}

export interface SnapResult {
  /** What to add to the drag offset so the selection sits snapped. */
  readonly offset: { readonly x: number; readonly y: number };
  readonly lines: readonly SnapLine[];
}

/** World-space rectangle, e.g. the visible part of the board. */
export interface SnapRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Whether an element takes part in snapping, as the thing moved or as a
 * reference. Connectors attached to a shape or routed as elbows are left
 * out: their geometry follows other elements (and re-routes) instead of
 * translating with the drag, so their corners would snap to stale places.
 */
export function isSnapGeometry(el: Element): boolean {
  if (el.visible === false) return false;
  if (el.type === 'line' || el.type === 'arrow') {
    return (
      el.routing !== 'elbow' &&
      el.startElementId === undefined &&
      el.endElementId === undefined
    );
  }
  return true;
}

const round = (n: number): number => Math.round(n * 1e6) / 1e6;

/** The four corners of an element's box, rotated with it. */
function rotatedCorners(el: Element): SnapPoint[] {
  const { x, y, w, h } = getElementBounds(el);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const angle = el.rotation ?? 0;
  return [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ].map(([px, py]) => rotatePoint(px!, py!, cx, cy, angle));
}

/**
 * Snap points of one element: the rotated corners and the center; for an
 * ellipse or a rhombus the side midpoints and the center, since their
 * corners are empty space (Excalidraw does the same for ellipse and diamond).
 */
export function elementSnapPoints(el: Element): SnapPoint[] {
  const { x, y, w, h } = getElementBounds(el);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const angle = el.rotation ?? 0;
  const corners: Array<[number, number]> =
    el.type === 'ellipse' || el.type === 'rhombus'
      ? [
          [x, cy],
          [cx, y],
          [x + w, cy],
          [cx, y + h],
        ]
      : [
          [x, y],
          [x + w, y],
          [x, y + h],
          [x + w, y + h],
        ];
  return [
    ...corners.map(([px, py]) => rotatePoint(px, py, cx, cy, angle)),
    [cx, cy] as SnapPoint,
  ].map(([px, py]) => [round(px), round(py)] as SnapPoint);
}

/** Axis-aligned box around several elements, rotation included. */
function unionBox(elements: ReadonlyArray<Element>): SnapRect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    for (const [px, py] of rotatedCorners(el)) {
      minX = Math.min(minX, px);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, px);
      maxY = Math.max(maxY, py);
    }
  }
  if (minX === Infinity) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function boxPoints({ x, y, w, h }: SnapRect): SnapPoint[] {
  return (
    [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
      [x + w / 2, y + h / 2],
    ] as const
  ).map(([px, py]) => [round(px), round(py)] as SnapPoint);
}

/**
 * Snap points of what is being moved: one element's own points, or the
 * corners and center of the box around several. Non-snapping elements
 * (see {@link isSnapGeometry}) are ignored; none left means no snapping.
 */
export function selectionSnapPoints(
  elements: ReadonlyArray<Element>,
): SnapPoint[] {
  const snappable = elements.filter(isSnapGeometry);
  if (snappable.length === 0) return [];
  if (snappable.length === 1) return elementSnapPoints(snappable[0]!);
  const box = unionBox(snappable);
  return box ? boxPoints(box) : [];
}

function intersects(a: SnapRect, b: SnapRect): boolean {
  return (
    a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h
  );
}

/**
 * Points the selection can snap to: those of every snapping element that is
 * not moving and shows on screen (as Excalidraw, only what is in `view`,
 * rotation included). A group counts as one box, as when it is selected and
 * moved as a whole, when at least one of its members shows.
 */
export function referenceSnapPoints(
  elements: ReadonlyArray<Element>,
  movingIds: ReadonlySet<string>,
  view: SnapRect,
): SnapPoint[] {
  const onScreen = (el: Element): boolean => {
    const box = unionBox([el]);
    return box !== null && intersects(box, view);
  };
  const groups = new Map<string, Element[]>();
  const points: SnapPoint[] = [];
  for (const el of elements) {
    if (movingIds.has(el.id) || !isSnapGeometry(el)) continue;
    if (el.groupId) {
      const members = groups.get(el.groupId);
      if (members) members.push(el);
      else groups.set(el.groupId, [el]);
    } else if (onScreen(el)) {
      points.push(...elementSnapPoints(el));
    }
  }
  for (const members of groups.values()) {
    if (!members.some(onScreen)) continue;
    if (members.length === 1) {
      points.push(...elementSnapPoints(members[0]!));
      continue;
    }
    const box = unionBox(members);
    if (box) points.push(...boxPoints(box));
  }
  return points;
}

/**
 * For each axis, the smallest reference minus selection difference within
 * `distance` (0 when none is close enough).
 */
function nearestOffset(
  selection: ReadonlyArray<SnapPoint>,
  references: ReadonlyArray<SnapPoint>,
  distance: number,
): { x: number | null; y: number | null } {
  let bestX: number | null = null;
  let bestY: number | null = null;
  for (const [sx, sy] of selection) {
    for (const [rx, ry] of references) {
      const dx = rx - sx;
      const dy = ry - sy;
      if (
        Math.abs(dx) <= distance &&
        (bestX === null || Math.abs(dx) < Math.abs(bestX))
      )
        bestX = dx;
      if (
        Math.abs(dy) <= distance &&
        (bestY === null || Math.abs(dy) < Math.abs(bestY))
      )
        bestY = dy;
    }
  }
  return { x: bestX, y: bestY };
}

/** Lines through every selection point that now sits on a reference. */
function alignedLines(
  selection: ReadonlyArray<SnapPoint>,
  references: ReadonlyArray<SnapPoint>,
): SnapLine[] {
  const byX = new Map<number, SnapPoint[]>();
  const byY = new Map<number, SnapPoint[]>();
  const add = (map: Map<number, SnapPoint[]>, key: number, p: SnapPoint) => {
    const list = map.get(key);
    if (!list) map.set(key, [p]);
    else if (!list.some((q) => q[0] === p[0] && q[1] === p[1])) list.push(p);
  };
  for (const s of selection) {
    for (const r of references) {
      if (Math.abs(r[0] - s[0]) <= ALIGNED_EPSILON) {
        add(byX, round(r[0]), s);
        add(byX, round(r[0]), r);
      }
      if (Math.abs(r[1] - s[1]) <= ALIGNED_EPSILON) {
        add(byY, round(r[1]), s);
        add(byY, round(r[1]), r);
      }
    }
  }
  const lines: SnapLine[] = [];
  for (const points of byX.values())
    lines.push({ axis: 'x', points: [...points].sort((a, b) => a[1] - b[1]) });
  for (const points of byY.values())
    lines.push({ axis: 'y', points: [...points].sort((a, b) => a[0] - b[0]) });
  return lines;
}

/**
 * Snaps a selection moved by `dragOffset` (pointer travel since the drag
 * began). `selection` holds its snap points before the drag. Two passes, as
 * in Excalidraw: find the offset, then collect the lines from the snapped
 * position so they never lag the elements by the snapped distance.
 */
export function snapMove(
  selection: ReadonlyArray<SnapPoint>,
  references: ReadonlyArray<SnapPoint>,
  dragOffset: { readonly x: number; readonly y: number },
  distance: number,
): SnapResult {
  if (selection.length === 0 || references.length === 0)
    return { offset: { x: 0, y: 0 }, lines: [] };
  const moved = selection.map(
    ([x, y]) => [round(x + dragOffset.x), round(y + dragOffset.y)] as SnapPoint,
  );
  const nearest = nearestOffset(moved, references, distance);
  const offset = { x: nearest.x ?? 0, y: nearest.y ?? 0 };
  const snapped = moved.map(
    ([x, y]) => [round(x + offset.x), round(y + offset.y)] as SnapPoint,
  );
  return { offset, lines: alignedLines(snapped, references) };
}
