import { describe, expect, it } from 'vitest';
import { isBefanaSeason, isFestiveSeason } from '../src/ui/seasonal';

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

describe('isBefanaSeason', () => {
  it('starts on 2 January', () => {
    expect(isBefanaSeason(at(2027, 1, 1, 23, 59))).toBe(false);
    expect(isBefanaSeason(at(2027, 1, 2, 0, 0))).toBe(true);
  });

  it('ends with the festive season', () => {
    expect(isBefanaSeason(at(2027, 1, 10, 23, 59))).toBe(true);
    expect(isBefanaSeason(at(2027, 1, 11, 0, 0))).toBe(false);
  });

  it('leaves December and the other months alone', () => {
    for (let month = 2; month <= 12; month++)
      expect(isBefanaSeason(at(2027, month, 6))).toBe(false);
  });
});
