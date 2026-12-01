import type { Command } from '../commands/commands';
import type { Element } from '../elements/element';
import { isSessionCommand } from '../engine/ephemeral';
import type { History } from '../engine/history';
import {
  attachAgentRequests,
  detachAgentRequests,
  handleRequestAccess,
  handleRequestStatus,
  revokeAgentRequestAccess,
} from './agent_requests';
import type {
  AgentActivity,
  PeerKind,
  RequestAccessMsg,
  RequestStatusMsg,
} from './agent_requests_protocol';
import { randomAnimalName } from './animal_names';
import { LICENSE_KEY } from './cloud';
import { isValidSessionCommand } from './command_validation';
import { Heartbeat } from './live_heartbeat';
import { createCommands, LiveOutbox } from './live_outbox';
import {
  clearCursors,
  setLocalCursorSender,
  syncRemotePeers,
  upsertRemoteCursor,
} from './presence';
import {
  readSessionStorage,
  readStorage,
  writeSessionStorage,
  writeStorage,
} from './safe_storage';

export interface PeerInfo {
  id: string;
  name: string;
  color: string;
  /** Absent from rooms deployed before agent requests. */
  kind?: PeerKind;
  /** Agents only; absent from agents and rooms that predate it. */
  activity?: AgentActivity;
}

export interface LiveOptions {
  roomId?: string;
  name?: string;
  color?: string;
  /** Current content to seed into a fresh room (only used when creating). */
  seedElements?: readonly Element[];
  onPeers?: (peers: PeerInfo[]) => void;
  onStatus?: (connected: boolean) => void;
  /** The room ended the session for this tab; it will not reconnect. */
  onEnded?: (reason: LiveEndReason) => void;
  /** The room refused an edit of this tab: the others did not get it. */
  onRejected?: (reason: LiveRejectReason) => void;
}

/**
 * Why a room refused an edit: too large for one message (a big image), too
 * many edits at once, the room at its size limit, or not applicable.
 */
export type LiveRejectReason = 'too_large' | 'rate' | 'full' | 'invalid';
const REJECT_REASONS: ReadonlySet<string> = new Set([
  'too_large',
  'rate',
  'full',
  'invalid',
]);

/**
 * Why a room closed the session for good: it has no place left, and
 * reconnecting would only repeat the refusal.
 */
export type LiveEndReason = 'full';

interface InitMsg {
  type: 'init';
  self: string;
  commands: Command[];
  peers: PeerInfo[];
  /** The room answers pings (see live_heartbeat.ts). */
  heartbeat?: boolean;
}
interface ApplyMsg {
  type: 'apply';
  command: Command;
  from: string;
}
interface CursorMsg {
  type: 'cursor';
  from: string;
  x: number;
  y: number;
  color: string;
  name: string;
  /** Pressed with the laser pointer; absent otherwise and from old clients. */
  laser?: boolean;
}
interface PresenceMsg {
  type: 'presence';
  peers: PeerInfo[];
}
type ServerMsg =
  | InitMsg
  | { type: 'pong' }
  | ApplyMsg
  | PresenceMsg
  | CursorMsg
  | RequestAccessMsg
  | RequestStatusMsg
  | RejectedMsg;

/** The room refused one of this tab's edits (see LiveRejectReason). */
interface RejectedMsg {
  type: 'rejected';
  reason: unknown;
}

const LIVE_PARAM = 'live';
const NAME_KEY = 'markasso-live-name';
const CLIENT_ID_KEY = 'markasso-live-client-id';
const CLIENT_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;

/**
 * This tab's identity in live rooms, kept in sessionStorage: it survives a
 * reload and every reconnect, so the room keeps the tab's seat, name and
 * agent replies, while two tabs of the same browser are two peers (the room
 * holds one connection per identity, and used to close one of them). It is
 * effectively a secret: only someone who knows it can impersonate the tab.
 */
export function getClientId(): string {
  if (tabClientId) return tabClientId;
  const stored = readSessionStorage(CLIENT_ID_KEY);
  if (stored && CLIENT_ID_RE.test(stored)) tabClientId = stored;
  else renewClientId();
  return tabClientId as string;
}

/**
 * This page's identity once known. Kept in memory as well, so it holds for
 * the life of the page even when sessionStorage cannot be read or written:
 * no new peer on every reconnect, and a renewal always takes effect.
 */
let tabClientId: string | null = null;

/**
 * Gives this tab a new identity. A duplicated tab starts with a copy of the
 * sessionStorage of its original, identity included: when the room says
 * another connection took this identity, this tab takes a new one.
 */
function renewClientId(): void {
  tabClientId = crypto.randomUUID();
  writeSessionStorage(CLIENT_ID_KEY, tabClientId);
}

/** The Markasso Cloud licence stored by the cloud boards flow, if any. */
function storedLicense(): string {
  return readStorage(LICENSE_KEY)?.trim() ?? '';
}

export function getStoredName(): string {
  return readStorage(NAME_KEY)?.trim() ?? '';
}

export function setStoredName(name: string): void {
  writeStorage(NAME_KEY, name.trim());
}

export function getLiveRoomId(): string | null {
  const param = new URLSearchParams(location.search).get(LIVE_PARAM);
  return param && /^[a-zA-Z0-9_-]{3,64}$/.test(param) ? param : null;
}

export function buildLiveRoomUrl(roomId: string): string {
  const url = new URL(location.href);
  // Cloud edit fragments must never be included in a public room invite.
  if (/^\/b\//.test(url.pathname)) {
    url.pathname = '/';
    url.hash = '';
    url.search = '';
  }
  url.searchParams.set(LIVE_PARAM, roomId);
  return url.href;
}

export function generateRoomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from(bytes, (byte) => chars[byte % chars.length] ?? '').join('');
}

const PALETTE = [
  '#a78bfa',
  '#f472b6',
  '#34d399',
  '#60a5fa',
  '#fbbf24',
  '#fb7185',
  '#22d3ee',
  '#a3e635',
];

function randomColor(): string {
  return PALETTE[Math.floor(Math.random() * PALETTE.length)] ?? '#a78bfa';
}

function randomName(): string {
  return randomAnimalName();
}

/** The active live session (if any), so the UI can update the peer's name. */
let activeSession: {
  roomId: string;
  self: PeerInfo;
  send: (msg: unknown) => void;
  emitPeers: () => void;
  leave: () => void;
} | null = null;

/**
 * Leaves the live session this tab is in: closes the socket without
 * reconnecting, stops relaying commands and the cursor, clears the remote
 * cursors and people, and drops `?live=` from the address so a reload does
 * not rejoin. The board stays as it is, as a local copy. Other peers stay in
 * the room. Returns false when there was no session to leave.
 */
export function leaveLiveSession(): boolean {
  const session = activeSession;
  if (!session) return false;
  session.leave();
  return true;
}

/** Subscribers (the people list UIs) notified whenever presence changes. */
const peerListeners = new Set<(others: PeerInfo[], self: PeerInfo) => void>();

/** Subscribe to live-presence changes. Returns an unsubscribe function. */
export function onLivePeers(
  cb: (others: PeerInfo[], self: PeerInfo) => void,
): () => void {
  peerListeners.add(cb);
  return () => {
    peerListeners.delete(cb);
  };
}

/**
 * Name this user shows in the live session: the session's own (possibly a
 * random animal name) while one is open, else the stored name.
 */
export function getLiveName(): string {
  return activeSession?.self.name ?? getStoredName();
}

/** Room of the live session this tab is in, or null outside one. */
export function getActiveLiveRoomId(): string | null {
  return activeSession?.roomId ?? null;
}

/**
 * Link to the live session this tab is in, or null outside one. Rebuilt from
 * the room id because a session started from the toolbar never puts it in
 * the address bar.
 */
export function getLiveSessionUrl(): string | null {
  return activeSession ? buildLiveRoomUrl(activeSession.roomId) : null;
}

/**
 * Update the current live session's display name and broadcast it to peers.
 * Persists the name locally and is a no-op when not in a live session.
 */
export function setLiveName(name: string): void {
  const trimmed = name.trim();
  if (!trimmed) return;
  setStoredName(trimmed);
  const session = activeSession;
  if (!session) return;
  session.self.name = trimmed;
  session.send({ type: 'presence', name: trimmed, color: session.self.color });
  session.emitPeers();
}

/**
 * Connect the given History to a live session. Local persistent commands are
 * forwarded to the room; commands from other peers are applied via
 * `history.applyRemote` (no undo pollution, no echo). Undo is per-user: it
 * reaches peers as the PATCH_ELEMENTS it produces, like any other command.
 */
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 10000;
/** Close codes the room uses (src/worker.ts) when it ends a session. */
const CLOSE_REPLACED = 1000;
const CLOSE_ROOM_FULL = 1013;
/** Close code this tab reports when the room stopped answering pings. */
const CLOSE_HEARTBEAT_TIMEOUT = 4000;
/** How long a socket given up on may take to report its close. */
const CLOSE_WAIT_MS = 2000;

export function joinLiveSession(
  history: History,
  opts: LiveOptions = {},
): void {
  const requestedRoomId = opts.roomId ?? getLiveRoomId();
  if (!requestedRoomId) return;
  const roomId: string = requestedRoomId;

  const peers = new Map<string, PeerInfo>();
  const isSeeder = opts.seedElements !== undefined;
  const seedElements = opts.seedElements ?? [];
  // The starting board seeds the room only on the first `init`. A reconnect
  // that finds the room empty (cleared and compacted, or reclaimed while the
  // tab slept) republishes the board as it is now: replaying the starting
  // board would bring back shapes deleted since then.
  let seeded = false;
  const self: PeerInfo = {
    id: '',
    name: opts.name ?? (getStoredName() || randomName()),
    color: opts.color ?? randomColor(),
  };
  let ws: WebSocket | null = null;
  let ready = false;
  let reconnectAttempt = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let left = false;

  function send(msg: unknown): void {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }
  // Scene commands go through the outbox, paced to the room's quota.
  const outbox = new LiveOutbox({
    send: (command) => send({ type: 'command', command }),
  });

  const emitPeers = (): void => {
    const others = [...peers.values()];
    opts.onPeers?.(others);
    for (const cb of peerListeners) cb(others, self);
  };

  /**
   * Proves the stored licence so this tab may message agents. Without one
   * there is nothing to ask: the room never grants access by default.
   */
  function authorizeRequests(): void {
    const license = storedLicense();
    if (license) send({ type: 'auth', license });
  }

  /** The licence was stored or removed while in the session. */
  function onLicenseChange(): void {
    if (!ready) return;
    if (storedLicense()) authorizeRequests();
    else {
      // An empty key makes the room drop the access it granted before.
      send({ type: 'auth', license: '' });
      revokeAgentRequestAccess();
    }
  }
  document.addEventListener('markasso-cloud-change', onLicenseChange);

  function leave(): void {
    // Edits already applied here still reach the peers, socket permitting.
    outbox.drain();
    left = true;
    heartbeat?.stop();
    ready = false;
    document.removeEventListener('markasso-cloud-change', onLicenseChange);
    detachAgentRequests();
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    const socket = ws;
    ws = null;
    if (socket) {
      // Detach first: the close handler would otherwise schedule a reconnect.
      socket.onclose = null;
      socket.onerror = null;
      socket.onmessage = null;
      try {
        socket.close(1000, 'left');
      } catch {
        /* already closing */
      }
    }
    history.setOnCommand(undefined);
    setLocalCursorSender(null);
    clearCursors();
    peers.clear();
    emitPeers();
    if (activeSession?.leave === leave) activeSession = null;
    const url = new URL(location.href);
    if (url.searchParams.has(LIVE_PARAM)) {
      url.searchParams.delete(LIVE_PARAM);
      window.history.replaceState(window.history.state, '', url);
    }
  }

  activeSession = { roomId, self, send, emitPeers, leave };

  // When connected, our own pointer moves broadcast through this sender.
  // Registered once: it survives reconnects since `send` always targets the
  // current socket and is a no-op while disconnected.
  setLocalCursorSender((cursor) => {
    send({ type: 'cursor', ...cursor, name: self.name, color: self.color });
  });
  attachAgentRequests(roomId, send);

  history.setOnCommand((command) => {
    if (!ready || !isSessionCommand(command)) return;
    outbox.push(command);
  });

  function applyPeers(list: PeerInfo[]): void {
    peers.clear();
    for (const peer of list) {
      if (peer.id !== self.id) peers.set(peer.id, peer);
    }
    emitPeers();
  }

  function scheduleReconnect(): void {
    if (left || reconnectTimer) return;
    const delay = Math.min(
      RECONNECT_BASE_MS * 2 ** reconnectAttempt,
      RECONNECT_MAX_MS,
    );
    reconnectAttempt++;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  /** Watches the socket in the room, when the room answers pings. */
  let heartbeat: Heartbeat | null = null;
  /** Sockets whose close was handled, so it is never handled twice. */
  const closedSockets = new WeakSet<WebSocket>();

  function connect(): void {
    if (left) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/session/ws?room=${encodeURIComponent(roomId)}&clientId=${encodeURIComponent(getClientId())}`;
    const socket = new WebSocket(url);
    ws = socket;

    socket.onopen = () => {
      send({ type: 'presence', name: self.name, color: self.color });
      // The room forgets licences on disconnect: prove it on every connect.
      authorizeRequests();
    };

    socket.onmessage = (event: MessageEvent) => {
      let msg: ServerMsg;
      try {
        msg = JSON.parse(String(event.data)) as ServerMsg;
      } catch {
        return;
      }
      if (msg.type === 'init') {
        // Only now is the peer in the room: a socket the room opens and then
        // refuses must not reset the backoff.
        reconnectAttempt = 0;
        ready = true;
        self.id = msg.self;
        // Connected once in the room, not on open: the room admits a peer on
        // its first message, and edits only reach it from here on.
        opts.onStatus?.(true);

        if (msg.commands.length > 0) {
          // Room already has content: it is authoritative — adopt it. On a
          // reconnect this also re-syncs anything missed while offline, at
          // the cost of any local edit made purely during the outage (never
          // reached the room log, so it isn't replayed).
          history.resetForLiveReplay(
            msg.commands.filter(isValidSessionCommand),
          );
        } else if (!isSeeder) {
          // Fresh/empty room and we have nothing to seed: start clean. The
          // seeder keeps its board, which it publishes below.
          history.resetForLiveReplay([]);
        }

        // Seeding: a brand-new room created from local content. Publish the
        // current elements so later joiners see them. Echo is suppressed by the
        // server, so the creator keeps the view they already had.
        if (isSeeder && msg.commands.length === 0) {
          const elements = seeded ? history.present.elements : seedElements;
          for (const command of createCommands(elements, { validOnly: true }))
            outbox.push(command);
        }
        seeded = true;

        applyPeers(msg.peers);
        if (msg.heartbeat === true) watch(socket);
      } else if (msg.type === 'pong') {
        if (ws === socket) heartbeat?.pong();
      } else if (msg.type === 'apply') {
        // Bare UNDO/REDO from an outdated client: see isSessionCommand.
        if (
          isSessionCommand(msg.command) &&
          isValidSessionCommand(msg.command)
        ) {
          try {
            history.applyRemote(msg.command);
          } catch (error) {
            console.error('Skipped a live command that failed to apply', error);
          }
        }
      } else if (msg.type === 'cursor') {
        upsertRemoteCursor(msg.from, {
          x: msg.x,
          y: msg.y,
          color: msg.color,
          name: msg.name,
          laser: msg.laser === true,
        });
      } else if (msg.type === 'presence') {
        applyPeers(msg.peers);
        syncRemotePeers(msg.peers);
      } else if (msg.type === 'request_access') {
        handleRequestAccess(msg);
      } else if (msg.type === 'request_status') {
        handleRequestStatus(msg);
      } else if (
        msg.type === 'rejected' &&
        typeof msg.reason === 'string' &&
        REJECT_REASONS.has(msg.reason)
      ) {
        opts.onRejected?.(msg.reason as LiveRejectReason);
      }
    };

    socket.onclose = (event) => {
      closedSockets.add(socket);
      closed(event);
    };
    socket.onerror = () => {
      try {
        socket.close();
      } catch {
        /* noop */
      }
    };
  }

  /**
   * Pings `socket` while it is in the room. No answer in time means it died
   * without a close event (a laptop that slept, a network change): it is
   * handled as closed right away, without waiting for a close that may take
   * long to come, and its own late events are detached.
   */
  function watch(socket: WebSocket): void {
    // A callback of the init (onStatus, onPeers) may have left already.
    if (left || ws !== socket) return;
    heartbeat?.stop();
    heartbeat = new Heartbeat({
      ping: () => {
        if (ws === socket) send({ type: 'ping' });
      },
      onTimeout: () => {
        if (ws !== socket || left) return;
        // Closed first: a close the room sent meanwhile (replaced, say)
        // still arrives with its code. A dead socket may never report its
        // close, so after a moment it is handled as closed anyway.
        try {
          socket.close(CLOSE_HEARTBEAT_TIMEOUT, 'heartbeat timeout');
        } catch {
          /* already closing */
        }
        setTimeout(() => {
          if (ws !== socket || left || closedSockets.has(socket)) return;
          closedSockets.add(socket);
          socket.onclose = null;
          socket.onerror = null;
          socket.onmessage = null;
          closed({
            code: CLOSE_HEARTBEAT_TIMEOUT,
            reason: 'heartbeat timeout',
          });
        }, CLOSE_WAIT_MS);
      },
    });
    heartbeat.start();
  }

  /** The socket closed (or was given up on): end the session or retry. */
  function closed(event: { code: number; reason: string }): void {
    heartbeat?.stop();
    heartbeat = null;
    ready = false;
    // Not sent: the room's log replaces this board when it reconnects.
    outbox.clear();
    revokeAgentRequestAccess();
    clearCursors();
    if (event.code === CLOSE_ROOM_FULL) {
      leave();
      opts.onEnded?.('full');
      return;
    }
    if (event.code === CLOSE_REPLACED && event.reason === 'replaced') {
      // Another tab holds this identity (a duplicate of this one): this
      // tab becomes a peer of its own instead of ending the session.
      renewClientId();
      reconnectAttempt = 0;
    }
    opts.onStatus?.(false);
    scheduleReconnect();
  }

  connect();
}
