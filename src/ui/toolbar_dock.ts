import { readStorage, writeStorage } from '../io/safe_storage';
import { isCompactLayout } from './compact_layout';
import {
  type DockId,
  nearestDock,
  parseSavedDock,
  type ToolbarDock,
  toolbarDocks,
} from './toolbar_docking';

const STORAGE_KEY = 'markasso-toolbar-pos';
const HINTS = '#hint-bar, #shortcuts-hint';
// .zen-exit: in zen mode a bottom toolbar on a narrow window would
// otherwise cover Exit zen mode.
const OBSTACLES =
  '.tb-island-topleft, .tb-island-topright, #minimap, #bottom-controls .tb-island, .zen-exit';

/** The docked toolbar, once toolbar.ts has laid it out. */
let control: ToolbarDockControl | null = null;

/** The toolbar's band control, for Preferences (settings.ts). */
export function toolbarDock(): ToolbarDockControl | null {
  return control;
}

export interface ToolbarDockControl {
  /** The band the toolbar is docked in. */
  dock: () => DockId;
  /** Moves the toolbar to a band and remembers it. */
  setDock: (dock: DockId) => void;
}

/**
 * Keeps the tool pill docked at the top or the bottom of the window, centred
 * or pushed aside by the menu, the live controls, the bottom-left controls
 * and open panels, and publishes the bands it takes (`--toolbar-panel-*`)
 * and where its hint row goes (`--toolbar-hint-*`). The band is chosen from
 * Preferences (settings.ts, through toolbarDock()); there is no drag
 * handle.
 */
export function initToolbarDock(pill: HTMLElement): ToolbarDockControl {
  // The band the user chose (saved), and the one shown now: they differ
  // only while the chosen band has no room (a very short window), and the
  // fallback must not overwrite the choice. New visitors get the top.
  let anchor: DockId = 'top-center';
  let shown: DockId = anchor;
  let legacy: { x: number; y: number } | undefined;
  try {
    const saved = parseSavedDock(
      JSON.parse(readStorage(STORAGE_KEY) ?? 'null'),
    );
    if (saved && 'anchor' in saved) {
      anchor = saved.anchor;
      // Older left / right docks become their band: store the new name once.
      if (JSON.parse(readStorage(STORAGE_KEY) ?? 'null') !== anchor) save();
    } else if (saved) legacy = saved.legacy;
  } catch {
    /* An unreadable saved position: keep the default. */
  }

  function save(): void {
    writeStorage(STORAGE_KEY, JSON.stringify(anchor));
  }
  function apply(): void {
    if (!pill.offsetWidth || !pill.offsetHeight) return;
    const hints = [...document.querySelectorAll<HTMLElement>(HINTS)];
    for (const hint of hints) resize.observe(hint);
    const hintHeight = !isCompactLayout()
      ? Math.max(30, ...hints.map((hint) => hint.offsetHeight)) + 8
      : 0;
    const obstacles = [
      ...document.querySelectorAll<HTMLElement>(OBSTACLES),
    ].flatMap((el) => {
      resize.observe(el);
      const style = getComputedStyle(el);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.opacity === '0'
      )
        return [];
      const r = el.getBoundingClientRect();
      return r.width && r.height
        ? [{ x: r.left, y: r.top, width: r.width, height: r.height }]
        : [];
    });
    const docks: ToolbarDock[] = toolbarDocks(
      { width: window.innerWidth, height: window.innerHeight },
      { width: pill.offsetWidth, height: pill.offsetHeight + hintHeight },
      obstacles,
    ).map((dock) =>
      dock.id.startsWith('bottom-')
        ? { ...dock, y: dock.y + hintHeight }
        : dock,
    );
    const r = pill.getBoundingClientRect();
    const dock =
      (legacy
        ? nearestDock(docks, legacy)
        : docks.find((d) => d.id === anchor)) ??
      nearestDock(docks, { x: r.left, y: r.top });
    if (!dock) return;
    // Free coordinates from older versions settle on their nearest band once.
    if (legacy) {
      legacy = undefined;
      anchor = dock.id;
      save();
    }
    shown = dock.id;
    pill.classList.add('tb-island-tools--moved');
    pill.classList.toggle('tb-island-tools--below', dock.id.startsWith('top-'));
    pill.style.left = `${dock.x}px`;
    pill.style.top = `${dock.y}px`;
    // Side panels yield space to the chosen dock, including its hint row.
    const atTop = dock.id.startsWith('top-');
    document.documentElement.style.setProperty(
      '--toolbar-panel-top',
      atTop ? `${dock.y + pill.offsetHeight + hintHeight + 8}px` : '0px',
    );
    document.documentElement.style.setProperty(
      '--toolbar-panel-bottom',
      atTop ? '0px' : `${window.innerHeight - dock.y + hintHeight + 8}px`,
    );
    const hintHalfWidth =
      Math.max(0, ...hints.map((hint) => hint.offsetWidth)) / 2;
    const hintCenter = Math.max(
      16 + hintHalfWidth,
      Math.min(
        dock.x + pill.offsetWidth / 2,
        window.innerWidth - 16 - hintHalfWidth,
      ),
    );
    document.documentElement.style.setProperty(
      '--toolbar-hint-center',
      `${hintCenter}px`,
    );
    document.documentElement.style.setProperty(
      '--toolbar-hint-top',
      `${atTop ? dock.y + pill.offsetHeight + 8 : dock.y - 8}px`,
    );
    document.documentElement.style.setProperty(
      '--toolbar-hint-transform',
      atTop ? 'translateX(-50%)' : 'translate(-50%, -100%)',
    );
  }
  let frame = 0;
  function schedule(): void {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        apply();
      });
  }
  // Observe UI visibility and size changes, excluding our own position writes.
  new MutationObserver((records) => {
    if (
      records.some(
        (r) =>
          r.target instanceof Element &&
          !pill.contains(r.target) &&
          (r.target.matches('#app, body') ||
            r.target.matches(`${OBSTACLES}, ${HINTS}`) ||
            (r.type === 'childList' &&
              [...r.addedNodes].some(
                (n) =>
                  n instanceof Element &&
                  (n.matches(`${OBSTACLES}, ${HINTS}`) ||
                    n.querySelector(`${OBSTACLES}, ${HINTS}`)),
              ))),
      )
    )
      schedule();
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden'],
  });
  const resize = new ResizeObserver(schedule);
  resize.observe(pill);
  document.querySelectorAll<HTMLElement>(OBSTACLES).forEach((el) => {
    resize.observe(el);
  });
  document.body.addEventListener('transitionend', schedule);
  window.addEventListener('resize', schedule);
  schedule();

  control = {
    dock: () => shown,
    setDock: (dock) => {
      anchor = dock;
      legacy = undefined;
      save();
      apply();
    },
  };
  return control;
}
