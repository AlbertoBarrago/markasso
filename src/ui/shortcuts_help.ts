const isMac = navigator.platform.toUpperCase().includes('MAC');
const mod = isMac ? '⌘' : 'Ctrl+';

type ShortcutEntry = { label: string; key: string };
type ShortcutSection = { title: string; items: ShortcutEntry[] };

const SECTIONS: ShortcutSection[] = [
  {
    title: 'Tools',
    items: [
      { label: 'Hand', key: 'H / Space' },
      { label: 'Select', key: 'V / 1' },
      { label: 'Rectangle', key: 'R / 2' },
      { label: 'Rhombus', key: 'D / 3' },
      { label: 'Ellipse', key: 'E / 4' },
      { label: 'Line / Arrowheads', key: 'A / L / 5' },
      { label: 'Pen', key: 'P / 6' },
      { label: 'Text', key: 'T / 7' },
      { label: 'Sticky note', key: 'N' },
      { label: 'Flowchart shape', key: 'S' },
      { label: 'Library (shapes and icons)', key: 'I' },
      { label: 'Eraser', key: '0' },
      { label: 'Laser pointer', key: 'K' },
      { label: 'Tool lock', key: 'Q' },
    ],
  },
  {
    title: 'Edit',
    items: [
      { label: 'Undo', key: `${mod}Z` },
      { label: 'Redo', key: isMac ? '⌘⇧Z' : 'Ctrl+Y' },
      { label: 'Select all', key: `${mod}A` },
      { label: 'Duplicate', key: `${mod}D` },
      { label: 'Cut', key: `${mod}X` },
      { label: 'Copy', key: `${mod}C` },
      { label: 'Paste', key: `${mod}V` },
      { label: 'Delete', key: 'Del / ⌫' },
    ],
  },
  {
    title: 'Organize',
    items: [
      // macOS browsers keep ⇧⌘[ / ] for switching tabs.
      { label: 'Bring to front', key: isMac ? '⌥⌘]' : 'Ctrl+Shift+]' },
      { label: 'Send to back', key: isMac ? '⌥⌘[' : 'Ctrl+Shift+[' },
      { label: 'Group', key: `${mod}G` },
      { label: 'Ungroup', key: `${mod}⇧G` },
      { label: 'Lock / Unlock', key: `${mod}⇧L` },
    ],
  },
  {
    title: 'View',
    items: [
      { label: 'Preferences', key: `${mod},` },
      { label: 'Cloud boards', key: `${mod}⇧O` },
      { label: 'Toggle grid', key: 'G' },
      { label: 'Toggle minimap', key: 'M' },
      { label: 'Zoom to fit', key: 'Shift+1 / F' },
      { label: 'Zoom to selection', key: 'Shift+2' },
      { label: 'Zoom in', key: `${mod}+` },
      { label: 'Zoom out', key: `${mod}−` },
      { label: 'Reset zoom', key: 'Shift+0' },
      { label: 'Hide UI', key: '\\' },
    ],
  },
  {
    title: 'Navigation',
    items: [
      { label: 'Cancel / Deselect', key: 'Esc' },
      { label: 'Keyboard shortcuts', key: '?' },
    ],
  },
];

function buildModal(): HTMLElement {
  const overlay = document.createElement('div');
  overlay.id = 'shortcuts-help';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Keyboard shortcuts');

  const sectionsHtml = SECTIONS.map(
    (section) => `
    <div class="sh-section">
      <h3 class="sh-section-title">${section.title}</h3>
      <ul class="sh-list">
        ${section.items
          .map(
            (item) => `
          <li class="sh-row">
            <span class="sh-label">${item.label}</span>
            <kbd class="sh-kbd">${item.key}</kbd>
          </li>
        `,
          )
          .join('')}
      </ul>
    </div>
  `,
  ).join('');

  overlay.innerHTML = `
    <div class="ui-card sh-card">
      <div class="sh-header">
        <span class="sh-title">Keyboard shortcuts</span>
        <button class="sh-close" aria-label="Close">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="1" y1="1" x2="13" y2="13"/><line x1="13" y1="1" x2="1" y2="13"/>
          </svg>
        </button>
      </div>
      <div class="sh-body">
        ${sectionsHtml}
      </div>
    </div>
  `;

  return overlay;
}

let overlayEl: HTMLElement | null = null;

function open(appEl: HTMLElement): void {
  if (overlayEl) return;
  overlayEl = buildModal();
  // Keyboard users land on Close and get their place back on dismissal.
  const previous =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  const dismiss = (): void => {
    if (!overlayEl) return;
    overlayEl.classList.add('sh-out');
    overlayEl.addEventListener(
      'animationend',
      () => {
        overlayEl?.remove();
        overlayEl = null;
        if (previous?.isConnected) previous.focus();
      },
      { once: true },
    );
    document.removeEventListener('keydown', onKey);
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' || e.key === '?') {
      e.preventDefault();
      dismiss();
    }
  };

  overlayEl.querySelector('.sh-close')!.addEventListener('click', dismiss);
  overlayEl.addEventListener('click', (e) => {
    if (e.target === overlayEl) dismiss();
  });
  document.addEventListener('keydown', onKey);

  appEl.appendChild(overlayEl);
  overlayEl.querySelector<HTMLElement>('.sh-close')?.focus();
}

/** Binds `?` to the shortcuts help; returns a way to open it from the UI. */
export function initShortcutsHelp(appEl: HTMLElement): { open: () => void } {
  window.addEventListener('keydown', (e) => {
    if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
      e.preventDefault();
      if (overlayEl) return; // already open, let the inner handler close it
      open(appEl);
    }
  });
  return { open: () => open(appEl) };
}
