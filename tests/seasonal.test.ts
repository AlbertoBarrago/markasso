import { describe, expect, it } from 'vitest';
import { isFestiveSeason } from '../src/ui/seasonal';

/** Local time, as the visitor's clock shows it. `month` is 1-based. */
const at = (year: number, month: number, day: number, h = 12, m = 0) =>
  new Date(year, month - 1, day, h, m);

describe('isFestiveSeason', () => {
  it('starts on 8 December', () => {
    expect(isFestiveSeason(at(2026, 12, 7, 23, 59))).toBe(false);
    expect(isFestiveSeason(at(2026, 12, 8, 0, 0))).toBe(true);
  });

  it('runs across the new year', () => {
    expect(isFestiveSeason(at(2026, 12, 31))).toBe(true);
    expect(isFestiveSeason(at(2027, 1, 1))).toBe(true);
  });

  it('ends after 10 January', () => {
    expect(isFestiveSeason(at(2027, 1, 10, 23, 59))).toBe(true);
    expect(isFestiveSeason(at(2027, 1, 11, 0, 0))).toBe(false);
  });

  it('comes back every year and is off the rest of it', () => {
    expect(isFestiveSeason(at(2030, 12, 25))).toBe(true);
    for (let month = 2; month <= 11; month++)
      expect(isFestiveSeason(at(2027, month, 9))).toBe(false);
  });
});
