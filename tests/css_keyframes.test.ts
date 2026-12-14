import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../src', import.meta.url));

/** Every .css file under src/, recursively. */
function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith('.css') ? [path] : [];
  });
}

describe('CSS keyframes', () => {
  /**
   * Dialogs remove their overlay on `animationend`: an animation that names
   * missing keyframes never runs, so the event never fires and the dialog
   * can no longer be closed (912d6e2 dropped keyframes still in use).
   */
  it('defines every keyframes name an animation refers to', () => {
    const css = cssFiles(SRC)
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    const defined = new Set(
      [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]),
    );
    // Shorthands in this codebase put the name first (`animation: x 0.2s`).
    const used = [...css.matchAll(/animation(?:-name)?\s*:\s*([\w-]+)/g)].map(
      (m) => m[1],
    );

    expect(used.length).toBeGreaterThan(0);
    for (const name of used) {
      if (name === 'none') continue;
      expect(defined, `@keyframes ${name}`).toContain(name);
    }
  });
});
