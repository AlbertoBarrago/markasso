import type { History } from '../engine/history';
import { t } from '../i18n';
import { IC_REDO, IC_UNDO } from './mobile_action_bar';
import { toggleMinimap } from './settings';
import { initTooltips } from './tooltip';
import {
  canZoomToSelection,
  zoomIn,
  zoomOut,
  zoomReset,
  zoomToFit,
  zoomToSelection,
} from './zoom_actions';

const isMac = navigator.platform.toUpperCase().includes('MAC');
const mod = isMac ? '⌘' : 'Ctrl+';
const shift = isMac ? '⇧' : 'Shift+';

const svg = (body: string): string =>
  `<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  map: svg(
    '<path d="M2.5 5.5l5-2 5 2 5-2v11l-5 2-5-2-5 2z"/><path d="M7.5 3.5v11M12.5 5.5v11"/>',
  ),
  plus: svg('<path d="M10 4v12M4 10h12"/>'),
  minus: svg('<path d="M4 10h12"/>'),
  fit: svg(
    '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/><circle cx="10" cy="10" r="2.5"/>',
  ),
  selection: svg(
    '<path d="M3 6V3h3M9 3h2M14 3h3v3M17 9v2M3 9v2M3 14v3h3"/><circle cx="13" cy="13" r="3"/><path d="M15.2 15.2L18 18"/>',
  ),
  reset: svg('<path d="M4 10a6 6 0 106-6H7"/><path d="M8.5 1.8L6.5 4l2 2.2"/>'),
};

interface ZoomItem {
  id: string;
  icon: string;
  label: string;
  key: string;
  run: (history: History) => void;
  enabled?: (history: History) => boolean;
}

/** The zoom menu, in display order; null is a separator. */
const ZOOM_ITEMS: readonly (ZoomItem | null)[] = [
  { id: 'in', icon: ICONS.plus, label: 'zoomIn', key: `${mod}+`, run: zoomIn },
  {
    id: 'out',
    icon: ICONS.minus,
    label: 'zoomOut',
    key: `${mod}-`,
    run: zoomOut,
  },
  null,
  {
    id: 'fit',
    icon: ICONS.fit,
    label: 'zoomToFit',
    key: `${shift}1`,
    run: zoomToFit,
  },
  {
    id: 'selection',
    icon: ICONS.selection,
    label: 'zoomToSelection',
    key: `${shift}2`,
    run: zoomToSelection,
    enabled: canZoomToSelection,
  },
  {
    id: 'reset',
    icon: ICONS.reset,
    label: 'resetZoom',
    key: `${shift}0`,
    run: zoomReset,
  },
];

function button(className: string, label: string, html: string) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `ui-button tb-btn ${className}`;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.innerHTML = html;
  return b;
}

/**
 * The desktop controls in a bottom corner (right by default, left from
 * Preferences): the zoom level, which
 * opens the zoom menu, with the minimap toggle beside it, and Undo / Redo
 * in their own island. The minimap itself is drawn by minimap.ts; this only
 * toggles it (the same `showMinimap` preference as `M` and the menu), and
 * CSS places it above these islands. Touch layouts keep their bottom action
 * bar instead (mobile.css hides this).
 */
export function initBottomControls(
  workspace: HTMLElement,
  appEl: HTMLElement,
  history: History,
  historyActions: { undo: () => void; redo: () => void },
): void {
  const root = document.createElement('div');
  root.id = 'bottom-controls';

  const zoomIsland = document.createElement('div');
  zoomIsland.className = 'ui-island tb-island bc-zoom';
  zoomIsland.setAttribute('role', 'group');
  zoomIsland.setAttribute('aria-label', t('zoomPanel'));
  const level = button('bc-zoom-level', t('zoomPanel'), '');
  level.setAttribute('aria-haspopup', 'menu');
  level.setAttribute('aria-expanded', 'false');
  const map = button('bc-map', t('minimap'), ICONS.map);
  zoomIsland.append(level, map);

  const historyIsland = document.createElement('div');
  historyIsland.className = 'ui-island tb-island bc-history';
  historyIsland.setAttribute('role', 'group');
  const undo = button('bc-undo', t('undoLabel'), IC_UNDO);
  const redo = button('bc-redo', t('redoLabel'), IC_REDO);
  historyIsland.append(undo, redo);

  const menu = document.createElement('div');
  menu.className = 'ui-island bc-zoom-menu';
  menu.id = 'bc-zoom-menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', t('zoomPanel'));
  menu.hidden = true;
  level.setAttribute('aria-controls', menu.id);
  const items = new Map<HTMLButtonElement, ZoomItem>();
  for (const item of ZOOM_ITEMS) {
    if (!item) {
      const sep = document.createElement('div');
      sep.className = 'menu-divider';
      sep.setAttribute('role', 'separator');
      menu.append(sep);
      continue;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'menu-item';
    b.dataset.zoom = item.id;
    b.setAttribute('role', 'menuitem');
    b.tabIndex = -1;
    b.innerHTML = `${item.icon}<span class="menu-item-label"></span><span class="menu-item-hint"></span>`;
    b.querySelector('.menu-item-label')!.textContent = t(item.label);
    b.querySelector('.menu-item-hint')!.textContent = item.key;
    b.addEventListener('click', () => {
      item.run(history);
      closeMenu(true);
    });
    menu.append(b);
    items.set(b, item);
  }

  root.append(menu, zoomIsland, historyIsland);
  // The minimap (minimap.ts, absent on touch screens) moves in here, so CSS
  // can open it right above the islands whatever their height.
  const minimap = document.getElementById('minimap');
  if (minimap) root.prepend(minimap);
  workspace.appendChild(root);
  initTooltips(root);

  // ── Zoom menu ────────────────────────────────────────────────────────────
  const menuButtons = (): HTMLButtonElement[] =>
    [...items.keys()].filter((b) => !b.disabled);

  function openMenu(): void {
    for (const [b, item] of items)
      b.disabled = !(item.enabled?.(history) ?? true);
    menu.hidden = false;
    level.setAttribute('aria-expanded', 'true');
    menuButtons()[0]?.focus();
    document.addEventListener('pointerdown', onOutside, true);
  }

  function closeMenu(restoreFocus: boolean): void {
    if (menu.hidden) return;
    menu.hidden = true;
    level.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutside, true);
    if (restoreFocus) level.focus();
  }

  function onOutside(e: PointerEvent): void {
    const target = e.target as Node;
    if (!menu.contains(target) && !level.contains(target)) closeMenu(false);
  }

  // Tabbing or clicking away closes it, like the other menus.
  menu.addEventListener('focusout', (e) => {
    const next = e.relatedTarget as Node | null;
    if (next && (menu.contains(next) || level.contains(next))) return;
    closeMenu(false);
  });
  level.addEventListener('click', () => {
    if (menu.hidden) openMenu();
    else closeMenu(false);
  });
  menu.addEventListener('keydown', (e) => {
    const buttons = menuButtons();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
    } else if (e.key === 'Tab') {
      closeMenu(false);
    }
  });

  // ── Minimap toggle ───────────────────────────────────────────────────────
  // The preference lives on the app element (settings.ts): mirror it, whoever
  // changed it (this button, `M`, the main menu).
  const syncMap = (): void => {
    const shown = !appEl.classList.contains('minimap-hidden');
    map.classList.toggle('active', shown);
    map.setAttribute('aria-pressed', String(shown));
  };
  map.addEventListener('click', () => toggleMinimap());
  new MutationObserver(syncMap).observe(appEl, {
    attributes: true,
    attributeFilter: ['class'],
  });
  syncMap();

  // ── Room for the left side panel ─────────────────────────────────────────
  // The context panel shares the left edge: publish how much of the bottom
  // these controls and the minimap take, so it stops above them. Docked on
  // the right (Preferences) they leave the left edge free.
  const reserve = (): void => {
    if (appEl.classList.contains('bottom-controls-right')) {
      document.documentElement.style.setProperty(
        '--bottom-left-reserve',
        '0px',
      );
      return;
    }
    const tops = [root, minimap]
      .filter((el): el is HTMLElement => !!el && el.getClientRects().length > 0)
      .map((el) => el.getBoundingClientRect().top);
    const top = Math.min(window.innerHeight, ...tops);
    document.documentElement.style.setProperty(
      '--bottom-left-reserve',
      `${Math.max(0, window.innerHeight - top + 12)}px`,
    );
  };
  const resize = new ResizeObserver(reserve);
  resize.observe(root);
  if (minimap) resize.observe(minimap);
  window.addEventListener('resize', reserve);
  new MutationObserver(reserve).observe(appEl, {
    attributes: true,
    attributeFilter: ['class'],
  });
  reserve();

  // ── Undo / Redo and the zoom level ───────────────────────────────────────
  undo.addEventListener('click', () => historyActions.undo());
  redo.addEventListener('click', () => historyActions.redo());
  const sync = (): void => {
    const percent = `${Math.round(history.present.viewport.zoom * 100)}%`;
    level.textContent = percent;
    level.setAttribute('aria-label', `${t('zoomPanel')}: ${percent}`);
    undo.disabled = !history.canUndo();
    redo.disabled = !history.canRedo();
  };
  history.subscribe(sync);
  sync();
}
