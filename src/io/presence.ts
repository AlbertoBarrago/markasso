import { LASER_COLOR, LaserTrail } from '../tools/laser_trail';
import type { PeerInfo } from './realtime';

export interface RemoteCursor {
  x: number;
  y: number;
  color: string;
  name: string;
  /** Pressed with the laser pointer: its trail is drawn in `color`. */
  laser?: boolean;
}

/** Store of remote peers' cursors + the callback that sends our own cursor. */
const cursors = new Map<string, RemoteCursor>();
/** Each peer's laser trail, fed by its cursor messages while pressed. */
const laserTrails = new Map<string, LaserTrail>();
const listeners = new Set<() => void>();

let localSender:
  | ((cursor: { x: number; y: number; laser?: boolean }) => void)
  | null = null;
/** The laser state last sent: a change is sent at once, unthrottled. */
let lastLaser = false;

// Throttle our own broadcasts so mousemove never floods the socket.
let lastSent = 0;
const CURSOR_THROTTLE_MS = 40;

function emit(): void {
  for (const listener of listeners) listener();
}

/** Register to be notified when remote cursors change (canvas re-render). */
export function subscribeCursors(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Attach the live-session socket (sets a no-op when no session is active). */
export function setLocalCursorSender(
  send: ((cursor: { x: number; y: number; laser?: boolean }) => void) | null,
): void {
  localSender = send;
}

/**
 * Called on local pointer move. Throttled; no-op when not in a live session.
 * `laser` is true while the laser pointer is pressed: pressing and releasing
 * are sent at once, so a peer's trail starts and ends where ours does.
 */
export function sendLocalCursor(x: number, y: number, laser = false): void {
  if (!localSender) return;
  const now = performance.now();
  if (laser === lastLaser && now - lastSent < CURSOR_THROTTLE_MS) return;
  lastSent = now;
  lastLaser = laser;
  localSender(laser ? { x, y, laser } : { x, y });
}

export function upsertRemoteCursor(
  id: string,
  cursor: {
    x: number;
    y: number;
    color: string;
    name: string;
    laser?: boolean;
  },
): void {
  const prev = cursors.get(id);
  // Laser trail: start on press, extend while pressed, end on release.
  const laser = cursor.laser === true;
  let trail = laserTrails.get(id);
  if (laser) {
    if (!trail) {
      trail = new LaserTrail();
      laserTrails.set(id, trail);
    }
    if (trail.active) trail.add(cursor.x, cursor.y, performance.now());
    else trail.start(cursor.x, cursor.y, performance.now());
  } else if (trail?.active) {
    trail.add(cursor.x, cursor.y, performance.now());
    trail.end();
  }
  if (
    prev &&
    prev.x === cursor.x &&
    prev.y === cursor.y &&
    prev.color === cursor.color &&
    prev.name === cursor.name &&
    (prev.laser === true) === laser
  ) {
    return;
  }
  cursors.set(id, { ...cursor });
  emit();
}

/** Remove peers that left; refresh name/color from the authoritative peers list. */
export function syncRemotePeers(peers: readonly PeerInfo[]): void {
  const ids = new Set(peers.map((p) => p.id));
  let changed = false;
  for (const id of [...cursors.keys()]) {
    if (!ids.has(id)) {
      cursors.delete(id);
      laserTrails.delete(id);
      changed = true;
    }
  }
  for (const peer of peers) {
    const c = cursors.get(peer.id);
    if (c && (c.color !== peer.color || c.name !== peer.name)) {
      c.color = peer.color;
      c.name = peer.name;
      changed = true;
    }
  }
  if (changed) emit();
}

export function clearCursors(): void {
  laserTrails.clear();
  if (cursors.size === 0) return;
  cursors.clear();
  emit();
}

/**
 * Peers' laser trails with their colors, after dropping what has faded.
 * Called every frame while any is left (canvas_view.ts).
 */
export function remoteLaserTrails(
  now: number,
): { trail: LaserTrail; color: string }[] {
  const out: { trail: LaserTrail; color: string }[] = [];
  for (const [id, trail] of laserTrails) {
    if (!trail.prune(now) && !trail.active) {
      laserTrails.delete(id);
      continue;
    }
    out.push({ trail, color: cursors.get(id)?.color ?? LASER_COLOR });
  }
  return out;
}

export function getRemoteCursors(): RemoteCursor[] {
  return [...cursors.values()];
}
