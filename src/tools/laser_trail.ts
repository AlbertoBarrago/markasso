/**
 * The laser pointer's fading trail, the same for our own pointer and for
 * peers in a live session. Modelled on Excalidraw's laser (laserTrails.ts):
 * a point fades over one second, and the trail thins towards its tail,
 * reaching nothing 50 points behind the head.
 * Pure: points and time in, segments to draw out.
 */

export interface LaserPoint {
  x: number;
  y: number;
  /** When the point was added (performance.now() or Date.now(), consistently). */
  time: number;
}

/** A point fades out over this long (Excalidraw: DECAY_TIME). */
export const LASER_DECAY_MS = 1000;
/** Points beyond the last this many of a stroke start thinning (DECAY_LENGTH). */
export const LASER_DECAY_LENGTH = 50;
/** The trail's color: a design token (Excalidraw's DEFAULT_LASER_COLOR). */
export { LASER_COLOR } from '../design/tokens';
/** Width of a fresh segment, in screen pixels. */
export const LASER_WIDTH = 5;

/** Excalidraw's easeOut: fast start, slow end. */
export function easeOut(k: number): number {
  return 1 - (1 - k) ** 4;
}

export interface LaserSegment {
  from: LaserPoint;
  to: LaserPoint;
  /** Screen-pixel width; 0 means fully faded. */
  width: number;
}

/**
 * Strokes of one pointer: a new stroke starts on each press, so two drags
 * never join into one line.
 */
export class LaserTrail {
  private strokes: LaserPoint[][] = [];
  private drawing = false;

  start(x: number, y: number, time: number): void {
    this.strokes.push([{ x, y, time }]);
    this.drawing = true;
  }

  add(x: number, y: number, time: number): void {
    if (!this.drawing) return;
    const stroke = this.strokes[this.strokes.length - 1]!;
    const last = stroke[stroke.length - 1];
    // A repeated point adds nothing but would reset nothing either.
    if (last && last.x === x && last.y === y) return;
    stroke.push({ x, y, time });
  }

  end(): void {
    this.drawing = false;
  }

  get active(): boolean {
    return this.drawing;
  }

  /** Drops what has fully faded; true while anything is left to draw. */
  prune(now: number): boolean {
    this.strokes = this.strokes
      .map((stroke) => {
        // Keep one faded point before the first live one, so the trail's
        // start does not jump.
        const first = stroke.findIndex((p) => now - p.time < LASER_DECAY_MS);
        if (first === -1) return [];
        return stroke.slice(Math.max(0, first - 1));
      })
      .filter((stroke, i, all) => {
        // The stroke being drawn stays even when it has faded (the pointer
        // may be resting); finished ones go once empty.
        const current = this.drawing && i === all.length - 1;
        return stroke.length > 0 || current;
      });
    if (this.drawing && this.strokes.length === 0) this.strokes.push([]);
    return this.strokes.some((stroke) => stroke.length > 0);
  }

  /** The segments to draw now, with their widths. */
  segments(now: number): LaserSegment[] {
    const out: LaserSegment[] = [];
    for (const stroke of this.strokes) {
      const total = stroke.length;
      for (let i = 1; i < total; i++) {
        const p = stroke[i]!;
        const age = Math.max(0, 1 - (now - p.time) / LASER_DECAY_MS);
        // 1 at the head of the stroke, 0 from LASER_DECAY_LENGTH points back:
        // Excalidraw sizes each point with min(easeOut(head), easeOut(age)).
        const head =
          (LASER_DECAY_LENGTH - Math.min(LASER_DECAY_LENGTH, total - i)) /
          LASER_DECAY_LENGTH;
        const scale = Math.min(easeOut(head), easeOut(age));
        out.push({ from: stroke[i - 1]!, to: p, width: LASER_WIDTH * scale });
      }
    }
    return out.filter((s) => s.width > 0.05);
  }
}
