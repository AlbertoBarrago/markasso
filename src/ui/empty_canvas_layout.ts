/**
 * Geometry of the empty-canvas hints: where each label goes and the
 * hand-drawn arrow from it to the control it explains (the menu, the tool
 * pill, the live button). Pure: the DOM module measures the controls and
 * the labels, this module only places them, so every toolbar dock and
 * window size can be tested without a browser.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type HintTarget = 'menu' | 'toolbar' | 'live';

export interface HintInput {
  id: HintTarget;
  /** The control on screen; null (or empty) when it is not shown. */
  target: Rect | null;
  /** The label's measured size. */
  label: { width: number; height: number };
}

export interface PlacedHint {
  id: HintTarget;
  /** Top-left corner of the label. */
  label: { x: number; y: number };
  /** SVG path data: the curved shaft, then the two strokes of the head. */
  path: string;
}

/** Gap between the arrow tip and the control. */
const TIP_GAP = 10;
/** How far from the control the label sits. */
const REACH = 72;
/** Room kept free around the centre block and the window edges. */
const MARGIN = 8;
const HEAD = 9;
/** How much further a toolbar label steps when its first row is taken. */
const STEP = 48;

/**
 * A small deterministic generator (mulberry32): the same seed gives the same
 * wobble on every load, so the arrows look hand-drawn but never jump.
 */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEEDS: Record<HintTarget, number> = { menu: 11, toolbar: 23, live: 37 };

const round = (n: number): number => Math.round(n * 10) / 10;

/**
 * A curved arrow from `from` to `to`, bowing to one side, with a small
 * seeded wobble on the control points and an open head at `to`.
 */
export function arrowPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  seed: number,
  bend = 1,
): string {
  const rand = random(seed);
  const jitter = (): number => (rand() - 0.5) * 6;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Perpendicular offset: a gentle curve instead of a ruler line.
  const nx = -dy * 0.35 * bend;
  const ny = dx * 0.35 * bend;
  const c1 = {
    x: from.x + dx * 0.25 + nx + jitter(),
    y: from.y + dy * 0.25 + ny + jitter(),
  };
  const c2 = {
    x: from.x + dx * 0.75 + nx * 0.6 + jitter(),
    y: from.y + dy * 0.75 + ny * 0.6 + jitter(),
  };
  // The head follows the tangent at the tip (from the second control point).
  const angle = Math.atan2(to.y - c2.y, to.x - c2.x);
  const spread = Math.PI / 6;
  const h1 = {
    x: to.x - HEAD * Math.cos(angle - spread),
    y: to.y - HEAD * Math.sin(angle - spread),
  };
  const h2 = {
    x: to.x - HEAD * Math.cos(angle + spread),
    y: to.y - HEAD * Math.sin(angle + spread),
  };
  const p = (q: { x: number; y: number }): string =>
    `${round(q.x)} ${round(q.y)}`;
  return (
    `M ${p(from)} C ${p(c1)}, ${p(c2)}, ${p(to)} ` +
    `M ${p(h1)} L ${p(to)} L ${p(h2)}`
  );
}

function intersects(a: Rect, b: Rect, pad = 0): boolean {
  return (
    a.x < b.x + b.width + pad &&
    a.x + a.width + pad > b.x &&
    a.y < b.y + b.height + pad &&
    a.y + a.height + pad > b.y
  );
}

function inside(a: Rect, viewport: { width: number; height: number }): boolean {
  return (
    a.x >= MARGIN &&
    a.y >= MARGIN &&
    a.x + a.width <= viewport.width - MARGIN &&
    a.y + a.height <= viewport.height - MARGIN
  );
}

/** The box an arrow covers, from its two ends (the curve stays close). */
function spanBox(
  from: { x: number; y: number },
  to: { x: number; y: number },
): Rect {
  const x = Math.min(from.x, to.x);
  const y = Math.min(from.y, to.y);
  return {
    x,
    y,
    width: Math.abs(to.x - from.x),
    height: Math.abs(to.y - from.y),
  };
}

/**
 * Label and arrow for one control, or null when it does not fit: the control
 * is hidden, or the hint would leave the window or cover the centre block.
 *
 * The label sits on the side of the control that faces the middle of the
 * window vertically: below a control in the upper half, above one in the
 * lower half. Corner controls get the label towards the middle; the toolbar,
 * being wide, gets it beside its first tools, on the left when it fits. A
 * toolbar docked in the same band as the corner controls would put its label
 * on the row of theirs: it then steps one row further from the edge.
 */
function placeOne(
  hint: HintInput,
  center: Rect,
  viewport: { width: number; height: number },
  taken: readonly Rect[],
): PlacedHint | null {
  const t = hint.target;
  if (!t || t.width <= 0 || t.height <= 0) return null;
  const { width: lw, height: lh } = hint.label;
  const below = t.y + t.height / 2 < viewport.height / 2;
  const leftSide = t.x + t.width / 2 < viewport.width / 2;
  const aimX =
    hint.id === 'toolbar'
      ? t.x + Math.min(t.width * 0.3, 180)
      : t.x + t.width / 2;
  const tip = {
    x: aimX,
    y: below ? t.y + t.height + TIP_GAP : t.y - TIP_GAP,
  };
  const sides: readonly ('left' | 'right')[] =
    hint.id === 'toolbar' ? ['left', 'right'] : leftSide ? ['right'] : ['left'];
  const reaches = hint.id === 'toolbar' ? [REACH, REACH + STEP] : [REACH];
  const candidates = reaches.flatMap((reach) =>
    sides.map((side) => ({ reach, side })),
  );
  for (const { reach, side } of candidates) {
    const labelY = below ? t.y + t.height + reach : t.y - reach - lh;
    const labelX = side === 'right' ? aimX + 28 : aimX - 28 - lw;
    const label: Rect = { x: labelX, y: labelY, width: lw, height: lh };
    // The shaft leaves from the label's edge facing the control, near its
    // inner end, so it never runs through the text.
    const start = {
      x: side === 'right' ? labelX + 10 : labelX + lw - 10,
      y: below ? labelY - 6 : labelY + lh + 6,
    };
    if (!inside(label, viewport)) continue;
    if (intersects(label, center, MARGIN)) continue;
    if (intersects(spanBox(start, tip), center, MARGIN)) continue;
    // Two labels never overlap.
    if (taken.some((r) => intersects(r, label, MARGIN))) continue;
    // Bend so the curve swings out and then into the control, like a quick
    // pen stroke. Corner controls mirror with their side and band; the
    // toolbar's arrow keeps the same swing at the top as at the bottom, so
    // it always heads off sideways before turning into the tools.
    const bend =
      hint.id === 'toolbar'
        ? side === 'left'
          ? 1
          : -1
        : (side === 'right' ? 1 : -1) * (below ? 1 : -1);
    return {
      id: hint.id,
      label: { x: round(labelX), y: round(labelY) },
      path: arrowPath(start, tip, SEEDS[hint.id], bend),
    };
  }
  return null;
}

/** Places every hint that fits; the others are left out. */
export function placeHints(
  hints: readonly HintInput[],
  center: Rect,
  viewport: { width: number; height: number },
): PlacedHint[] {
  const placed: PlacedHint[] = [];
  const taken: Rect[] = [];
  for (const hint of hints) {
    const one = placeOne(hint, center, viewport, taken);
    if (!one) continue;
    taken.push({ ...one.label, ...hint.label });
    placed.push(one);
  }
  return placed;
}

/** Whether the hints belong on screen for this board and tool. */
export function hintsVisible(state: {
  elementCount: number;
  activeTool: string;
  readOnly: boolean;
}): boolean {
  return (
    !state.readOnly && state.elementCount === 0 && state.activeTool === 'select'
  );
}
