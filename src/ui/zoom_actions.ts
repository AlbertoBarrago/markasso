import { resetZoom } from '../core/viewport';
import type { History } from '../engine/history';

/**
 * Zoom actions around the viewport center, shared by the zoom buttons,
 * Ctrl+Plus/Minus, Shift+0, the menu and the command palette so they all
 * behave the same. Kept free of DOM work at load, since the menu and the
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

function zoomByFactor(history: History, factor: number): void {
  history.dispatch({
    type: 'ZOOM_VIEWPORT',
    factor,
    originX: window.innerWidth / 2,
    originY: window.innerHeight / 2,
  });
}
