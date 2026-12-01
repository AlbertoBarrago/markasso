import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * With `not_found_handling` set, only the `run_worker_first` paths reach the
 * worker: a path missing there is answered by the static assets (and the
 * single-page fallback) instead, so the worker's redirects never run.
 */
describe('wrangler routing', () => {
  it('runs the worker first for the retired Mac paths', () => {
    const config = readFileSync(
      resolve(__dirname, '../wrangler.jsonc'),
      'utf8',
    );
    const match = /"run_worker_first":\s*(\[[^\]]*\])/.exec(config);
    const paths: string[] = JSON.parse(match?.[1] ?? '[]');
    expect(paths).toEqual(
      expect.arrayContaining(['/mac', '/mac/*', '/download/*']),
    );
  });
});
