import { LASER_COLOR, LaserTrail } from './laser_trail';
import type { Tool, ToolContext } from './tool';

/** A red dot, like Excalidraw's laser cursor. */
const LASER_CURSOR = (() => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16'><circle cx='8' cy='8' r='4' fill='${LASER_COLOR}' stroke='white' stroke-width='1.5'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 8 8, crosshair`;
})();

/**
 * The laser pointer (K): drag to leave a red trail that fades within a
 * second, to point at things without drawing. Nothing is created, undone
 * or saved. In a live session the trail reaches the other peers through
 * the cursor messages (presence.ts), drawn in each peer's color.
 */
export class LaserTool implements Tool {
  /** Exposed for canvas_view to draw. */
  readonly trail = new LaserTrail();

  /** Whether the pointer is pressed: peers draw only while it is. */
  get pressed(): boolean {
    return this.trail.active;
  }

  onMouseDown(_e: MouseEvent, worldX: number, worldY: number): void {
    this.trail.start(worldX, worldY, performance.now());
  }

  onMouseMove(_e: MouseEvent, worldX: number, worldY: number): void {
    this.trail.add(worldX, worldY, performance.now());
  }

  onMouseUp(_e: MouseEvent, worldX: number, worldY: number): void {
    this.trail.add(worldX, worldY, performance.now());
    this.trail.end();
  }

  onCancel(_ctx: ToolContext): void {
    this.trail.end();
  }

  onDeactivate(_ctx: ToolContext): void {
    this.trail.end();
  }

  getCursor(): string {
    return LASER_CURSOR;
  }
}
