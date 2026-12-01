import type { Element } from '../elements/element';
import { normalizeRect } from './geometry';

export interface Viewport {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly zoom: number;
}

export function createViewport(): Viewport {
  return { offsetX: 0, offsetY: 0, zoom: 1 };
}

export function screenToWorld(
  viewport: Viewport,
  screenX: number,
  screenY: number,
): [number, number] {
  return [
    (screenX - viewport.offsetX) / viewport.zoom,
    (screenY - viewport.offsetY) / viewport.zoom,
  ];
}

export function worldToScreen(
  viewport: Viewport,
  worldX: number,
  worldY: number,
): [number, number] {
  return [
    worldX * viewport.zoom + viewport.offsetX,
    worldY * viewport.zoom + viewport.offsetY,
  ];
}

export function pan(viewport: Viewport, dx: number, dy: number): Viewport {
  return {
    ...viewport,
    offsetX: viewport.offsetX + dx,
    offsetY: viewport.offsetY + dy,
  };
}

export interface FitInsets {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  maxZoom?: number;
}

/**
 * Compute a viewport that fits all elements into the usable area.
 * insets accounts for fixed toolbar islands so content is never hidden behind them.
 * Defaults: top/bottom 70px (toolbar height + buffer), left/right 20px.
 */
export function fitToElements(
  elements: ReadonlyArray<Element>,
  canvasWidth: number,
  canvasHeight: number,
  insets: FitInsets = {},
): Viewport {
  if (elements.length === 0) return createViewport();

  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;

  for (const el of elements) {
    if (
      el.type === 'rectangle' ||
      el.type === 'ellipse' ||
      el.type === 'text' ||
      el.type === 'rhombus' ||
      el.type === 'shape' ||
      el.type === 'stencil' ||
      el.type === 'image'
    ) {
      const { x, y, w, h } = normalizeRect(el);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + w);
      bottom = Math.max(bottom, y + h);
    } else if (el.type === 'line' || el.type === 'arrow') {
      left = Math.min(left, el.x, el.x2);
      top = Math.min(top, el.y, el.y2);
      right = Math.max(right, el.x, el.x2);
      bottom = Math.max(bottom, el.y, el.y2);
    } else if (el.type === 'curve') {
      // Conservative: union of both endpoints + control point
      left = Math.min(left, el.x, el.x2, el.cx);
      top = Math.min(top, el.y, el.y2, el.cy);
      right = Math.max(right, el.x, el.x2, el.cx);
      bottom = Math.max(bottom, el.y, el.y2, el.cy);
    } else if (el.type === 'polygon') {
      for (const [px, py] of el.points) {
        left = Math.min(left, px);
        top = Math.min(top, py);
        right = Math.max(right, px);
        bottom = Math.max(bottom, py);
      }
    } else if (el.type === 'freehand') {
      for (const [px, py] of el.points) {
        left = Math.min(left, px);
        top = Math.min(top, py);
        right = Math.max(right, px);
        bottom = Math.max(bottom, py);
      }
    }
  }

  return fitToBox(
    { x: left, y: top, w: right - left, h: bottom - top },
    canvasWidth,
    canvasHeight,
    insets,
  );
}

/** The smallest box holding every box in `boxes` (at least one). */
export function unionBounds(
  boxes: ReadonlyArray<{ x: number; y: number; w: number; h: number }>,
): { x: number; y: number; w: number; h: number } {
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.w));
  const bottom = Math.max(...boxes.map((b) => b.y + b.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/**
 * Compute a viewport that fits the world-space `box` into the usable area,
 * with the same insets and zoom bounds as fitToElements.
 */
export function fitToBox(
  box: { x: number; y: number; w: number; h: number },
  canvasWidth: number,
  canvasHeight: number,
  insets: FitInsets = {},
): Viewport {
  const iTop = insets.top ?? 70;
  const iBottom = insets.bottom ?? 70;
  const iLeft = insets.left ?? 20;
  const iRight = insets.right ?? 20;
  const left = box.x;
  const top = box.y;
  const bbW = Math.max(box.w, 1);
  const bbH = Math.max(box.h, 1);
  const availW = canvasWidth - iLeft - iRight;
  const availH = canvasHeight - iTop - iBottom;
  const newZoom = Math.min(
    Math.max(Math.min(availW / bbW, availH / bbH), 0.05),
    insets.maxZoom ?? 30,
  );
  // Center of the usable area (below top toolbar, above bottom toolbar)
  const centerX = iLeft + availW / 2;
  const centerY = iTop + availH / 2;
  const offsetX = centerX - (left + bbW / 2) * newZoom;
  const offsetY = centerY - (top + bbH / 2) * newZoom;
  return { zoom: newZoom, offsetX, offsetY };
}

export function zoom(
  viewport: Viewport,
  factor: number,
  originX: number,
  originY: number,
): Viewport {
  const newZoom = Math.min(Math.max(viewport.zoom * factor, 0.05), 30);
  const actualFactor = newZoom / viewport.zoom;
  return {
    zoom: newZoom,
    offsetX: originX - (originX - viewport.offsetX) * actualFactor,
    offsetY: originY - (originY - viewport.offsetY) * actualFactor,
  };
}

/**
 * Back to 100%, keeping the world point under (originX, originY) where it is
 * on screen. Computed directly rather than through zoom() so the result is
 * exactly 1, not 1 within floating point error.
 */
export function resetZoom(
  viewport: Viewport,
  originX: number,
  originY: number,
): Viewport {
  const scale = 1 / viewport.zoom;
  return {
    zoom: 1,
    offsetX: originX - (originX - viewport.offsetX) * scale,
    offsetY: originY - (originY - viewport.offsetY) * scale,
  };
}
