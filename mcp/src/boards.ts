import { type Diagram, DiagramError } from './diagram';

/** An open diagram and the id tools use to pick it. */
export interface Board {
  readonly id: string;
  readonly diagram: Diagram;
}

/**
 * The diagrams a server holds in memory. Every new or opened diagram gets an
 * id of its own, so agents that share a server do not overwrite each other.
 * Calls without an id go to the newest one, which is all that an agent
 * drawing one diagram at a time needs.
 */
export class Boards {
  /** Least recently used first. */
  private readonly boards = new Map<string, Board>();
  private newest: Board | null = null;
  private created = 0;

  /**
   * Over `limit` boards, adding one closes another, never one that
   * `isPinned` protects.
   */
  constructor(
    private readonly limit: number,
    private readonly createEmpty: () => Diagram,
    private readonly isPinned: (board: Board) => boolean,
  ) {}

  get size(): number {
    return this.boards.size;
  }

  has(board: Board): boolean {
    return this.boards.get(board.id) === board;
  }

  /**
   * Adds a diagram, which becomes the default one. Over the limit, closes the
   * least recently used board and returns it too. Ids are never reused: an
   * agent holding the id of a closed board gets an error, not someone
   * else's diagram.
   */
  add(diagram: Diagram): { board: Board; closed: Board | null } {
    const board: Board = { id: `d${++this.created}`, diagram };
    this.boards.set(board.id, board);
    this.newest = board;
    return { board, closed: this.closeOldest() };
  }

  /** The board with this id, or the newest one; the first call creates it. */
  get(id?: string): Board {
    const board =
      id === undefined
        ? (this.newest ?? this.add(this.createEmpty()).board)
        : this.boards.get(id);
    if (!board) throw new DiagramError(this.unknown(id ?? ''));
    this.boards.delete(board.id);
    this.boards.set(board.id, board);
    return board;
  }

  private closeOldest(): Board | null {
    if (this.boards.size <= this.limit) return null;
    for (const board of this.boards.values()) {
      if (board === this.newest || this.isPinned(board)) continue;
      this.boards.delete(board.id);
      return board;
    }
    return null;
  }

  private unknown(id: string): string {
    const open = [...this.boards.values()].map(
      (b) => `${b.id} (${b.diagram.elements.length} elements)`,
    );
    return `No open diagram ${JSON.stringify(id)}. Open diagrams: ${open.join(', ') || 'none'}. Ids last until the server restarts; diagram_new and diagram_open give new ones.`;
  }
}
