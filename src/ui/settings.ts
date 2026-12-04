import pkg from '../../package.json';
import type { GridType } from '../core/app_state';
import { CANVAS_BG, DEFAULT_INK } from '../design/tokens';
import type { History } from '../engine/history';
import { getLocale, LOCALES, type Locale, setLocale, t } from '../i18n';
import { exportMarkasso, importMarkasso } from '../io/markasso';
import { readStorage, writeStorage } from '../io/safe_storage';
import { buildShareUrl } from '../io/share';
import { exportHTML, exportPNG, exportSVG } from '../rendering/export';
import { invalidateThemeCache } from '../rendering/theme_cache';
import { clearCanvas } from './clear_canvas';
import {
  CLOUD_ACTIONS,
  CLOUD_GROUPS,
  cloudAction,
  cloudActionAvailable,
  cloudLicenseStored,
  cloudSeparators,
} from './cloud_boards';
import { exportImage } from './export_actions';
import { showImportError } from './import_error';
import {
  copyToClipboard,
  showNoticeToast,
  showShareToast,
} from './share_actions';
import {
  type StyleControlsMode,
  setStyleControlsMode,
} from './style_controls_mode';
import { toolbarDock } from './toolbar_dock';
import { zoomReset, zoomToFit } from './zoom_actions';

// ── Theme ─────────────────────────────────────────────────────────────────
export type ThemeMode = 'light' | 'dark' | 'device';

const THEME_KEY = 'markasso-theme';

/** The mode chosen in this page, kept even when storage refuses it. */
let chosenTheme: ThemeMode | null = null;

export function getThemeMode(): ThemeMode {
  if (chosenTheme) return chosenTheme;
  const s = readStorage(THEME_KEY);
  return s === 'light' || s === 'dark' || s === 'device' ? s : 'dark';
}

export function applyTheme(mode: ThemeMode): void {
  chosenTheme = mode;
  writeStorage(THEME_KEY, mode);
  const resolved =
    mode === 'device'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : mode;
  document.documentElement.setAttribute('data-theme', resolved);
  invalidateThemeCache();
}

// Apply at module load to avoid flash of wrong theme
applyTheme(getThemeMode());

export interface UISettings {
  bgColor: string;
  showMinimap: boolean;
  /** The bottom-left zoom level and minimap toggle (bottom_controls.ts). */
  showZoomControls: boolean;
  /** The bottom-left Undo / Redo island. */
  showHistoryControls: boolean;
  showTips: boolean;
  /**
   * Zen mode, as in Excalidraw (Alt+Z): side panels, live controls, the
   * zoom, minimap and undo / redo controls and the empty-board hints fade
   * out; the toolbar and the menu stay, without their island chrome, and
   * Exit zen mode shows in the bottom-right corner.
   */
  zenMode: boolean;
  /**
   * Snap to objects while moving, as in Excalidraw (Alt+S; holding Ctrl/Cmd
   * during a drag inverts it). On by default: Markasso showed alignment
   * guides on every move before it snapped to them.
   */
  objectsSnap: boolean;
  /** Where selection and tool styles live (desktop only). */
  styleControls: StyleControlsMode;
  /** Which bottom corner holds the zoom, minimap and undo controls (right by default). */
  bottomControlsSide: 'left' | 'right';
}

const STORAGE_KEY = 'markasso-ui-settings';

function isResolvedLight(): boolean {
  return document.documentElement.getAttribute('data-theme') === 'light';
}

export function loadSettings(): UISettings {
  const defaults: UISettings = {
    bgColor: isResolvedLight() ? CANVAS_BG.light : CANVAS_BG.dark,
    showMinimap: true,
    // Zoom and undo/redo stay in sight by default, as in Excalidraw.
    showZoomControls: true,
    showHistoryControls: true,
    showTips: true,
    zenMode: false,
    objectsSnap: true,
    styleControls: 'panel',
    bottomControlsSide: 'right',
  };
  try {
    const raw = readStorage(STORAGE_KEY);
    if (raw) {
      const stored = {
        ...defaults,
        ...(JSON.parse(raw) as Partial<UISettings>),
      };
      // Unknown values from older or edited storage fall back to the panel.
      if (stored.styleControls !== 'floating') stored.styleControls = 'panel';
      if (stored.bottomControlsSide !== 'left')
        stored.bottomControlsSide = 'right';
      return stored;
    }
  } catch {
    /* ignore */
  }
  return defaults;
}

export function saveSettings(s: UISettings): void {
  writeStorage(STORAGE_KEY, JSON.stringify(s));
}

export function applySettings(appEl: HTMLElement, s: UISettings): void {
  document.documentElement.style.setProperty('--color-canvas', s.bgColor);
  // The renderer caches the canvas background; invalidate it so a background
  // color change is reflected on the next frame.
  invalidateThemeCache();
  appEl.classList.toggle('minimap-hidden', !s.showMinimap);
  appEl.classList.toggle('zoom-controls-hidden', !s.showZoomControls);
  appEl.classList.toggle('history-controls-hidden', !s.showHistoryControls);
  appEl.classList.toggle('tips-hidden', !s.showTips);
  // Not on touch screens, as in Excalidraw: their bottom bar is the only way
  // to undo there.
  appEl.classList.toggle(
    'zen-mode',
    s.zenMode &&
      !(
        typeof matchMedia === 'function' &&
        matchMedia('(pointer: coarse)').matches
      ),
  );
  appEl.classList.toggle(
    'bottom-controls-right',
    s.bottomControlsSide === 'right',
  );
  setStyleControlsMode(s.styleControls);
}

/** The theme choices of Preferences, shown as icons with a tooltip. */
const THEME_MODES: {
  mode: ThemeMode;
  icon: 'sun' | 'moon' | 'device';
  labelKey: string;
}[] = [
  { mode: 'light', icon: 'sun', labelKey: 'themeLight' },
  { mode: 'dark', icon: 'moon', labelKey: 'themeDark' },
  { mode: 'device', icon: 'device', labelKey: 'themeDevice' },
];

const STYLE_CONTROLS: { mode: StyleControlsMode; labelKey: string }[] = [
  { mode: 'panel', labelKey: 'styleControlsPanel' },
  { mode: 'floating', labelKey: 'styleControlsFloating' },
];

const GRID_TYPES: { type: GridType; label: string; desc: string }[] = [
  { type: 'dot', label: '•', desc: t('dotGrid') },
  { type: 'line', label: '≡', desc: t('lineGrid') },
  { type: 'mm', label: '▦', desc: t('graphPaper') },
];

const DARK_BG_COLORS = [
  '#141414',
  '#1a1a2e',
  '#0d1117',
  '#1e1e1e',
  '#12100e',
  '#0f1923',
];
const LIGHT_BG_COLORS = [
  '#ffffff',
  '#fef5ef',
  '#fde8d8',
  '#f8dfd4',
  '#f5d5c8',
  '#f0cfc0',
];
const LIGHT_STROKE_COLOR = DEFAULT_INK.light;
const DARK_STROKE_COLOR = DEFAULT_INK.dark;

function svg(inner: string, size = 16): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}
function p(d: string): string {
  return `<path d="${d}"/>`;
}

/** Menu icons, shared with the empty-canvas hints' actions. */
export const ICONS = {
  // Cloud submenu: one distinct glyph per action instead of the shared link.
  cloud: svg(
    p('M6 15.5H5a3.5 3.5 0 01-.5-6.97A5 5 0 0114.3 7 3.5 3.5 0 0115 14H6z'),
  ),
  cloudSave: svg(
    p('M6 15.5H5a3.5 3.5 0 01-.5-6.97A5 5 0 0114.3 7 3.5 3.5 0 0115 14h-1') +
      p('M10 10.5v6M7.5 13L10 10.5l2.5 2.5'),
  ),
  cloudBoards: svg(
    '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="11" y="3" width="6" height="6" rx="1"/>' +
      '<rect x="3" y="11" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/>',
  ),
  cloudReadLink: svg(
    p(
      'M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10z',
    ) + '<circle cx="10" cy="10" r="2.5"/>',
  ),
  cloudEditLink: svg(p('M13.5 3.5l3 3L7 16H4v-3z') + p('M11.5 5.5l3 3')),
  cloudDuplicate: svg(
    '<rect x="7" y="7" width="9" height="9" rx="1.5"/>' +
      p(
        'M13 7V5.5A1.5 1.5 0 0011.5 4h-6A1.5 1.5 0 004 5.5v6A1.5 1.5 0 005.5 13H7',
      ),
  ),
  cloudLicense: svg(
    '<circle cx="7" cy="13" r="3.5"/>' +
      p('M9.5 10.5L16 4M13.5 6.5l2 2M15.5 4.5L17 6'),
  ),
  cloudSubscription: svg(
    '<rect x="2.5" y="5" width="15" height="10" rx="1.5"/>' +
      p('M2.5 8.5h15M5.5 12h3'),
  ),
  gear: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.33 4.32c.43-1.76 2.93-1.76 3.35 0a1.72 1.72 0 0 0 2.57 1.07c1.54-.94 3.31.83 2.37 2.37a1.72 1.72 0 0 0 1.06 2.57c1.76.43 1.76 2.93 0 3.35a1.72 1.72 0 0 0-1.07 2.57c.94 1.54-.83 3.31-2.37 2.37a1.72 1.72 0 0 0-2.57 1.06c-.43 1.76-2.93 1.76-3.35 0a1.72 1.72 0 0 0-2.57-1.07c-1.54.94-3.31-.83-2.37-2.37a1.72 1.72 0 0 0-1.06-2.57c-1.76-.43-1.76-2.93 0-3.35a1.72 1.72 0 0 0 1.07-2.57c-.94-1.54.83-3.31 2.37-2.37 1 .61 2.3.07 2.57-1.06z"/><circle cx="12" cy="12" r="3"/></svg>`,
  open: svg(
    p('M2 9a2 2 0 012-2h4l2-2h6a2 2 0 012 2v7a2 2 0 01-2 2H4a2 2 0 01-2-2z'),
  ),
  save: svg(p('M10 3v8M7 8l3 3 3-3M4 15v1a1 1 0 001 1h10a1 1 0 001-1v-1')),
  export: svg(p('M10 13V3M7 6l3-3 3 3M4 15v1a1 1 0 001 1h10a1 1 0 001-1v-1')),
  png: svg(
    `<rect x="3" y="3" width="14" height="14" rx="2"/>${p('M3 13l4-4 3 3 2-2 5 5')}<circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/>`,
  ),
  svg: svg(p('M6 7l-4 3 4 3M14 7l4 3-4 3M11 5l-2 10')),
  html: svg(
    `<rect x="2" y="3" width="16" height="14" rx="2"/>${p('M2 7h16M8 10l-2 2 2 2M12 10l2 2-2 2')}`,
  ),
  share: svg(
    `<circle cx="15" cy="5" r="2"/><circle cx="5" cy="10" r="2"/><circle cx="15" cy="15" r="2"/>${p('M7 9l6-3M7 11l6 3')}`,
  ),
  link: svg(
    p(
      'M8.5 11.5a3.5 3.5 0 005 0l2.5-2.5a3.5 3.5 0 00-5-5l-1 1M11.5 8.5a3.5 3.5 0 00-5 0L4 11a3.5 3.5 0 005 5l1-1',
    ),
  ),
  trash: svg(p('M4 6h12M9 3h2M16 6l-1 11H5L4 6M9 10v4M11 10v4')),
  prefs: svg(p('M3 5h14M3 10h14M3 15h14M7 3v4M13 8v4M10 13v4')),
  chevron: svg(p('M8 5l5 5-5 5')),
  check: svg(p('M4 10.5l4 4 8-9')),
  fit: svg(
    p(
      'M3 7V4a1 1 0 011-1h3M13 3h3a1 1 0 011 1v3M17 13v3a1 1 0 01-1 1h-3M7 17H4a1 1 0 01-1-1v-3',
    ),
  ),
  zoomReset: svg(`<circle cx="9" cy="9" r="5.5"/>${p('M13 13l4 4M7 9h4')}`),
  guide: svg(p('M10 2a8 8 0 100 16A8 8 0 0010 2zM10 7v4M10 13h.01')),
  agent: svg(
    p(
      'M4 7h12a2 2 0 012 2v5a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2zM10 4v3M7.5 11.5h.01M12.5 11.5h.01',
    ),
  ),
  report: svg(
    p(
      'M10 3v3M6 4l1.5 2M14 4l-1.5 2M4 12a6 6 0 0112 0M5 9h10M4 12v2a1 1 0 001 1h10a1 1 0 001-1v-2M8 17h4',
    ),
  ),
  // Shield.
  privacy: svg(p('M10 2.5l6 2.5v4.5c0 4-2.6 6.9-6 8-3.4-1.1-6-4-6-8V5z')),
  // Heart.
  sponsor: svg(
    p('M10 17s-7-4.35-7-9.5A4 4 0 0110 5a4 4 0 017 2.5C17 12.65 10 17 10 17z'),
  ),
  // Outline mark on a 24-unit grid, matching the stroke style of the others.
  github: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 00-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0020 4.77 5.07 5.07 0 0019.91 1S18.73.65 16 2.48a13.38 13.38 0 00-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 005 4.77a5.44 5.44 0 00-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 009 18.13V22"/></svg>`,
  about: svg(
    p(
      'M3 4a1 1 0 011-1h12a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1zM10 9v5M10 6.5h.01',
    ),
  ),
  lang: svg(
    p(
      'M10 2a8 8 0 100 16A8 8 0 0010 2zM2 10h16M10 2c-2 4-2 10 0 16M10 2c2 4 2 10 0 16',
    ),
  ),
  sun: svg(
    `<circle cx="10" cy="10" r="3"/>${p('M10 2v2M10 16v2M2 10h2M16 10h2M4.22 4.22l1.41 1.41M13.37 13.37l1.41 1.41M4.22 15.78l1.41-1.41M13.37 6.63l1.41-1.41')}`,
  ),
  moon: svg(
    p(
      'M15 10a6 6 0 01-6 6 6 6 0 010-12c.34 0 .67.03 1 .08A5 5 0 1014.92 9c.05.33.08.66.08 1z',
    ),
  ),
  device: svg(
    `<rect x="2" y="3" width="16" height="11" rx="2"/>${p('M7 18h6M10 14v4')}`,
  ),
};

// Set by initSettings so the `M` shortcut and the menu share the same state.
let minimapToggle: (() => void) | null = null;

export function toggleMinimap(): void {
  minimapToggle?.();
}

// Same for Alt+Z, the menu item and the Exit zen mode button.
let zenToggle: (() => void) | null = null;

export function toggleZenMode(): void {
  zenToggle?.();
}

// Same for Alt+S, the preferences item and the command palette.
let objectsSnapToggle: (() => void) | null = null;
let objectsSnapOn = true;

export function toggleObjectsSnap(): void {
  objectsSnapToggle?.();
}

/** Whether moves snap to other elements (read by the canvas on each drag). */
export function objectsSnapEnabled(): boolean {
  return objectsSnapOn;
}

export function initSettings(
  appEl: HTMLElement,
  toolbarEl: HTMLElement,
  history: History,
  openReportForm: () => void,
  openGuide: () => void,
  openMcpSetup: () => void,
): { openPreferences: () => void; openFile: () => void } {
  let current = loadSettings();
  applySettings(appEl, current);
  objectsSnapOn = current.objectsSnap;

  // ── Menu button ─────────────────────────────────────────────────────────
  // A menu button and a menu whose submenus open on the right, following the
  // WAI-ARIA APG menu pattern:
  // https://www.w3.org/WAI/ARIA/apg/patterns/menubar/examples/menubar-navigation/
  const menuBtn = document.createElement('button');
  menuBtn.className = 'ui-button tb-btn';
  menuBtn.id = 'menu-btn';
  menuBtn.title = 'Menu';
  menuBtn.setAttribute('aria-label', 'Menu');
  menuBtn.setAttribute('aria-haspopup', 'true');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-controls', 'menu-list');
  menuBtn.innerHTML = ICONS.gear;
  const leftSection = toolbarEl.querySelector<HTMLElement>('.tb-left');
  (leftSection ?? toolbarEl).prepend(menuBtn);

  // ── File input (hidden) ─────────────────────────────────────────────────
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.markasso,application/json';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) importMarkasso(f, history, showImportError);
    fileInput.value = '';
    close();
  });

  // ── Panel ────────────────────────────────────────────────────────────────
  const panel = document.createElement('div');
  panel.className = 'ui-island settings-panel';
  panel.setAttribute('aria-hidden', 'true');
  document.body.appendChild(panel);

  const item = (
    id: string,
    icon: string,
    label: string,
    cls = '',
    hint = '',
  ): string =>
    `<li role="none"><button class="menu-item ${cls}" role="menuitem" tabindex="-1" id="${id}">${icon}<span class="menu-item-label">${label}</span>${hint}</button></li>`;
  const checkMark = `<span class="menu-check" aria-hidden="true">${ICONS.check}</span>`;
  const checkItem = (
    role: 'menuitemcheckbox' | 'menuitemradio',
    attrs: string,
    label: string,
    hint = '',
  ): string =>
    `<li role="none"><button class="menu-item" role="${role}" tabindex="-1" aria-checked="false" ${attrs}>${checkMark}<span class="menu-item-label">${label}</span>${hint}</button></li>`;
  const parentItem = (
    id: string,
    icon: string,
    label: string,
    items: string,
    hint = '',
  ): string =>
    `<li role="none">
      <button class="menu-item" role="menuitem" tabindex="-1" id="${id}" aria-haspopup="true" aria-expanded="false" aria-controls="${id}-sub">
        ${icon}<span class="menu-item-label">${label}</span>${hint}<span class="menu-arrow" aria-hidden="true">${ICONS.chevron}</span>
      </button>
      <ul class="menu-sub" role="menu" id="${id}-sub" aria-label="${label}" hidden>${items}</ul>
    </li>`;
  const separator = '<li role="separator" class="menu-divider"></li>';
  const hint = (text: string): string =>
    `<span class="menu-item-hint" aria-hidden="true">${text}</span>`;
  // Shown only; the item exposes the shortcut through aria-keyshortcuts.
  const kbd = (key: string): string =>
    `<kbd class="menu-item-kbd" aria-hidden="true">${key}</kbd>`;
  /**
   * A labelled row of mutually exclusive buttons (theme, style controls), as
   * in Excalidraw's preferences: the label on the left, the choices on the
   * right. Each choice is a menuitemradio, so arrow keys walk through them.
   * Choices with text labels (`stacked`) go on their own line, full width.
   */
  const segmentedRow = (
    label: string,
    segments: string,
    stacked = false,
  ): string =>
    `<li role="none" class="menu-segmented-row${stacked ? ' menu-segmented-row--stacked' : ''}"><span class="menu-item-label" aria-hidden="true">${label}</span><ul class="menu-segmented" role="group" aria-label="${label}">${segments}</ul></li>`;
  const segment = (
    attrs: string,
    icon: string,
    label: string,
    showLabel = false,
  ): string =>
    `<li role="none"><button class="ui-button menu-segment" role="menuitemradio" tabindex="-1" aria-checked="false" aria-label="${label}"${showLabel ? '' : ` title="${label}"`} ${attrs}>${icon}${showLabel ? label : ''}</button></li>`;

  /**
   * The Cloud submenu: the licence note, then three groups (saving, the open
   * board, the account) split by separators that syncPanel hides when a
   * group around them is empty.
   */
  const cloudSubmenu = (): string => {
    const groups = CLOUD_GROUPS.map((group) =>
      group
        .filter((action) =>
          (CLOUD_ACTIONS as readonly string[]).includes(action),
        )
        .map((action) =>
          item(
            `menu-${action}`,
            ICONS[action],
            t(action),
            '',
            action === 'cloudLicense'
              ? `<span class="menu-item-hint" id="menu-cloudLicense-hint" aria-hidden="true"></span>`
              : action === 'cloudSubscription'
                ? hint('↗')
                : '',
          ),
        )
        .join(''),
    );
    return (
      `<li role="presentation" class="menu-cloud-note" id="menu-cloud-note">${t('cloudMenuNote')}</li>` +
      groups
        .map((html, i) =>
          i === 0
            ? html
            : `<li role="separator" class="menu-divider" id="menu-cloud-sep-${i}"></li>${html}`,
        )
        .join('')
    );
  };

  panel.innerHTML = `
    <ul class="menu-body" role="menu" id="menu-list" aria-labelledby="menu-btn">
      ${item('menu-open', ICONS.open, t('menuOpen'))}
      ${item('menu-save', ICONS.save, t('menuSave'))}
      ${parentItem(
        'menu-export',
        ICONS.export,
        t('export'),
        item('menu-export-png', ICONS.png, t('exportPNG')) +
          item('menu-export-svg', ICONS.svg, t('exportSVG')) +
          item('menu-export-html', ICONS.html, t('exportHTML')),
      )}
      ${item('menu-share', ICONS.share, t('shareLink'))}
      ${CLOUD_ACTIONS.length ? parentItem('menu-cloud', ICONS.cloud, t('cloudMenu'), cloudSubmenu()) : ''}
      ${item('menu-clear', ICONS.trash, t('clearCanvas'), 'menu-item--danger')}
      ${separator}
      ${parentItem(
        'menu-prefs',
        ICONS.prefs,
        t('preferences'),
        segmentedRow(
          t('theme'),
          THEME_MODES.map((m) =>
            segment(`data-mode="${m.mode}"`, ICONS[m.icon], t(m.labelKey)),
          ).join(''),
        ) +
          `<li role="none" id="sp-style-controls"><ul role="group">${segmentedRow(
            t('styleControls'),
            STYLE_CONTROLS.map((c) =>
              segment(
                `data-style-controls="${c.mode}"`,
                '',
                t(c.labelKey),
                true,
              ),
            ).join(''),
            true,
          )}</ul></li>` +
          separator +
          checkItem(
            'menuitemcheckbox',
            'id="sp-tool-lock" aria-keyshortcuts="Q"',
            t('toolLock'),
            kbd('Q'),
          ) +
          checkItem(
            'menuitemcheckbox',
            'id="sp-objects-snap" aria-keyshortcuts="Alt+S"',
            t('snapToObjects'),
            kbd(
              navigator.platform.toUpperCase().includes('MAC') ? '⌥S' : 'Alt+S',
            ),
          ) +
          checkItem(
            'menuitemcheckbox',
            'id="sp-grid-visible" aria-keyshortcuts="G"',
            t('grid'),
            kbd('G'),
          ) +
          `<li role="none" id="sp-grid-types"><ul role="group" aria-label="${t('grid')}">${GRID_TYPES.map(
            (g) =>
              checkItem(
                'menuitemradio',
                `data-grid="${g.type}"`,
                g.desc,
                hint(g.label),
              ),
          ).join('')}</ul></li>` +
          checkItem(
            'menuitemcheckbox',
            'id="sp-minimap-visible" aria-keyshortcuts="M"',
            t('showMinimap'),
            kbd('M'),
          ) +
          `<li role="none" id="sp-corner-controls"><ul role="group">${
            segmentedRow(
              t('toolbarPosition'),
              (
                [
                  ['top-center', 'positionTop'],
                  ['bottom-center', 'positionBottom'],
                ] as const
              )
                .map(([dock, label]) =>
                  segment(`data-toolbar-dock="${dock}"`, '', t(label), true),
                )
                .join(''),
            ) +
            segmentedRow(
              t('bottomControlsSide'),
              (['left', 'right'] as const)
                .map((side) =>
                  segment(
                    `data-bottom-side="${side}"`,
                    '',
                    t(side === 'left' ? 'sideLeft' : 'sideRight'),
                    true,
                  ),
                )
                .join(''),
            ) +
            checkItem(
              'menuitemcheckbox',
              'id="sp-zoom-controls"',
              t('showZoomControls'),
            ) +
            checkItem(
              'menuitemcheckbox',
              'id="sp-history-controls"',
              t('showHistoryControls'),
            )
          }</ul></li>` +
          checkItem('menuitemcheckbox', 'id="sp-tips-visible"', t('showTips')) +
          // Touch screens have no zoom menu (bottom_controls.ts is desktop
          // only): fit and reset stay reachable here.
          `<li role="none" id="sp-touch-zoom"><ul role="group">${
            separator +
            item('sp-fit-to-content', ICONS.fit, t('fitToContent')) +
            item('sp-reset-zoom', ICONS.zoomReset, t('resetZoom100'))
          }</ul></li>`,
        kbd(navigator.platform.toUpperCase().includes('MAC') ? '⌘,' : 'Ctrl+,'),
      )}
      ${parentItem(
        'menu-lang',
        ICONS.lang,
        t('language'),
        (Object.entries(LOCALES) as [Locale, string][])
          .map(([code, name]) =>
            checkItem('menuitemradio', `data-locale="${code}"`, name),
          )
          .join(''),
        hint(LOCALES[getLocale()]),
      )}
      ${separator}
      ${item('menu-guide', ICONS.guide, t('guide'))}
      ${item('menu-mcp', ICONS.agent, t('connectAiAgent'))}
      ${item('menu-report', ICONS.report, t('reportProblem'))}
      ${item('menu-privacy', ICONS.privacy, t('menuPrivacy'))}
      ${separator}
      <li role="none" class="menu-section-label" id="menu-bg-label" aria-hidden="true">${t('canvasBg')}</li>
      <li role="none">
        <ul class="menu-bg-swatches" id="menu-bg-swatches" role="group" aria-labelledby="menu-bg-label"></ul>
      </li>
      ${separator}
      ${item('menu-sponsor', ICONS.sponsor, t('menuSponsor'))}
      ${item('menu-github', ICONS.github, 'GitHub', '', hint(`v${pkg.version}`))}
    </ul>
  `;

  // ── Menu navigation ──────────────────────────────────────────────────────
  const mainMenu = panel.querySelector<HTMLElement>('#menu-list')!;
  const ITEM =
    '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';
  /** The items of `menu` itself, not those of its submenus. */
  const itemsOf = (menu: HTMLElement): HTMLElement[] =>
    [...menu.querySelectorAll<HTMLElement>(ITEM)].filter(
      (el) => el.closest('[role="menu"]') === menu && !el.closest('[hidden]'),
    );
  const focusAt = (items: HTMLElement[], index: number): void => {
    items[(index + items.length) % items.length]?.focus();
  };
  const isDisabled = (el: Element): boolean =>
    el.getAttribute('aria-disabled') === 'true';
  const submenuOf = (parent: Element): HTMLElement =>
    document.getElementById(parent.getAttribute('aria-controls')!)!;

  let openParent: HTMLElement | null = null;
  function closeSubmenu(): void {
    if (!openParent) return;
    openParent.setAttribute('aria-expanded', 'false');
    submenuOf(openParent).hidden = true;
    openParent = null;
  }
  function openSubmenu(parent: HTMLElement, focus?: 'first' | 'last'): void {
    if (isDisabled(parent)) return;
    const sub = submenuOf(parent);
    if (openParent !== parent) {
      closeSubmenu();
      parent.setAttribute('aria-expanded', 'true');
      sub.hidden = false;
      openParent = parent;
      positionSubmenu(parent, sub);
      if (sub.classList.contains('menu-sub--inline')) {
        sub.scrollIntoView({ block: 'nearest' });
      }
    }
    if (focus) focusAt(itemsOf(sub), focus === 'first' ? 0 : -1);
  }
  /**
   * Submenus are absolutely positioned against the panel, so they escape the
   * scrolling list and sit on its right, top-aligned with their item. Where
   * the viewport is too narrow for that (phones), overlapping the panel would
   * cut its labels in half, so the submenu expands inline below its item
   * instead, inside the scrolling list.
   */
  function positionSubmenu(parent: HTMLElement, sub: HTMLElement): void {
    // Measure in the flyout layout: the inline one has a different width.
    sub.classList.remove('menu-sub--inline');
    const pr = panel.getBoundingClientRect();
    const ir = parent.getBoundingClientRect();
    const MARGIN = 8;
    if (pr.right + 6 + sub.offsetWidth + MARGIN > window.innerWidth) {
      sub.classList.add('menu-sub--inline');
      sub.style.removeProperty('left');
      sub.style.removeProperty('top');
      return;
    }
    const left = pr.right + 6;
    const top = Math.max(
      8,
      Math.min(ir.top - 5, window.innerHeight - sub.offsetHeight - 8),
    );
    sub.style.left = `${left - pr.left - panel.clientLeft}px`;
    sub.style.top = `${top - pr.top - panel.clientTop}px`;
  }

  /** Typeahead: focus the next item whose label starts with `ch`. */
  function focusByChar(items: HTMLElement[], from: number, ch: string): void {
    for (let k = 1; k <= items.length; k++) {
      const el = items[(from + k) % items.length]!;
      const label = (
        el.textContent?.trim() || el.getAttribute('aria-label')
      )?.toLowerCase();
      if (label?.startsWith(ch)) {
        el.focus();
        return;
      }
    }
  }

  panel.addEventListener('keydown', (e) => {
    const target = (e.target as Element).closest<HTMLElement>(ITEM);
    if (!target) return;
    const menu = target.closest<HTMLElement>('[role="menu"]')!;
    const items = itemsOf(menu);
    const i = items.indexOf(target);
    const parent =
      menu === mainMenu
        ? null
        : mainMenu.querySelector<HTMLElement>(`[aria-controls="${menu.id}"]`);
    switch (e.key) {
      case 'ArrowDown':
        focusAt(items, i + 1);
        break;
      case 'ArrowUp':
        focusAt(items, i - 1);
        break;
      case 'Home':
      case 'PageUp':
        focusAt(items, 0);
        break;
      case 'End':
      case 'PageDown':
        focusAt(items, -1);
        break;
      case 'ArrowRight':
        if (target.getAttribute('aria-haspopup') !== 'true') return;
        openSubmenu(target, 'first');
        break;
      case 'ArrowLeft':
        if (!parent) return;
        closeSubmenu();
        parent.focus();
        break;
      case 'Escape':
        if (parent) {
          closeSubmenu();
          parent.focus();
        } else {
          close();
        }
        break;
      case 'Tab':
        // Tab leaves the menu: it closes and hands focus back to the menu
        // button; the browser then moves it on from there.
        close();
        return;
      case ' ':
        // Buttons activate on Space natively, links don't.
        if (!(target instanceof HTMLAnchorElement)) return;
        target.click();
        break;
      default:
        if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
        focusByChar(items, i, e.key.toLowerCase());
    }
    e.preventDefault();
    e.stopPropagation();
  });

  // Enter, Space and clicks open a submenu; from the keyboard (detail 0) its
  // first item takes focus.
  for (const parent of mainMenu.querySelectorAll<HTMLElement>(
    '[aria-haspopup="true"]',
  )) {
    parent.addEventListener('click', (e) =>
      openSubmenu(parent, e.detail === 0 ? 'first' : undefined),
    );
  }
  // With a mouse, hovering an item of the menu opens its submenu or closes
  // the one that is open.
  mainMenu.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = (e.target as Element).closest<HTMLElement>(ITEM);
    if (!el || el.closest('[role="menu"]') !== mainMenu) return;
    if (el.getAttribute('aria-haspopup') === 'true') openSubmenu(el);
    else closeSubmenu();
  });
  mainMenu.addEventListener('scroll', () => {
    if (!openParent) return;
    const sub = submenuOf(openParent);
    // An inline submenu scrolls with the list; re-measuring it would resize
    // the list mid-scroll.
    if (!sub.classList.contains('menu-sub--inline')) {
      positionSubmenu(openParent, sub);
    }
  });

  // ── Panel state ──────────────────────────────────────────────────────────
  function open(focus: 'first' | 'last'): void {
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
    positionPanel();
    syncPanel();
    focusAt(itemsOf(mainMenu), focus === 'first' ? 0 : -1);
  }
  function close(): void {
    if (!panel.classList.contains('open')) return;
    closeSubmenu();
    panel.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
    menuBtn.setAttribute('aria-expanded', 'false');
    if (panel.contains(document.activeElement)) menuBtn.focus();
  }
  function positionPanel(): void {
    const r = menuBtn.getBoundingClientRect();
    const top = r.bottom + 10;
    panel.style.top = `${top}px`;
    panel.style.left = `${r.left}px`;
    // Cap the panel so it never extends past the viewport bottom — without
    // this, entries beyond the visible area were unreachable on short mobile
    // screens (the list scrolls inside it).
    panel.style.maxHeight = `${Math.max(160, window.innerHeight - top - 12)}px`;
  }
  function setChecked(el: Element, checked: boolean): void {
    el.setAttribute('aria-checked', String(checked));
  }
  function syncPanel(): void {
    const licenseItem = panel.querySelector('#menu-cloudLicense');
    if (licenseItem) {
      const active = cloudLicenseStored(history);
      panel.querySelector('#menu-cloudLicense-hint')!.textContent = active
        ? t('cloudLicenseActive')
        : '';
      licenseItem.setAttribute(
        'title',
        t(
          cloudLicenseStored(history) ? 'cloudKeyStored' : 'cloudLicenseNeeded',
        ),
      );
    }
    // Unavailable cloud actions are hidden, not greyed out: without a licence
    // the submenu shows a short note, the licence entry and the pricing link.
    const cloudNote = panel.querySelector<HTMLElement>('#menu-cloud-note');
    if (cloudNote) cloudNote.hidden = cloudLicenseStored(history);
    for (const action of CLOUD_ACTIONS) {
      panel.querySelector(`#menu-${action}`)!.closest('li')!.hidden =
        !cloudActionAvailable(history, action);
    }
    const shown = CLOUD_GROUPS.map((group) =>
      group.some(
        (action) =>
          (CLOUD_ACTIONS as readonly string[]).includes(action) &&
          cloudActionAvailable(history, action),
      ),
    );
    cloudSeparators(shown).forEach((visible, i) => {
      const sep = panel.querySelector<HTMLElement>(`#menu-cloud-sep-${i}`);
      if (sep) sep.hidden = !visible;
    });
    const { gridVisible, gridType } = history.present.appState;
    setChecked(panel.querySelector('#sp-tips-visible')!, current.showTips);
    const band = toolbarDock()?.dock();
    panel.querySelectorAll<HTMLElement>('[data-toolbar-dock]').forEach((b) => {
      const isActive = b.dataset.toolbarDock === band;
      b.classList.toggle('active', isActive);
      setChecked(b, isActive);
    });
    panel.querySelectorAll<HTMLElement>('[data-bottom-side]').forEach((b) => {
      const isActive = b.dataset.bottomSide === current.bottomControlsSide;
      b.classList.toggle('active', isActive);
      setChecked(b, isActive);
    });
    setChecked(
      panel.querySelector('#sp-zoom-controls')!,
      current.showZoomControls,
    );
    setChecked(
      panel.querySelector('#sp-history-controls')!,
      current.showHistoryControls,
    );
    panel
      .querySelectorAll<HTMLElement>('[data-style-controls]')
      .forEach((b) => {
        const isActive = b.dataset.styleControls === current.styleControls;
        b.classList.toggle('active', isActive);
        setChecked(b, isActive);
      });
    setChecked(panel.querySelector('#sp-grid-visible')!, gridVisible);
    setChecked(panel.querySelector('#sp-objects-snap')!, current.objectsSnap);
    setChecked(
      panel.querySelector('#sp-tool-lock')!,
      history.present.appState.toolLocked,
    );
    const gridTypes = panel.querySelector<HTMLElement>('#sp-grid-types')!;
    if (!gridVisible && gridTypes.contains(document.activeElement)) {
      panel.querySelector<HTMLElement>('#sp-grid-visible')!.focus();
    }
    gridTypes.hidden = !gridVisible;
    setChecked(
      panel.querySelector('#sp-minimap-visible')!,
      current.showMinimap,
    );
    panel.querySelectorAll<HTMLElement>('[data-grid]').forEach((b) => {
      setChecked(b, b.dataset.grid === gridType);
    });
    panel.querySelectorAll<HTMLElement>('[data-locale]').forEach((b) => {
      setChecked(b, b.dataset.locale === getLocale());
    });
    panel.querySelectorAll<HTMLElement>('.sp-preset').forEach((b) => {
      const isActive = b.dataset.color === current.bgColor;
      b.classList.toggle('active', isActive);
      setChecked(b, isActive);
    });

    const hasElements = history.present.elements.length > 0;
    for (const id of [
      '#menu-save',
      '#menu-export',
      '#menu-share',
      '#menu-clear',
    ]) {
      const el = panel.querySelector(id)!;
      if (hasElements) el.removeAttribute('aria-disabled');
      else el.setAttribute('aria-disabled', 'true');
    }
    if (!hasElements && openParent?.id === 'menu-export') {
      closeSubmenu();
    }

    const curMode = getThemeMode();
    panel.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => {
      const isActive = b.dataset.mode === curMode;
      b.classList.toggle('active', isActive);
      setChecked(b, isActive);
    });
    if (openParent) positionSubmenu(openParent, submenuOf(openParent));
  }

  // ── Toggle ───────────────────────────────────────────────────────────────
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.contains('open') ? close() : open('first');
  });
  menuBtn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    e.stopPropagation();
    open(e.key === 'ArrowDown' ? 'first' : 'last');
  });
  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target as Node) && e.target !== menuBtn) close();
  });
  window.addEventListener('resize', close);

  /** Runs `run` when the item is activated, then closes the menu. */
  function onActivate(selector: string, run: () => unknown): void {
    const el = panel.querySelector<HTMLElement>(selector)!;
    el.addEventListener('click', () => {
      if (isDisabled(el)) return;
      run();
      close();
    });
  }

  // ── File actions ─────────────────────────────────────────────────────────
  onActivate('#menu-open', () => fileInput.click());
  onActivate('#menu-save', () => exportMarkasso(history.present));
  const present = () => history.present;
  onActivate('#menu-export-png', () => exportImage(present, exportPNG));
  onActivate('#menu-export-svg', () => exportImage(present, exportSVG));
  onActivate('#menu-export-html', () => exportHTML(history.present));

  // ── Share ────────────────────────────────────────────────────────────────
  for (const action of CLOUD_ACTIONS)
    onActivate(`#menu-${action}`, () => cloudAction(history, action));

  onActivate('#menu-share', async () => {
    const url = await buildShareUrl(history.present.elements);
    const ok = await copyToClipboard(url);
    showShareToast(ok, url);
  });

  onActivate('#menu-guide', openGuide);
  onActivate('#menu-mcp', openMcpSetup);
  onActivate('#menu-report', openReportForm);
  onActivate('#menu-privacy', () =>
    window.open('/privacy/', '_blank', 'noopener'),
  );
  onActivate('#menu-sponsor', () =>
    window.open(
      'https://github.com/sponsors/AlbertoBarrago',
      '_blank',
      'noopener',
    ),
  );
  onActivate('#menu-github', () =>
    window.open(
      'https://github.com/AlbertoBarrago/markasso',
      '_blank',
      'noopener',
    ),
  );
  panel
    .querySelector<HTMLElement>('#menu-clear')!
    .addEventListener('click', (e) => {
      if (isDisabled(e.currentTarget as Element)) return;
      close();
      void clearCanvas(history);
    });

  // ── Preferences ──────────────────────────────────────────────────────────
  // Checkbox and radio items keep the menu open, so several can be changed.
  panel
    .querySelector<HTMLElement>('#sp-grid-visible')!
    .addEventListener('click', () => {
      history.dispatch({ type: 'TOGGLE_GRID' });
    });
  onActivate('#sp-fit-to-content', () => zoomToFit(history));
  onActivate('#sp-reset-zoom', () => zoomReset(history));
  panel
    .querySelector<HTMLElement>('#sp-minimap-visible')!
    .addEventListener('click', () => minimapToggle?.());
  panel
    .querySelector<HTMLElement>('#sp-objects-snap')!
    .addEventListener('click', () => objectsSnapToggle?.());
  panel
    .querySelector<HTMLElement>('#sp-tool-lock')!
    .addEventListener('click', () => {
      history.dispatch({
        type: 'SET_TOOL_LOCK',
        locked: !history.present.appState.toolLocked,
      });
      syncPanel();
    });
  // Touch layouts have undo/redo in the bottom bar and pinch zoom, so the
  // corner panels (hidden there by mobile.css) are not offered either.
  const cornerControls = [
    ...panel.querySelectorAll<HTMLElement>(
      '#sp-corner-controls, #sp-style-controls',
    ),
  ];
  const touch = window.matchMedia('(pointer: coarse)');
  const touchZoom = panel.querySelector<HTMLElement>('#sp-touch-zoom')!;
  const syncCornerControls = (): void => {
    for (const group of cornerControls) group.hidden = touch.matches;
    touchZoom.hidden = !touch.matches;
  };
  syncCornerControls();
  touch.addEventListener('change', syncCornerControls);
  for (const [selector, key] of [
    ['#sp-tips-visible', 'showTips'],
    ['#sp-zoom-controls', 'showZoomControls'],
    ['#sp-history-controls', 'showHistoryControls'],
  ] as const) {
    panel.querySelector(selector)!.addEventListener('click', () => {
      current = { ...current, [key]: !current[key] };
      saveSettings(current);
      applySettings(appEl, current);
      syncPanel();
    });
  }
  panel.querySelectorAll<HTMLElement>('[data-toolbar-dock]').forEach((b) => {
    b.addEventListener('click', () => {
      toolbarDock()?.setDock(
        b.dataset.toolbarDock === 'bottom-center'
          ? 'bottom-center'
          : 'top-center',
      );
      syncPanel();
    });
  });
  panel.querySelectorAll<HTMLElement>('[data-bottom-side]').forEach((b) => {
    b.addEventListener('click', () => {
      current = {
        ...current,
        bottomControlsSide: b.dataset.bottomSide === 'right' ? 'right' : 'left',
      };
      saveSettings(current);
      applySettings(appEl, current);
      syncPanel();
    });
  });
  panel.querySelectorAll<HTMLElement>('[data-style-controls]').forEach((b) => {
    b.addEventListener('click', () => {
      current = {
        ...current,
        styleControls: b.dataset.styleControls as StyleControlsMode,
      };
      saveSettings(current);
      applySettings(appEl, current);
      syncPanel();
    });
  });
  objectsSnapToggle = () => {
    current = { ...current, objectsSnap: !current.objectsSnap };
    objectsSnapOn = current.objectsSnap;
    saveSettings(current);
    syncPanel();
  };
  zenToggle = () => {
    current = { ...current, zenMode: !current.zenMode };
    saveSettings(current);
    applySettings(appEl, current);
    syncPanel();
  };
  // The way out for mouse users: the only new control zen mode shows.
  const zenExit = document.createElement('button');
  zenExit.type = 'button';
  zenExit.className = 'ui-button zen-exit';
  zenExit.textContent = t('exitZenMode');
  zenExit.addEventListener('click', () => zenToggle?.());
  appEl.appendChild(zenExit);
  minimapToggle = () => {
    current = { ...current, showMinimap: !current.showMinimap };
    saveSettings(current);
    applySettings(appEl, current);
    syncPanel();
  };
  panel.querySelectorAll<HTMLElement>('[data-grid]').forEach((b) => {
    b.addEventListener('click', () => {
      history.dispatch({
        type: 'SET_GRID_TYPE',
        gridType: b.dataset.grid as GridType,
      });
      if (!history.present.appState.gridVisible) {
        history.dispatch({ type: 'TOGGLE_GRID' });
      }
      syncPanel();
    });
  });

  // ── Background swatches ──────────────────────────────────────────────────
  function renderBgSwatches(): void {
    const container = panel.querySelector<HTMLElement>('#menu-bg-swatches')!;
    const colors = isResolvedLight() ? LIGHT_BG_COLORS : DARK_BG_COLORS;
    container.innerHTML = colors
      .map(
        (c) =>
          `<li role="none"><button class="sp-preset" role="menuitemradio" tabindex="-1" aria-checked="false" aria-label="${c}" data-color="${c}" style="background:${c}" title="${c}"></button></li>`,
      )
      .join('');
    container.querySelectorAll<HTMLButtonElement>('.sp-preset').forEach((b) => {
      b.addEventListener('click', () => {
        current = { ...current, bgColor: b.dataset.color! };
        saveSettings(current);
        applySettings(appEl, current);
        syncPanel();
      });
    });
    syncPanel();
  }

  renderBgSwatches();

  // Keep default drawing color high-contrast for the active theme.
  history.dispatch({
    type: 'SET_STROKE_COLOR',
    color: isResolvedLight() ? LIGHT_STROKE_COLOR : DARK_STROKE_COLOR,
  });

  // ── Language ─────────────────────────────────────────────────────────────
  panel.querySelectorAll<HTMLElement>('[data-locale]').forEach((b) => {
    b.addEventListener('click', () => {
      const locale = b.dataset.locale as Locale;
      if (locale !== getLocale() && !setLocale(locale))
        showNoticeToast(t('languageNotSaved'), true);
    });
  });

  // ── Theme toggle ─────────────────────────────────────────────────────────
  panel.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => {
    b.addEventListener('click', () => {
      // Re-rendering the swatches drops focus; keep it on this item.
      const hadFocus = document.activeElement === b;
      applyTheme(b.dataset.mode as ThemeMode);
      history.dispatch({
        type: 'SET_STROKE_COLOR',
        color: isResolvedLight() ? LIGHT_STROKE_COLOR : DARK_STROKE_COLOR,
      });
      current = {
        ...current,
        bgColor: isResolvedLight() ? LIGHT_BG_COLORS[0]! : DARK_BG_COLORS[0]!,
      };
      saveSettings(current);
      applySettings(appEl, current);
      renderBgSwatches();
      if (hadFocus) b.focus();
    });
  });

  // Re-apply when system preference changes (for device mode)
  window
    .matchMedia('(prefers-color-scheme: light)')
    .addEventListener('change', (e) => {
      if (getThemeMode() === 'device') {
        applyTheme('device');
        history.dispatch({
          type: 'SET_STROKE_COLOR',
          color: isResolvedLight() ? LIGHT_STROKE_COLOR : DARK_STROKE_COLOR,
        });
        current = {
          ...current,
          bgColor: e.matches ? LIGHT_BG_COLORS[0]! : DARK_BG_COLORS[0]!,
        };
        saveSettings(current);
        applySettings(appEl, current);
        renderBgSwatches();
        syncPanel();
      }
    });

  history.subscribe(syncPanel);
  const preferencesItem = panel.querySelector<HTMLElement>('#menu-prefs')!;
  preferencesItem.setAttribute('aria-keyshortcuts', 'Meta+, Control+,');
  panel
    .querySelector('#menu-open')!
    .setAttribute('aria-keyshortcuts', 'Meta+O Control+O');
  panel
    .querySelector('#menu-save')!
    .setAttribute('aria-keyshortcuts', 'Meta+S Control+S');
  return {
    /** Same picker as the menu's Open item, shared with Cmd+O and the palette. */
    openFile: () => fileInput.click(),
    openPreferences: () => {
      open('first');
      preferencesItem.scrollIntoView({ block: 'nearest' });
      openSubmenu(preferencesItem, 'first');
    },
  };
}
