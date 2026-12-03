import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScene } from '../src/core/scene';
import type {
  ArrowElement,
  Element,
  EllipseElement,
  RectangleElement,
} from '../src/elements/element';
import { History } from '../src/engine/history';
import { SelectTool } from '../src/tools/select_tool';
import {
  elementSnapPoints,
  isSnapGeometry,
  referenceSnapPoints,
  selectionSnapPoints,
  snapMove,
} from '../src/tools/snapping';
import type { ToolContext } from '../src/tools/tool';

function rect(
  id: string,
  x: number,
  y: number,
  extra: Partial<RectangleElement> = {},
): RectangleElement {
  return {
    id,
    type: 'rectangle',
    x,
    y,
    width: 100,
    height: 60,
    strokeColor: '#000',
    fillColor: 'transparent',
    strokeWidth: 2,
    opacity: 1,
    roughness: 0,
    ...extra,
  };
}

function ellipse(id: string, x: number, y: number): EllipseElement {
  return { ...rect(id, x, y), type: 'ellipse' } as EllipseElement;
}

function arrow(extra: Partial<ArrowElement> = {}): ArrowElement {
  return {
    id: 'arrow',
    type: 'arrow',
    x: 0,
    y: 0,
    x2: 100,
    y2: 0,
    strokeColor: '#000',
    fillColor: 'transparent',
    strokeWidth: 2,
    opacity: 1,
    roughness: 0,
    ...extra,
  };
}

const VIEW = { x: -1000, y: -1000, w: 3000, h: 3000 };

describe('snap points', () => {
  it('uses corners and center of a box', () => {
    expect(elementSnapPoints(rect('a', 0, 0))).toEqual([
      [0, 0],
      [100, 0],
      [0, 60],
      [100, 60],
      [50, 30],
    ]);
  });

  it('uses side midpoints for an ellipse, whose corners are empty', () => {
    expect(elementSnapPoints(ellipse('e', 0, 0))).toEqual([
      [0, 30],
      [50, 0],
      [100, 30],
      [50, 60],
      [50, 30],
    ]);
  });

  it('rotates the corners with the element', () => {
    const [topLeft] = elementSnapPoints(
      rect('a', 0, 0, { width: 100, height: 100, rotation: Math.PI / 2 }),
    );
    // A quarter turn about (50, 50) takes the top-left corner to the top-right.
    expect(topLeft![0]).toBeCloseTo(100);
    expect(topLeft![1]).toBeCloseTo(0);
  });

  it('snaps several elements as the box around them', () => {
    expect(selectionSnapPoints([rect('a', 0, 0), rect('b', 200, 100)])).toEqual(
      [
        [0, 0],
        [300, 0],
        [0, 160],
        [300, 160],
        [150, 80],
      ],
    );
  });

  it('leaves out connectors that follow shapes or re-route', () => {
    expect(isSnapGeometry(arrow())).toBe(true);
    expect(isSnapGeometry(arrow({ startElementId: 'a' }))).toBe(false);
    expect(isSnapGeometry(arrow({ endElementId: 'a' }))).toBe(false);
    expect(isSnapGeometry(arrow({ routing: 'elbow' }))).toBe(false);
    expect(isSnapGeometry(rect('h', 0, 0, { visible: false }))).toBe(false);
    expect(selectionSnapPoints([arrow({ startElementId: 'a' })])).toEqual([]);
  });

  it('references what is on screen and not moving, groups as one box', () => {
    const elements: Element[] = [
      rect('moving', 0, 0),
      rect('far', 5000, 5000),
      rect('g1', 0, 200, { groupId: 'g' }),
      rect('g2', 200, 300, { groupId: 'g' }),
    ];
    const points = referenceSnapPoints(elements, new Set(['moving']), VIEW);
    expect(points).toEqual([
      [0, 200],
      [300, 200],
      [0, 360],
      [300, 360],
      [150, 280],
    ]);
  });
});

describe('reference visibility', () => {
  it('keeps a group whose box crosses the view only if a member shows', () => {
    const view = { x: 0, y: 0, w: 800, h: 600 };
    const hidden = [
      rect('above', 100, -300, { groupId: 'g' }),
      rect('below', 100, 900, { groupId: 'g' }),
    ];
    expect(referenceSnapPoints(hidden, new Set(), view)).toEqual([]);
    const shown = [hidden[0]!, rect('inside', 100, 100, { groupId: 'g' })];
    expect(referenceSnapPoints(shown, new Set(), view)).toHaveLength(5);
  });

  it('counts a rotated element that reaches into the view', () => {
    const view = { x: 0, y: 0, w: 800, h: 600 };
    // A tall thin box just left of the view, turned a quarter: it lies
    // across the view's left edge.
    const turned = rect('t', -60, 100, {
      width: 20,
      height: 200,
      rotation: Math.PI / 2,
    });
    expect(referenceSnapPoints([turned], new Set(), view)).toHaveLength(5);
  });
});

describe('snapMove', () => {
  const selection = elementSnapPoints(rect('a', 0, 0));
  const references = elementSnapPoints(rect('b', 300, 200));

  it('snaps each axis to the nearest reference within the distance', () => {
    const { offset } = snapMove(selection, references, { x: 297, y: 50 }, 8);
    expect(offset).toEqual({ x: 3, y: 0 });
  });

  it('does not snap beyond the distance', () => {
    const { offset, lines } = snapMove(
      selection,
      references,
      { x: 290, y: 50 },
      8,
    );
    expect(offset).toEqual({ x: 0, y: 0 });
    expect(lines).toEqual([]);
  });

  it('draws lines from the snapped position', () => {
    const { lines } = snapMove(selection, references, { x: 297, y: 50 }, 8);
    // a's left side (x = 300 once snapped) on b's left side.
    const line = lines.find((l) => l.axis === 'x' && l.points[0]![0] === 300);
    expect(line?.points).toEqual([
      [300, 50],
      [300, 110],
      [300, 200],
      [300, 260],
    ]);
  });
});

/** The fields of a MouseEvent the tools read. */
function me(
  x: number,
  y: number,
  mods: {
    shiftKey?: boolean;
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
  } = {},
): MouseEvent {
  return {
    clientX: x,
    clientY: y,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    ...mods,
    preventDefault: () => {},
  } as unknown as MouseEvent;
}

function setup(elements: Element[], selected: string[], zoom = 1) {
  const scene = createScene();
  const history = new History({
    ...scene,
    viewport: { ...scene.viewport, zoom },
    elements,
    selectedIds: new Set(selected),
  });
  const ctx: ToolContext = {
    history,
    canvas: {
      getBoundingClientRect: () =>
        ({ left: 0, top: 0, width: 800, height: 600 }) as DOMRect,
    } as HTMLCanvasElement,
    onPreviewUpdate: () => {},
  };
  return { history, ctx, tool: new SelectTool() };
}

const at = (history: History, id: string) => {
  const el = history.present.elements.find((e) => e.id === id)!;
  return { x: el.x, y: el.y };
};

beforeEach(() => {
  vi.stubGlobal('window', {
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false }),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('SelectTool move with snap to objects', () => {
  const board = () => [rect('a', 0, 0), rect('b', 300, 200)];

  /** Grabs `a` at (50, 30) and moves the pointer by (dx, dy). */
  function drag(
    tool: SelectTool,
    ctx: ToolContext,
    moves: Array<[number, number, Parameters<typeof me>[2]?]>,
  ) {
    tool.onMouseDown(me(50, 30), 50, 30, ctx);
    for (const [dx, dy, mods] of moves)
      tool.onMouseMove(me(50 + dx, 30 + dy, mods), 50 + dx, 30 + dy, ctx);
  }

  it('snaps an edge onto another element', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [[297, 50]]);
    expect(at(history, 'a')).toEqual({ x: 300, y: 50 });
    expect(tool.snapLines.length).toBeGreaterThan(0);
    tool.onMouseUp(me(347, 80), 347, 80, ctx);
    expect(at(history, 'a')).toEqual({ x: 300, y: 50 });
    expect(tool.snapLines).toEqual([]);
  });

  it('follows the pointer again once out of reach, without drift', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [
      [297, 50],
      [298, 50],
      [200, 50],
      [123, 45],
    ]);
    expect(at(history, 'a')).toEqual({ x: 123, y: 45 });
  });

  it('is inverted by Ctrl or Cmd held during the drag', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [[297, 50, { ctrlKey: true }]]);
    expect(at(history, 'a')).toEqual({ x: 297, y: 50 });
    tool.onMouseMove(me(347, 80, { metaKey: true }), 347, 80, ctx);
    expect(at(history, 'a')).toEqual({ x: 297, y: 50 });
  });

  it('follows the preference, Ctrl or Cmd turning it on when off', () => {
    const { history, ctx, tool } = setup(board(), []);
    tool.snapToObjects = () => false;
    drag(tool, ctx, [[297, 50]]);
    expect(at(history, 'a')).toEqual({ x: 297, y: 50 });
    tool.onMouseMove(me(347, 80, { ctrlKey: true }), 347, 80, ctx);
    expect(at(history, 'a')).toEqual({ x: 300, y: 50 });
  });

  it('scales the snap distance with the zoom', () => {
    // 5 world units: within 8 px at zoom 1, beyond them at zoom 2.
    const near = setup(board(), [], 1);
    drag(near.tool, near.ctx, [[295, 50]]);
    expect(at(near.history, 'a').x).toBe(300);
    const zoomed = setup(board(), [], 2);
    drag(zoomed.tool, zoomed.ctx, [[295, 50]]);
    expect(at(zoomed.history, 'a').x).toBe(295);
  });

  it('undoes the whole drag in one step', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [
      [100, 0],
      [297, 50],
    ]);
    tool.onMouseUp(me(347, 80), 347, 80, ctx);
    history.undo();
    expect(at(history, 'a')).toEqual({ x: 0, y: 0 });
  });

  it('puts everything back on cancel (Escape), and the next drag starts afresh', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [[297, 50]]);
    tool.onCancel(ctx);
    expect(at(history, 'a')).toEqual({ x: 0, y: 0 });
    expect(tool.snapLines).toEqual([]);
    drag(tool, ctx, [[10, 10]]);
    expect(at(history, 'a')).toEqual({ x: 10, y: 10 });
  });

  it('moves the clones of a Shift drag, which snap too', () => {
    const { history, ctx, tool } = setup(board(), []);
    tool.onMouseDown(me(50, 30, { shiftKey: true }), 50, 30, ctx);
    tool.onMouseMove(me(347, 80), 347, 80, ctx);
    tool.onMouseUp(me(347, 80), 347, 80, ctx);
    expect(at(history, 'a')).toEqual({ x: 0, y: 0 });
    const clone = history.present.elements.find(
      (el) => !['a', 'b'].includes(el.id),
    )!;
    expect({ x: clone.x, y: clone.y }).toEqual({ x: 300, y: 50 });
  });

  it('moves the clones of an Alt drag in one undo step, which snap too', () => {
    const { history, ctx, tool } = setup(board(), []);
    tool.onMouseDown(me(50, 30, { altKey: true }), 50, 30, ctx);
    tool.onMouseMove(me(347, 80, { altKey: true }), 347, 80, ctx);
    tool.onMouseUp(me(347, 80, { altKey: true }), 347, 80, ctx);
    expect(at(history, 'a')).toEqual({ x: 0, y: 0 });
    const clone = history.present.elements.find(
      (el) => !['a', 'b'].includes(el.id),
    )!;
    expect({ x: clone.x, y: clone.y }).toEqual({ x: 300, y: 50 });
    expect([...history.present.selectedIds]).toEqual([clone.id]);
    history.undo();
    expect(history.present.elements.map((el) => el.id)).toEqual(['a', 'b']);
  });

  it.each([
    'altKey',
    'shiftKey',
  ] as const)('moves no original when a peer deletes the %s clone source', (mod) => {
    const { history, ctx, tool } = setup(board(), ['a', 'b']);
    tool.onMouseDown(me(50, 30, { [mod]: true }), 50, 30, ctx);
    history.applyRemote({ type: 'DELETE_ELEMENTS', ids: ['a'] });
    tool.onMouseMove(me(150, 80), 150, 80, ctx);
    tool.onMouseUp(me(150, 80), 150, 80, ctx);
    expect(history.present.elements.map((el) => el.id)).toEqual(['b']);
    expect(at(history, 'b')).toEqual({ x: 300, y: 200 });
  });

  it('snaps to where a peer moved an element during the drag', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [[100, 50]]);
    history.applyRemote({ type: 'MOVE_ELEMENTS', ids: ['b'], dx: -100, dy: 0 });
    tool.onMouseMove(me(247, 80), 247, 80, ctx);
    expect(at(history, 'a')).toEqual({ x: 200, y: 50 });
  });

  it('stops when a live room replays its log under the drag', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [[10, 0]]);
    history.resetForLiveReplay([]);
    tool.onMouseMove(me(100, 100), 100, 100, ctx);
    expect(history.present.elements).toEqual([]);
    expect(tool.snapLines).toEqual([]);
  });

  it('drops where the release says, Ctrl or Cmd included', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [[297, 50]]);
    expect(at(history, 'a').x).toBe(300);
    tool.onMouseUp(me(347, 80, { ctrlKey: true }), 347, 80, ctx);
    expect(at(history, 'a')).toEqual({ x: 297, y: 50 });
  });

  it('records no undo step when the drag ends where it began', () => {
    const { history, ctx, tool } = setup(board(), []);
    drag(tool, ctx, [
      [120, 40],
      [0, 0],
    ]);
    tool.onMouseUp(me(50, 30), 50, 30, ctx);
    expect(at(history, 'a')).toEqual({ x: 0, y: 0 });
    expect(history.canUndo()).toBe(false);
  });

  it('drops a pending Shift clone when a live room replays under it', () => {
    const { history, ctx, tool } = setup(board(), []);
    tool.onMouseDown(me(50, 30, { shiftKey: true }), 50, 30, ctx);
    history.resetForLiveReplay([
      { type: 'CREATE_ELEMENTS', elements: board() },
    ]);
    tool.onMouseMove(me(150, 30), 150, 30, ctx);
    tool.onMouseUp(me(150, 30), 150, 30, ctx);
    expect(history.present.elements.map((el) => el.id)).toEqual(['a', 'b']);
    expect(at(history, 'a')).toEqual({ x: 0, y: 0 });
  });

  it('does not snap a connector moved on its own', () => {
    const free = arrow({ id: 'free', x: 0, y: 500, x2: 100, y2: 500 });
    const bound = arrow({
      id: 'bound',
      startElementId: 'b',
      x: 400,
      y: 230,
      x2: 600,
      y2: 230,
    });
    const { history, ctx, tool } = setup([...board(), free, bound], ['bound']);
    tool.onMouseDown(me(440, 230), 440, 230, ctx);
    // b's bottom edge (y = 260) is 3 away from where the arrow lands: a
    // snapping arrow would jump onto it.
    tool.onMouseMove(me(440, 263), 440, 263, ctx);
    expect(tool.snapLines).toEqual([]);
    expect(
      history.present.elements.find((e) => e.id === 'bound'),
    ).toMatchObject({ y: 263, y2: 263 });
  });
});
