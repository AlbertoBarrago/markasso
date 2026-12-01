import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScene } from '../src/core/scene';
import type { ArrowElement, RectangleElement } from '../src/elements/element';
import { History } from '../src/engine/history';
import { zoomToSelection } from '../src/ui/zoom_actions';

const base = {
  strokeColor: '#000',
  fillColor: 'transparent',
  strokeWidth: 2,
  opacity: 1,
  roughness: 0,
};

function rect(id: string, x: number, y: number): RectangleElement {
  return { ...base, id, type: 'rectangle', x, y, width: 100, height: 100 };
}

afterEach(() => vi.unstubAllGlobals());

describe('zoomToSelection', () => {
  it('fits a bound connector where it is drawn, not where it was stored', () => {
    vi.stubGlobal('window', {
      innerWidth: 1000,
      innerHeight: 800,
      matchMedia: () => ({ matches: false }),
    });
    // The arrow's stored points are at the origin, but it is bound to two
    // shapes that moved far to the right: it is drawn between them.
    const arrow: ArrowElement = {
      ...base,
      id: 'a',
      type: 'arrow',
      x: 0,
      y: 0,
      x2: 50,
      y2: 0,
      startElementId: 's',
      endElementId: 'e',
    };
    const history = new History({
      ...createScene(),
      elements: [rect('s', 5000, 0), rect('e', 5600, 0), arrow],
      selectedIds: new Set(['a']),
    });
    zoomToSelection(history);
    const { offsetX, zoom } = history.present.viewport;
    // The centre of the window shows the middle of the drawn arrow, between
    // the two shapes (x ~ 5350), not the stored points near 0.
    const centreWorldX = (500 - offsetX) / zoom;
    expect(centreWorldX).toBeGreaterThan(5100);
    expect(centreWorldX).toBeLessThan(5600);
  });

  it('does nothing without a selection', () => {
    vi.stubGlobal('window', {
      innerWidth: 1000,
      innerHeight: 800,
      matchMedia: () => ({ matches: false }),
    });
    const history = new History({
      ...createScene(),
      elements: [rect('s', 5000, 0)],
      selectedIds: new Set(),
    });
    const before = history.present.viewport;
    zoomToSelection(history);
    expect(history.present.viewport).toEqual(before);
  });
});
