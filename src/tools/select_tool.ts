import { normalizeRect } from '../core/geometry';
import { worldToScreen } from '../core/viewport';
import { cloneElementsWithOffset } from '../elements/clone';
import type { ConnectorAnchor, Element } from '../elements/element';
import {
  applyStyleCommand,
  captureStyle,
  type StyleSnapshot,
} from '../elements/style_snapshot';
import {
  distToQuadraticCurve,
  distToRoundedRoute,
} from '../rendering/connector_geometry';
import type {
  ElementSnapTarget,
  HandlePosition,
} from '../rendering/draw_selection';
import {
  findConnectorSnapTarget,
  getElementBounds,
  getElementCenter,
  getRotationHandleScreen,
  getSelectionHandles,
  hitTestEndpoint,
  hitTestHandle,
  ROTATION_HANDLE_R,
  resolveArrowEndpoints,
  resolveConnectorRoute,
} from '../rendering/draw_selection';
import { PORT_SNAP_RADIUS_PX } from './line_tool';
import {
  referenceSnapPoints,
  SNAP_DISTANCE_PX,
  type SnapLine,
  type SnapPoint,
  type SnapRect,
  selectionSnapPoints,
  snapMove,
} from './snapping';
import type { Tool, ToolContext } from './tool';

type DragMode =
  | 'none'
  | 'move'
  | 'marquee'
  | 'resize'
  | 'rotate'
  | 'endpoint'
  | 'curve-cp'
  | 'line-cp';

const SNAP_RADIUS_PX = 20;

// The smallest on-screen size (CSS px) a resized element is allowed to
// shrink to — below this the shape anti-aliases down to near-zero pixel
// coverage and effectively disappears, regardless of how far zoomed in/out
// the canvas is. Actual world-space floors are derived as this / zoom.
export const MIN_RESIZE_SCREEN_PX = 8;

const HANDLE_CURSORS: Record<HandlePosition, string> = {
  nw: 'nw-resize',
  n: 'ns-resize',
  ne: 'ne-resize',
  w: 'ew-resize',
  e: 'ew-resize',
  sw: 'sw-resize',
  s: 'ns-resize',
  se: 'se-resize',
};

/** Handles in clockwise order from east, 45° apart. */
const HANDLES_CLOCKWISE: ReadonlyArray<HandlePosition> = [
  'e',
  'se',
  's',
  'sw',
  'w',
  'nw',
  'n',
  'ne',
];

/** The resize cursor of a handle, pointing the way it is drawn once rotated. */
function handleCursor(handle: HandlePosition, rotation: number): string {
  const steps = Math.round(rotation / (Math.PI / 4));
  const i = HANDLES_CLOCKWISE.indexOf(handle) + steps;
  return HANDLE_CURSORS[HANDLES_CLOCKWISE[((i % 8) + 8) % 8]!];
}

export class SelectTool implements Tool {
  private readonly handleTolerance =
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches
      ? 14
      : 8;
  private dragMode: DragMode = 'none';
  private lastWorldX = 0;
  private lastWorldY = 0;
  private mouseDownScreenX = 0;
  private mouseDownScreenY = 0;
  private dragThresholdMet = false;

  /** ID of the element currently under the cursor (for hover highlight), or null */
  hoveredId: string | null = null;

  /** The groupId of the currently "whole-group selected" group, or null */
  activeGroupId: string | null = null;

  private marqueeX1 = 0;
  private marqueeY1 = 0;
  private marqueeX2 = 0;
  private marqueeY2 = 0;

  // Resize state — captured at mousedown, used throughout the drag
  private resizeHandle: HandlePosition | null = null;
  private resizeOrigEl: Element | null = null;
  private resizeOrigBounds: {
    x: number;
    y: number;
    w: number;
    h: number;
  } | null = null;
  private resizeAnchorX = 0;
  private resizeAnchorY = 0;
  private resizeInitialSignX = 1;
  private resizeInitialSignY = 1;
  // Original bounds per element for multi-selection resize (keyed by element id)
  private resizeOrigElements = new Map<string, Element>();
  private resizeOrigElBounds = new Map<
    string,
    { x: number; y: number; w: number; h: number }
  >();

  // Curve control-point drag state (legacy CurveElement)
  private curveCpElId: string | null = null;
  private curveCpDragOffsetX = 0;
  private curveCpDragOffsetY = 0;
  // Line control-point drag state (LineElement with optional cx/cy)
  private lineCpElId: string | null = null;
  private lineCpDragOffsetX = 0;
  private lineCpDragOffsetY = 0;

  // Endpoint drag state
  private endpointSide: 'start' | 'end' | null = null;
  private endpointElId: string | null = null;
  private endpointSnapTarget: ElementSnapTarget | null = null;
  /**
   * The end moved past the drag threshold. A click on an end handle without
   * a drag leaves the connector as it is: it used to rewrite the binding from
   * an empty snap target and detach the end.
   */
  private endpointMoved = false;

  /** Exposed for canvas_view to draw a snap indicator */
  endpointSnapIndicator: { worldX: number; worldY: number } | null = null;
  /** Exposed for canvas_view to draw a hover highlight on the snap target element */
  endpointSnapElementId: string | null = null;
  /** Exposed for canvas_view to highlight the port the end would pin to */
  endpointSnapAnchor: ConnectorAnchor | null = null;

  // Shift+drag clone state
  private shiftClonePending = false;
  private shiftCloneTarget: Element | null = null;

  // Alt+drag clone state
  private altClonePending = false;
  private altCloneTarget: Element | null = null;

  // Rotation state
  private rotateCenter: [number, number] = [0, 0];
  private rotateInitialAngle = 0;
  private rotateInitialRotation = 0;
  private rotateElId: string | null = null;

  // Exposed for renderer to draw marquee preview
  marqueeActive = false;
  getMarquee(): [number, number, number, number] {
    return [this.marqueeX1, this.marqueeY1, this.marqueeX2, this.marqueeY2];
  }

  /**
   * Snap to objects while moving (Excalidraw's `objectsSnapModeEnabled`).
   * The canvas points it at the user's preference; holding Ctrl/Cmd during
   * the drag inverts it.
   */
  snapToObjects: () => boolean = () => true;

  /** Snap lines of the current move, drawn by the canvas. */
  snapLines: readonly SnapLine[] = [];

  // Move state. The move is computed from where the pointer went down, not
  // from the previous event, so snapping never accumulates drift; each
  // pointer move still dispatches the difference as MOVE_ELEMENTS, which
  // keeps undo (one drag step) and live replication unchanged.
  private moveOriginX = 0;
  private moveOriginY = 0;
  /** Ids moved by this drag, fixed by the first move (after a clone). */
  private moveIds: string[] | null = null;
  /** Offset already dispatched since the drag began. */
  private moveAppliedX = 0;
  private moveAppliedY = 0;
  /** Snap points of the moved selection at the drag's start position. */
  private moveSelectionPoints: SnapPoint[] = [];
  /** Snap points of everything else on screen, rebuilt lazily. */
  private moveReferencePoints: SnapPoint[] | null = null;
  /**
   * The scene as this drag last left it: any other change (a peer's edit in
   * a live room) shows up as a different object, and the snap points are
   * rebuilt from it.
   */
  private moveSeenScene: unknown = null;

  /**
   * Format painter: when active, next click on an element applies `formatPainterStyle` to it.
   * Call `activateFormatPainter()` to start, or Escape to cancel.
   */
  formatPainterActive = false;
  private formatPainterStyle: StyleSnapshot = {};

  activateFormatPainter(sourceElement: Element): void {
    this.formatPainterStyle = captureStyle(sourceElement);
    this.formatPainterActive = true;
  }

  onMouseDown(
    e: MouseEvent,
    worldX: number,
    worldY: number,
    ctx: ToolContext,
  ): void {
    // Format painter mode: apply captured style to clicked element
    if (this.formatPainterActive) {
      const scene = ctx.history.present;
      const hit = hitTest(scene.elements, worldX, worldY, scene.viewport);
      if (hit) {
        ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids: [hit.id] });
        ctx.history.dispatch(applyStyleCommand(this.formatPainterStyle));
      }
      this.formatPainterActive = false;
      this.formatPainterStyle = {};
      return;
    }

    this.lastWorldX = worldX;
    this.lastWorldY = worldY;
    this.moveOriginX = worldX;
    this.moveOriginY = worldY;
    this.resetMoveState();

    const scene = ctx.history.present;
    const selectedEls = scene.elements.filter((el) =>
      scene.selectedIds.has(el.id),
    );
    const rect = ctx.canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    this.mouseDownScreenX = screenX;
    this.mouseDownScreenY = screenY;
    this.dragThresholdMet = false;

    // A selection with a locked element offers no handle: they are not drawn
    // either (see drawSelection), so the checks below only run when editable.
    const editable = isEditable(selectedEls);

    // 1a. Check curve control-point handle (single curve selected — legacy CurveElement)
    if (editable && selectedEls.length === 1) {
      const el = selectedEls[0]!;
      if (el.type === 'curve') {
        const [scx, scy] = worldToScreen(scene.viewport, el.cx, el.cy);
        const dist = Math.hypot(screenX - scx, screenY - scy);
        if (dist <= 10) {
          this.dragMode = 'curve-cp';
          this.curveCpElId = el.id;
          this.curveCpDragOffsetX = worldX - el.cx;
          this.curveCpDragOffsetY = worldY - el.cy;
          ctx.history.beginDrag();
          return;
        }
      }
    }

    // 1b. Check line midpoint control-point handle (single line selected)
    if (editable && selectedEls.length === 1) {
      const el = selectedEls[0]!;
      if (el.type === 'line' && el.routing !== 'elbow') {
        const [cpX, cpY] = lineControlPoint(el, scene.elements);
        const [scx, scy] = worldToScreen(scene.viewport, cpX, cpY);
        if (Math.hypot(screenX - scx, screenY - scy) <= 10) {
          this.dragMode = 'line-cp';
          this.lineCpElId = el.id;
          this.lineCpDragOffsetX = worldX - cpX;
          this.lineCpDragOffsetY = worldY - cpY;
          ctx.history.beginDrag();
          return;
        }
      }
    }

    // 1. Check endpoint handles (single line/arrow selected)
    if (editable && selectedEls.length === 1) {
      const el = selectedEls[0]!;
      if (el.type === 'line' || el.type === 'arrow') {
        // Where the ends are drawn: an attached end follows its shape, not
        // the coordinates stored when it was attached.
        const endHit = hitTestEndpoint(
          el,
          scene.viewport,
          screenX,
          screenY,
          scene.elements,
        );
        if (endHit) {
          this.dragMode = 'endpoint';
          this.endpointSide = endHit;
          this.endpointElId = el.id;
          this.endpointMoved = false;
          ctx.history.beginDrag();
          return;
        }
      }
    }

    // 2. Check rotation handle
    if (editable && selectedEls.length > 0) {
      const rotHandlePos = getRotationHandleScreen(
        selectedEls,
        scene.viewport,
        scene.elements,
      );
      if (rotHandlePos) {
        const dist = Math.hypot(
          screenX - rotHandlePos.screenX,
          screenY - rotHandlePos.screenY,
        );
        if (dist <= ROTATION_HANDLE_R + 4) {
          // Only support rotation for single element
          if (selectedEls.length === 1) {
            const el = selectedEls[0]!;
            this.dragMode = 'rotate';
            this.rotateCenter = getElementCenter(el);
            this.rotateInitialAngle = Math.atan2(
              worldY - this.rotateCenter[1],
              worldX - this.rotateCenter[0],
            );
            this.rotateInitialRotation = el.rotation ?? 0;
            this.rotateElId = el.id;
            ctx.history.beginDrag();
          }
          return;
        }
      }
    }

    // 3. Check if a resize handle was clicked
    if (editable && selectedEls.length > 0) {
      const handles = getSelectionHandles(
        selectedEls,
        scene.viewport,
        scene.elements,
      );
      const hitHandle = hitTestHandle(
        handles,
        screenX,
        screenY,
        this.handleTolerance,
      );

      if (hitHandle) {
        this.dragMode = 'resize';
        this.resizeHandle = hitHandle;
        // Resized from where things are drawn, as the handles are: a
        // connector from its drawn ends, inside its drawn bounds (an elbow
        // route reaches past its ends).
        if (selectedEls.length === 1) {
          this.resizeOrigEl = withResolvedEnds(selectedEls[0]!, scene.elements);
          this.resizeOrigBounds = getElementBounds(
            selectedEls[0]!,
            scene.elements,
          );
        } else {
          // Multi-selection: treat union bounds as the resize surface
          this.resizeOrigEl = null;
          this.resizeOrigElBounds.clear();
          this.resizeOrigElements.clear();
          let minX = Infinity,
            minY = Infinity,
            maxX = -Infinity,
            maxY = -Infinity;
          for (const selected of selectedEls) {
            const el = withResolvedEnds(selected, scene.elements);
            const b = getElementBounds(selected, scene.elements);
            this.resizeOrigElBounds.set(el.id, b);
            this.resizeOrigElements.set(el.id, el);
            minX = Math.min(minX, b.x);
            minY = Math.min(minY, b.y);
            maxX = Math.max(maxX, b.x + b.w);
            maxY = Math.max(maxY, b.y + b.h);
          }
          this.resizeOrigBounds = {
            x: minX,
            y: minY,
            w: maxX - minX,
            h: maxY - minY,
          };
        }
        this.resizeAnchorX = anchorX(hitHandle, this.resizeOrigBounds);
        this.resizeAnchorY = anchorY(hitHandle, this.resizeOrigBounds);
        // A rotated element is resized in its own frame, where its handles
        // and anchor sit on the axes.
        const [px, py] = this.resizeOrigEl
          ? toBoxFrame(
              this.resizeOrigEl.rotation ?? 0,
              this.resizeOrigBounds,
              worldX,
              worldY,
            )
          : [worldX, worldY];
        this.resizeInitialSignX = Math.sign(px - this.resizeAnchorX) || 1;
        this.resizeInitialSignY = Math.sign(py - this.resizeAnchorY) || 1;
        ctx.history.beginDrag();
        return;
      }
    }

    // 4. Hit-test elements
    const hit = hitTest(scene.elements, worldX, worldY, scene.viewport);
    if (hit) {
      if (e.altKey && !e.shiftKey) {
        // Alt+drag → clone
        this.altClonePending = true;
        this.altCloneTarget = hit;
        if (!scene.selectedIds.has(hit.id)) {
          ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids: [hit.id] });
        }
        this.dragMode = hit.locked ? 'none' : 'move';
      } else if (e.shiftKey) {
        // Shift+drag → clone; Shift+click → toggle (decided on mouseUp)
        this.shiftClonePending = true;
        this.shiftCloneTarget = hit;
        this.dragMode = hit.locked ? 'none' : 'move';
      } else {
        // Group-aware selection
        if (hit.groupId) {
          if (this.activeGroupId === hit.groupId) {
            // Inside group: select just this element
            ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids: [hit.id] });
            this.dragMode = hit.locked ? 'none' : 'move';
          } else {
            // Select whole group
            const groupIds = scene.elements
              .filter((el) => el.groupId === hit.groupId)
              .map((el) => el.id);
            ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids: groupIds });
            this.activeGroupId = hit.groupId;
            this.dragMode = hit.locked ? 'none' : 'move';
          }
        } else {
          if (!scene.selectedIds.has(hit.id)) {
            ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids: [hit.id] });
          }
          this.activeGroupId = null;
          this.dragMode = hit.locked ? 'none' : 'move';
        }
      }
      if (this.dragMode === 'move') ctx.history.beginDrag();
    } else {
      ctx.history.dispatch({ type: 'CLEAR_SELECTION' });
      this.activeGroupId = null;
      this.dragMode = 'marquee';
      this.marqueeActive = true;
      this.marqueeX1 = screenX;
      this.marqueeY1 = screenY;
      this.marqueeX2 = screenX;
      this.marqueeY2 = screenY;
    }
  }

  onMouseMove(
    e: MouseEvent,
    worldX: number,
    worldY: number,
    ctx: ToolContext,
  ): void {
    if (this.dragMode === 'curve-cp' && this.curveCpElId) {
      ctx.history.dispatch({
        type: 'RESIZE_ELEMENT',
        id: this.curveCpElId,
        cx: worldX - this.curveCpDragOffsetX,
        cy: worldY - this.curveCpDragOffsetY,
      });
      ctx.onPreviewUpdate?.();
      return;
    }
    if (this.dragMode === 'line-cp' && this.lineCpElId) {
      ctx.history.dispatch({
        type: 'RESIZE_ELEMENT',
        id: this.lineCpElId,
        cx: worldX - this.lineCpDragOffsetX,
        cy: worldY - this.lineCpDragOffsetY,
      });
      ctx.onPreviewUpdate?.();
      return;
    }
    if (this.dragMode === 'endpoint') {
      if (!this.endpointMoved) {
        const rect = ctx.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (
          Math.hypot(sx - this.mouseDownScreenX, sy - this.mouseDownScreenY) < 4
        )
          return;
        this.endpointMoved = true;
      }
      const scene = ctx.history.present;
      const el = scene.elements.find((el) => el.id === this.endpointElId);
      if (
        el &&
        (el.type === 'line' || el.type === 'arrow') &&
        this.endpointSide
      ) {
        const { zoom } = scene.viewport;
        const snapTarget = findConnectorSnapTarget(
          scene.elements,
          worldX,
          worldY,
          SNAP_RADIUS_PX / zoom,
          PORT_SNAP_RADIUS_PX / zoom,
          el.id,
        );
        this.endpointSnapTarget = snapTarget;
        this.endpointSnapIndicator = snapTarget
          ? { worldX: snapTarget.worldX, worldY: snapTarget.worldY }
          : null;
        this.endpointSnapElementId = snapTarget?.elementId ?? null;
        this.endpointSnapAnchor = snapTarget?.anchor ?? null;

        const resolvedX = snapTarget ? snapTarget.worldX : worldX;
        const resolvedY = snapTarget ? snapTarget.worldY : worldY;

        // The old binding is dropped while dragging, otherwise the end would
        // stay drawn on its previous shape instead of following the pointer.
        // The mouseup writes the final one; a cancelled drag restores it.
        if (this.endpointSide === 'start') {
          ctx.history.dispatch({
            type: 'RESIZE_ELEMENT',
            id: el.id,
            x: resolvedX,
            y: resolvedY,
            startElementId: null,
            startAnchor: null,
          });
        } else {
          ctx.history.dispatch({
            type: 'RESIZE_ELEMENT',
            id: el.id,
            x2: resolvedX,
            y2: resolvedY,
            endElementId: null,
            endAnchor: null,
          });
        }
      }
      ctx.onPreviewUpdate?.();
      return;
    }

    if (this.dragMode === 'rotate') {
      const [cx, cy] = this.rotateCenter;
      const angle = Math.atan2(worldY - cy, worldX - cx);
      let rotation =
        this.rotateInitialRotation + (angle - this.rotateInitialAngle);
      if (e.shiftKey) {
        const SNAP_DEG = 15;
        const snapRad = (SNAP_DEG * Math.PI) / 180;
        rotation = Math.round(rotation / snapRad) * snapRad;
      }
      // Kept within half a turn either way: each drag adds to the previous
      // rotation, and past a full turn the element no longer passed
      // validation, so a saved file or a live room dropped it.
      rotation -= 2 * Math.PI * Math.round(rotation / (2 * Math.PI));
      if (this.rotateElId) {
        ctx.history.dispatch({
          type: 'SET_ROTATION',
          id: this.rotateElId,
          rotation,
        });
      }
      ctx.onPreviewUpdate?.();
      return;
    }

    if (this.dragMode === 'resize') {
      if (!this.dragThresholdMet) {
        const rect = ctx.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (
          Math.hypot(sx - this.mouseDownScreenX, sy - this.mouseDownScreenY) < 4
        )
          return;
        this.dragThresholdMet = true;
      }
      const scene = ctx.history.present;
      if (this.resizeHandle && this.resizeOrigEl && this.resizeOrigBounds) {
        const resized = computeResize(
          this.resizeOrigEl,
          this.resizeHandle,
          this.resizeAnchorX,
          this.resizeAnchorY,
          worldX,
          worldY,
          this.resizeOrigBounds,
          e.shiftKey,
          this.resizeInitialSignX,
          this.resizeInitialSignY,
          scene.viewport.zoom,
        );
        if (resized) {
          ctx.history.dispatch({
            type: 'RESIZE_ELEMENT',
            id: this.resizeOrigEl.id,
            ...resized,
          });
        }
      } else if (
        this.resizeHandle &&
        this.resizeOrigBounds &&
        !this.resizeOrigEl
      ) {
        // Multi-selection proportional scale
        const selectedEls = scene.elements.filter((el) =>
          scene.selectedIds.has(el.id),
        );
        const ob = this.resizeOrigBounds;
        const newBounds = newBoundsFromHandle(
          this.resizeHandle,
          this.resizeAnchorX,
          this.resizeAnchorY,
          worldX,
          worldY,
          ob,
          e.shiftKey ||
            (isCornerHandle(this.resizeHandle) &&
              selectedEls.some((el) => el.type === 'text')),
          this.resizeInitialSignX,
          this.resizeInitialSignY,
          MIN_RESIZE_SCREEN_PX / scene.viewport.zoom,
        );
        if (newBounds && ob.w > 0 && ob.h > 0) {
          const scaleX = newBounds.w / ob.w;
          const scaleY = newBounds.h / ob.h;
          for (const el of selectedEls) {
            // Use original bounds captured at mousedown — not current bounds — to
            // prevent each mousemove from multiplying on top of the previous resize.
            const b =
              this.resizeOrigElBounds.get(el.id) ?? getElementBounds(el);
            const relX = (b.x - ob.x) * scaleX + newBounds.x;
            const relY = (b.y - ob.y) * scaleY + newBounds.y;
            const resized = scaleElement(
              this.resizeOrigElements.get(el.id) ?? el,
              relX,
              relY,
              b.w * scaleX,
              b.h * scaleY,
              isCornerHandle(this.resizeHandle),
              b,
            );
            if (resized)
              ctx.history.dispatch({
                type: 'RESIZE_ELEMENT',
                id: el.id,
                ...resized,
              });
          }
        }
      }
      ctx.onPreviewUpdate?.();
      return;
    }

    if (this.dragMode === 'move') {
      // A live room replaying its log drops the history drag: this drag is
      // over too, before a pending clone or a move lands outside any undo
      // step.
      if (!ctx.history.isDragging) {
        this.resetInteractionState();
        return;
      }
      if (this.altClonePending) {
        const dist = Math.hypot(
          worldX - this.lastWorldX,
          worldY - this.lastWorldY,
        );
        if (dist < 2) return;
        // drag: clone the selection and move clones
        this.altClonePending = false;
        const altScene = ctx.history.present;
        const altHit = this.altCloneTarget!;
        this.altCloneTarget = null;
        const altIds = altScene.selectedIds.has(altHit.id)
          ? [...altScene.selectedIds]
          : [altHit.id];
        const altEls = altScene.elements.filter(
          (el) => altIds.includes(el.id) && !el.locked,
        );
        if (altEls.length > 0) {
          const newElements = cloneElementsWithOffset(altEls, 0, 0);
          ctx.history.dispatch({
            type: 'CREATE_ELEMENTS',
            elements: newElements,
          });
        } else {
          // Nothing left to clone (a peer deleted it): never move the originals.
          this.moveIds = [];
        }
        // fall through to move the newly selected clones
      }

      if (this.shiftClonePending) {
        const dist = Math.hypot(
          worldX - this.lastWorldX,
          worldY - this.lastWorldY,
        );
        if (dist < 2) return;
        // It's a drag: clone and drag
        this.shiftClonePending = false;
        const scene = ctx.history.present;
        const hit = this.shiftCloneTarget!;
        this.shiftCloneTarget = null;
        const idsToClone = scene.selectedIds.has(hit.id)
          ? [...scene.selectedIds]
          : [hit.id];
        const elsToClone = scene.elements.filter(
          (el) => idsToClone.includes(el.id) && !el.locked,
        );
        if (elsToClone.length > 0) {
          const newElements = cloneElementsWithOffset(elsToClone, 0, 0);
          ctx.history.dispatch({
            type: 'CREATE_ELEMENTS',
            elements: newElements,
          });
          // CREATE_ELEMENTS selects the clones — subsequent moves drag them
        } else {
          // Nothing left to clone (a peer deleted it): never move the originals.
          this.moveIds = [];
        }
        // Fall through to move the newly selected clones
      }

      this.moveTo(e, worldX, worldY, ctx);
      return;
    }

    if (this.dragMode === 'marquee') {
      const rect = ctx.canvas.getBoundingClientRect();
      this.marqueeX2 = e.clientX - rect.left;
      this.marqueeY2 = e.clientY - rect.top;
      ctx.onPreviewUpdate?.();
      return;
    }

    // dragMode === 'none': update hover highlight
    if (this.dragMode === 'none') {
      const scene = ctx.history.present;
      const hit = hitTest(scene.elements, worldX, worldY, scene.viewport);
      this.hoveredId = hit ? hit.id : null;
    }
  }

  onMouseLeave(): void {
    this.hoveredId = null;
  }

  onMouseUp(
    e: MouseEvent,
    worldX: number,
    worldY: number,
    ctx: ToolContext,
  ): void {
    // The drop lands where the release says: Ctrl/Cmd pressed or released
    // since the last pointer move, or a peer moving the snap target, counts.
    if (
      this.dragMode === 'move' &&
      this.moveIds !== null &&
      ctx.history.isDragging
    )
      this.moveTo(e, worldX, worldY, ctx);
    // Shift+click (no drag): fall back to toggle selection
    if (this.shiftClonePending && this.shiftCloneTarget) {
      const hit = this.shiftCloneTarget;
      const scene = ctx.history.present;
      const currentIds = [...scene.selectedIds];
      const newIds = scene.selectedIds.has(hit.id)
        ? currentIds.filter((id) => id !== hit.id)
        : [...currentIds, hit.id];
      if (newIds.length > 0)
        ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids: newIds });
      else ctx.history.dispatch({ type: 'CLEAR_SELECTION' });
    }
    this.shiftClonePending = false;
    this.shiftCloneTarget = null;

    // Alt+click (no drag): just clear pending state (element already selected on mousedown)
    this.altClonePending = false;
    this.altCloneTarget = null;

    if (this.dragMode === 'marquee') {
      this.marqueeActive = false;
      const scene = ctx.history.present;
      const viewport = scene.viewport;
      const x1 = Math.min(this.marqueeX1, this.marqueeX2);
      const y1 = Math.min(this.marqueeY1, this.marqueeY2);
      const x2 = Math.max(this.marqueeX1, this.marqueeX2);
      const y2 = Math.max(this.marqueeY1, this.marqueeY2);

      const wx1 = (x1 - viewport.offsetX) / viewport.zoom;
      const wy1 = (y1 - viewport.offsetY) / viewport.zoom;
      const wx2 = (x2 - viewport.offsetX) / viewport.zoom;
      const wy2 = (y2 - viewport.offsetY) / viewport.zoom;

      const ids = scene.elements
        .filter((el) => {
          const b = getElementBounds(el, scene.elements);
          return (
            b.x >= wx1 && b.y >= wy1 && b.x + b.w <= wx2 && b.y + b.h <= wy2
          );
        })
        .map((el) => el.id);

      if (ids.length > 0)
        ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids });
    }

    // Commit endpoint connection on mouseup
    if (
      this.dragMode === 'endpoint' &&
      this.endpointMoved &&
      this.endpointElId &&
      this.endpointSide
    ) {
      const snap = this.endpointSnapTarget;
      if (this.endpointSide === 'start') {
        ctx.history.dispatch({
          type: 'RESIZE_ELEMENT',
          id: this.endpointElId,
          startElementId: snap ? snap.elementId : null,
          startAnchor: snap?.anchor ?? null,
        });
      } else {
        ctx.history.dispatch({
          type: 'RESIZE_ELEMENT',
          id: this.endpointElId,
          endElementId: snap ? snap.elementId : null,
          endAnchor: snap?.anchor ?? null,
        });
      }
    }

    if (this.dragMode === 'curve-cp') {
      ctx.history.endDrag();
      this.curveCpElId = null;
    }

    if (this.dragMode === 'line-cp') {
      ctx.history.endDrag();
      this.lineCpElId = null;
    }

    if (
      this.dragMode === 'resize' ||
      this.dragMode === 'move' ||
      this.dragMode === 'rotate' ||
      this.dragMode === 'endpoint'
    ) {
      ctx.history.endDrag();
    }

    this.endpointSnapTarget = null;
    this.endpointSnapIndicator = null;
    this.endpointSnapElementId = null;
    this.endpointSnapAnchor = null;
    this.resetMoveState();
    this.dragMode = 'none';
    this.resizeHandle = null;
    this.resizeOrigEl = null;
    this.resizeOrigBounds = null;
    this.resizeInitialSignX = 1;
    this.resizeInitialSignY = 1;
    this.resizeOrigElBounds.clear();
    this.resizeOrigElements.clear();
    this.endpointSide = null;
    this.endpointElId = null;
    this.endpointMoved = false;
    this.rotateElId = null;
  }

  onCancel(ctx: ToolContext): void {
    ctx.history.cancelDrag();
    this.resetInteractionState();
  }

  onDeactivate(ctx: ToolContext): void {
    ctx.history.cancelDrag();
    this.resetInteractionState();
  }

  private resetInteractionState(): void {
    this.dragMode = 'none';
    this.marqueeActive = false;
    this.shiftClonePending = false;
    this.shiftCloneTarget = null;
    this.altClonePending = false;
    this.altCloneTarget = null;
    this.endpointSnapTarget = null;
    this.endpointSnapIndicator = null;
    this.endpointSnapElementId = null;
    this.endpointSnapAnchor = null;
    this.endpointMoved = false;
    this.resetMoveState();
  }

  private resetMoveState(): void {
    this.moveIds = null;
    this.moveAppliedX = 0;
    this.moveAppliedY = 0;
    this.moveSelectionPoints = [];
    this.moveReferencePoints = null;
    this.moveSeenScene = null;
    this.snapLines = [];
  }

  /**
   * One pointer move of a move drag: the pointer's travel since the drag
   * began, snapped to other elements, minus what was already dispatched.
   */
  private moveTo(
    e: MouseEvent,
    worldX: number,
    worldY: number,
    ctx: ToolContext,
  ): void {
    let scene = ctx.history.present;
    if (this.moveIds === null) {
      // Fixed here, after an Alt or Shift clone selected the clones.
      this.moveIds = scene.elements
        .filter((el) => scene.selectedIds.has(el.id) && !el.locked)
        .map((el) => el.id);
      this.moveSeenScene = null;
    }
    if (this.moveSeenScene !== scene) this.refreshSnapPoints(ctx);

    const dragX = worldX - this.moveOriginX;
    const dragY = worldY - this.moveOriginY;
    const snapping = this.snapToObjects() !== (e.ctrlKey || e.metaKey);
    let snapX = 0;
    let snapY = 0;
    this.snapLines = [];
    if (snapping && this.moveSelectionPoints.length > 0) {
      this.moveReferencePoints ??= referenceSnapPoints(
        scene.elements,
        new Set(this.moveIds),
        visibleWorldRect(ctx),
      );
      const result = snapMove(
        this.moveSelectionPoints,
        this.moveReferencePoints,
        { x: dragX, y: dragY },
        SNAP_DISTANCE_PX / scene.viewport.zoom,
      );
      snapX = result.offset.x;
      snapY = result.offset.y;
      this.snapLines = result.lines;
    }
    const dx = dragX + snapX - this.moveAppliedX;
    const dy = dragY + snapY - this.moveAppliedY;
    if ((dx !== 0 || dy !== 0) && this.moveIds.length > 0) {
      ctx.history.dispatch({
        type: 'MOVE_ELEMENTS',
        ids: this.moveIds,
        dx,
        dy,
      });
      this.moveAppliedX += dx;
      this.moveAppliedY += dy;
    }
    scene = ctx.history.present;
    this.moveSeenScene = scene;
    this.lastWorldX = worldX;
    this.lastWorldY = worldY;
  }

  /**
   * Rebuilds the snap points from the current scene: the moved elements'
   * points taken back to where the drag began, and the references lazily on
   * the next snap. Ids that vanished or got locked meanwhile stop moving.
   */
  private refreshSnapPoints(ctx: ToolContext): void {
    const { elements } = ctx.history.present;
    const byId = new Map(elements.map((el) => [el.id, el]));
    this.moveIds = (this.moveIds ?? []).filter((id) => {
      const el = byId.get(id);
      return el !== undefined && !el.locked;
    });
    const moving = this.moveIds.map((id) => byId.get(id)!);
    this.moveSelectionPoints = selectionSnapPoints(moving).map(
      ([x, y]) => [x - this.moveAppliedX, y - this.moveAppliedY] as SnapPoint,
    );
    this.moveReferencePoints = null;
  }

  onKeyDown(e: KeyboardEvent, ctx: ToolContext): void {
    if (e.key === 'Escape') {
      if (this.formatPainterActive) {
        this.formatPainterActive = false;
        this.formatPainterStyle = {};
        return;
      }
      if (this.activeGroupId) {
        // Exit entered group: re-select whole group
        const scene = ctx.history.present;
        const groupIds = scene.elements
          .filter((el) => el.groupId === this.activeGroupId)
          .map((el) => el.id);
        if (groupIds.length > 0) {
          ctx.history.dispatch({ type: 'SELECT_ELEMENTS', ids: groupIds });
        } else {
          ctx.history.dispatch({ type: 'CLEAR_SELECTION' });
        }
        this.activeGroupId = null;
      } else {
        ctx.history.dispatch({ type: 'CLEAR_SELECTION' });
      }
      return;
    }

    // Arrow key nudge — 1px normally, 10px with Shift
    const NUDGE = e.shiftKey ? 10 : 1;
    let dx = 0,
      dy = 0;
    if (e.key === 'ArrowLeft') dx = -NUDGE;
    if (e.key === 'ArrowRight') dx = NUDGE;
    if (e.key === 'ArrowUp') dy = -NUDGE;
    if (e.key === 'ArrowDown') dy = NUDGE;
    if (dx !== 0 || dy !== 0) {
      e.preventDefault();
      // Locked elements stay put, as when dragged.
      const { elements, selectedIds } = ctx.history.present;
      const ids = elements
        .filter((el) => selectedIds.has(el.id) && !el.locked)
        .map((el) => el.id);
      if (ids.length > 0)
        ctx.history.dispatch({ type: 'MOVE_ELEMENTS', ids, dx, dy });
    }
  }

  getCursor(worldX: number, worldY: number, ctx: ToolContext): string {
    if (this.formatPainterActive) return 'crosshair';
    const scene = ctx.history.present;
    const selectedEls = scene.elements.filter((el) =>
      scene.selectedIds.has(el.id),
    );
    const [screenX, screenY] = worldToScreen(scene.viewport, worldX, worldY);

    if (selectedEls.length > 0 && isEditable(selectedEls)) {
      // Check curve control-point handle (legacy CurveElement)
      if (selectedEls.length === 1) {
        const el = selectedEls[0]!;
        if (el.type === 'curve') {
          const [scx, scy] = worldToScreen(scene.viewport, el.cx, el.cy);
          if (Math.hypot(screenX - scx, screenY - scy) <= 10) return 'move';
        }
      }
      // Check line midpoint control-point handle
      if (selectedEls.length === 1) {
        const el = selectedEls[0]!;
        if (el.type === 'line' && el.routing !== 'elbow') {
          const [cpX, cpY] = lineControlPoint(el, scene.elements);
          const [scx, scy] = worldToScreen(scene.viewport, cpX, cpY);
          if (Math.hypot(screenX - scx, screenY - scy) <= 10) return 'move';
        }
      }
      // Check endpoint handles for single line/arrow
      if (selectedEls.length === 1) {
        const el = selectedEls[0]!;
        if (el.type === 'line' || el.type === 'arrow') {
          const endHit = hitTestEndpoint(
            el,
            scene.viewport,
            screenX,
            screenY,
            scene.elements,
          );
          if (endHit) return 'crosshair';
        }
      }

      // Check rotation handle
      const rotHandlePos = getRotationHandleScreen(
        selectedEls,
        scene.viewport,
        scene.elements,
      );
      if (rotHandlePos) {
        const dist = Math.hypot(
          screenX - rotHandlePos.screenX,
          screenY - rotHandlePos.screenY,
        );
        if (dist <= ROTATION_HANDLE_R + 4) return 'grab';
      }

      // Check resize handles
      const handles = getSelectionHandles(
        selectedEls,
        scene.viewport,
        scene.elements,
      );
      const hit = hitTestHandle(
        handles,
        screenX,
        screenY,
        this.handleTolerance,
      );
      if (hit)
        return handleCursor(
          hit,
          selectedEls.length === 1 ? (selectedEls[0]!.rotation ?? 0) : 0,
        );
    }

    const hit = hitTest(scene.elements, worldX, worldY, scene.viewport);
    return hit ? 'move' : 'default';
  }
}

// ── Selection helpers ──────────────────────────────────────────────────────────

/** A selection whose handles work: none of its elements is locked. */
function isEditable(selected: ReadonlyArray<Element>): boolean {
  return !selected.some((el) => el.locked);
}

/**
 * The element with its ends where they are drawn. An attached connector end
 * follows its shape, while the coordinates stored in the element are the
 * ones from when it was attached.
 */
function withResolvedEnds(
  el: Element,
  allElements: ReadonlyArray<Element>,
): Element {
  if (el.type !== 'line' && el.type !== 'arrow') return el;
  return { ...el, ...resolveArrowEndpoints(el, allElements) };
}

/** Where a line's curve handle is drawn: its control point, or the middle. */
function lineControlPoint(
  el: Element & { type: 'line' },
  allElements: ReadonlyArray<Element>,
): [number, number] {
  const ends = resolveArrowEndpoints(el, allElements);
  return [el.cx ?? (ends.x + ends.x2) / 2, el.cy ?? (ends.y + ends.y2) / 2];
}

// ── Resize helpers ─────────────────────────────────────────────────────────────

type ResizePayload = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  x2?: number;
  y2?: number;
  cx?: number;
  cy?: number;
  fontSize?: number;
  points?: ReadonlyArray<readonly [number, number]>;
};

export function anchorX(
  h: HandlePosition,
  b: { x: number; y: number; w: number; h: number },
): number {
  if (h === 'nw' || h === 'w' || h === 'sw') return b.x + b.w;
  if (h === 'ne' || h === 'e' || h === 'se') return b.x;
  return b.x + b.w / 2; // n/s — unused (x axis fixed)
}

export function anchorY(
  h: HandlePosition,
  b: { x: number; y: number; w: number; h: number },
): number {
  if (h === 'nw' || h === 'n' || h === 'ne') return b.y + b.h;
  if (h === 'sw' || h === 's' || h === 'se') return b.y;
  return b.y + b.h / 2; // w/e — unused (y axis fixed)
}

function newBoundsFromHandle(
  handle: HandlePosition,
  ax: number,
  ay: number,
  curX: number,
  curY: number,
  orig: { x: number; y: number; w: number; h: number },
  shiftKey = false,
  initialSignX = 1,
  initialSignY = 1,
  // World-space floor below which the element would render at a sub-pixel
  // screen size and appear to vanish — callers pass this scaled by the
  // current zoom (e.g. MIN_RESIZE_SCREEN_PX / zoom) so the on-screen size
  // stays perceptible regardless of how zoomed in/out the canvas is.
  minSize = 8,
): { x: number; y: number; w: number; h: number } | null {
  const fixX = handle === 'n' || handle === 's';
  const fixY = handle === 'w' || handle === 'e';

  let minX = fixX ? orig.x : Math.min(ax, curX);
  let maxX = fixX ? orig.x + orig.w : Math.max(ax, curX);
  let minY = fixY ? orig.y : Math.min(ay, curY);
  let maxY = fixY ? orig.y + orig.h : Math.max(ay, curY);

  // Shift + corner handle → constrain to original aspect ratio
  if (shiftKey && !fixX && !fixY && orig.w > 0 && orig.h > 0) {
    const ar = orig.w / orig.h;
    const rawW = Math.abs(curX - ax);
    const rawH = Math.abs(curY - ay);
    const sx = initialSignX;
    const sy = initialSignY;
    let finalW: number, finalH: number;
    if (rawW / rawH > ar) {
      finalH = rawH;
      finalW = rawH * ar;
    } else {
      finalW = rawW;
      finalH = rawW / ar;
    }
    minX = Math.min(ax, ax + sx * finalW);
    maxX = Math.max(ax, ax + sx * finalW);
    minY = Math.min(ay, ay + sy * finalH);
    maxY = Math.max(ay, ay + sy * finalH);
  }

  const w = maxX - minX;
  const h = maxY - minY;
  if (w < minSize || h < minSize) return null;
  return { x: minX, y: minY, w, h };
}

function isCornerHandle(handle: HandlePosition): boolean {
  return (
    handle === 'nw' || handle === 'ne' || handle === 'sw' || handle === 'se'
  );
}

/**
 * The element mapped from `origB`, its box before the resize, into the new
 * box. `origB` defaults to the element's own bounds; a resize passes the
 * bounds it started from, which for a connector are those of its drawn route.
 */
function scaleElement(
  el: Element,
  newX: number,
  newY: number,
  newW: number,
  newH: number,
  scaleText = false,
  origB: { x: number; y: number; w: number; h: number } = getElementBounds(el),
): ResizePayload | null {
  switch (el.type) {
    case 'rectangle':
    case 'ellipse':
    case 'rhombus':
    case 'shape':
    case 'stencil':
      return { x: newX, y: newY, width: newW, height: newH };
    case 'text':
      return {
        x: newX,
        y: newY,
        width: newW,
        height: newH,
        ...(scaleText &&
          el.width > 0 && { fontSize: (el.fontSize * newW) / el.width }),
      };
    case 'line':
    case 'arrow': {
      const scaleX = origB.w > 0 ? newW / origB.w : 1;
      const scaleY = origB.h > 0 ? newH / origB.h : 1;
      const ox = newX + (el.x - origB.x) * scaleX;
      const oy = newY + (el.y - origB.y) * scaleY;
      const ox2 = newX + (el.x2 - origB.x) * scaleX;
      const oy2 = newY + (el.y2 - origB.y) * scaleY;
      // A curved line scales its control point too, like a curve.
      if (el.type === 'line' && el.cx !== undefined && el.cy !== undefined)
        return {
          x: ox,
          y: oy,
          x2: ox2,
          y2: oy2,
          cx: newX + (el.cx - origB.x) * scaleX,
          cy: newY + (el.cy - origB.y) * scaleY,
        };
      return { x: ox, y: oy, x2: ox2, y2: oy2 };
    }
    case 'curve': {
      const scaleX = origB.w > 0 ? newW / origB.w : 1;
      const scaleY = origB.h > 0 ? newH / origB.h : 1;
      const ox = newX + (el.x - origB.x) * scaleX;
      const oy = newY + (el.y - origB.y) * scaleY;
      const ox2 = newX + (el.x2 - origB.x) * scaleX;
      const oy2 = newY + (el.y2 - origB.y) * scaleY;
      const ocx = newX + (el.cx - origB.x) * scaleX;
      const ocy = newY + (el.cy - origB.y) * scaleY;
      return { x: ox, y: oy, x2: ox2, y2: oy2, cx: ocx, cy: ocy };
    }
    case 'freehand':
    case 'polygon': {
      if (origB.w === 0 || origB.h === 0) return null;
      const scaleX = newW / origB.w;
      const scaleY = newH / origB.h;
      const points = el.points.map(
        ([px, py]) =>
          [
            newX + (px - origB.x) * scaleX,
            newY + (py - origB.y) * scaleY,
          ] as const,
      );
      return { x: newX, y: newY, points };
    }
    case 'image':
      return { x: newX, y: newY, width: newW, height: newH };
  }
}

export function computeResize(
  el: Element,
  handle: HandlePosition,
  ax: number,
  ay: number,
  curX: number,
  curY: number,
  origBounds: { x: number; y: number; w: number; h: number },
  shiftKey = false,
  initialSignX = 1,
  initialSignY = 1,
  zoom = 1,
): ResizePayload | null {
  const rotation = el.rotation ?? 0;
  const [lx, ly] = toBoxFrame(rotation, origBounds, curX, curY);
  const nb = newBoundsFromHandle(
    handle,
    ax,
    ay,
    lx,
    ly,
    origBounds,
    shiftKey || (el.type === 'text' && isCornerHandle(handle)),
    initialSignX,
    initialSignY,
    MIN_RESIZE_SCREEN_PX / zoom,
  );
  if (!nb) return null;
  if (rotation) {
    // The new box turns about its own center, which has moved: shift it by
    // (I - R)(c0 - c1) so the anchor keeps its place on screen.
    const dx = origBounds.x + origBounds.w / 2 - (nb.x + nb.w / 2);
    const dy = origBounds.y + origBounds.h / 2 - (nb.y + nb.h / 2);
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    nb.x += dx - (dx * cos - dy * sin);
    nb.y += dy - (dx * sin + dy * cos);
  }
  return scaleElement(
    el,
    nb.x,
    nb.y,
    nb.w,
    nb.h,
    isCornerHandle(handle),
    origBounds,
  );
}

/**
 * A world point in the frame of a box turned by `rotation` about its center:
 * where the point would be if the box were not rotated.
 */
function toBoxFrame(
  rotation: number,
  box: { x: number; y: number; w: number; h: number },
  wx: number,
  wy: number,
): [number, number] {
  if (!rotation) return [wx, wy];
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const cos = Math.cos(-rotation);
  const sin = Math.sin(-rotation);
  const dx = wx - cx;
  const dy = wy - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

// ── Hit testing ───────────────────────────────────────────────────────────────

/**
 * The element under a world point, topmost first, with one exception:
 * outlined shapes (rectangle, ellipse, rhombus, flowchart shape) with no fill
 * are hit on their whole area, so a connector drawn below one stays
 * reachable: a precise hit on the connector's stroke beats a hit on the
 * inside of such a shape, as in draw.io. Near the shape's outline the shape
 * still wins, so a container can be grabbed by its border.
 */
export function hitTest(
  elements: ReadonlyArray<Element>,
  wx: number,
  wy: number,
  viewport: { zoom: number },
  extraPadPx = 0,
): Element | null {
  let interiorHit: Element | null = null;
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (!el || !hitTestElement(el, wx, wy, viewport, elements, extraPadPx))
      continue;
    if (interiorHit !== null) {
      // Only a connector below can take precedence over the interior hit.
      if (isConnector(el)) return el;
      continue;
    }
    if (!isSeeThroughInterior(el, wx, wy, viewport, extraPadPx)) return el;
    interiorHit = el;
  }
  return interiorHit;
}

function isConnector(el: Element): boolean {
  return el.type === 'line' || el.type === 'arrow' || el.type === 'curve';
}

/** Outlined shapes whose inside, when unfilled, shows what lies below. */
const SEE_THROUGH_TYPES: ReadonlySet<string> = new Set([
  'rectangle',
  'ellipse',
  'rhombus',
  'shape',
]);

/**
 * True when the point falls inside an unfilled outlined shape, farther than
 * the hit pad from its outline.
 */
function isSeeThroughInterior(
  el: Element,
  wx: number,
  wy: number,
  viewport: { zoom: number },
  extraPadPx: number,
): boolean {
  if (!SEE_THROUGH_TYPES.has(el.type) || el.fillColor !== 'transparent')
    return false;
  const inset = (8 + extraPadPx) / viewport.zoom + el.strokeWidth / 2;
  const [lx, ly] = toLocal(el, wx, wy);
  const { x, y, w, h } = normalizeRect(
    el as Element & { width: number; height: number },
  );
  const rx = w / 2 - inset;
  const ry = h / 2 - inset;
  if (rx <= 0 || ry <= 0) return false;
  const nx = (lx - (x + w / 2)) / rx;
  const ny = (ly - (y + h / 2)) / ry;
  if (el.type === 'ellipse') return nx ** 2 + ny ** 2 < 1;
  if (el.type === 'rhombus') return Math.abs(nx) + Math.abs(ny) < 1;
  return Math.abs(nx) < 1 && Math.abs(ny) < 1;
}

/** The point in the element's unrotated local space. */
function toLocal(el: Element, wx: number, wy: number): [number, number] {
  if (!el.rotation) return [wx, wy];
  const [cx, cy] = getElementCenter(el);
  const cos = Math.cos(-el.rotation);
  const sin = Math.sin(-el.rotation);
  const dx = wx - cx;
  const dy = wy - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

function hitTestElement(
  el: Element,
  wx: number,
  wy: number,
  viewport: { zoom: number },
  allElements: ReadonlyArray<Element>,
  extraPadPx = 0,
): boolean {
  const extraPad = extraPadPx / viewport.zoom;
  const PAD = 4 / viewport.zoom + extraPad;
  const LINE_PAD = 8 / viewport.zoom + extraPad;

  // For rotated elements, inverse-rotate the test point into element's local space
  const [lx, ly] = toLocal(el, wx, wy);

  if ((el.type === 'line' || el.type === 'arrow') && el.routing === 'elbow') {
    return (
      distToRoundedRoute(lx, ly, resolveConnectorRoute(el, allElements)) <
      el.strokeWidth / 2 + LINE_PAD
    );
  }

  switch (el.type) {
    // Shapes hit-test on their box: thin symbols (document wave, cylinder
    // caps) stay easy to grab, as in other diagram editors.
    case 'rectangle':
    case 'shape':
    case 'stencil':
    case 'text':
    case 'image': {
      const { x, y, w, h } = normalizeRect(el);
      return (
        lx >= x - PAD && lx <= x + w + PAD && ly >= y - PAD && ly <= y + h + PAD
      );
    }
    case 'ellipse': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const rx = Math.abs(el.width / 2) + PAD;
      const ry = Math.abs(el.height / 2) + PAD;
      return ((lx - cx) / rx) ** 2 + ((ly - cy) / ry) ** 2 <= 1;
    }
    case 'rhombus': {
      const { x, y, w, h } = normalizeRect(el);
      const cx = x + w / 2;
      const cy = y + h / 2;
      // Normalized diamond: |nx| + |ny| <= 1
      const nx = (lx - cx) / (w / 2 + PAD);
      const ny = (ly - cy) / (h / 2 + PAD);
      return Math.abs(nx) + Math.abs(ny) <= 1;
    }
    case 'line':
      if (el.cx !== undefined && el.cy !== undefined) {
        const pts = resolveArrowEndpoints(el, allElements);
        return (
          distToQuadraticCurve(
            lx,
            ly,
            pts.x,
            pts.y,
            el.cx,
            el.cy,
            pts.x2,
            pts.y2,
          ) <
          el.strokeWidth / 2 + LINE_PAD
        );
      }
      {
        const pts = resolveArrowEndpoints(el, allElements);
        return (
          distToSegment(lx, ly, pts.x, pts.y, pts.x2, pts.y2) <
          el.strokeWidth / 2 + LINE_PAD
        );
      }
    case 'arrow': {
      const pts = resolveArrowEndpoints(el, allElements);
      return (
        distToSegment(lx, ly, pts.x, pts.y, pts.x2, pts.y2) <
        el.strokeWidth / 2 + LINE_PAD
      );
    }
    case 'curve':
      // Approximate hit test: check distance to the two segments endpoint→control→endpoint
      return (
        distToSegment(lx, ly, el.x, el.y, el.cx, el.cy) <
          el.strokeWidth / 2 + PAD + 6 ||
        distToSegment(lx, ly, el.cx, el.cy, el.x2, el.y2) <
          el.strokeWidth / 2 + PAD + 6
      );
    case 'freehand':
    case 'polygon': {
      for (let i = 1; i < el.points.length; i++) {
        const p1 = el.points[i - 1]!;
        const p2 = el.points[i]!;
        if (
          distToSegment(lx, ly, p1[0], p1[1], p2[0], p2[1]) <
          el.strokeWidth / 2 + PAD
        )
          return true;
      }
      if (el.type === 'polygon' && el.closed && el.points.length >= 3) {
        const first = el.points[0]!;
        const last = el.points[el.points.length - 1]!;
        if (
          distToSegment(lx, ly, last[0], last[1], first[0], first[1]) <
          el.strokeWidth / 2 + PAD
        )
          return true;
      }
      return false;
    }
  }
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1,
    dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** The part of the board on screen, in world units. */
function visibleWorldRect(ctx: ToolContext): SnapRect {
  const { offsetX, offsetY, zoom } = ctx.history.present.viewport;
  const rect = ctx.canvas.getBoundingClientRect();
  return {
    x: -offsetX / zoom,
    y: -offsetY / zoom,
    w: rect.width / zoom,
    h: rect.height / zoom,
  };
}
