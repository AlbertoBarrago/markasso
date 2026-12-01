import { describe, expect, it } from 'vitest';
import {
  arrowPath,
  type HintInput,
  hintsVisible,
  placeHints,
  type Rect,
} from '../src/ui/empty_canvas_layout';

const viewport = { width: 1280, height: 800 };
/** The centre block as laid out at 1280x800. */
const center: Rect = { x: 460, y: 250, width: 360, height: 300 };
const label = { width: 220, height: 20 };
const menu: Rect = { x: 16, y: 16, width: 46, height: 46 };
const live: Rect = { x: 1218, y: 16, width: 46, height: 46 };
const pillWidth = 540;

/** The tool pill at each of the six docks (toolbar_docking.ts). */
const docks: Record<string, Rect> = {
  'bottom-center': { x: 370, y: 738, width: pillWidth, height: 46 },
  'bottom-left': { x: 16, y: 738, width: pillWidth, height: 46 },
  'bottom-right': { x: 724, y: 738, width: pillWidth, height: 46 },
  'top-center': { x: 370, y: 16, width: pillWidth, height: 46 },
  'top-left': { x: 78, y: 16, width: pillWidth, height: 46 },
  'top-right': { x: 662, y: 16, width: pillWidth, height: 46 },
};

const inputs = (toolbar: Rect | null): HintInput[] => [
  { id: 'menu', target: menu, label },
  { id: 'toolbar', target: toolbar, label },
  { id: 'live', target: live, label },
];

/** The arrow tip: the end point of the shaft (first `C` segment). */
function tip(path: string): { x: number; y: number } {
  const shaft = path.split(' M ')[0]!;
  const nums = shaft.match(/-?\d+(\.\d+)?/g)!.map(Number);
  return { x: nums.at(-2)!, y: nums.at(-1)! };
}

const within = (p: { x: number; y: number }, r: Rect, pad: number) =>
  p.x >= r.x - pad &&
  p.x <= r.x + r.width + pad &&
  p.y >= r.y - pad &&
  p.y <= r.y + r.height + pad;

describe('placeHints', () => {
  it('points every arrow at its control with the toolbar at the bottom', () => {
    const placed = placeHints(
      inputs(docks['bottom-center']!),
      center,
      viewport,
    );
    expect(placed.map((p) => p.id)).toEqual(['menu', 'toolbar', 'live']);
    const targets = { menu, live, toolbar: docks['bottom-center']! };
    for (const hint of placed)
      expect(within(tip(hint.path), targets[hint.id], 16)).toBe(true);
  });

  it.each(
    Object.entries(docks),
  )('keeps the toolbar hint on its control and off the centre at %s', (_, pill) => {
    const placed = placeHints(inputs(pill), center, viewport);
    const toolbar = placed.find((p) => p.id === 'toolbar');
    if (toolbar) expect(within(tip(toolbar.path), pill, 16)).toBe(true);
    for (const hint of placed) {
      const box = { ...hint.label, ...label };
      const overlaps =
        box.x < center.x + center.width &&
        box.x + box.width > center.x &&
        box.y < center.y + center.height &&
        box.y + box.height > center.y;
      expect(overlaps).toBe(false);
    }
  });

  it('never lets two labels overlap', () => {
    for (const pill of Object.values(docks)) {
      const boxes = placeHints(inputs(pill), center, viewport).map((p) => ({
        ...p.label,
        ...label,
      }));
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1))
          expect(
            a.x < b.x + b.width &&
              a.x + a.width > b.x &&
              a.y < b.y + b.height &&
              a.y + a.height > b.y,
          ).toBe(false);
    }
  });

  it.each([
    'top-center',
    'bottom-center',
  ])('places all three hints with the toolbar at %s', (dock) => {
    const placed = placeHints(inputs(docks[dock]!), center, viewport);
    expect(placed.map((p) => p.id).sort()).toEqual(['live', 'menu', 'toolbar']);
  });

  it('leaves out a hint whose control is not shown', () => {
    const placed = placeHints(
      [
        { id: 'menu', target: menu, label },
        { id: 'toolbar', target: null, label },
        { id: 'live', target: { ...live, width: 0 }, label },
      ],
      center,
      viewport,
    );
    expect(placed.map((p) => p.id)).toEqual(['menu']);
  });

  it('drops hints that would cover the centre block in a small window', () => {
    const small = { width: 600, height: 420 };
    const big: Rect = { x: 120, y: 40, width: 360, height: 340 };
    const placed = placeHints(
      inputs({ x: 30, y: 360, width: 540, height: 46 }),
      big,
      small,
    );
    expect(placed).toEqual([]);
  });
});

describe('arrowPath', () => {
  it('is the same for the same seed, and differs for another seed', () => {
    const a = arrowPath({ x: 10, y: 10 }, { x: 100, y: 80 }, 7);
    expect(arrowPath({ x: 10, y: 10 }, { x: 100, y: 80 }, 7)).toBe(a);
    expect(arrowPath({ x: 10, y: 10 }, { x: 100, y: 80 }, 8)).not.toBe(a);
  });
  it('reaches the tip vertically, so the head points straight at it', () => {
    const path = arrowPath({ x: 10, y: 120 }, { x: 100, y: 20 }, 7);
    // The second control point of the curve sits on the tip's vertical.
    const c2 = path.split(' M ')[0]!.split(', ')[1]!;
    expect(Number(c2.split(' ')[0])).toBe(100);
    // The two head strokes are symmetric about that vertical.
    const head = path
      .split(' M ')[1]!
      .match(/-?\d+(\.\d+)?/g)!
      .map(Number);
    expect(head[0]! + head[4]!).toBeCloseTo(200, 5);
  });
  it('ends the shaft exactly at the tip and draws a two-stroke head', () => {
    const path = arrowPath({ x: 10, y: 10 }, { x: 100, y: 80 }, 7);
    expect(tip(path)).toEqual({ x: 100, y: 80 });
    expect(path.split(' M ')[1]).toMatch(/L 100 80 L/);
  });
});

describe('hintsVisible', () => {
  const base = { elementCount: 0, activeTool: 'select', readOnly: false };
  it('shows on an empty board with the Select tool', () => {
    expect(hintsVisible(base)).toBe(true);
  });
  it('hides once something is drawn, another tool is picked, or read-only', () => {
    expect(hintsVisible({ ...base, elementCount: 1 })).toBe(false);
    expect(hintsVisible({ ...base, activeTool: 'rectangle' })).toBe(false);
    expect(hintsVisible({ ...base, readOnly: true })).toBe(false);
  });
});
