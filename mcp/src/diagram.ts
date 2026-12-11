import type { Command } from '../../src/commands/commands';
import { type LayoutDirection, layeredLayout } from '../../src/core/layout';
import type {
  ArrowHeadStyle,
  ConnectorRouting,
  Element,
  LineElement,
  ShapeKind,
  StencilElement,
  StencilSource,
} from '../../src/elements/element';
import { isShapeKind, SHAPE_KINDS } from '../../src/elements/element';
import { DEFAULT_LABEL_FONT_FAMILY } from '../../src/elements/label_defaults';
import { SHAPE_DEFINITIONS } from '../../src/elements/shapes';
import {
  getBundledIcon,
  getLoadedPack,
  isBundledPack,
  loadBundledPack,
} from '../../src/elements/stencils/packs';
import {
  createStencil,
  genericIconIdOf,
  isValidStencilRef,
} from '../../src/elements/stencils/registry';
import { History } from '../../src/engine/history';
import { validateElements } from '../../src/io/element_validation';
import { getConnectorLabelSize } from '../../src/rendering/connector_labels';
import {
  getConnectorBox,
  getElementBounds,
  resolveArrowEndpoints,
  resolveConnectorRoute,
} from '../../src/rendering/draw_selection';

import { userIconPacks } from './icon_packs';
import {
  buildSequence,
  isSequenceMember,
  readSequences,
  type SequenceSpec,
  sequenceKey,
  sequenceKeyOf,
} from './sequence';
import { type Size, sizeForLabel, sizeForText } from './sizing';

/**
 * Agent-facing model of one Markasso diagram. Agents address nodes by short
 * readable keys ("api", "orders-db") instead of ids and coordinates; every
 * change goes through the app's own History and reducer, so the result is
 * exactly what the app would produce, undo works, and a live session can
 * forward the same commands to the room (see live.ts).
 */

/** Node kinds an agent can create. Flowchart symbols use their own names. */
export const BASIC_NODE_KINDS = [
  'rectangle',
  'ellipse',
  'rhombus',
  'text',
  'icon',
] as const;

export type NodeKind = (typeof BASIC_NODE_KINDS)[number] | ShapeKind;

export const NODE_KINDS: ReadonlyArray<NodeKind> = [
  ...BASIC_NODE_KINDS,
  ...SHAPE_KINDS,
];

/** Named colors, so models don't have to invent hex values. */
export const NODE_COLORS = {
  default: { stroke: '#e2e2ef', fill: 'transparent' },
  blue: { stroke: '#4d96ff', fill: 'rgba(77,150,255,0.18)' },
  green: { stroke: '#6bcb77', fill: 'rgba(107,203,119,0.18)' },
  red: { stroke: '#ff6b6b', fill: 'rgba(255,107,107,0.18)' },
  purple: { stroke: '#c77dff', fill: 'rgba(199,125,255,0.18)' },
  yellow: { stroke: '#ffd43b', fill: 'rgba(255,212,59,0.18)' },
  gray: { stroke: '#9a9aa8', fill: 'rgba(154,154,168,0.15)' },
} as const;

export type NodeColor = keyof typeof NODE_COLORS;

export interface NodeSpec {
  readonly key: string;
  readonly label?: string;
  readonly kind?: NodeKind;
  /** Icon reference for kind "icon": "generic/database", "k8s/pod" or "database". */
  readonly icon?: string;
  readonly color?: NodeColor;
  /** Text size in px: the content of a text node, the label of a shape or icon. */
  readonly fontSize?: number;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
}

/**
 * Routing for connections an agent creates without choosing one. Agents draw
 * flowcharts and architecture diagrams, where orthogonal routes with rounded
 * turns read better than diagonals.
 */
export const DEFAULT_ROUTING: ConnectorRouting = 'elbow';

export interface EdgeSpec {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  /** Default {@link DEFAULT_ROUTING}. */
  readonly routing?: ConnectorRouting;
  /** Which ends get a head. Default "end". */
  readonly arrow?: 'none' | 'start' | 'end' | 'both';
  readonly startHead?: ArrowHeadStyle;
  readonly endHead?: ArrowHeadStyle;
  readonly dashed?: boolean;
  readonly color?: NodeColor;
  /** Label text size in px. */
  readonly fontSize?: number;
}

/**
 * A connection, by the short id diagram_read shows, or by its two node keys
 * (plus its label when several connections join the same nodes).
 */
export interface EdgeRef {
  readonly id?: string;
  readonly from?: string;
  readonly to?: string;
  readonly label?: string;
}

export interface EdgePatch {
  /** Empty string removes the label. */
  readonly label?: string;
  readonly routing?: ConnectorRouting;
  readonly arrow?: 'none' | 'start' | 'end' | 'both';
  readonly startHead?: ArrowHeadStyle;
  readonly endHead?: ArrowHeadStyle;
  readonly dashed?: boolean;
  readonly color?: NodeColor;
  /** Label text size in px. */
  readonly fontSize?: number;
}

/** Short id of a connection, as shown by diagram_read. */
export function edgeShortId(el: Element): string {
  return el.id.slice(0, 8);
}

export interface NodePatch {
  readonly label?: string;
  readonly color?: NodeColor;
  /** Text size in px: the content of a text node, the label of a shape or icon. */
  readonly fontSize?: number;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
}

export class DiagramError extends Error {
  override name = 'DiagramError';
}

const DEFAULT_SIZES: Readonly<Record<string, { w: number; h: number }>> = {
  rectangle: { w: 160, h: 70 },
  ellipse: { w: 160, h: 70 },
  rhombus: { w: 160, h: 100 },
  icon: { w: 64, h: 64 },
  shape: { w: 160, h: 80 },
};

/**
 * Starting size of a flowchart symbol: its own insert size where 160 x 80
 * reads badly (off-page connector, merge), like in the app's library, so
 * creating and relabeling it agree.
 */
function shapeDefaultSize(kind: ShapeKind): { w: number; h: number } {
  return SHAPE_DEFINITIONS[kind].insertSize ?? DEFAULT_SIZES.shape!;
}

/** Gap used when placing new nodes before an explicit layout. */
const PLACEMENT_GAP = 60;
/** Space below each unconnected text node (title) stacked above a layout. */
const FLOATING_TEXT_GAP = 40;
/** Size of a text node created without one. */
export const TEXT_FONT_SIZE = 20;

const BASE_STYLE = { strokeWidth: 2, opacity: 1, roughness: 0 } as const;

/** Lowercase, dash-separated, trimmed: "Orders DB" becomes "orders-db". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function isConnector(
  el: Element,
): el is LineElement | Extract<Element, { type: 'arrow' }> {
  return el.type === 'line' || el.type === 'arrow';
}

/** Elements an agent treats as nodes (everything that is not a connector). */
function isNode(el: Element): boolean {
  return !isConnector(el) && el.type !== 'freehand' && el.type !== 'curve';
}

export function elementLabel(el: Element): string {
  if (el.type === 'text') return el.content;
  return 'label' in el && el.label ? el.label : '';
}

/** See Diagram.onLocalChange. */
export type LocalChangeListener = (
  changed: ReadonlySet<string>,
  removed: ReadonlySet<string>,
) => void;

/**
 * Whether two versions of an element hold the same values, one level deep:
 * enough to tell a no-op patch (a label set to what it was) from an edit.
 * Nested values (points, styles) compare by reference, so a rewritten array
 * counts as a change even when equal: at worst one element too many.
 */
function sameFields(a: Element, b: Element): boolean {
  const aKeys = Object.keys(a) as (keyof Element)[];
  if (aKeys.length !== Object.keys(b).length) return false;
  return aKeys.every((key) => a[key] === b[key]);
}

export class Diagram {
  readonly history: History;
  /** Keys given by the agent; other elements get derived keys on read. */
  private readonly keys = new Map<string, string>();
  /** Nodes created without width/height: they follow their label's size. */
  private readonly autoSized = new Set<string>();
  /**
   * Keys the agent gave sequence participants, by element id. Like `keys`,
   * they last as long as this server; a reopened board derives them from
   * the labels.
   */
  private readonly participantKeys = new Map<string, string>();

  constructor(elements: ReadonlyArray<Element> = []) {
    this.history = new History();
    if (elements.length > 0) {
      this.history.dispatch({
        type: 'LOAD_SCENE',
        elements: [...elements],
        viewport: this.history.present.viewport,
      });
    }
  }

  get elements(): ReadonlyArray<Element> {
    return this.history.present.elements;
  }

  /**
   * Elements to write out (file, share link). Bound connectors keep the
   * x/y/x2/y2 they had when connected, since the app resolves their ends
   * from the shapes at draw time; here they are set to where they are drawn
   * now, so a saved board stays consistent for readers that use the stored
   * coordinates. The live scene and its undo stack are left untouched.
   */
  snapshot(): Element[] {
    const all = this.elements;
    return all.map((el) => {
      if (!isConnector(el) || (!el.startElementId && !el.endElementId))
        return el;
      if (el.type === 'line' && el.cx !== undefined && el.cy !== undefined)
        return { ...el, ...resolveArrowEndpoints(el, all) };
      const route = resolveConnectorRoute(el, all);
      const [x, y] = route[0]!;
      const [x2, y2] = route[route.length - 1]!;
      return { ...el, x, y, x2, y2 };
    });
  }

  /**
   * Key of every node: the agent's own key when it created the node, else
   * a slug of its label (or "<type>-<id prefix>"), deduplicated. Stable for
   * a given scene, so a model can re-read and keep addressing nodes.
   */
  nodeKeys(): Map<string, string> {
    const byId = new Map<string, string>();
    // Sequence keys are taken too, so a node labeled like a sequence ("Login"
    // next to sequence "login") never answers to the sequence's key.
    const taken = new Set<string>(
      this.elements.flatMap((el) => sequenceKeyOf(el) ?? []),
    );
    for (const [key, id] of this.keys) {
      if (this.elements.some((el) => el.id === id)) {
        byId.set(id, key);
        taken.add(key);
      }
    }
    for (const el of this.elements) {
      // A sequence's participants are edited through its key, as a whole.
      if (!isNode(el) || byId.has(el.id) || isSequenceMember(el)) continue;
      const base =
        slugify(elementLabel(el)) || `${el.type}-${el.id.slice(0, 4)}`;
      let key = base;
      for (let i = 2; taken.has(key); i++) key = `${base}-${i}`;
      taken.add(key);
      byId.set(el.id, key);
    }
    return byId;
  }

  /**
   * The node a caller's key names: exact keys first, then the key as addNodes
   * normalizes it (a model that added "Client" may keep writing "Client").
   */
  private findId(key: string): string | undefined {
    const normalized = slugify(key);
    for (const candidate of normalized && normalized !== key
      ? [key, normalized]
      : [key]) {
      const known = this.keys.get(candidate);
      if (known && this.elements.some((el) => el.id === known)) return known;
      for (const [id, k] of this.nodeKeys()) if (k === candidate) return id;
    }
    return undefined;
  }

  /** `findId`, or the error the model can act on. */
  /**
   * Element ids of the nodes `keys` names (as diagram_read shows them).
   * Throws on an unknown key, like every tool that takes keys.
   */
  idsOfKeys(keys: ReadonlyArray<string>): string[] {
    return keys.map((key) => this.idOf(key));
  }

  private idOf(key: string): string {
    const id = this.findId(key);
    if (id !== undefined) return id;
    const sequence = this.sequenceOfParticipant(key);
    if (sequence !== undefined)
      throw new DiagramError(
        `"${key}" is a participant of sequence "${sequence}": change it by calling diagram_add_sequence again with key "${sequence}" and the full sequence, or remove the whole sequence with diagram_remove keys=["${sequence}"].`,
      );
    throw new DiagramError(
      `Unknown node "${key}". Call diagram_read to see the keys.`,
    );
  }

  /** The sequence whose participant has this key, if any. */
  private sequenceOfParticipant(key: string): string | undefined {
    const wanted = new Set([key, slugify(key)]);
    for (const sequence of this.sequences())
      if (sequence.participants.some((p) => wanted.has(p.key)))
        return sequence.key;
    return undefined;
  }

  /** The sequences on the board, read from their elements. */
  sequences(): ReturnType<typeof readSequences> {
    return readSequences(this.elements, this.participantKeys);
  }

  /** Ids of the elements of sequence `key` (empty when there is none). */
  private sequenceMemberIds(key: string): string[] {
    return this.elements
      .filter((el) => sequenceKeyOf(el) === key)
      .map((el) => el.id);
  }

  /**
   * Draws a sequence diagram, or replaces the sequence with the same key in
   * one undoable step: the new one takes the old one's place. Creation and
   * removal travel as a single command, so a live room never keeps one
   * without the other. Returns the normalized key.
   */
  addSequence(spec: SequenceSpec): string {
    const key = sequenceKey(spec.key);
    if (this.findId(key) !== undefined)
      throw new DiagramError(
        `"${key}" is already a node key: give the sequence another key.`,
      );
    const old = this.sequenceMemberIds(key);
    const oldSet = new Set(old);
    const previous = this.sequences().find((s) => s.key === key);
    // A redraw starts where the participant row was, not at the members'
    // corner: a note wider than the first box would push it left each time.
    const origin =
      previous?.origin ??
      (old.length > 0
        ? this.topLeftOf(this.elements.filter((el) => oldSet.has(el.id)))
        : this.nextRowOrigin());
    const built = buildSequence({ ...spec, key }, origin);
    const valid = validateElements(built.elements);
    if (!valid || valid.length !== built.elements.length)
      throw new DiagramError('The sequence is invalid (check its labels).');
    if (old.length === 0) {
      this.dispatch({ type: 'CREATE_ELEMENTS', elements: built.elements });
    } else {
      const at = this.elements.findIndex((el) => oldSet.has(el.id));
      const dangling = this.danglingAfter(previous, built, oldSet);
      this.dispatch({
        type: 'PATCH_ELEMENTS',
        delete: [...old, ...dangling.delete],
        ...(dangling.update.length > 0 && { update: dangling.update }),
        create: built.elements.map((element, i) => ({
          element,
          index: at + i,
        })),
      });
    }
    // Old ids keep their keys: undo can bring those elements back.
    for (const [participant, id] of built.participantIds)
      this.participantKeys.set(id, participant);
    return key;
  }

  /**
   * Connectors a person drew from outside a sequence to one of its
   * participants. A redraw gives every participant a new id; PATCH_ELEMENTS
   * does not cascade like DELETE_ELEMENTS, so these are moved to the
   * participant with the same key, or deleted with the participant that is
   * gone, in the same patch.
   */
  private danglingAfter(
    previous: ReturnType<typeof readSequences>[number] | undefined,
    built: ReturnType<typeof buildSequence>,
    oldIds: ReadonlySet<string>,
  ): {
    update: Array<{ id: string; set: Partial<Element> }>;
    delete: string[];
  } {
    const renamed = new Map<string, string>();
    for (const p of previous?.participants ?? []) {
      const id = built.participantIds.get(p.key);
      if (id) renamed.set(p.id, id);
    }
    const update: Array<{ id: string; set: Partial<Element> }> = [];
    const remove: string[] = [];
    for (const el of this.elements) {
      if (!isConnector(el) || oldIds.has(el.id)) continue;
      const start = el.startElementId;
      const end = el.endElementId;
      const touches =
        (start !== undefined && oldIds.has(start)) ||
        (end !== undefined && oldIds.has(end));
      if (!touches) continue;
      const newStart = start && oldIds.has(start) ? renamed.get(start) : start;
      const newEnd = end && oldIds.has(end) ? renamed.get(end) : end;
      if ((start && !newStart) || (end && !newEnd)) {
        remove.push(el.id);
        continue;
      }
      update.push({
        id: el.id,
        set: {
          ...(newStart && { startElementId: newStart }),
          ...(newEnd && { endElementId: newEnd }),
        } as Partial<Element>,
      });
    }
    return { update, delete: remove };
  }

  private topLeftOf(elements: ReadonlyArray<Element>): {
    x: number;
    y: number;
  } {
    let x = Infinity;
    let y = Infinity;
    for (const el of elements) {
      const b = getElementBounds(el);
      x = Math.min(x, b.x);
      y = Math.min(y, b.y);
    }
    return { x, y };
  }

  /** See onLocalChange. */
  private readonly changeListeners = new Set<LocalChangeListener>();

  /**
   * Notified after each edit this diagram makes itself (never a remote one
   * from a live room) with the ids of the elements it created or really
   * changed (an edit that leaves every field as it was does not count), and
   * of those it deleted.
   */
  onLocalChange(cb: LocalChangeListener): () => void {
    this.changeListeners.add(cb);
    return () => {
      this.changeListeners.delete(cb);
    };
  }

  private dispatch(command: Command): void {
    if (this.changeListeners.size === 0) {
      this.history.dispatch(command);
      return;
    }
    const before = new Map(this.elements.map((el) => [el.id, el]));
    this.history.dispatch(command);
    const changed = new Set<string>();
    for (const el of this.elements) {
      const old = before.get(el.id);
      before.delete(el.id);
      // The reducer never mutates, so an untouched element is the same
      // object; a touched one is compared field by field.
      if (old !== el && !(old && sameFields(old, el))) changed.add(el.id);
    }
    const removed = new Set(before.keys());
    if (changed.size === 0 && removed.size === 0) return;
    for (const listener of this.changeListeners) listener(changed, removed);
  }

  /** Bottom-left of the current content, where new nodes start a row. */
  private nextRowOrigin(): { x: number; y: number } {
    // Sequence members count too: their messages and lifelines reach well
    // below the participant boxes.
    const placed = this.elements.filter(
      (el) => isNode(el) || isSequenceMember(el),
    );
    if (placed.length === 0) return { x: 0, y: 0 };
    let minX = Infinity;
    let maxY = -Infinity;
    for (const el of placed) {
      const b = isNode(el) ? getConnectorBox(el) : getElementBounds(el);
      minX = Math.min(minX, b.x);
      maxY = Math.max(maxY, b.y + b.h);
    }
    return { x: minX, y: maxY + PLACEMENT_GAP * 2 };
  }

  /** Creates nodes in one undoable step. Returns their keys. */
  async addNodes(specs: ReadonlyArray<NodeSpec>): Promise<string[]> {
    const existing = new Set([
      ...this.nodeKeys().values(),
      ...this.elements.flatMap((el) => sequenceKeyOf(el) ?? []),
    ]);
    const seen = new Set<string>();
    for (const spec of specs) {
      const key = slugify(spec.key) || spec.key;
      if (existing.has(key) || seen.has(key)) {
        throw new DiagramError(`Node key "${key}" is already used.`);
      }
      seen.add(key);
    }

    const origin = this.nextRowOrigin();
    let cursorX = origin.x;
    const created: Element[] = [];
    const keys: string[] = [];
    for (const spec of specs) {
      const key = slugify(spec.key) || spec.key;
      const el = await this.buildNode(spec, cursorX, origin.y);
      const b = getConnectorBox(el);
      cursorX = b.x + b.w + PLACEMENT_GAP;
      created.push(el);
      keys.push(key);
    }
    const valid = validateElements(created);
    if (!valid || valid.length !== created.length) {
      throw new DiagramError(
        'Some nodes are invalid (check sizes and icon references).',
      );
    }
    this.dispatch({ type: 'CREATE_ELEMENTS', elements: created });
    created.forEach((el, i) => {
      this.keys.set(keys[i]!, el.id);
      const spec = specs[i]!;
      if (spec.width === undefined && spec.height === undefined)
        this.autoSized.add(el.id);
    });
    return keys;
  }

  private async buildNode(
    spec: NodeSpec,
    fallbackX: number,
    fallbackY: number,
  ): Promise<Element> {
    const kind: NodeKind = spec.kind ?? (spec.icon ? 'icon' : 'rectangle');
    const palette = NODE_COLORS[spec.color ?? 'default'];
    const label = spec.label ?? spec.key;
    const id = crypto.randomUUID();
    const x = spec.x ?? fallbackX;
    const y = spec.y ?? fallbackY;
    const style = {
      ...BASE_STYLE,
      strokeColor: palette.stroke,
      fillColor: palette.fill,
    };

    if (kind === 'icon') {
      const source = await resolveIcon(spec.icon ?? label);
      const size = DEFAULT_SIZES.icon!;
      const w = spec.width ?? size.w;
      const h = spec.height ?? size.h;
      const stencil: StencilElement = createStencil(
        id,
        source,
        x + w / 2,
        y + h / 2,
        style,
        label,
      );
      return {
        ...stencil,
        width: w,
        height: h,
        x,
        y,
        ...(spec.fontSize !== undefined && { labelFontSize: spec.fontSize }),
      };
    }

    if (kind === 'text') {
      const fontSize = spec.fontSize ?? TEXT_FONT_SIZE;
      const size = sizeForText(label, fontSize);
      return {
        ...style,
        id,
        type: 'text',
        x,
        y,
        content: label,
        fontSize,
        fontFamily: DEFAULT_LABEL_FONT_FAMILY,
        width: spec.width ?? size.w,
        height: spec.height ?? size.h,
      };
    }

    const defaults = isShapeKind(kind)
      ? shapeDefaultSize(kind)
      : (DEFAULT_SIZES[kind] ?? DEFAULT_SIZES.rectangle!);
    const size = labelSize(kind, label, defaults, spec.fontSize);
    const box = {
      x,
      y,
      width: spec.width ?? size.w,
      height: spec.height ?? size.h,
      ...(spec.fontSize !== undefined && { labelFontSize: spec.fontSize }),
    };
    if (kind === 'rectangle' || kind === 'ellipse' || kind === 'rhombus') {
      return {
        ...style,
        ...box,
        id,
        type: kind,
        label,
        ...(kind === 'rectangle' && { cornerRadius: 8 }),
      };
    }
    return { ...style, ...box, id, type: 'shape', kind, label };
  }

  /** Connects nodes in one undoable step. */
  connect(specs: ReadonlyArray<EdgeSpec>): number {
    const created: Element[] = specs.map((spec) => {
      const fromId = this.idOf(spec.from);
      const toId = this.idOf(spec.to);
      const from = this.elements.find((el) => el.id === fromId)!;
      const to = this.elements.find((el) => el.id === toId)!;
      const a = getElementBounds(from);
      const b = getElementBounds(to);
      const palette = NODE_COLORS[spec.color ?? 'default'];
      const line: LineElement = {
        ...BASE_STYLE,
        id: crypto.randomUUID(),
        type: 'line',
        // Ends float on both shapes; the renderer resolves the border points.
        x: a.x + a.w / 2,
        y: a.y + a.h / 2,
        x2: b.x + b.w / 2,
        y2: b.y + b.h / 2,
        strokeColor: palette.stroke,
        fillColor: 'transparent',
        startElementId: fromId,
        endElementId: toId,
        arrowHead: spec.arrow ?? 'end',
        routing: spec.routing ?? DEFAULT_ROUTING,
        ...(spec.dashed && { strokeStyle: 'dashed' as const }),
        ...(spec.startHead && { startHeadStyle: spec.startHead }),
        ...(spec.endHead && { endHeadStyle: spec.endHead }),
        ...(spec.label && { label: spec.label }),
        ...(spec.fontSize !== undefined && { labelFontSize: spec.fontSize }),
      };
      return line;
    });
    if (created.length === 0) return 0;
    this.dispatch({ type: 'CREATE_ELEMENTS', elements: created });
    return created.length;
  }

  /** Changes a node in one undoable step. */
  update(key: string, patch: NodePatch): void {
    const id = this.idOf(key);
    this.moving([id], () => this.applyNodePatch(id, patch));
  }

  private applyNodePatch(id: string, patch: NodePatch): void {
    const el = this.elements.find((e) => e.id === id)!;
    if (patch.label !== undefined) {
      this.dispatch(
        el.type === 'text'
          ? { type: 'EDIT_TEXT', id, content: patch.label }
          : { type: 'UPDATE_ELEMENT', id, props: { label: patch.label } },
      );
    }
    if (patch.fontSize !== undefined) {
      this.dispatch({
        type: 'UPDATE_ELEMENT',
        id,
        props:
          el.type === 'text'
            ? { fontSize: patch.fontSize }
            : { labelFontSize: patch.fontSize },
      });
    }
    // Auto-sized nodes follow their new label and font unless a size is given.
    if (
      (patch.label !== undefined || patch.fontSize !== undefined) &&
      this.autoSized.has(id) &&
      patch.width === undefined &&
      patch.height === undefined
    ) {
      const current = this.elements.find((e) => e.id === id)!;
      const size = autoSizeOf(current);
      if (size)
        this.dispatch({
          type: 'RESIZE_ELEMENT',
          id,
          width: size.w,
          height: size.h,
        });
    }
    if (patch.color !== undefined) {
      const palette = NODE_COLORS[patch.color];
      this.dispatch({
        type: 'APPLY_STYLE',
        ids: [id],
        strokeColor: palette.stroke,
        fillColor: palette.fill,
      });
    }
    if (patch.x !== undefined || patch.y !== undefined) {
      const b = getElementBounds(el);
      this.dispatch({
        type: 'MOVE_ELEMENT',
        id,
        dx: (patch.x ?? b.x) - b.x,
        dy: (patch.y ?? b.y) - b.y,
      });
    }
    if (patch.width !== undefined || patch.height !== undefined) {
      this.autoSized.delete(id);
      this.dispatch({
        type: 'RESIZE_ELEMENT',
        id,
        ...(patch.width !== undefined && { width: patch.width }),
        ...(patch.height !== undefined && { height: patch.height }),
      });
    }
  }

  /** Connector matching the reference; throws when none or several match. */
  private edgeOf(
    ref: EdgeRef,
  ): LineElement | Extract<Element, { type: 'arrow' }> {
    // A sequence's messages are changed through the sequence, as a whole.
    const connectors = this.elements.filter(
      (el) => isConnector(el) && !isSequenceMember(el),
    ) as Array<LineElement | Extract<Element, { type: 'arrow' }>>;
    let matches: typeof connectors;
    if (ref.id) {
      matches = connectors.filter((el) => el.id.startsWith(ref.id!));
    } else if (ref.from && ref.to) {
      const fromId = this.idOf(ref.from);
      const toId = this.idOf(ref.to);
      matches = connectors.filter(
        (el) =>
          el.startElementId === fromId &&
          el.endElementId === toId &&
          (ref.label === undefined || (el.label ?? '') === ref.label),
      );
    } else {
      throw new DiagramError('Give a connection id, or both from and to.');
    }
    const what = ref.id ?? `${ref.from} -> ${ref.to}`;
    if (matches.length === 0)
      throw new DiagramError(
        `No connection ${what}. Call diagram_read to see them.`,
      );
    if (matches.length > 1)
      throw new DiagramError(
        `Several connections match ${what}: use their ids (${matches.map(edgeShortId).join(', ')}).`,
      );
    return matches[0]!;
  }

  /** Removes connections in one undoable step. */
  disconnect(refs: ReadonlyArray<EdgeRef>): number {
    const ids = [...new Set(refs.map((ref) => this.edgeOf(ref).id))];
    if (ids.length > 0) this.dispatch({ type: 'DELETE_ELEMENTS', ids });
    return ids.length;
  }

  /** Changes a connection's label, routing, heads, dash or color in one step. */
  updateEdge(ref: EdgeRef, patch: EdgePatch): void {
    const el = this.edgeOf(ref);
    const set: Record<string, unknown> = {};
    const unset: string[] = [];
    if (patch.label !== undefined) {
      if (patch.label) set.label = patch.label;
      else unset.push('label');
    }
    if (patch.routing !== undefined) set.routing = patch.routing;
    if (patch.dashed !== undefined) {
      if (patch.dashed) set.strokeStyle = 'dashed';
      else unset.push('strokeStyle');
    }
    if (patch.color !== undefined)
      set.strokeColor = NODE_COLORS[patch.color].stroke;
    if (patch.startHead !== undefined) set.startHeadStyle = patch.startHead;
    if (patch.endHead !== undefined) set.endHeadStyle = patch.endHead;
    if (patch.fontSize !== undefined) set.labelFontSize = patch.fontSize;
    if (patch.arrow !== undefined) {
      if (el.type !== 'line')
        throw new DiagramError(
          'This connection is a plain arrow: its heads are fixed.',
        );
      set.arrowHead = patch.arrow;
    }
    if (Object.keys(set).length === 0 && unset.length === 0) return;
    this.dispatch({
      type: 'PATCH_ELEMENTS',
      update: [
        {
          id: el.id,
          set: set as Partial<Element>,
          ...(unset.length > 0 && { unset }),
        },
      ],
    });
  }

  /**
   * Removes nodes (their connectors go with them) and whole sequences, by
   * key, in one undoable step. Returns how many of the keys it removed.
   */
  remove(keys: ReadonlyArray<string>): number {
    const ids = keys.flatMap((k) => {
      if (this.findId(k) !== undefined) return [this.idOf(k)];
      const members = this.sequenceMemberIds(sequenceKey(k));
      return members.length > 0 ? members : [this.idOf(k)];
    });
    this.dispatch({ type: 'DELETE_ELEMENTS', ids });
    for (const [key, id] of this.keys)
      if (ids.includes(id)) this.keys.delete(key);
    return keys.length;
  }

  /** Moves nodes to new top-left positions in one undoable step. */
  moveNodes(positions: ReadonlyMap<string, { x: number; y: number }>): void {
    const moves = [...positions].map(([id, p]) => {
      const el = this.elements.find((e) => e.id === id)!;
      const b = getConnectorBox(el);
      // ALIGN_ELEMENTS sets el.x/el.y; convert from the box layout used
      // (icon labels included).
      return { id, x: el.x + (p.x - b.x), y: el.y + (p.y - b.y) };
    });
    if (moves.length === 0) return;
    this.moving(
      moves.map((m) => m.id),
      () => this.dispatch({ type: 'ALIGN_ELEMENTS', moves }),
    );
  }

  /**
   * Runs `change`, which may move or resize the nodes `ids`, then points the
   * floating ends of their connectors back at the nodes' centers, all in one
   * undo step.
   *
   * A floating end keeps the point stored when it was connected, and the
   * renderer treats a stored point lying on the shape's border as a spot the
   * user picked (see resolveArrowEndpoints). Once a node moves, its old
   * center can land exactly on its new border (a layout grid makes that
   * common), and the arrow then sticks to the wrong side and crosses the
   * node. A center is never on the border, so the end faces the other node
   * again. Pinned ends (anchors) follow their node and are left alone.
   */
  private moving(ids: ReadonlyArray<string>, change: () => void): void {
    // History folds every command between beginDrag and endDrag into one
    // undo step, and still forwards each command to a live room.
    this.history.beginDrag();
    try {
      change();
      const update = this.freshEnds(new Set(ids));
      if (update.length > 0) this.dispatch({ type: 'PATCH_ELEMENTS', update });
    } finally {
      this.history.endDrag();
    }
  }

  /** Patches moving the floating ends bound to `ids` to the node centers. */
  private freshEnds(
    ids: ReadonlySet<string>,
  ): Array<{ id: string; set: Partial<Element> }> {
    const centers = new Map<string, { x: number; y: number }>();
    for (const el of this.elements) {
      if (!ids.has(el.id)) continue;
      const b = getElementBounds(el);
      centers.set(el.id, { x: b.x + b.w / 2, y: b.y + b.h / 2 });
    }
    return this.elements.filter(isConnector).flatMap((el) => {
      const start =
        el.startElementId && !el.startAnchor
          ? centers.get(el.startElementId)
          : undefined;
      const end =
        el.endElementId && !el.endAnchor
          ? centers.get(el.endElementId)
          : undefined;
      const set: Record<string, number> = {};
      if (start && (start.x !== el.x || start.y !== el.y)) {
        set.x = start.x;
        set.y = start.y;
      }
      if (end && (end.x !== el.x2 || end.y !== el.y2)) {
        set.x2 = end.x;
        set.y2 = end.y;
      }
      return Object.keys(set).length > 0
        ? [{ id: el.id, set: set as Partial<Element> }]
        : [];
    });
  }

  /**
   * Arranges nodes in layers following their connections (all nodes, or
   * only `keys`, resolved like the other tools; unknown ones are ignored) in
   * one undoable step. Returns how many nodes moved.
   */
  layout(direction: LayoutDirection, keys?: ReadonlyArray<string>): number {
    const nodeKeys = this.nodeKeys();
    const wanted = keys
      ? new Set(keys.flatMap((key) => this.findId(key) ?? []))
      : null;
    const nodes = this.elements.filter((el) => {
      const key = nodeKeys.get(el.id);
      return key !== undefined && (!wanted || wanted.has(el.id));
    });
    if (nodes.length === 0) return 0;
    const ids = new Set(nodes.map((el) => el.id));
    const boxes = new Map(nodes.map((el) => [el.id, getConnectorBox(el)]));
    const edges = this.elements.flatMap((el) => {
      if (
        !isConnector(el) ||
        !el.startElementId ||
        !el.endElementId ||
        !ids.has(el.startElementId) ||
        !ids.has(el.endElementId)
      )
        return [];
      // A label's size does not depend on where the nodes are, so it is
      // measured without resolving any route.
      const label = el.label ? getConnectorLabelSize(el) : undefined;
      return [
        {
          from: el.startElementId,
          to: el.endElementId,
          ...(label && { label: { width: label.w, height: label.h } }),
        },
      ];
    });
    const origin = {
      x: Math.min(...[...boxes.values()].map((b) => b.x)),
      y: Math.min(...[...boxes.values()].map((b) => b.y)),
    };
    // A text node no connector touches (a title, a caption) would be its own
    // component, which layeredLayout places side by side with the diagram:
    // first on the left, pulling the picture off-center. Such nodes are kept
    // out of the layout and stacked, centered, above the rest instead.
    const linked = new Set(
      this.elements.flatMap((el) =>
        isConnector(el)
          ? [el.startElementId, el.endElementId].filter(
              (id): id is string => id !== undefined,
            )
          : [],
      ),
    );
    const floating = nodes.filter(
      (el) => el.type === 'text' && !linked.has(el.id),
    );
    const laid =
      floating.length > 0 && floating.length < nodes.length
        ? nodes.filter((el) => !floating.includes(el))
        : nodes;
    const above = laid === nodes ? [] : floating;
    const stackHeight = above.reduce(
      (sum, el) => sum + boxes.get(el.id)!.h + FLOATING_TEXT_GAP,
      0,
    );
    const positions = layeredLayout(
      laid.map((el) => {
        const b = boxes.get(el.id)!;
        return { id: el.id, width: b.w, height: b.h };
      }),
      edges,
      { direction, origin: { x: origin.x, y: origin.y + stackHeight } },
    );
    if (above.length > 0) {
      const left = Math.min(...laid.map((el) => positions.get(el.id)!.x));
      const right = Math.max(
        ...laid.map((el) => positions.get(el.id)!.x + boxes.get(el.id)!.w),
      );
      const center = (left + right) / 2;
      let y = origin.y;
      for (const el of above) {
        const b = boxes.get(el.id)!;
        positions.set(el.id, { x: center - b.w / 2, y });
        y += b.h + FLOATING_TEXT_GAP;
      }
    }
    this.moveNodes(positions);
    return positions.size;
  }

  /** Bundled icon packs used by the scene, loaded so export can embed them. */
  async loadUsedIconPacks(): Promise<void> {
    const packs = new Set<string>();
    for (const el of this.elements) {
      if (el.type === 'stencil' && el.source.kind === 'builtin') {
        const pack = el.source.ref.split('/')[0] ?? '';
        if (isBundledPack(pack)) packs.add(pack);
      }
    }
    await Promise.all([...packs].map((p) => loadBundledPack(p)));
  }

  /**
   * Icon nodes whose built-in reference draws only a dashed placeholder.
   * `pack-not-loaded`: a pack that is not built in. An imported pack's icons
   * are embedded, so a reference into one means the pack was not loaded
   * when the node was made. `unknown-icon`: a generic or bundled icon that
   * does not exist. Bundled packs must be loaded first
   * (`loadUsedIconPacks`); one that is not is not judged.
   */
  unresolvedIcons(): UnresolvedIcon[] {
    const keys = this.nodeKeys();
    const found: UnresolvedIcon[] = [];
    for (const el of this.elements) {
      if (el.type !== 'stencil' || el.source.kind !== 'builtin') continue;
      const reason = unresolvedReason(el.source.ref);
      if (reason)
        found.push({
          node: keys.get(el.id) ?? el.id,
          ref: el.source.ref,
          reason,
        });
    }
    return found;
  }
}

export interface UnresolvedIcon {
  readonly node: string;
  readonly ref: string;
  readonly reason: 'pack-not-loaded' | 'unknown-icon';
}

/** Why a built-in reference draws no icon, or null when it draws one. */
function unresolvedReason(ref: string): UnresolvedIcon['reason'] | null {
  const [pack = '', id = ''] = ref.split('/');
  if (pack === 'generic')
    return genericIconIdOf(ref) === null ? 'unknown-icon' : null;
  if (!isBundledPack(pack)) return 'pack-not-loaded';
  const icons = getLoadedPack(pack);
  return icons === null || icons.some((icon) => icon.id === id)
    ? null
    : 'unknown-icon';
}

/** Size a labeled node of this kind takes when created without one. */
function labelSize(
  kind: NodeKind,
  label: string,
  defaults: Size,
  fontSize?: number,
): Size {
  if (kind === 'text' || kind === 'icon') return defaults;
  return label ? sizeForLabel(kind, label, defaults, fontSize) : defaults;
}

/** New auto size of an existing node after its label or font changes. */
function autoSizeOf(el: Element): Size | null {
  switch (el.type) {
    case 'text':
      return sizeForText(el.content, el.fontSize);
    case 'rectangle':
    case 'ellipse':
    case 'rhombus':
      return labelSize(
        el.type,
        el.label ?? '',
        DEFAULT_SIZES[el.type]!,
        el.labelFontSize,
      );
    case 'shape':
      // A kind from a newer version is drawn as a rectangle: size it so.
      return isShapeKind(el.kind)
        ? labelSize(
            el.kind,
            el.label ?? '',
            shapeDefaultSize(el.kind),
            el.labelFontSize,
          )
        : labelSize(
            'rectangle',
            el.label ?? '',
            DEFAULT_SIZES.rectangle!,
            el.labelFontSize,
          );
    default:
      return null;
  }
}

/** Error for a reference into an imported pack that is not loaded. */
function unloadedPackMessage(pack: string): string {
  return `Icon pack "${pack}" is not loaded. Load it with icons_import, then use icons_search. Imported packs last until the server stops: list the pack in MARKASSO_ICON_PACKS to keep it across restarts.`;
}

/**
 * Accepts "generic/database", "k8s/pod" or a bare name ("database", "pod"):
 * bare names are looked up in the generic set first, then in bundled packs.
 */
export async function resolveIconRef(input: string): Promise<string> {
  const ref = await findBuiltinRef(input);
  if (ref) return ref;
  throw new DiagramError(`Unknown icon "${input.trim()}". Use icons_search.`);
}

/**
 * The built-in reference for an icon, or null when no built-in icon has
 * that name. Throws on a malformed or unknown built-in reference.
 */
async function findBuiltinRef(input: string): Promise<string | null> {
  const raw = input.trim();
  if (raw.includes('/')) {
    const [pack = ''] = raw.split('/');
    // Any pack but the built-in ones is one the user imports (aws, azure,
    // team-icons...): getting here means it is not loaded, typically after
    // a server restart. Checked before the built-in syntax, which an
    // imported pack's slug (with a hyphen) does not have to follow.
    // Accepting the reference would draw a dashed placeholder box.
    if (pack !== 'generic' && !isBundledPack(pack))
      throw new DiagramError(unloadedPackMessage(pack));
    if (!isValidStencilRef(raw))
      throw new DiagramError(`Invalid icon reference "${raw}".`);
    if (pack === 'generic' && !genericIconIdOf(raw)) {
      throw new DiagramError(`Unknown icon "${raw}". Use icons_search.`);
    }
    if (isBundledPack(pack)) {
      await loadBundledPack(pack);
      if (!getBundledIcon(raw))
        throw new DiagramError(`Unknown icon "${raw}". Use icons_search.`);
    }
    return raw;
  }
  const generic = `generic/${raw}`;
  if (genericIconIdOf(generic)) return generic;
  const k8s = await loadBundledPack('k8s');
  const match = k8s.find(
    (icon) =>
      icon.id === raw.toLowerCase() ||
      icon.label.toLowerCase() === raw.toLowerCase(),
  );
  return match ? `k8s/${match.id}` : null;
}

/**
 * Where an icon node's artwork comes from. A reference into a pack the user
 * loaded (`aws/amazon-ec2`) and a bare name no built-in icon has resolve to
 * that pack's SVG, embedded like the app's imported icons; everything else
 * is a built-in reference.
 */
export async function resolveIcon(input: string): Promise<StencilSource> {
  await userIconPacks.loadFromEnv();
  const raw = input.trim();
  const [pack] = raw.toLowerCase().split('/');
  const ownsRef =
    raw.includes('/') && userIconPacks.list().some((p) => p.slug === pack);
  const builtin = ownsRef ? null : await findBuiltinRef(raw);
  if (builtin) return { kind: 'builtin', ref: builtin };
  const icon = userIconPacks.find(raw);
  if (icon)
    return {
      kind: 'embedded',
      src: icon.src,
      pack: icon.pack,
      name: icon.name,
    };
  throw new DiagramError(`Unknown icon "${raw}". Use icons_search.`);
}
