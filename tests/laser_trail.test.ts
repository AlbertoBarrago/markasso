import { describe, expect, it } from 'vitest';
import {
  easeOut,
  LASER_DECAY_LENGTH,
  LASER_DECAY_MS,
  LASER_WIDTH,
  LaserTrail,
} from '../src/tools/laser_trail';

function drawLine(trail: LaserTrail, points: number, time = 0): void {
  trail.start(0, 0, time);
  for (let i = 1; i < points; i++) trail.add(i * 10, 0, time);
}

describe('LaserTrail', () => {
  it('draws the head of a fresh stroke at full width', () => {
    const trail = new LaserTrail();
    drawLine(trail, 5);
    const segments = trail.segments(0);
    expect(segments).toHaveLength(4);
    expect(segments.at(-1)!.width).toBeCloseTo(LASER_WIDTH, 5);
  });

  it('thins towards the tail and drops points far behind the head', () => {
    const trail = new LaserTrail();
    drawLine(trail, LASER_DECAY_LENGTH + 20);
    const widths = trail.segments(0).map((s) => s.width);
    // Strictly thinner going back from the head, nothing beyond the decay length.
    expect(widths.length).toBeLessThan(LASER_DECAY_LENGTH);
    for (let i = 1; i < widths.length; i++)
      expect(widths[i]!).toBeGreaterThanOrEqual(widths[i - 1]!);
  });

  it('fades with age and is gone after the decay time', () => {
    const trail = new LaserTrail();
    drawLine(trail, 5);
    trail.end();
    const half = trail.segments(LASER_DECAY_MS / 2).at(-1)!.width;
    expect(half).toBeCloseTo(LASER_WIDTH * easeOut(0.5), 5);
    expect(trail.prune(LASER_DECAY_MS + 1)).toBe(false);
    expect(trail.segments(LASER_DECAY_MS + 1)).toEqual([]);
  });

  it('keeps two presses as separate strokes', () => {
    const trail = new LaserTrail();
    trail.start(0, 0, 0);
    trail.add(10, 0, 0);
    trail.end();
    trail.start(100, 100, 0);
    trail.add(110, 100, 0);
    const segments = trail.segments(0);
    expect(segments).toHaveLength(2);
    // No segment joins the end of the first stroke to the second.
    expect(segments.some((s) => s.from.x === 10 && s.to.x === 110)).toBe(false);
  });

  it('ignores points added while not pressed', () => {
    const trail = new LaserTrail();
    trail.add(10, 10, 0);
    expect(trail.segments(0)).toEqual([]);
    expect(trail.active).toBe(false);
  });
});
