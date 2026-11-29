import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Heartbeat } from '../src/io/live_heartbeat';

describe('Heartbeat', () => {
  let pings: number;
  let timeouts: number;
  let beat: Heartbeat;
  beforeEach(() => {
    vi.useFakeTimers();
    pings = 0;
    timeouts = 0;
    beat = new Heartbeat({
      ping: () => pings++,
      onTimeout: () => timeouts++,
      intervalMs: 20_000,
      timeoutMs: 10_000,
    });
  });
  afterEach(() => {
    beat.stop();
    vi.useRealTimers();
  });

  it('pings once per period while the socket answers', () => {
    beat.start();
    vi.advanceTimersByTime(19_999);
    expect(pings).toBe(0);
    vi.advanceTimersByTime(1);
    expect(pings).toBe(1);
    for (let period = 2; period <= 6; period++) {
      beat.pong();
      vi.advanceTimersByTime(20_000);
      expect(pings).toBe(period);
    }
    expect(timeouts).toBe(0);
  });

  it('reports once when a ping goes unanswered, then stops', () => {
    beat.start();
    vi.advanceTimersByTime(20_000 + 10_000);
    expect(timeouts).toBe(1);
    vi.advanceTimersByTime(120_000);
    expect(timeouts).toBe(1);
    expect(pings).toBe(1);
  });

  it('asks again after each wake from sleep, and gives up only on time', () => {
    beat.start();
    vi.advanceTimersByTime(20_000);
    expect(pings).toBe(1);
    // The machine slept twice: each time the timeout check runs late.
    for (const ping of [2, 3]) {
      vi.setSystemTime(Date.now() + 60_000);
      vi.advanceTimersByTime(10_000);
      expect(timeouts).toBe(0);
      expect(pings).toBe(ping);
    }
    // Awake now: a check on time with no pong gives up.
    vi.advanceTimersByTime(10_000);
    expect(timeouts).toBe(1);
  });

  it('does nothing once stopped', () => {
    beat.start();
    beat.stop();
    vi.advanceTimersByTime(120_000);
    expect(pings).toBe(0);
    expect(timeouts).toBe(0);
  });
});
