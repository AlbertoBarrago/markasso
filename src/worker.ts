import { isSessionCommand } from './engine/ephemeral';
import {
  type AgentActivity,
  type AgentRequestMsg,
  type AgentRequestRejection,
  isAgentActivity,
  MAX_AGENT_REPLY_CHARS,
  MAX_AGENT_REQUEST_CHARS,
  MAX_REPLIES_PER_REQUEST,
  type PeerKind,
  REQUEST_REF_RE,
  type RequestAccessMsg,
  type RequestStatusMsg,
  sanitizeReplyElements,
} from './io/agent_requests_protocol';
import { randomAnimalName } from './io/animal_names';
import { validateElements } from './io/element_validation';
import {
  buildIssueBody,
  buildIssueTitle,
  validateReport,
} from './io/report_validation';
import { boardRequest, purgeBoards } from './worker/boards';
import { clientKey } from './worker/client_key';
import { licenseCheck, licenseKeyValid } from './worker/license';
import { purgeReportQuotas, takeReportSlot } from './worker/report_quota';
import { RoomLog } from './worker/room_log';

const ID_LENGTH = 8;
const ID_CHARS =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const TTL_SECONDS = 60 * 60 * 24 * 90;
const MAX_REQUEST_BYTES = 1_000_000;

function generateId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
  return Array.from(bytes, (byte) => ID_CHARS[byte % ID_CHARS.length]).join('');
}

// ── Realtime sessions (Durable Object) ───────────────────────────────────────

interface PeerInfo {
  id: string;
  name: string;
  color: string;
  kind: PeerKind;
  /** Agents only, set by the agent itself (see AgentActivity). */
  activity?: AgentActivity;
}

const LAST_ACTIVITY_KEY = 'lastActivity';
const ROOM_ID_RE = /^[a-zA-Z0-9_-]{3,64}$/;
const CLIENT_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const MAX_PEERS = 20;
/** Why the room refused a command (see SessionRoom.reject). */
type RejectReason = 'too_large' | 'rate' | 'full' | 'invalid';
const CMD_WINDOW_MS = 5000;
const MAX_CMD_PER_WINDOW = 200;
const MAX_MSG_BYTES = 512 * 1024;
/** Requests a person may send to agents per window (see agent_requests_protocol). */
const REQUEST_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 6;
/** Licence checks one browser peer may ask for per connection. */
const MAX_AUTH_ATTEMPTS = 5;
/** Licence checks the whole room may ask for per window (fresh clientIds). */
const AUTH_WINDOW_MS = 60_000;
const MAX_AUTH_PER_WINDOW = 30;
/** Requests whose sender is remembered for routing agent replies. */
const MAX_TRACKED_REQUESTS = 200;
/** How long a gated agent has to send its `auth` message after connecting. */
const AGENT_AUTH_TIMEOUT_MS = 5000;
/** How long any other peer has to send its first message (see awaitFirstFrame). */
const FIRST_FRAME_TIMEOUT_MS = 10_000;
/**
 * Close code for a socket that never sent a message: clients retry. Clients
 * must speak first (the app and the MCP server send presence on open).
 */
const CLOSE_NO_FIRST_FRAME = 4408;
/** Messages held while a peer is admitted (admission takes a moment). */
const MAX_QUEUED_FRAMES = 50;
/** Set by the Worker on the request it forwards to a room; never trusted from clients. */
const PEER_KIND_HEADER = 'X-Markasso-Peer';
/** WebSocket close code for a live agent without a valid licence. */
const CLOSE_LICENCE_REQUIRED = 4402;
/** A room is "inactive" when it has no connected peers and no activity for this long. */
const INACTIVE_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
/** KV prefix used to enumerate live rooms for the daily cleanup cron. */
const ROOM_INDEX_PREFIX = 'room:';
/**
 * Rooms the daily cleanup checks per run, one subrequest each: the rest wait
 * for the next run, which resumes from the cursor saved under
 * ROOM_CLEANUP_CURSOR_KEY. Rooms are reclaimed after 7 idle days, so a sweep
 * spread over a few days is fine.
 */
const ROOMS_PER_CLEANUP = 400;
const ROOM_CLEANUP_CURSOR_KEY = 'cron:room-cleanup-cursor';
const ROOM_INDEX_TTL = 90 * 24 * 60 * 60; // 90 days

/**
 * Pure inactivity check, extracted so the cleanup policy is unit-testable.
 * A room is only reclaimed when nobody is connected AND it has been idle
 * longer than the threshold.
 */
export function isRoomInactive(
  now: number,
  lastActivity: number,
  connectedPeers: number,
  thresholdMs: number,
): boolean {
  return connectedPeers === 0 && now - lastActivity > thresholdMs;
}

/** One connection attempt on its way into the room (see openTicket). */
interface AdmissionTicket {
  readonly seq: number;
  closed: boolean;
}

///**
/**
 * One live editing room. A single serialization point: it appends commands to
 * the room's log and broadcasts each to the other connected peers. Peers
 * converge by replaying the same deterministic reducer in server order.
 *
 * No server-side reducer: the log is relayed as-is and applied identically on
 * every client (LWW for concurrent edits to the same element).
 */
export class SessionRoom {
  private readonly state: DurableObjectState;
  private readonly env: Env;
  /** The room's content: see RoomLog. */
  private readonly log = new RoomLog();
  private readonly sockets = new Map<WebSocket, string>(); // ws -> clientId
  private readonly peers = new Map<string, Omit<PeerInfo, 'id'>>(); // clientId -> props
  /**
   * clientId -> the id other peers see. The clientId is the secret a peer
   * reconnects with (it replaces the socket that holds it and keeps its name;
   * the licence is proven again), so it never leaves the room: every message names peers by
   * this derived id instead.
   */
  private readonly publicIds = new Map<string, string>();
  /**
   * The hash being computed for a clientId. Shared, so connections with the
   * same clientId resume in the order they arrived and the latest one is
   * the one that stays (see admit).
   */
  private readonly publicIdTasks = new Map<string, Promise<string>>();
  private readonly cmdCounts = new Map<string, number>();
  /** Browser peers that proved a valid licence: they may message agents. */
  private readonly licensed = new Set<string>();
  private readonly authAttempts = new Map<string, number>();
  /**
   * clientId -> number of its latest licence check: an answer that arrives
   * after a newer check started (or after the socket was replaced) is stale.
   */
  private readonly authChecks = new Map<string, number>();
  private authCheckSeq = 0;
  private authWindowStart = Date.now();
  private authCount = 0;
  /** Send times of each peer's recent agent requests, for the rate limit. */
  private readonly requestTimes = new Map<string, number[]>();
  /**
   * Request id -> sender and target, so only the target can answer, the
   * sender's ref, echoed on every status, and the replies relayed so far.
   */
  private readonly requests = new Map<
    string,
    { from: string; to: string; ref: string | undefined; replies: number }
  >();
  private cmdWindowStart = Date.now();
  private loaded = false;
  /** clientId -> number of its latest connection attempt (see openTicket). */
  private readonly attemptSeq = new Map<string, number>();
  /** clientId -> number of the attempt that holds its seat (see mayAdmit). */
  private readonly admittedSeq = new Map<string, number>();
  private lastActivity = Date.now();

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
  }

  /**
   * Loads the room from storage, once. Marked loaded only when that worked:
   * a room that failed to load must never serve or save, since its next
   * save would write its empty log over the stored one. The error goes to
   * the caller, and the next connection tries again.
   */
  private async initialize(): Promise<void> {
    if (this.loaded) return;
    this.log.load(this.state.storage);
    const last = this.state.storage.kv.get<number>(LAST_ACTIVITY_KEY);
    if (typeof last === 'number') this.lastActivity = last;
    this.loaded = true;
  }

  /** The room name (the value passed to `idFromName`) — used for KV indexing. */
  private roomId(): string {
    return this.state.id.name ?? '';
  }

  private touch(): void {
    this.lastActivity = Date.now();
  }

  /**
   * Resolve the persistent per-user identity. The client sends a stable
   * `clientId` (a random secret kept in localStorage) so a peer keeps their
   * name/color across reconnects and can only ever modify their own
   * properties. Clients that don't send one get a throwaway server id.
   */
  /**
   * Whether the room has no seat for `clientId`. Its own sockets do not
   * count: admitting it replaces them, so a peer reconnecting while its old
   * socket is still registered keeps its seat in a full room.
   */
  private roomFull(clientId: string): boolean {
    let others = 0;
    for (const id of this.sockets.values()) if (id !== clientId) others++;
    return others >= MAX_PEERS;
  }

  private resolveClientId(raw: string | null): string {
    return raw && CLIENT_ID_RE.test(raw) ? raw : crypto.randomUUID();
  }

  /**
   * The id other peers see for `clientId`: stable across reconnects, so
   * cursors and the people list keep following the same peer, different in
   * every room, and not reversible to the clientId.
   */
  private async publicId(clientId: string): Promise<string> {
    const known = this.publicIds.get(clientId);
    if (known) return known;
    let task = this.publicIdTasks.get(clientId);
    if (!task) {
      task = crypto.subtle
        .digest(
          'SHA-256',
          new TextEncoder().encode(`${this.roomId()}:${clientId}`),
        )
        .then((digest) => {
          const id = Array.from(
            new Uint8Array(digest).subarray(0, 16),
            (byte) => byte.toString(16).padStart(2, '0'),
          ).join('');
          this.publicIds.set(clientId, id);
          this.publicIdTasks.delete(clientId);
          return id;
        });
      this.publicIdTasks.set(clientId, task);
    }
    return task;
  }

  /** The connected peer other peers know as `publicId`, if any. */
  private clientIdOf(publicId: string): string | undefined {
    for (const clientId of this.sockets.values())
      if (this.publicIds.get(clientId) === publicId) return clientId;
    return undefined;
  }

  /** Record this room in the KV index so the daily cron can find it. */
  private async indexRoom(): Promise<void> {
    try {
      await this.env.SHARE_LINKS.put(ROOM_INDEX_PREFIX + this.roomId(), '1', {
        expirationTtl: ROOM_INDEX_TTL,
      });
    } catch {
      // A KV write failure must never break the live session.
    }
  }

  async fetch(request: Request): Promise<Response> {
    await this.initialize();
    const url = new URL(request.url);

    // Internal endpoint used by the daily cleanup cron.
    if (request.method === 'POST' && url.pathname === '/cleanup') {
      return this.cleanup();
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();

    const clientId = this.resolveClientId(url.searchParams.get('clientId'));
    // Reject peers beyond the room's capacity (the client treats it as final).
    if (this.roomFull(clientId)) {
      server.send(JSON.stringify({ type: 'error', error: 'room full' }));
      server.close(1013, 'Room full');
      return new Response(null, { status: 101, webSocket: client });
    }

    const kind: PeerKind =
      request.headers.get(PEER_KIND_HEADER) === 'agent' ? 'agent' : 'browser';

    // Before any await: a socket that closes while its licence or public id
    // is resolved must be known as closed when admission resumes.
    const ticket = this.openTicket(server, clientId);
    if (kind === 'agent' && this.env.LIVE_AGENT_REQUIRES_LICENSE === 'true') {
      this.awaitAgentAuth(server, clientId, ticket);
    } else {
      this.awaitFirstFrame(server, clientId, kind, ticket);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  /**
   * Admits a peer once its first message arrives (clients send presence on
   * open), not when the upgrade is answered. Only a socket the client really
   * opened may then take the seat of its clientId: a tab that gives up
   * during the upgrade never closes the session of the tab it would have
   * replaced. The first message, and any sent during admission, are handled
   * once the peer is in.
   */
  private awaitFirstFrame(
    server: WebSocket,
    clientId: string,
    kind: PeerKind,
    ticket: AdmissionTicket = this.openTicket(server, clientId),
  ): void {
    const queued: string[] = [];
    let state: 'waiting' | 'admitting' | 'done' = 'waiting';
    const timer = setTimeout(() => {
      if (state !== 'waiting' || ticket.closed) return;
      state = 'done';
      try {
        server.close(CLOSE_NO_FIRST_FRAME, 'no first message');
      } catch {
        /* already closing */
      }
    }, FIRST_FRAME_TIMEOUT_MS);
    server.addEventListener('message', (event) => {
      if (state === 'done') return;
      // Queued whatever their size: receive() refuses an oversized one with
      // the usual `too_large`, once the peer is in.
      if (queued.length >= MAX_QUEUED_FRAMES) {
        state = 'done';
        queued.length = 0;
        try {
          server.close(1008, 'too many messages before admission');
        } catch {
          /* already closing */
        }
        return;
      }
      queued.push(String(event.data));
      if (state === 'admitting') return;
      clearTimeout(timer);
      state = 'admitting';
      void this.admit(server, clientId, kind, ticket).then(
        (admitted) => {
          state = 'done';
          if (admitted)
            for (const raw of queued) this.receiveFrom(server, clientId, raw);
          queued.length = 0;
        },
        (error: unknown) => {
          state = 'done';
          queued.length = 0;
          console.error('[live] could not admit a peer', error);
          // It may hold its seat already: free it now, not on the close.
          this.dropPeer(server, clientId);
          try {
            server.close(1011, 'admission failed');
          } catch {
            /* already closing */
          }
        },
      );
    });
    const gone = (): void => {
      clearTimeout(timer);
      state = 'done';
      queued.length = 0;
    };
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
  }

  /**
   * Numbers a new socket among the connections of `clientId` and tracks
   * whether it closed, so a slower, older attempt never takes the seat of a
   * newer one (see mayAdmit). Its close and error listeners are installed
   * here, before any await, so a socket that drops at any point of its
   * admission leaves no seat behind.
   */
  private openTicket(server: WebSocket, clientId: string): AdmissionTicket {
    const seq = (this.attemptSeq.get(clientId) ?? 0) + 1;
    this.attemptSeq.set(clientId, seq);
    const ticket: AdmissionTicket = { seq, closed: false };
    const closed = (): void => {
      ticket.closed = true;
      this.dropPeer(server, clientId);
    };
    server.addEventListener('close', closed);
    server.addEventListener('error', closed);
    return ticket;
  }

  /**
   * Whether a socket may still take its seat: it is open, and no newer
   * connection of the same clientId got in first. A client that gave up on
   * an attempt reconnects with the same clientId; the abandoned attempt
   * finishing its licence check later must not evict the live one.
   */
  private mayAdmit(clientId: string, ticket: AdmissionTicket): boolean {
    return !ticket.closed && ticket.seq > (this.admittedSeq.get(clientId) ?? 0);
  }

  /**
   * Holds a non-browser peer (an MCP agent) outside the room until its first
   * message, `{ type: 'auth', license }`, proves a valid Markasso Cloud
   * licence. Nothing of the room is sent before that. Messages that arrive
   * while the licence is checked are replayed once the peer is admitted.
   */
  private awaitAgentAuth(
    server: WebSocket,
    clientId: string,
    ticket: AdmissionTicket = this.openTicket(server, clientId),
  ): void {
    const queued: string[] = [];
    let state: 'waiting' | 'checking' | 'done' = 'waiting';
    const refuse = (code: number, error: string): void => {
      state = 'done';
      // Gone already: nothing to tell it.
      if (ticket.closed) return;
      try {
        server.send(JSON.stringify({ type: 'error', error }));
        server.close(code, error);
      } catch {
        /* already closing */
      }
    };
    const timer = setTimeout(
      () => refuse(CLOSE_LICENCE_REQUIRED, 'licence required'),
      AGENT_AUTH_TIMEOUT_MS,
    );
    server.addEventListener('message', (event) => {
      const data = String(event.data);
      if (state === 'checking') {
        if (queued.length < 50 && data.length <= MAX_MSG_BYTES)
          queued.push(data);
        return;
      }
      if (state !== 'waiting') return;
      clearTimeout(timer);
      let license: string | null = null;
      try {
        const msg = JSON.parse(data) as { type?: unknown; license?: unknown };
        if (msg.type === 'auth' && typeof msg.license === 'string')
          license = msg.license;
      } catch {
        /* not an auth message: refused below */
      }
      state = 'checking';
      void licenseKeyValid(license, this.env).then(
        async (valid) => {
          if (!valid) return refuse(CLOSE_LICENCE_REQUIRED, 'licence required');
          state = 'done';
          if (ticket.closed) return;
          if (!(await this.admit(server, clientId, 'agent', ticket))) return;
          for (const raw of queued) this.receiveFrom(server, clientId, raw);
        },
        (error: unknown) => {
          console.log('[live] licence lookup failed', error);
          refuse(1011, 'licence service unavailable');
        },
      );
    });
    // Ends the check: a late answer for a socket that is gone does nothing.
    const gone = (): void => {
      clearTimeout(timer);
      state = 'done';
      queued.length = 0;
    };
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
  }

  /**
   * Handles one raw message of `socket`, only while it holds the seat of
   * `clientId`: frames of a socket that was replaced, or dropped, must not
   * act under the identity of its successor.
   */
  private receiveFrom(socket: WebSocket, clientId: string, raw: string): void {
    if (this.sockets.get(socket) !== clientId) return;
    this.receive(clientId, raw);
  }

  /** Parses one raw socket message from an admitted peer. */
  private receive(clientId: string, raw: string): void {
    if (raw.length > MAX_MSG_BYTES) {
      // In practice a command carrying a large image.
      this.reject(clientId, 'too_large');
      return;
    }
    let msg: unknown;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    this.handleMessage(clientId, msg);
  }

  /**
   * Registers a socket as a room peer and sends it the room state. Returns
   * false, leaving the room as it was, when the socket may no longer take
   * its seat (see mayAdmit) or the room filled up meanwhile. Everything
   * after the one await happens in a single step, so no close, message or
   * other admission can land between the checks and the registration.
   */
  private async admit(
    server: WebSocket,
    clientId: string,
    kind: PeerKind,
    ticket: AdmissionTicket = this.openTicket(server, clientId),
  ): Promise<boolean> {
    // Resolved first: the replacement below and the registration must not be
    // split by an await, or two tabs with the same clientId admitted at once
    // would both stay registered and miss each other's edits.
    const self = await this.publicId(clientId);
    if (!this.mayAdmit(clientId, ticket)) {
      // Superseded by a newer connection of the same client: it is the
      // replaced one, whatever order the two finished in.
      if (!ticket.closed) {
        try {
          server.close(1000, 'replaced');
        } catch {
          /* already closing */
        }
      }
      return false;
    }
    // Rechecked: other peers may have joined while this one was checked.
    if (this.roomFull(clientId)) {
      try {
        server.send(JSON.stringify({ type: 'error', error: 'room full' }));
        server.close(1013, 'Room full');
      } catch {
        /* already closing */
      }
      return false;
    }
    this.admittedSeq.set(clientId, ticket.seq);
    // Every connection proves its licence again (the client sends it on
    // open): a socket never inherits the access of the one it replaces.
    this.licensed.delete(clientId);
    this.authChecks.delete(clientId);
    // A reconnect with the same clientId replaces any stale live socket so a
    // peer never ends up with two identities in the same room.
    for (const [sock, id] of this.sockets) {
      if (id === clientId) {
        // Removed first: its close event then finds no seat to drop, and
        // leaves the licence and limits of this clientId to the new socket.
        this.sockets.delete(sock);
        try {
          sock.close(1000, 'replaced');
        } catch {
          /* already closing */
        }
      }
    }

    this.sockets.set(server, clientId);
    const known = this.peers.get(clientId);
    if (known) {
      known.kind = kind;
      // A new connection says again what it is doing, if it says anything:
      // the old one's activity would show forever otherwise.
      delete known.activity;
    } else
      this.peers.set(clientId, {
        name: randomAnimalName(),
        color: '#a78bfa',
        kind,
      });
    this.touch();
    server.addEventListener('message', (event) => {
      this.receiveFrom(server, clientId, String(event.data));
    });

    server.send(
      JSON.stringify({
        type: 'init',
        self,
        commands: this.log.commands,
        peers: this.peerList(),
        // Answers pings (see src/io/live_heartbeat.ts): clients only ping
        // rooms that say so, so an older room never looks dead to them.
        heartbeat: true,
      }),
    );
    this.broadcast({ type: 'presence', peers: this.peerList() });
    // Bookkeeping only, after the peer is in: awaiting it before would leave
    // a registered socket without its listeners in the meantime.
    void this.recordJoin();
    return true;
  }

  /** Indexes the room for the cleanup cron and stores its last activity. */
  private async recordJoin(): Promise<void> {
    await this.indexRoom();
    try {
      await this.state.storage.put(LAST_ACTIVITY_KEY, this.lastActivity);
    } catch (error) {
      // Saved again with the room log on the next command.
      console.log('[live] could not save the last activity', error);
    }
  }

  private handleMessage(clientId: string, msg: unknown): void {
    if (!msg || typeof msg !== 'object') return;
    const m = msg as Record<string, unknown>;

    if (m.type === 'command' && m.command) {
      const command = m.command as { type?: string };
      // Also drops bare UNDO/REDO from outdated clients (see isSessionCommand).
      if (!isSessionCommand(command)) return;
      if (!this.allowCommand(clientId)) {
        this.reject(clientId, 'rate');
        return;
      }
      // Relayed to every peer and replayed to every joiner: a command the
      // room cannot apply (malformed, refused by the reducer, too large for
      // the room) must stop here.
      if (!this.log.append(command)) {
        // A refusal can follow a compaction, which changed the log.
        if (this.log.pending && !this.persistLog()) return;
        this.reject(clientId, this.log.refusal);
        return;
      }
      this.touch();
      // Saved before it is relayed: the output gate holds the broadcast
      // until the write is confirmed, so no peer ever sees an edit that a
      // restart of the room would lose.
      if (!this.persistLog()) return;
      this.broadcast(
        { type: 'apply', command, from: this.publicIds.get(clientId) },
        /* except */ clientId,
      );
      return;
    }

    if (m.type === 'ping') {
      // To the asking socket only, the one that holds the seat (see
      // receiveFrom). Not activity: an idle room must still be reclaimed.
      try {
        this.socketOf(clientId)?.send(JSON.stringify({ type: 'pong' }));
      } catch {
        // socket may be closing
      }
      return;
    }

    if (m.type === 'cursor') {
      const x = Number(m.x);
      const y = Number(m.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const peer = this.peers.get(clientId);
      this.broadcast(
        {
          type: 'cursor',
          from: this.publicIds.get(clientId),
          x,
          y,
          name: peer?.name ?? randomAnimalName(),
          color: peer?.color ?? '#a78bfa',
          // The laser pointer's trail, only ever a literal true.
          ...(m.laser === true ? { laser: true } : {}),
        },
        /* except */ clientId,
      );
      return;
    }

    if (m.type === 'presence') {
      // Security: a peer may only ever update their OWN name/color. The
      // entry is keyed by the connection's clientId, so a message can never
      // touch another peer's properties.
      const peer = this.peers.get(clientId);
      if (!peer) return;
      if (
        typeof m.name === 'string' &&
        m.name.length > 0 &&
        m.name.length <= 24
      ) {
        peer.name = m.name;
      }
      if (typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color)) {
        peer.color = m.color;
      }
      // Only an agent says what it is doing: a person cannot pose as busy
      // or listening.
      if (peer.kind === 'agent' && isAgentActivity(m.activity)) {
        peer.activity = m.activity;
      }
      this.touch();
      this.broadcast({ type: 'presence', peers: this.peerList() });
      return;
    }

    if (m.type === 'auth') {
      this.authorizeRequests(clientId, m.license);
      return;
    }

    if (m.type === 'request') {
      this.relayRequest(clientId, m);
      return;
    }

    if (m.type === 'agent_status') {
      this.relayAgentStatus(clientId, m);
    }
  }

  /**
   * A browser peer proves its Markasso Cloud licence to message agents. Unlike
   * the agent gate this never blocks the peer: without a licence it keeps
   * drawing, it only gets `allowed: false`. The answer goes to that peer
   * alone, so nobody learns who in the room holds a licence.
   */
  private authorizeRequests(clientId: string, license: unknown): void {
    if (this.peers.get(clientId)?.kind !== 'browser') return;
    // No key, or not one: decided at once, before the limits below, which
    // only bound Polar lookups. Removing a licence must always work, and
    // ends any check still running, so it cannot grant afterwards.
    if (
      typeof license !== 'string' ||
      license.length === 0 ||
      license.length > 200
    ) {
      this.authChecks.delete(clientId);
      this.licensed.delete(clientId);
      this.sendTo(clientId, { type: 'request_access', allowed: false });
      return;
    }
    const now = Date.now();
    if (now - this.authWindowStart >= AUTH_WINDOW_MS) {
      this.authWindowStart = now;
      this.authCount = 0;
    }
    const attempts = (this.authAttempts.get(clientId) ?? 0) + 1;
    this.authAttempts.set(clientId, attempts);
    // Bounds the Polar lookups random keys can trigger, per peer and per room
    // (a script can reconnect with fresh clientIds). Over the limit the peer
    // keeps the access it already had.
    if (
      attempts > MAX_AUTH_ATTEMPTS ||
      ++this.authCount > MAX_AUTH_PER_WINDOW
    ) {
      this.sendTo(clientId, {
        type: 'request_access',
        allowed: this.licensed.has(clientId),
      });
      return;
    }
    // Frames reach here only from the socket that holds the seat (see
    // receiveFrom): the answer applies to that socket, and to this check.
    const socket = this.socketOf(clientId);
    const check = ++this.authCheckSeq;
    this.authChecks.set(clientId, check);
    void licenseKeyValid(license, this.env).then(
      (valid) => this.grantRequests(clientId, socket, check, valid),
      (error: unknown) => {
        console.log('[live] request licence lookup failed', error);
        this.grantRequests(clientId, socket, check, false);
      },
    );
  }

  /**
   * Applies the answer of a licence check, unless it is stale: the socket
   * that asked left or was replaced (a tab that reconnected must not be
   * granted, or revoked, by its old socket's slower check; nothing is sent
   * then), or a newer check of the same client started since (its answer
   * decides; this one only reports the current state).
   */
  private grantRequests(
    clientId: string,
    socket: WebSocket | undefined,
    check: number,
    allowed: boolean,
  ): void {
    if (!socket || this.sockets.get(socket) !== clientId) return;
    if (this.authChecks.get(clientId) !== check) {
      // Superseded: every auth still gets an answer, the current state.
      this.sendTo(clientId, {
        type: 'request_access',
        allowed: this.licensed.has(clientId),
      });
      return;
    }
    if (allowed) this.licensed.add(clientId);
    else this.licensed.delete(clientId);
    this.sendTo(clientId, { type: 'request_access', allowed });
  }

  /**
   * Forwards a person's request to one agent, and only to it. Everything is
   * checked here, whatever the client UI shows: a licensed browser sender, a
   * connected agent target, a bounded text and a per-sender rate limit.
   */
  private relayRequest(clientId: string, m: Record<string, unknown>): void {
    const ref =
      typeof m.ref === 'string' && REQUEST_REF_RE.test(m.ref)
        ? m.ref
        : undefined;
    const sender = this.peers.get(clientId);
    const text = typeof m.text === 'string' ? m.text.trim() : '';
    // Peers name each other by public id: resolve the target's own.
    const to = (typeof m.to === 'string' && this.clientIdOf(m.to)) || '';
    let rejection: AgentRequestRejection | null = null;
    if (sender?.kind !== 'browser' || !this.licensed.has(clientId))
      rejection = 'unauthorized';
    else if (!text || text.length > MAX_AGENT_REQUEST_CHARS)
      rejection = 'invalid';
    else if (this.peers.get(to)?.kind !== 'agent' || !this.isConnected(to))
      rejection = 'unavailable';
    // Last, so only well-formed requests count against the limit.
    else if (!this.allowRequest(clientId)) rejection = 'rate_limited';
    if (rejection || !sender) {
      this.sendTo(clientId, {
        type: 'request_status',
        status: 'rejected',
        reason: rejection ?? 'unauthorized',
        ...(ref ? { ref } : {}),
      });
      return;
    }

    const id = crypto.randomUUID();
    this.requests.set(id, { from: clientId, to, ref, replies: 0 });
    if (this.requests.size > MAX_TRACKED_REQUESTS) {
      // Maps iterate in insertion order: drop the oldest.
      const oldest = this.requests.keys().next().value;
      if (oldest) this.requests.delete(oldest);
    }
    this.touch();
    this.sendTo(to, {
      type: 'request',
      id,
      from: this.publicIds.get(clientId) ?? '',
      fromName: sender.name,
      text,
    });
    this.sendTo(clientId, {
      type: 'request_status',
      id,
      status: 'sent',
      ...(ref ? { ref } : {}),
    });
  }

  /** Relays an agent's progress on a request to the person who sent it. */
  private relayAgentStatus(clientId: string, m: Record<string, unknown>): void {
    const id = typeof m.id === 'string' ? m.id : '';
    const tracked = this.requests.get(id);
    // Only the agent the request was sent to may answer it.
    if (!tracked || tracked.to !== clientId) return;
    const ref = tracked.ref ? { ref: tracked.ref } : {};
    if (m.status === 'received') {
      this.sendTo(tracked.from, {
        type: 'request_status',
        id,
        status: 'received',
        ...ref,
      });
      return;
    }
    if (m.status === 'replied') {
      const text = typeof m.text === 'string' ? m.text.trim() : '';
      if (!text || text.length > MAX_AGENT_REPLY_CHARS) return;
      // Follow-ups are fine; an agent stuck in a loop is not relayed.
      if (tracked.replies >= MAX_REPLIES_PER_REQUEST) return;
      tracked.replies++;
      const elements = sanitizeReplyElements(m.elements);
      this.touch();
      this.sendTo(tracked.from, {
        type: 'request_status',
        id,
        status: 'replied',
        text,
        ...ref,
        ...(elements.length > 0 ? { elements } : {}),
      });
    }
  }

  private allowRequest(clientId: string): boolean {
    const now = Date.now();
    const recent = (this.requestTimes.get(clientId) ?? []).filter(
      (time) => now - time < REQUEST_WINDOW_MS,
    );
    if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
      this.requestTimes.set(clientId, recent);
      return false;
    }
    recent.push(now);
    this.requestTimes.set(clientId, recent);
    return true;
  }

  /** The socket that holds the seat of `clientId`, if any. */
  private socketOf(clientId: string): WebSocket | undefined {
    for (const [socket, id] of this.sockets) if (id === clientId) return socket;
    return undefined;
  }

  private isConnected(clientId: string): boolean {
    for (const id of this.sockets.values()) if (id === clientId) return true;
    return false;
  }

  /** Sends to every socket of one peer (normally exactly one). */
  private sendTo(
    clientId: string,
    msg: AgentRequestMsg | RequestStatusMsg | RequestAccessMsg,
  ): void {
    const data = JSON.stringify(msg);
    for (const [socket, peerId] of this.sockets) {
      if (peerId !== clientId) continue;
      try {
        socket.send(data);
      } catch {
        // socket may be closing
      }
    }
  }

  private dropPeer(socket: WebSocket, clientId: string): void {
    // Not registered: never admitted, or already replaced. Its successor's
    // seat, licence and limits are not its to clear.
    if (!this.sockets.delete(socket)) return;
    if (!this.isConnected(clientId)) {
      this.cmdCounts.delete(clientId);
      this.licensed.delete(clientId);
      this.authAttempts.delete(clientId);
      this.authChecks.delete(clientId);
      this.requestTimes.delete(clientId);
    }
    // Keep the peer's name/color in `peers` so a reconnect with the same
    // clientId restores them; only the live list is broadcast.
    this.broadcast({ type: 'presence', peers: this.peerList() });
  }

  private allowCommand(peerId: string): boolean {
    const now = Date.now();
    if (now - this.cmdWindowStart >= CMD_WINDOW_MS) {
      this.cmdWindowStart = now;
      this.cmdCounts.clear();
    }
    const count = (this.cmdCounts.get(peerId) ?? 0) + 1;
    if (count > MAX_CMD_PER_WINDOW) return false;
    this.cmdCounts.set(peerId, count);
    return true;
  }

  private peerList(): PeerInfo[] {
    const connected = new Set(this.sockets.values());
    return [...this.peers.entries()]
      .filter(([id]) => connected.has(id))
      .map(([id, p]) => ({ id: this.publicIds.get(id) ?? '', ...p }));
  }

  /**
   * Tells a peer the room refused its command, so it can say so instead of
   * drifting apart from the others until a reconnect. One notice per
   * refused command, to the sender only: never more than it sent, and each
   * separate edit gets its own (the app coalesces them into one toast).
   * Older clients ignore the message type.
   */
  private reject(clientId: string, reason: RejectReason): void {
    const data = JSON.stringify({ type: 'rejected', reason });
    for (const [socket, peerId] of this.sockets) {
      if (peerId !== clientId) continue;
      try {
        socket.send(data);
      } catch {
        // socket may be closing
      }
    }
  }

  private broadcast(msg: unknown, exceptPeerId?: string): void {
    const data = JSON.stringify(msg);
    for (const [socket, peerId] of this.sockets) {
      if (peerId === exceptPeerId) continue;
      try {
        socket.send(data);
      } catch {
        // socket may be closing
      }
    }
  }

  /**
   * Saves the log with the room's last activity (see RoomLog.persist).
   * When that fails, the room in memory holds a change the storage does
   * not: it is reset instead, so it reloads what was saved and every peer,
   * reconnecting, sees the same board. Returns false then, and nothing more
   * may be sent.
   */
  private persistLog(): boolean {
    try {
      this.log.persist(this.state.storage, {
        [LAST_ACTIVITY_KEY]: this.lastActivity,
      });
      return true;
    } catch (error) {
      console.error('[live] could not save the room log: resetting', error);
      this.state.abort('room log write failed');
      return false;
    }
  }

  /**
   * Called by the daily cron. Reclaims the room when it is inactive (no
   * connected peers and idle past the threshold), wiping its persisted log.
   */
  private async cleanup(): Promise<Response> {
    await this.initialize();
    const inactive = isRoomInactive(
      Date.now(),
      this.lastActivity,
      this.sockets.size,
      INACTIVE_THRESHOLD_MS,
    );
    if (!inactive) return Response.json({ deleted: false });

    await this.state.storage.deleteAll();
    this.log.reset();
    this.peers.clear();
    try {
      await this.env.SHARE_LINKS.delete(ROOM_INDEX_PREFIX + this.roomId());
    } catch {
      /* best-effort */
    }
    return Response.json({ deleted: true });
  }
}

function isAllowedOrigin(request: Request, url: URL): boolean {
  const origin = request.headers.get('Origin');
  return origin === null || origin === url.origin;
}

function apiHeaders(request: Request, url: URL): Headers {
  const headers = new Headers({ Vary: 'Origin' });
  const origin = request.headers.get('Origin');
  if (origin === url.origin) headers.set('Access-Control-Allow-Origin', origin);
  return headers;
}

function jsonResponse(
  request: Request,
  url: URL,
  body: unknown,
  status = 200,
): Response {
  const headers = apiHeaders(request, url);
  headers.set('Cache-Control', 'no-store');
  return Response.json(body, { status, headers });
}

type JsonBodyResult =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly status: number; readonly error: string };

export async function readJsonBody(
  request: Request,
  maxBytes = MAX_REQUEST_BYTES,
): Promise<JsonBodyResult> {
  if (
    !request.headers
      .get('Content-Type')
      ?.toLowerCase()
      .startsWith('application/json')
  ) {
    return {
      ok: false,
      status: 415,
      error: 'Content-Type must be application/json',
    };
  }

  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null && Number(contentLength) > maxBytes) {
    return { ok: false, status: 413, error: 'Request body too large' };
  }
  if (!request.body) return { ok: false, status: 400, error: 'Invalid JSON' };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413, error: 'Request body too large' };
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, value: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON' };
  } finally {
    reader.releaseLock();
  }
}

const worker = {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const isBoardRoute =
      url.pathname === '/api/board' || url.pathname.startsWith('/api/board/');
    const isLicenceRoute = url.pathname === '/api/licence/check';
    if ((isBoardRoute || isLicenceRoute) && env.CLOUD_ENABLED !== 'true') {
      return jsonResponse(request, url, { error: 'Not found' }, 404);
    }
    const isApiRoute =
      url.pathname === '/api/share' ||
      url.pathname.startsWith('/api/share/') ||
      url.pathname === '/api/report' ||
      isLicenceRoute ||
      url.pathname === '/api/board' ||
      url.pathname.startsWith('/api/board/');

    if (isApiRoute && !isAllowedOrigin(request, url)) {
      return jsonResponse(request, url, { error: 'Origin not allowed' }, 403);
    }

    if (request.method === 'OPTIONS' && isApiRoute) {
      const headers = apiHeaders(request, url);
      headers.set(
        'Access-Control-Allow-Methods',
        url.pathname.startsWith('/api/board')
          ? 'GET, POST, PUT, DELETE, OPTIONS'
          : 'GET, POST, OPTIONS',
      );
      headers.set(
        'Access-Control-Allow-Headers',
        url.pathname.startsWith('/api/board')
          ? 'Content-Type, Authorization, If-Match, If-None-Match, X-Markasso-License'
          : 'Content-Type',
      );
      return new Response(null, { status: 204, headers });
    }

    if (
      url.pathname === '/api/board' ||
      url.pathname.startsWith('/api/board/')
    ) {
      const response = await boardRequest(request, env);
      for (const [key, value] of apiHeaders(request, url))
        response.headers.set(key, value);
      response.headers.set('Access-Control-Expose-Headers', 'ETag');
      return response;
    }

    // Markasso for Mac is in maintenance mode: its page and download link are
    // gone, and old links (shared, indexed, in past release notes) land on
    // the web app instead of a missing page.
    if (
      (request.method === 'GET' || request.method === 'HEAD') &&
      isRetiredMacPath(url.pathname)
    ) {
      return Response.redirect(new URL('/', url).href, 301);
    }

    if (request.method === 'POST' && isLicenceRoute) {
      const response = await licenseCheck(request, env);
      for (const [key, value] of apiHeaders(request, url))
        response.headers.set(key, value);
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }

    if (request.method === 'POST' && url.pathname === '/api/share') {
      const rateLimit = await env.SHARE_RATE_LIMITER.limit({
        key: `share:${clientKey(request)}`,
      });
      if (!rateLimit.success) {
        const response = jsonResponse(
          request,
          url,
          { error: 'Too many requests' },
          429,
        );
        response.headers.set('Retry-After', '60');
        return response;
      }

      const body = await readJsonBody(request);
      if (!body.ok) {
        return jsonResponse(request, url, { error: body.error }, body.status);
      }
      const elements = validateElements(body.value);
      if (!elements) {
        return jsonResponse(request, url, { error: 'Invalid scene' }, 400);
      }

      const id = generateId();
      await env.SHARE_LINKS.put(id, JSON.stringify(elements), {
        expirationTtl: TTL_SECONDS,
      });
      return jsonResponse(request, url, {
        id,
        url: `${url.origin}/#s=${id}`,
        expiresAt: new Date(Date.now() + TTL_SECONDS * 1000).toISOString(),
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/report') {
      const client = clientKey(request);
      // The binding only bounds bursts (its `period` is capped at 60 s); the
      // quota windows live in D1 (see report_quota.ts).
      const burst = await env.REPORT_RATE_LIMITER.limit({
        key: `report:${client}`,
      });
      if (!burst.success) {
        const response = jsonResponse(
          request,
          url,
          { error: 'Too many requests' },
          429,
        );
        response.headers.set('Retry-After', '60');
        return response;
      }

      const body = await readJsonBody(request);
      if (!body.ok) {
        return jsonResponse(request, url, { error: body.error }, body.status);
      }
      const report = validateReport(body.value);
      if (!report) {
        return jsonResponse(request, url, { error: 'Invalid report' }, 400);
      }

      // Taken atomically, so parallel requests cannot all pass the quota.
      // Without the quota store (a migration not applied, D1 down) no report
      // goes out: the repository token is never left unguarded.
      let slot: Awaited<ReturnType<typeof takeReportSlot>>;
      try {
        slot = await takeReportSlot(env.BOARDS_DB, client);
      } catch (error) {
        console.error('Report quota unavailable', error);
        return jsonResponse(
          request,
          url,
          { error: 'Report service unavailable' },
          503,
        );
      }
      if (!slot.ok) {
        const response = jsonResponse(
          request,
          url,
          { error: 'Too many requests' },
          429,
        );
        response.headers.set('Retry-After', String(slot.retryAfter));
        return response;
      }

      const fileIssue = () =>
        fetch(`https://api.github.com/repos/${env.REPORT_REPO}/issues`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
            'User-Agent': 'markasso-report-form',
          },
          body: JSON.stringify({
            title: buildIssueTitle(report),
            body: buildIssueBody(report),
            labels: ['user-report'],
          }),
        });
      let githubResponse: Response;
      try {
        githubResponse = await fileIssue();
      } catch (error) {
        // No answer from GitHub (network, DNS): almost certainly nothing was
        // filed, and a lost reply after a filed issue costs one extra report
        // at most, so the slot is given back.
        console.error('Report not sent to GitHub', error);
        await slot.release();
        return jsonResponse(
          request,
          url,
          { error: 'Failed to submit report' },
          502,
        );
      }

      if (!githubResponse.ok) {
        // Nothing was filed: the slot is given back.
        await slot.release();
        return jsonResponse(
          request,
          url,
          { error: 'Failed to submit report' },
          502,
        );
      }

      const issue = (await githubResponse.json()) as { html_url: string };
      return jsonResponse(request, url, { url: issue.html_url }, 201);
    }

    if (request.method === 'GET' && url.pathname.startsWith('/api/share/')) {
      const id = url.pathname.slice('/api/share/'.length);
      if (!new RegExp(`^[a-zA-Z0-9]{${ID_LENGTH}}$`).test(id)) {
        return jsonResponse(request, url, { error: 'Not found' }, 404);
      }

      const data = await env.SHARE_LINKS.get(id);
      if (!data) return jsonResponse(request, url, { error: 'Not found' }, 404);

      const headers = apiHeaders(request, url);
      headers.set('Content-Type', 'application/json');
      headers.set('Cache-Control', 'private, max-age=60');
      return new Response(data, { headers });
    }

    if (request.method === 'GET' && url.pathname === '/session/ws') {
      const room = url.searchParams.get('room');
      if (!room || !ROOM_ID_RE.test(room)) {
        return jsonResponse(request, url, { error: 'Invalid room' }, 400);
      }
      // Every connection can cost a Durable Object and, for an agent, a
      // licence lookup: bound how fast one client opens them.
      const limited = await env.SESSION_RATE_LIMITER.limit({
        key: `session:${clientKey(request)}`,
      });
      if (!limited.success) {
        const response = jsonResponse(
          request,
          url,
          { error: 'Too many requests' },
          429,
        );
        response.headers.set('Retry-After', '60');
        return response;
      }
      const id = env.SESSION_ROOMS.idFromName(room);
      // Browsers always send the app's Origin on the WebSocket handshake; any
      // other peer (the MCP server, a script) is an agent and may have to
      // authenticate (see SessionRoom.awaitAgentAuth). The header is always
      // overwritten, so a client cannot claim to be a browser through it.
      const headers = new Headers(request.headers);
      headers.set(
        PEER_KIND_HEADER,
        request.headers.get('Origin') === url.origin ? 'browser' : 'agent',
      );
      return env.SESSION_ROOMS.get(id).fetch(new Request(request, { headers }));
    }

    return env.ASSETS.fetch(request);
  },

  /**
   * Daily cleanup (cron: `0 12 * * *`): expired cloud boards and their
   * orphan objects, closed report quota windows, and inactive live sessions.
   * Rooms come from the KV index, ROOMS_PER_CLEANUP per run; each Durable
   * Object reclaims itself if it has been idle with no connected peers past
   * the threshold.
   */
  async scheduled(_controller, env, _ctx): Promise<void> {
    try {
      if (env.CLOUD_ENABLED === 'true') await purgeBoards(env);
    } catch {
      console.log('[cron] board cleanup unavailable');
    }
    try {
      await purgeReportQuotas(env.BOARDS_DB);
    } catch {
      console.log('[cron] report quota cleanup unavailable');
    }
    // One page of rooms per run, resuming where the last run stopped; a
    // cursor the store no longer accepts restarts from the first room.
    const cursor = await env.SHARE_LINKS.get(ROOM_CLEANUP_CURSOR_KEY);
    const page = (from: string | null) =>
      env.SHARE_LINKS.list({
        prefix: ROOM_INDEX_PREFIX,
        limit: ROOMS_PER_CLEANUP,
        ...(from ? { cursor: from } : {}),
      });
    let list: Awaited<ReturnType<typeof page>>;
    try {
      list = await page(cursor);
    } catch (error) {
      if (!cursor) throw error;
      list = await page(null);
    }
    const rooms = list.keys.map((key) =>
      key.name.slice(ROOM_INDEX_PREFIX.length),
    );

    let checked = 0;
    let deleted = 0;
    for (const room of rooms) {
      if (!ROOM_ID_RE.test(room)) continue;
      try {
        const id = env.SESSION_ROOMS.idFromName(room);
        const res = await env.SESSION_ROOMS.get(id).fetch(
          new Request('https://internal/cleanup', { method: 'POST' }),
        );
        const body = (await res.json()) as { deleted: boolean };
        checked++;
        if (body.deleted) deleted++;
      } catch {
        // A room that fails to respond is left for the next run.
      }
    }
    // Moved on only now: a run cut short checks the same page again.
    if (list.list_complete)
      await env.SHARE_LINKS.delete(ROOM_CLEANUP_CURSOR_KEY);
    else await env.SHARE_LINKS.put(ROOM_CLEANUP_CURSOR_KEY, list.cursor);
    console.log(
      `[cron] session cleanup: ${checked} checked, ${deleted} deleted`,
    );
  },
} satisfies ExportedHandler<Env>;

/**
 * Paths of the retired Markasso for Mac page and download link
 * (`/mac`, `/mac/...`, `/download/mac`, `/download/mac.json`).
 */
export function isRetiredMacPath(pathname: string): boolean {
  return (
    pathname === '/mac' ||
    pathname.startsWith('/mac/') ||
    pathname === '/download/mac' ||
    pathname === '/download/mac.json'
  );
}

export default worker;
