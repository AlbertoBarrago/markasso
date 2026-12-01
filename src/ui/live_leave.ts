/**
 * Leaving the live session with the toolbar's cleanup (toolbar.ts registers
 * it), for code outside the toolbar such as New board. A module of its own,
 * so callers need not import the toolbar.
 */
let leaver: (() => boolean) | null = null;

export function setLiveLeaver(leave: () => boolean): void {
  leaver = leave;
}

/** Leaves the live session; false when there was none. */
export function leaveLiveFromUi(): boolean {
  return leaver?.() ?? false;
}
