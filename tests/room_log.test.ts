import { describe, expect, it, vi } from 'vitest';
import type { Command } from '../src/commands/commands';
import { createScene } from '../src/core/scene';
import type { Element } from '../src/elements/element';
import { History } from '../src/engine/history';
import { type LogStore, RoomLog } from '../src/worker/room_log';
import { memoryRoomStorage } from './storage_fake';

const rect = (id: string, extra: Record<string, unknown> = {}): Element =>
  ({
    id,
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
    ...extra,
  }) as Element;

/** A valid image element of about `chars` characters (its data URL). */
const image = (id: string, chars: number): Element =>
  ({
    ...rect(id),
    type: 'image',
    src: `data:image/png;base64,${'A'.repeat(chars)}`,
    naturalWidth: 10,
    naturalHeight: 10,
  }) as Element;

/** The board a peer that joins builds from the log it receives. */
function joinerBoard(commands: readonly unknown[]): Element[] {
  const history = new History(createScene());
  history.resetForLiveReplay(commands as Command[]);
  return [...history.present.elements];
}

/** The room's storage, in memory (see storage_fake.ts). */
function memoryStorage() {
  const { storage, values, fail } = memoryRoomStorage();
  return { storage: storage as unknown as LogStore, values, fail };
}

describe('RoomLog', () => {
  it('keeps every element of a long session, where the old log lost them', () => {
    const log = new RoomLog();
    const commands: unknown[] = [];
    const send = (command: unknown) => {
      expect(log.append(command)).toBe(true);
      commands.push(command);
    };
    for (let i = 0; i < 20; i++)
      send({ type: 'CREATE_ELEMENT', element: rect(`r${i}`, { x: i * 10 }) });
    // Well past the 5,000 commands the old log kept.
    for (let i = 0; i < 6_000; i++)
      send({ type: 'MOVE_ELEMENTS', ids: [`r${i % 20}`], dx: 1, dy: 0 });
    send({ type: 'DELETE_ELEMENTS', ids: ['r3'] });

    const replayed = joinerBoard(log.commands);
    expect(replayed).toHaveLength(19);
    // Exactly what a peer replaying every command would have.
    expect(replayed).toEqual(joinerBoard(commands));
    expect(log.commands.length).toBeLessThan(1_001);
  });

  it('refuses a command the reducer throws on, and leaves the room as it was', () => {
    const log = new RoomLog();
    log.append({ type: 'CREATE_ELEMENT', element: rect('a') });
    const before = log.commands;
    // Valid in shape, but an unknown type makes the reducer throw.
    expect(log.append({ type: 'CREATE_ELEMENTS' })).toBe(false);
    expect(log.append({ type: 'NOT_A_COMMAND' })).toBe(false);
    expect(log.commands).toEqual(before);
  });

  it('splits a large board into commands a peer could have sent', () => {
    const log = new RoomLog();
    const label = 'x'.repeat(1_000);
    for (let i = 0; i < 2_500; i++)
      expect(
        log.append({
          type: 'CREATE_ELEMENT',
          element: rect(`r${i}`, { label }),
        }),
      ).toBe(true);
    log.compact();
    const commands = log.commands;
    expect(commands.length).toBeGreaterThan(2);
    for (const command of commands) {
      expect(command.type).toBe('CREATE_ELEMENTS');
      expect((command.elements as unknown[]).length).toBeLessThanOrEqual(1_000);
      expect(JSON.stringify(command).length).toBeLessThan(512 * 1024);
    }
    expect(joinerBoard(commands)).toHaveLength(2_500);
  });

  it('refuses what would grow the room past its size limit', () => {
    const log = new RoomLog();
    let accepted = 0;
    for (let i = 0; i < 100; i++)
      if (
        log.append({
          type: 'CREATE_ELEMENT',
          element: image(`b${i}`, 400_000),
        })
      )
        accepted++;
    expect(accepted).toBeGreaterThan(10);
    expect(accepted).toBeLessThan(100);
    // Removing content makes room again.
    expect(
      log.append({ type: 'DELETE_ELEMENTS', ids: ['b0', 'b1', 'b2'] }),
    ).toBe(true);
    expect(
      log.append({
        type: 'CREATE_ELEMENT',
        element: image('again', 400_000),
      }),
    ).toBe(true);
  });

  it('counts small commands that add content against the size limit', () => {
    const log = new RoomLog();
    const label = 'x'.repeat(9_900);
    let accepted = 0;
    for (let i = 0; i < 2_600; i++)
      if (
        log.append({
          type: 'CREATE_ELEMENT',
          element: rect(`r${i}`, { label }),
        })
      )
        accepted++;
    // Each one is small, but 2,600 of them are about twice the limit.
    expect(accepted).toBeLessThan(2_600);
    // A full room still takes moves and deletes.
    expect(
      log.append({ type: 'MOVE_ELEMENTS', ids: ['r0'], dx: 1, dy: 1 }),
    ).toBe(true);
    expect(log.append({ type: 'DELETE_ELEMENTS', ids: ['r1'] })).toBe(true);
  });

  it('refuses on a full room without compacting it again for nothing', () => {
    const log = new RoomLog();
    const label = 'x'.repeat(9_900);
    let i = 0;
    while (
      log.append({
        type: 'CREATE_ELEMENT',
        element: rect(`r${i}`, { label }),
      })
    )
      i++;
    const compact = vi.spyOn(log, 'compact');
    for (let n = 0; n < 50; n++)
      log.append({
        type: 'CREATE_ELEMENT',
        element: rect(`late${n}`, { label }),
      });
    // The refusal that filled the room compacted it; nothing came in since.
    expect(compact).not.toHaveBeenCalled();
    // A move comes in: the next refusal may compact once more.
    expect(
      log.append({ type: 'MOVE_ELEMENTS', ids: ['r0'], dx: 1, dy: 1 }),
    ).toBe(true);
    log.append({ type: 'CREATE_ELEMENT', element: rect('again', { label }) });
    expect(compact).toHaveBeenCalledTimes(1);
  });

  it('refuses a command that leaves an element compaction would lose', () => {
    const log = new RoomLog();
    log.append({ type: 'CREATE_ELEMENT', element: rect('a') });
    log.append({
      type: 'CREATE_ELEMENT',
      element: {
        ...rect('t'),
        type: 'text',
        content: 'hi',
        fontSize: 16,
        fontFamily: 'sans-serif',
      },
    });
    // Past the text length limit.
    expect(
      log.append({ type: 'EDIT_TEXT', id: 't', content: 'x'.repeat(10_001) }),
    ).toBe(false);
    // A rotation past a full turn is kept within one turn by the reducer,
    // so the element stays valid and the command is kept.
    expect(log.append({ type: 'SET_ROTATION', id: 'a', rotation: 7 })).toBe(
      true,
    );
    expect(log.append({ type: 'SET_ROTATION', id: 'a', rotation: 1 })).toBe(
      true,
    );
    log.compact();
    expect(joinerBoard(log.commands).map((el) => el.id)).toEqual(['a', 't']);
  });

  it('saves in chunks and loads back the same board', async () => {
    const { storage, values } = memoryStorage();
    const log = new RoomLog();
    for (let i = 0; i < 12; i++)
      log.append({ type: 'CREATE_ELEMENT', element: image(`r${i}`, 200_000) });
    log.persist(storage, { lastActivity: 42 });
    expect(values.get('log:meta')).toEqual({ chunks: expect.any(Number) });
    expect(
      (values.get('log:meta') as { chunks: number }).chunks,
    ).toBeGreaterThan(1);
    expect(values.get('lastActivity')).toBe(42);
    for (const [key, value] of values)
      if (key.startsWith('log:') && key !== 'log:meta')
        expect(JSON.stringify(value).length).toBeLessThan(1_000_000);

    const loaded = new RoomLog();
    loaded.load(storage);
    expect(joinerBoard(loaded.commands)).toEqual(joinerBoard(log.commands));
  });

  it('reads the single-value log of older versions and moves it to chunks', async () => {
    const { storage, values } = memoryStorage();
    values.set('commands', [
      { type: 'CREATE_ELEMENT', element: rect('a') },
      { type: 'CREATE_ELEMENTS' },
      { type: 'MOVE_ELEMENT', id: 'a', dx: 5, dy: 0 },
    ]);
    const log = new RoomLog();
    log.load(storage);
    expect(joinerBoard(log.commands)).toEqual([rect('a', { x: 5 })]);
    log.persist(storage);
    expect(values.has('commands')).toBe(false);
    expect(values.get('log:meta')).toEqual({ chunks: 1 });
  });

  it('drops the chunks a compaction no longer needs', async () => {
    const { storage, values } = memoryStorage();
    const log = new RoomLog();
    for (let i = 0; i < 12; i++)
      log.append({ type: 'CREATE_ELEMENT', element: image(`r${i}`, 200_000) });
    log.persist(storage);
    const before = (values.get('log:meta') as { chunks: number }).chunks;
    log.append({
      type: 'DELETE_ELEMENTS',
      ids: Array.from({ length: 11 }, (_, i) => `r${i}`),
    });
    log.compact();
    log.persist(storage);
    expect(values.get('log:meta')).toEqual({ chunks: 1 });
    for (let i = 1; i < before; i++) expect(values.has(`log:${i}`)).toBe(false);
  });

  it('saves a change in one transaction', () => {
    const { storage, values } = memoryStorage();
    const transaction = vi.spyOn(storage, 'transactionSync');
    const log = new RoomLog();
    log.append({ type: 'CREATE_ELEMENT', element: rect('a') });
    expect(log.pending).toBe(true);
    log.persist(storage, { lastActivity: 42 });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(log.pending).toBe(false);
    expect(values.get('lastActivity')).toBe(42);
    // The number of chunks did not change: the meta entry is not rewritten.
    log.append({ type: 'MOVE_ELEMENT', id: 'a', dx: 5, dy: 0 });
    const put = vi.spyOn(storage.kv, 'put');
    log.persist(storage);
    expect(put.mock.calls.map(([key]) => key)).toEqual(['log:0']);
  });

  it('leaves nothing half-written when a save fails midway', () => {
    const { storage, values } = memoryStorage();
    const log = new RoomLog();
    for (let i = 0; i < 4; i++)
      log.append({ type: 'CREATE_ELEMENT', element: image(`r${i}`, 20_000) });
    log.persist(storage);
    const before = structuredClone([...values]);
    // A compaction rewrites every chunk; the storage fails on the meta.
    log.append({ type: 'DELETE_ELEMENTS', ids: ['r0', 'r1'] });
    log.compact();
    const put = storage.kv.put.bind(storage.kv);
    vi.spyOn(storage.kv, 'put').mockImplementation((key, value) => {
      if (key === 'log:meta') throw new Error('storage down');
      put(key, value);
    });
    expect(() => log.persist(storage)).toThrow('storage down');
    expect([...values]).toEqual(before);
    expect(log.pending).toBe(true);
    vi.restoreAllMocks();
    log.persist(storage);
    const loaded = new RoomLog();
    loaded.load(storage);
    expect(joinerBoard(loaded.commands).map((el) => el.id)).toEqual([
      'r2',
      'r3',
    ]);
  });

  it('loads a stored room whole, even past the limit for new content', () => {
    const { storage, values } = memoryStorage();
    // Accepted and stored, then bigger to replay than new content may be.
    const count = 130;
    for (let i = 0; i < count; i++)
      values.set(`log:${i}`, [
        { type: 'CREATE_ELEMENT', element: image(`r${i}`, 200_000) },
      ]);
    values.set('log:meta', { chunks: count });
    const log = new RoomLog();
    log.load(storage);
    expect(joinerBoard(log.commands)).toHaveLength(count);
    // New content is still refused there.
    expect(
      log.append({ type: 'CREATE_ELEMENT', element: image('more', 200_000) }),
    ).toBe(false);
    expect(log.refusal).toBe('full');
  });

  it('keeps the history instead of a snapshot too big to store', () => {
    const { storage } = memoryStorage();
    const log = new RoomLog();
    const big = { type: 'CREATE_ELEMENT', element: image('big', 1_000_000) };
    log.append(big);
    log.append({ type: 'MOVE_ELEMENT', id: 'big', dx: 5, dy: 0 });
    log.persist(storage);
    log.compact();
    // Not compacted: the snapshot would be one value past the limit.
    expect(log.commands[0]).toEqual(big);
    expect(log.pending).toBe(false);
    const loaded = new RoomLog();
    loaded.load(storage);
    expect(joinerBoard(loaded.commands)).toEqual(joinerBoard(log.commands));
  });

  it('keeps small chunks, so one edit rewrites little', () => {
    const { storage, values } = memoryStorage();
    const log = new RoomLog();
    for (let i = 0; i < 40; i++)
      log.append({ type: 'CREATE_ELEMENT', element: image(`r${i}`, 2_000) });
    log.persist(storage);
    for (const [key, value] of values)
      if (key.startsWith('log:') && key !== 'log:meta')
        expect(JSON.stringify(value).length).toBeLessThan(40_000);
  });

  it('keeps unsaved changes after a failed save and writes them next time', async () => {
    const { storage, values, fail } = memoryStorage();
    const log = new RoomLog();
    log.append({ type: 'CREATE_ELEMENT', element: rect('a') });
    fail(true);
    expect(() => log.persist(storage)).toThrow('storage down');
    // Nothing half-written: the transaction rolled back.
    expect(values.size).toBe(0);
    fail(false);
    log.persist(storage);
    const loaded = new RoomLog();
    loaded.load(storage);
    expect(joinerBoard(loaded.commands)).toEqual([rect('a')]);
    expect(values.get('log:meta')).toEqual({ chunks: 1 });
  });
});
