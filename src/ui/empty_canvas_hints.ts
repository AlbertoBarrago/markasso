import type { History } from '../engine/history';
import { t } from '../i18n';
import {
  type CloudAction,
  cloudAction,
  cloudActionAvailable,
} from './cloud_boards';
import { isCompactLayout } from './compact_layout';
import {
  type HintInput,
  type HintTarget,
  hintsVisible,
  placeHints,
  type Rect,
} from './empty_canvas_layout';
import { isModalDialogOpen } from './keyboard_utils';
import { decorateForSeason } from './seasonal';
import { ICONS } from './settings';

const isMac = navigator.platform.toUpperCase().includes('MAC');
const mod = isMac ? '⌘' : 'Ctrl+';

/**
 * The controls the arrows point at. The arrow aims at the island that holds
 * each one (`.ui-island`), whose padding and border are what the eye sees,
 * so the tip stops outside it instead of reaching into it.
 */
const TARGETS: readonly { id: HintTarget; selector: string; label: string }[] =
  [
    { id: 'menu', selector: '#menu-btn', label: 'emptyHintMenu' },
    { id: 'toolbar', selector: '.tb-island-tools', label: 'emptyHintToolbar' },
    { id: 'live', selector: '#tb-start-live', label: 'emptyHintLive' },
  ];

export interface EmptyCanvasActions {
  openFile: () => void;
  connectAgent: () => void;
  openHelp: () => void;
}

interface Action {
  id: string;
  icon: string;
  label: string;
  key?: string;
  run: () => void;
  /** Shown only while this cloud action is available. */
  cloud?: CloudAction;
}

function rectOf(el: Element | null): Rect | null {
  if (!(el instanceof HTMLElement) || el.hidden) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  return { x: r.left, y: r.top, width: r.width, height: r.height };
}

/** The visible box of a control: its island, or the control itself. */
function controlRect(el: Element | null): Rect | null {
  if (!rectOf(el)) return null;
  return rectOf(el!.closest('.ui-island') ?? el);
}

/**
 * Hints on an empty board, in place of a welcome dialog: what Markasso is,
 * where drawings are kept and a few ways in at the centre, and hand-drawn
 * arrows from short labels to the menu, the tool pill and the live button.
 *
 * Nothing here is modal: shortcuts keep working and clicks outside the
 * centre's buttons reach the canvas. The hints show whenever the board is
 * empty with the Select tool active (on a first visit, after Clear canvas)
 * and hide as soon as something is drawn or another tool is picked. The
 * arrows are placed from the controls' live positions, so they follow the
 * toolbar to any dock; on the compact layout only the centre shows.
 */
export function initEmptyCanvasHints(
  appEl: HTMLElement,
  history: History,
  actions: EmptyCanvasActions,
): void {
  const root = document.createElement('div');
  root.id = 'empty-hints';
  root.hidden = true;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('eh-arrows');
  svg.setAttribute('aria-hidden', 'true');
  root.appendChild(svg);

  const labels = new Map<HintTarget, HTMLElement>();
  for (const target of TARGETS) {
    const label = document.createElement('div');
    label.className = 'eh-label';
    label.dataset.hint = target.id;
    label.textContent = t(target.label);
    label.setAttribute('aria-hidden', 'true');
    root.appendChild(label);
    labels.set(target.id, label);
  }

  const all: Action[] = [
    {
      id: 'open',
      icon: ICONS.open,
      label: t('openFile'),
      key: `${mod}O`,
      run: actions.openFile,
    },
    {
      id: 'boards',
      icon: ICONS.cloudBoards,
      label: t('cloudBoards'),
      key: `${mod}⇧O`,
      run: () => cloudAction(history, 'cloudBoards'),
      cloud: 'cloudBoards',
    },
    {
      id: 'help',
      icon: ICONS.guide,
      label: t('shortcutsAndHelp'),
      key: '?',
      run: actions.openHelp,
    },
    {
      id: 'agent',
      icon: ICONS.agent,
      label: t('connectAiAgent'),
      run: actions.connectAgent,
    },
  ];

  const center = document.createElement('section');
  center.className = 'eh-center';
  center.setAttribute('aria-label', t('welcomeAria'));
  center.innerHTML = `
    <div class="eh-brand">
      <img width="72" height="72" src="/markasso-logo-icon.svg" alt=""/>
      <span class="eh-name">Markasso</span>
    </div>
    <p class="eh-pitch">${t('welcomePitch')}</p>
    <p class="eh-tagline">${t('welcomeTagline').replace('\n', '<br>')}</p>
    <ul class="eh-actions"></ul>
  `;
  const list = center.querySelector('.eh-actions')!;
  root.appendChild(center);
  decorateForSeason(root, center.querySelector<HTMLElement>('.eh-brand')!);

  /** Rebuilds the action list: the cloud row depends on the licence. */
  const renderActions = (): void => {
    list.replaceChildren(
      ...all
        .filter((a) => !a.cloud || cloudActionAvailable(history, a.cloud))
        .map((a) => {
          const li = document.createElement('li');
          const button = document.createElement('button');
          button.type = 'button';
          // The same rows as the main menu's items, icon included.
          button.className = 'menu-item eh-action';
          button.dataset.action = a.id;
          button.innerHTML = `${a.icon}<span class="menu-item-label"></span>${
            a.key ? `<kbd class="wl-kbd">${a.key}</kbd>` : ''
          }`;
          button.querySelector('.menu-item-label')!.textContent = a.label;
          button.addEventListener('click', a.run);
          li.appendChild(button);
          return li;
        }),
    );
  };

  /**
   * Places the labels and draws the arrows. The labels are measured first,
   * while all of them are laid out but invisible (`eh-measuring`); then only
   * those that fit are shown.
   */
  const relayout = (): void => {
    if (root.hidden) return;
    svg.replaceChildren();
    root.classList.add('eh-measuring');
    for (const label of labels.values()) label.hidden = false;
    const inputs: HintInput[] = TARGETS.map((target) => {
      const label = labels.get(target.id)!;
      return {
        id: target.id,
        target: controlRect(document.querySelector(target.selector)),
        label: { width: label.offsetWidth, height: label.offsetHeight },
      };
    });
    for (const label of labels.values()) label.hidden = true;
    root.classList.remove('eh-measuring');
    if (isCompactLayout()) return;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    svg.setAttribute('viewBox', `0 0 ${viewport.width} ${viewport.height}`);
    const centerRect = rectOf(center);
    if (!centerRect) return;
    for (const hint of placeHints(inputs, centerRect, viewport)) {
      const label = labels.get(hint.id)!;
      label.style.left = `${hint.label.x}px`;
      label.style.top = `${hint.label.y}px`;
      label.hidden = false;
      const path = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'path',
      );
      path.setAttribute('d', hint.path);
      svg.appendChild(path);
    }
  };

  const update = (): void => {
    const { present, readOnly } = history;
    const show = hintsVisible({
      elementCount: present.elements.length,
      activeTool: present.appState.activeTool,
      readOnly,
    });
    if (show === !root.hidden) return;
    root.hidden = !show;
    if (show) {
      syncInert();
      renderActions();
      relayout();
    }
  };

  history.subscribe(update);
  // Opening a cloud board changes read-only without a scene change, and a
  // licence change adds or removes the Cloud boards row.
  document.addEventListener('markasso-cloud-change', () => {
    update();
    if (!root.hidden) renderActions();
  });
  window.addEventListener('resize', relayout);
  // The toolbar moves to another dock by rewriting its band variables on
  // the root element: follow it.
  new MutationObserver(relayout).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style'],
  });
  // The top-right row springs into place (morph_row.ts) and islands change
  // size as live chips come and go: place the arrows again once a move ends,
  // so a tip measured mid-animation never ends up inside a control.
  for (const type of ['transitionend', 'animationend'] as const)
    document.addEventListener(type, (e) => {
      if (root.hidden || root.contains(e.target as Node)) return;
      relayout();
    });

  // Behind a modal (What's New, the agent setup, the shortcuts help, the
  // Mermaid import) the actions must leave the tab order. Some dialogs are
  // added and removed, others stay in the page and toggle their display, in
  // or outside the app element: watch both, only while the hints show.
  const syncInert = (): void => {
    if (root.hidden) return;
    root.inert = isModalDialogOpen();
  };
  new MutationObserver(syncInert).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['style', 'hidden', 'open', 'class'],
  });

  appEl.appendChild(root);
  update();
  syncInert();
  // The controls are laid out after this module runs: place the arrows
  // once they exist, and again once the brand font has loaded.
  requestAnimationFrame(relayout);
  void document.fonts?.ready.then(relayout);
}
