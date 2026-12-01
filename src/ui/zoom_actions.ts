import { getSelectedElements } from '../core/scene';
import { fitToElements, resetZoom } from '../core/viewport';
import type { Element } from '../elements/element';
import type { History } from '../engine/history';

/**
 * Zoom actions, shared by the zoom menu, Ctrl+Plus/Minus, Shift+0/1/2, F,
 * the main menu and the command palette so they all behave the same. Kept free of DOM work at load, since the menu and the
 * palette import it.
 */

export function zoomIn(history: History): void {
  zoomByFactor(history, 1.2);
}

export function zoomOut(history: History): void {
  zoomByFactor(history, 1 / 1.2);
}

/** Back to 100%, keeping what is at the center of the window in place. */
export function zoomReset(history: History): void {
  history.dispatch({
    type: 'SET_VIEWPORT',
    ...resetZoom(
      history.present.viewport,
      window.innerWidth / 2,
      window.innerHeight / 2,
    ),
  });
}

/** Fits every element in the window (Shift+1, F). */
export function zoomToFit(history: History): void {
  fitView(history, history.present.elements);
}

/** Fits the selected elements in the window (Shift+2); no-op without one. */
export function zoomToSelection(history: History): void {
  const selected = getSelectedElements(history.present);
  if (selected.length > 0) fitView(history, selected);
}

/** Whether Zoom to selection has something to fit. */
export function canZoomToSelection(history: History): boolean {
  return history.present.selectedIds.size > 0;
}

function fitView(history: History, elements: ReadonlyArray<Element>): void {
  const vp = fitToElements(elements, window.innerWidth, window.innerHeight);
  history.dispatch({
    type: 'SET_VIEWPORT',
    offsetX: vp.offsetX,
    offsetY: vp.offsetY,
    zoom: vp.zoom,
  });
}

function zoomByFactor(history: History, factor: number): void {
  history.dispatch({
    type: 'ZOOM_VIEWPORT',
    factor,
    originX: window.innerWidth / 2,
    originY: window.innerHeight / 2,
  });
}
