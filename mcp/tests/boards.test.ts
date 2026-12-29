import { describe, expect, it } from 'vitest';
import { type Board, Boards } from '../src/boards';
import { Diagram } from '../src/diagram';

function open(limit = 3, isPinned: (board: Board) => boolean = () => false) {
  return new Boards(limit, () => new Diagram(), isPinned);
}

describe('Boards', () => {
  it('creates a diagram on first use and keeps returning it', () => {
    const boards = open();
    const first = boards.get();
    expect(first.id).toBe('d1');
    expect(boards.get()).toBe(first);
    expect(boards.size).toBe(1);
  });

  it('defaults to the newest diagram, not to the last one used', () => {
    const boards = open();
    const a = boards.add(new Diagram()).board;
    const b = boards.add(new Diagram()).board;
    expect(boards.get(a.id)).toBe(a);
    expect(boards.get()).toBe(b);
  });

  it('names the open diagrams when an id is unknown', () => {
    const boards = open();
    boards.add(new Diagram());
    boards.add(new Diagram());
    expect(() => boards.get('d9')).toThrow(
      /No open diagram "d9".*d1 \(0 elements\), d2 \(0 elements\)/,
    );
  });

  it('closes the least recently used diagram over the limit', () => {
    const boards = open();
    const [a, b] = [1, 2, 3].map(() => boards.add(new Diagram()).board);
    boards.get(a!.id);
    const { board, closed } = boards.add(new Diagram());
    expect(closed).toBe(b);
    expect(boards.has(b!)).toBe(false);
    expect(boards.has(a!)).toBe(true);
    // Ids of closed diagrams are not given out again.
    expect(board.id).toBe('d4');
    expect(() => boards.get(b!.id)).toThrow('No open diagram "d2"');
  });

  it('never closes a pinned diagram or the new one', () => {
    const pinned: Board[] = [];
    const boards = open(1, (board) => pinned.includes(board));
    const live = boards.add(new Diagram()).board;
    pinned.push(live);
    const { board, closed } = boards.add(new Diagram());
    expect(closed).toBeNull();
    expect(boards.has(live)).toBe(true);
    expect(boards.has(board)).toBe(true);
    expect(boards.add(new Diagram()).closed).toBe(board);
  });
});
