import { describe, expect, it } from 'vitest';
import { SessionRoom } from '../src/worker';
import { memoryRoomStorage, roomState } from './storage_fake';

/** Server half of a WebSocketPair, driven by the test. */
class FakeServerSocket {
  readonly sent: Record<string, unknown>[] = [];
  private listeners = new Map<
    string,
    Array<(event: { data?: string }) => void>
  >();
  addEventListener(type: string, cb: (event: { data?: string }) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), cb]);
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  closed: string | null = null;
  close(_code?: number, reason?: string): void {
    this.closed = reason ?? '';
  }
  receive(message: unknown): void {
    for (const cb of this.listeners.get('message') ?? [])
      cb({ data: JSON.stringify(message) });
  }
  ofType(type: string): Record<string, unknown>[] {
    return this.sent.filter((m) => m.type === type);
  }
}

type RoomInternals = {
  initialize(): Promise<void>;
  roomFull(clientId: string): boolean;
  admit(
    server: FakeServerSocket,
    clientId: string,
    kind: 'browser' | 'agent',
  ): Promise<void>;
};

const element = {
  id: 'a',
  type: 'rectangle',
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  strokeColor: '#000',
  fillColor: 'transparent',
  strokeWidth: 1,
  opacity: 1,
  roughness: 0,
};
const create = { type: 'CREATE_ELEMENT', element };

async function room(stored?: unknown[]) {
  const { storage, values } = memoryRoomStorage();
  if (stored) values.set('commands', stored);
  const state = roomState(storage);
  const instance = new SessionRoom(
    state as unknown as DurableObjectState,
    {} as Env,
  ) as unknown as RoomInternals;
  await instance.initialize();
  const alice = new FakeServerSocket();
  const bob = new FakeServerSocket();
  await instance.admit(alice, 'alice-client', 'browser');
  await instance.admit(bob, 'bob-client', 'browser');
  return { instance, alice, bob };
}

describe('live room commands', () => {
  it('relays a well-formed command and replays it to who joins later', async () => {
    const { instance, alice, bob } = await room();
    alice.receive({ type: 'command', command: create });
    expect(bob.ofType('apply')).toEqual([
      { type: 'apply', command: create, from: alice.ofType('init')[0]?.self },
    ]);
    const carol = new FakeServerSocket();
    await instance.admit(carol, 'carol-client', 'browser');
    expect(carol.ofType('init')[0]?.commands).toEqual([create]);
  });

  it.each([
    ['without its elements', { type: 'CREATE_ELEMENTS' }],
    ['of an unknown type', { type: 'REVIEW_UNKNOWN_COMMAND' }],
    ['with an invalid element', { type: 'CREATE_ELEMENT', element: {} }],
  ])('drops a command %s', async (_, command) => {
    const { instance, alice, bob } = await room();
    alice.receive({ type: 'command', command });
    expect(bob.ofType('apply')).toEqual([]);
    const carol = new FakeServerSocket();
    await instance.admit(carol, 'carol-client', 'browser');
    expect(carol.ofType('init')[0]?.commands).toEqual([]);
  });

  it('relays the laser pointer flag on cursors, only as a literal true', async () => {
    const { alice, bob } = await room();
    alice.receive({ type: 'cursor', x: 10, y: 20, laser: true });
    alice.receive({ type: 'cursor', x: 11, y: 21 });
    alice.receive({ type: 'cursor', x: 12, y: 22, laser: 'yes' });
    const cursors = bob.ofType('cursor');
    expect(cursors.map((c) => c.laser)).toEqual([true, undefined, undefined]);
    expect(cursors[0]).toMatchObject({ x: 10, y: 20 });
  });

  it('leaves a malformed command out of a stored log', async () => {
    const { alice } = await room([
      create,
      { type: 'CREATE_ELEMENTS' },
      { type: 'DELETE_ELEMENTS', ids: ['zzz'] },
    ]);
    // Loaded, then compacted to the board it builds.
    expect(alice.ofType('init')[0]?.commands).toEqual([
      { type: 'CREATE_ELEMENTS', elements: [element] },
    ]);
  });

  it('keeps the seat of a peer reconnecting into a full room', async () => {
    const { instance } = await room();
    // alice and bob are in; 18 more fill the room's 20 seats.
    for (let i = 0; i < 18; i++)
      await instance.admit(new FakeServerSocket(), `peer-${i}`, 'browser');
    expect(instance.roomFull('newcomer')).toBe(true);
    // alice's old socket is still registered: her reconnect replaces it.
    expect(instance.roomFull('alice-client')).toBe(false);
  });

  it('tells the sender when the room refuses each of its commands', async () => {
    const { alice, bob } = await room();
    // Too large for one message: an image data URL of about 600k chars.
    alice.receive({
      type: 'command',
      command: {
        type: 'CREATE_ELEMENT',
        element: {
          ...element,
          id: 'img',
          type: 'image',
          src: `data:image/png;base64,${'A'.repeat(600_000)}`,
        },
      },
    });
    expect(alice.ofType('rejected')).toEqual([
      { type: 'rejected', reason: 'too_large' },
    ]);
    // Not applicable, twice in a row: a notice each, so a retry that is
    // refused again is reported too.
    alice.receive({ type: 'command', command: { type: 'CREATE_ELEMENTS' } });
    alice.receive({ type: 'command', command: { type: 'CREATE_ELEMENTS' } });
    expect(alice.ofType('rejected')).toEqual([
      { type: 'rejected', reason: 'too_large' },
      { type: 'rejected', reason: 'invalid' },
      { type: 'rejected', reason: 'invalid' },
    ]);
    // Only the sender hears about it.
    expect(bob.ofType('rejected')).toEqual([]);
  });

  it('replaces the first of two tabs with the same client id that join at once', async () => {
    const { instance } = await room();
    const first = new FakeServerSocket();
    const second = new FakeServerSocket();
    await Promise.all([
      instance.admit(first, 'carol-client', 'browser'),
      instance.admit(second, 'carol-client', 'browser'),
    ]);
    // Both registered, they would miss each other's edits.
    expect(first.closed).toBe('replaced');
    expect(second.closed).toBeNull();
  });
});

describe('live room durability', () => {
  /** A room over `storage`, with a person who edits and one who watches. */
  async function durableRoom(storage = memoryRoomStorage()): Promise<{
    instance: RoomInternals;
    state: ReturnType<typeof roomState>;
    alice: FakeServerSocket;
    bob: FakeServerSocket;
  }> {
    const state = roomState(storage.storage);
    const instance = new SessionRoom(
      state as unknown as DurableObjectState,
      {} as Env,
    ) as unknown as RoomInternals;
    await instance.initialize();
    const alice = new FakeServerSocket();
    const bob = new FakeServerSocket();
    await instance.admit(alice, 'alice-client', 'browser');
    await instance.admit(bob, 'bob-client', 'browser');
    return { instance, state, alice, bob };
  }

  it('has a command saved by the time a peer receives it', async () => {
    const storage = memoryRoomStorage();
    const { alice, bob } = await durableRoom(storage);
    const relayed: { stored?: Map<string, unknown> } = {};
    const send = bob.send.bind(bob);
    bob.send = (data: string) => {
      if (JSON.parse(data).type === 'apply')
        relayed.stored = structuredClone(storage.values);
      send(data);
    };
    const before = Date.now();
    alice.receive({ type: 'command', command: create });
    expect(bob.ofType('apply')).toHaveLength(1);
    expect(relayed.stored?.get('log:0')).toEqual([create]);
    expect(relayed.stored?.get('log:meta')).toEqual({ chunks: 1 });
    expect(relayed.stored?.get('lastActivity')).toBeGreaterThanOrEqual(before);
    // A new instance over the same storage, as after a reset, has the edit.
    const { instance: reloaded } = await durableRoom(storage);
    const carol = new FakeServerSocket();
    await reloaded.admit(carol, 'carol-client', 'browser');
    expect(carol.ofType('init')[0]?.commands).toEqual([
      { type: 'CREATE_ELEMENTS', elements: [element] },
    ]);
  });

  it('resets the room instead of relaying an edit it could not save', async () => {
    const storage = memoryRoomStorage();
    const { state, alice, bob } = await durableRoom(storage);
    storage.fail(true);
    alice.receive({ type: 'command', command: create });
    expect(state.aborted).toEqual(['room log write failed']);
    expect(bob.ofType('apply')).toEqual([]);
    expect(storage.values.has('log:0')).toBe(false);
  });

  it('serves a room only once it loaded, and loads it again after a failure', async () => {
    const storage = memoryRoomStorage();
    storage.values.set('log:0', [create]);
    storage.values.set('log:meta', { chunks: 1 });
    const state = roomState(storage.storage);
    const instance = new SessionRoom(
      state as unknown as DurableObjectState,
      {} as Env,
    ) as unknown as RoomInternals;
    const get = storage.storage.kv.get;
    storage.storage.kv.get = () => {
      throw new Error('storage down');
    };
    await expect(instance.initialize()).rejects.toThrow('storage down');
    storage.storage.kv.get = get;
    await instance.initialize();
    const carol = new FakeServerSocket();
    await instance.admit(carol, 'carol-client', 'browser');
    // Loading compacts the log: the same element, in one CREATE_ELEMENTS.
    expect(carol.ofType('init')[0]?.commands).toEqual([
      { type: 'CREATE_ELEMENTS', elements: [element] },
    ]);
  });
});

describe('live room heartbeat', () => {
  it('says it answers pings, and answers only the peer that asked', async () => {
    const { alice, bob } = await room();
    expect(alice.ofType('init')[0]?.heartbeat).toBe(true);
    alice.receive({ type: 'ping' });
    expect(alice.ofType('pong')).toEqual([{ type: 'pong' }]);
    expect(bob.ofType('pong')).toEqual([]);
  });
});
