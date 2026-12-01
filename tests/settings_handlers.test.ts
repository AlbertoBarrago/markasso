import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every handler settings.ts binds with `onActivate('#id', ...)` or
 * `querySelector('#id')!` must target an element its menu markup still
 * renders: a stale id throws while the menu is built and leaves the rest of
 * it (swatches, preferences) unwired.
 */
describe('settings menu handlers', () => {
  it('bind only to ids the menu renders', () => {
    const source = readFileSync(
      resolve(__dirname, '../src/ui/settings.ts'),
      'utf8',
    );
    const bound = new Set(
      [
        ...source.matchAll(/onActivate\('#([\w-]+)'/g),
        ...source.matchAll(/querySelector(?:<\w+>)?\('#([\w-]+)'\)!/g),
      ].map((m) => m[1]!),
    );
    const rendered = new Set(
      [
        ...source.matchAll(/id="([\w-]+)"/g),
        ...source.matchAll(/(?:item|parentItem)\(\s*'([\w-]+)'/g),
      ].map((m) => m[1]!),
    );
    const missing = [...bound].filter((id) => !rendered.has(id));
    expect(missing).toEqual([]);
  });
});
