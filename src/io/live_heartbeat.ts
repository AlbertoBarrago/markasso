/**
 * Liveness check for a live room socket, shared by the app and the MCP
 * server. A socket can die without a close event (a laptop that slept, a
 * network change, a proxy that dropped it): the peer then looks connected
 * and its edits go nowhere. Rooms that advertise `heartbeat: true` in their
 * `init` answer `{ type: 'ping' }` with `{ type: 'pong' }`; the client pings
 * on a fixed period and treats a missing answer as a dropped connection.
 */

/** How long after a pong (or the start) the next ping goes out. */
export const HEARTBEAT_INTERVAL_MS = 20_000;
/** How long a ping may wait for its pong. */
export const HEARTBEAT_TIMEOUT_MS = 10_000;
/**
 * How late the timeout check may run before it counts as a wake from sleep
 * (timers do not run while a machine or a background tab sleeps): the old
 * ping then proves nothing, and a fresh one gets a full timeout.
 */
const SLEEP_SLACK_MS = 5_000;

export interface HeartbeatOptions {
  /** Sends one ping on the socket being watched. */
  readonly ping: () => void;
  /** No pong in time: the socket is gone. Called once; the beat stops. */
  readonly onTimeout: () => void;
  readonly intervalMs?: number;
  readonly timeoutMs?: number;
  /** Clock, for tests. */
  readonly now?: () => number;
}

type Timer = ReturnType<typeof setTimeout>;

/** Pings one socket on a period and reports when it stops answering. */
export class Heartbeat {
  private readonly intervalMs: number;
  private readonly timeoutMs: number;
  private readonly now: () => number;
  private nextPing: Timer | null = null;
  private deadline: Timer | null = null;
  private pingSentAt = 0;
  /** A fresh ping already followed a wake from sleep. */
  private retried = false;
  private stopped = true;

  constructor(private readonly options: HeartbeatOptions) {
    this.intervalMs = options.intervalMs ?? HEARTBEAT_INTERVAL_MS;
    this.timeoutMs = options.timeoutMs ?? HEARTBEAT_TIMEOUT_MS;
    this.now = options.now ?? Date.now;
  }

  /** Starts, or restarts, the period. */
  start(): void {
    this.stop();
    this.stopped = false;
    this.armPing();
  }

  /** The socket answered: the next ping waits a full period. */
  pong(): void {
    if (this.stopped) return;
    this.clear('deadline');
    this.retried = false;
    this.armPing();
  }

  stop(): void {
    this.stopped = true;
    this.clear('nextPing');
    this.clear('deadline');
  }

  private armPing(): void {
    this.clear('nextPing');
    this.nextPing = unref(setTimeout(() => this.ping(), this.intervalMs));
  }

  private ping(): void {
    if (this.stopped) return;
    this.nextPing = null;
    this.pingSentAt = this.now();
    this.options.ping();
    this.clear('deadline');
    this.deadline = unref(setTimeout(() => this.check(), this.timeoutMs));
  }

  private check(): void {
    if (this.stopped) return;
    this.deadline = null;
    const late = this.now() - this.pingSentAt - this.timeoutMs;
    if (late > SLEEP_SLACK_MS && !this.retried) {
      // Woke from sleep: the ping may never have had a chance. Ask again.
      this.retried = true;
      this.ping();
      return;
    }
    this.stop();
    this.options.onTimeout();
  }

  private clear(which: 'nextPing' | 'deadline'): void {
    const timer = this[which];
    if (timer) clearTimeout(timer);
    this[which] = null;
  }
}

/** In Node, a timer must not keep the process alive on its own. */
function unref(timer: Timer): Timer {
  (timer as { unref?: () => void }).unref?.();
  return timer;
}
