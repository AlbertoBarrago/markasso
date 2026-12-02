import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScene } from '../src/core/scene';
import type { RectangleElement } from '../src/elements/element';
import { History } from '../src/engine/history';
import { initCanvasView } from '../src/ui/canvas_view';

vi.mock('../src/i18n', () => ({ t: (key: string) => key }));

/** Minimal DOM surface for the real canvas handlers. */
class TestNode extends EventTarget {
  style: Record<string, string> = {};
  clientWidth = 800;
  clientHeight = 600;
  getBoundingClientRect() {
    return { left: 0, top: 0 };
  }
  getContext() {
    return {};
  }
  setAttribute() {}
  appendChild() {}
  focus() {}
  remove() {}
}

function mouse(
  target: EventTarget,
  type: string,
  x: number,
  y: number,
  mods: { button?: number; altKey?: boolean } = {},
) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, {
    button: 0,
    clientX: x,
    clientY: y,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    ...mods,
  });
  target.dispatchEvent(event);
}

function setup() {
  const document = Object.assign(new TestNode(), {
    body: new TestNode(),
    documentElement: { getAttribute: () => 'dark' },
    createElement: () => new TestNode(),
  });
  const window = Object.assign(new EventTarget(), {
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false }),
  });
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', window);
  vi.stubGlobal('requestAnimationFrame', vi.fn());
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
    },
  );
  const rect: RectangleElement = {
    id: 'rect',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 100,
    height: 100,
    strokeColor: '#fff',
    fillColor: '#123456',
    strokeWidth: 1,
    opacity: 1,
    roughness: 0,
  };
  const history = new History({ ...createScene(), elements: [rect] });
  const canvas = new TestNode();
  initCanvasView(canvas as unknown as HTMLCanvasElement, history);
  return { history, canvas, window, rect };
}

afterEach(() => vi.unstubAllGlobals());

describe('canvas Alt+drag', () => {
  it('reaches the select tool and clones instead of panning', () => {
    const { history, canvas, window, rect } = setup();
    const viewport = history.present.viewport;
    mouse(canvas, 'mousedown', 150, 150, { altKey: true });
    mouse(canvas, 'mousemove', 250, 170, { altKey: true });
    mouse(window, 'mouseup', 250, 170, { altKey: true });
    expect(history.present.viewport).toEqual(viewport);
    const [original, clone] = history.present.elements;
    expect(original).toEqual(rect);
    expect(clone).toMatchObject({ type: 'rectangle', x: 200, y: 120 });
    expect(clone?.id).not.toBe(rect.id);
  });

  it('still pans with the middle button', () => {
    const { history, canvas, window, rect } = setup();
    const { offsetX, offsetY } = history.present.viewport;
    mouse(canvas, 'mousedown', 150, 150, { button: 1 });
    mouse(canvas, 'mousemove', 190, 130, { button: 1 });
    mouse(window, 'mouseup', 190, 130, { button: 1 });
    expect(history.present.elements).toEqual([rect]);
    expect(history.present.viewport).toMatchObject({
      offsetX: offsetX + 40,
      offsetY: offsetY - 20,
    });
  });
});
