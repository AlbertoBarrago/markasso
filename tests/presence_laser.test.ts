import { afterEach, describe, expect, it } from 'vitest';
import {
  clearCursors,
  remoteLaserTrails,
  upsertRemoteCursor,
} from '../src/io/presence';

const peer = { color: '#22c55e', name: 'Otter' };

afterEach(() => clearCursors());

describe('remote laser trails', () => {
  it('draws a peer trail in its color while the laser is pressed', () => {
    upsertRemoteCursor('p1', { ...peer, x: 0, y: 0, laser: true });
    upsertRemoteCursor('p1', { ...peer, x: 10, y: 0, laser: true });
    upsertRemoteCursor('p1', { ...peer, x: 20, y: 0, laser: true });
    const trails = remoteLaserTrails(performance.now());
    expect(trails).toHaveLength(1);
    expect(trails[0]!.color).toBe('#22c55e');
    expect(trails[0]!.trail.segments(performance.now())).toHaveLength(2);
  });

  it('ends the stroke on release, so the next press starts a new one', () => {
    upsertRemoteCursor('p1', { ...peer, x: 0, y: 0, laser: true });
    upsertRemoteCursor('p1', { ...peer, x: 10, y: 0, laser: true });
    upsertRemoteCursor('p1', { ...peer, x: 10, y: 0 });
    upsertRemoteCursor('p1', { ...peer, x: 100, y: 0, laser: true });
    const trail = remoteLaserTrails(performance.now())[0]!.trail;
    const segments = trail.segments(performance.now());
    expect(segments.some((s) => s.from.x === 10 && s.to.x === 100)).toBe(false);
  });

  it('draws nothing for a plain cursor and drops trails with the peers', () => {
    upsertRemoteCursor('p2', { ...peer, x: 0, y: 0 });
    expect(remoteLaserTrails(performance.now())).toEqual([]);
    upsertRemoteCursor('p3', { ...peer, x: 0, y: 0, laser: true });
    clearCursors();
    expect(remoteLaserTrails(performance.now())).toEqual([]);
  });
});
