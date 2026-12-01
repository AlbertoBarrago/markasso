import { getSelectedElements } from '../core/scene';
import {
  fitToBox,
  fitToElements,
  resetZoom,
  unionBounds,
} from '../core/viewport';
import type { History } from '../engine/history';
import { getRotatedBounds } from '../rendering/draw_selection';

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
  const vp = fitToElements(
    history.present.elements,
    window.innerWidth,
    window.innerHeight,
  );
  history.dispatch({ type: 'SET_VIEWPORT', ...vp });
}

/**
 * Fits the selected elements in the window (Shift+2); no-op without one. The
 * box is what is drawn (getRotatedBounds), so a bound connector is fitted
 * where its resolved endpoints are, not where its stored points were.
 */
export function zoomToSelection(history: History): void {
  const { present } = history;
  const selected = getSelectedElements(present);
  if (selected.length === 0) return;
  const vp = fitToBox(
    unionBounds(selected.map((el) => getRotatedBounds(el, present.elements))),
    window.innerWidth,
    window.innerHeight,
  );
  history.dispatch({ type: 'SET_VIEWPORT', ...vp });
}

/** Whether Zoom to selection has something to fit. */
export function canZoomToSelection(history: History): boolean {
  return history.present.selectedIds.size > 0;
}

function zoomByFactor(history: History, factor: number): void {
  history.dispatch({
    type: 'ZOOM_VIEWPORT',
    factor,
    originX: window.innerWidth / 2,
    originY: window.innerHeight / 2,
  });
}
