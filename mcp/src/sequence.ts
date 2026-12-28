import type {
  Element,
  LineElement,
  RectangleElement,
  TextElement,
} from '../../src/elements/element';
import {
  DEFAULT_CONNECTOR_LABEL_FONT_SIZE,
  DEFAULT_LABEL_FONT_FAMILY,
} from '../../src/elements/label_defaults';
import { getElementBounds } from '../../src/rendering/draw_selection';
import {
  DiagramError,
  elementLabel,
  NODE_COLORS,
  type NodeColor,
  slugify,
} from './diagram';
import { sizeForLabel, sizeForText } from './sizing';

/**
 * Sequence diagrams for agents: participants with dashed lifelines and
 * messages between them, laid out top to bottom.
 *
 * A sequence is made of ordinary elements (rectangles and lines), so the app
 * draws, exports and edits it like anything else. What makes them one
 * sequence is their shared `groupId`, `seq:<key>`: it is saved with the
 * board, moves the members together in the app, and is dropped by the app
 * when a person ungroups or copies them, which turns that copy into a plain
 * drawing instead of a second sequence with the same key.
 *
 * Nothing else is stored. Reading a sequence back takes its meaning from
 * the geometry (order from the height of each step, ends from the nearest
 * participant), so after a person rearranges it in the app, diagram_read
 * describes what is drawn.
 */

const GROUP_PREFIX = 'seq:';

/** Smallest participant box; longer names widen it. */
const PARTICIPANT_SIZE = { w: 120, h: 50 } as const;
/** Space between two participant boxes. */
const COLUMN_GAP = 60;
/** Room around a message label between the two lifelines it spans. */
const LABEL_MARGIN = 40;
/** Space between the participant boxes and the first step. */
const FIRST_STEP_GAP = 30;
/** Height of a message row without a label, and extra room around one. */
const MIN_ROW = 50;
const ROW_PAD = 28;
/**
 * A message to oneself: a loop this wide and tall, right of the lifeline.
 * Its label is a separate text beside the loop: a connector label sits on
 * the middle of the curve and would hide the loop's turn.
 */
const SELF_LOOP_W = 50;
const SELF_LOOP_H = 30;
const SELF_LABEL_GAP = 8;
/**
 * A note is a sticky note: an opaque pale yellow that reads on light and
 * dark canvases alike, so nothing behind it shows through. Its text color
 * follows from the fill (dark on light), in the app and in exports.
 */
const NOTE_FILL = '#fff3bf';
/** Smallest note; longer text widens it. */
const NOTE_SIZE = { w: 100, h: 40 } as const;
/** How far a note over two participants reaches past their lifelines. */
const NOTE_OVERHANG = 30;
/** Lifeline left below the last step. */
const LIFELINE_TAIL = 40;
/**
 * How far a participant's top may sit below the highest one and still count
 * as a participant rather than a note, once a person has nudged it.
 */
const PARTICIPANT_ROW_SLACK = 25;
/** How far a message end may sit from a lifeline before it is reported. */
const END_SLACK = 30;

const BASE_STYLE = { strokeWidth: 2, opacity: 1, roughness: 0 } as const;

export interface ParticipantSpec {
  readonly key: string;
  readonly label?: string;
  readonly color?: NodeColor;
}

export interface MessageStep {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  /** A reply (return message): drawn dashed. */
  readonly reply?: boolean;
}

export interface NoteStep {
  readonly note: string;
  /** One participant, or two to span the note between them. */
  readonly over: ReadonlyArray<string>;
}

export type SequenceStep = MessageStep | NoteStep;

export interface SequenceSpec {
  readonly key: string;
  readonly participants: ReadonlyArray<ParticipantSpec>;
  readonly steps: ReadonlyArray<SequenceStep>;
}

/** A sequence built from a spec: its elements and each participant's id. */
export interface BuiltSequence {
  readonly elements: Element[];
  /** Participant key to element id. */
  readonly participantIds: ReadonlyMap<string, string>;
}

export function isNoteStep(step: SequenceStep): step is NoteStep {
  return 'note' in step;
}

export function sequenceGroupId(key: string): string {
  return `${GROUP_PREFIX}${key}`;
}

/** The sequence an element belongs to, or undefined. */
export function sequenceKeyOf(el: Element): string | undefined {
  return el.groupId?.startsWith(GROUP_PREFIX)
    ? el.groupId.slice(GROUP_PREFIX.length)
    : undefined;
}

export function isSequenceMember(el: Element): boolean {
  return sequenceKeyOf(el) !== undefined;
}

/**
 * Normalized key, as the other tools derive one. Slugified twice: a slug cut
 * at its length limit can end in a dash, which a second pass removes, so
 * normalizing a normalized key never changes it.
 */
export function sequenceKey(raw: string): string {
  return slugify(slugify(raw)) || raw;
}

/**
 * Checks a spec and returns it with normalized participant keys, or throws
 * an error the model can act on.
 */
function normalize(spec: SequenceSpec): SequenceSpec {
  const keys = new Map<string, string>();
  const participants = spec.participants.map((p) => {
    const key = sequenceKey(p.key);
    if (keys.has(key))
      throw new DiagramError(`Participant key "${key}" is used twice.`);
    keys.set(key, key);
    return { ...p, key };
  });
  const known = (raw: string, where: string): string => {
    const key = sequenceKey(raw);
    if (!keys.has(key))
      throw new DiagramError(
        `${where} names "${raw}", which is not a participant of this sequence.`,
      );
    return key;
  };
  const steps = spec.steps.map((step, i): SequenceStep => {
    const where = `Step ${i + 1}`;
    if (isNoteStep(step)) {
      if (step.over.length < 1 || step.over.length > 2)
        throw new DiagramError(
          `${where}: a note goes over one participant or between two.`,
        );
      return { ...step, over: step.over.map((k) => known(k, where)) };
    }
    return {
      ...step,
      from: known(step.from, where),
      to: known(step.to, where),
    };
  });
  return { key: sequenceKey(spec.key), participants, steps };
}

function labelSize(text: string): { w: number; h: number } {
  return text
    ? sizeForText(text, DEFAULT_CONNECTOR_LABEL_FONT_SIZE)
    : { w: 0, h: 0 };
}

function noteSize(text: string): { w: number; h: number } {
  return sizeForLabel('rectangle', text, NOTE_SIZE);
}

/**
 * Horizontal centers of the participants' lifelines. Each gap starts wide
 * enough for the two boxes, then grows until every message label fits
 * between the lifelines it spans, and every note and loop clears the next
 * lifeline. Shorter spans are settled first, so a long message widens the
 * last gap it crosses instead of every gap.
 */
function columnCenters(
  spec: SequenceSpec,
  widths: ReadonlyArray<number>,
  left: number,
): number[] {
  const index = new Map(spec.participants.map((p, i) => [p.key, i]));
  const gaps = widths
    .slice(1)
    .map((w, i) => widths[i]! / 2 + w / 2 + COLUMN_GAP);
  const needs: Array<{ from: number; to: number; span: number }> = [];
  const need = (a: number, b: number, span: number) => {
    const from = Math.min(a, b);
    const to = Math.max(a, b);
    if (from !== to) needs.push({ from, to, span });
  };
  const last = widths.length - 1;
  for (const step of spec.steps) {
    if (isNoteStep(step)) {
      const a = index.get(step.over[0]!)!;
      const b = index.get(step.over[step.over.length - 1]!)!;
      const half = noteSize(step.note).w / 2 + LABEL_MARGIN / 2;
      if (a === b) {
        if (a > 0) need(a - 1, a, half + widths[a - 1]! / 2);
        if (a < last) need(a, a + 1, half + widths[a + 1]! / 2);
      }
      continue;
    }
    const from = index.get(step.from)!;
    const to = index.get(step.to)!;
    const label = labelSize(step.label ?? '').w;
    if (from === to) {
      if (from < last) need(from, from + 1, SELF_LOOP_W + label + LABEL_MARGIN);
    } else {
      need(from, to, label + LABEL_MARGIN);
    }
  }
  needs.sort((a, b) => a.to - a.from - (b.to - b.from));
  for (const { from, to, span } of needs) {
    let current = 0;
    for (let i = from; i < to; i++) current += gaps[i]!;
    if (current < span) gaps[to - 1]! += span - current;
  }
  const centers = [left + widths[0]! / 2];
  for (const gap of gaps) centers.push(centers[centers.length - 1]! + gap);
  return centers;
}

/**
 * The elements of a sequence, top-left at `origin`, every one in the
 * sequence's group. Throws on a spec that names unknown participants.
 */
export function buildSequence(
  input: SequenceSpec,
  origin: { x: number; y: number },
): BuiltSequence {
  const spec = normalize(input);
  const groupId = sequenceGroupId(spec.key);
  const boxes = spec.participants.map((p) =>
    sizeForLabel('rectangle', p.label ?? p.key, PARTICIPANT_SIZE),
  );
  const boxH = Math.max(...boxes.map((b) => b.h));
  const centers = columnCenters(
    spec,
    boxes.map((b) => b.w),
    origin.x,
  );
  const index = new Map(spec.participants.map((p, i) => [p.key, i]));
  const elements: Element[] = [];
  const participantIds = new Map<string, string>();

  spec.participants.forEach((p, i) => {
    const palette = NODE_COLORS[p.color ?? 'default'];
    const id = crypto.randomUUID();
    const box: RectangleElement = {
      ...BASE_STYLE,
      id,
      type: 'rectangle',
      x: centers[i]! - boxes[i]!.w / 2,
      y: origin.y,
      width: boxes[i]!.w,
      height: boxH,
      strokeColor: palette.stroke,
      fillColor: palette.fill,
      cornerRadius: 8,
      label: p.label ?? p.key,
      groupId,
    };
    elements.push(box);
    participantIds.set(p.key, id);
  });

  const message = NODE_COLORS.default.stroke;
  let y = origin.y + boxH + FIRST_STEP_GAP;
  const steps: Element[] = [];
  /**
   * Vertical spans the notes cover, per column. A lifeline is cut where a
   * note sits, so a person who gives a note a translucent fill in the app
   * still sees no line through its text.
   */
  const gaps: Array<Array<{ top: number; bottom: number }>> = centers.map(
    () => [],
  );
  for (const step of spec.steps) {
    if (isNoteStep(step)) {
      const cols = step.over.map((k) => centers[index.get(k)!]!);
      const size = noteSize(step.note);
      const left = Math.min(...cols);
      const right = Math.max(...cols);
      const width =
        cols.length > 1 && left !== right
          ? Math.max(size.w, right - left + NOTE_OVERHANG * 2)
          : size.w;
      const note: RectangleElement = {
        ...BASE_STYLE,
        id: crypto.randomUUID(),
        type: 'rectangle',
        x: (left + right) / 2 - width / 2,
        y,
        width,
        height: size.h,
        strokeColor: NODE_COLORS.yellow.stroke,
        fillColor: NOTE_FILL,
        cornerRadius: 4,
        label: step.note,
        groupId,
      };
      steps.push(note);
      centers.forEach((c, i) => {
        if (c >= note.x && c <= note.x + width)
          gaps[i]!.push({ top: y, bottom: y + size.h });
      });
      y += size.h + ROW_PAD / 2;
      continue;
    }
    const x = centers[index.get(step.from)!]!;
    const x2 = centers[index.get(step.to)!]!;
    const label = labelSize(step.label ?? '');
    const self = x === x2;
    const row = self
      ? Math.max(SELF_LOOP_H, label.h) + ROW_PAD
      : Math.max(MIN_ROW, label.h + ROW_PAD);
    // A loop is centered in its row, beside its label however tall.
    const lineY = self ? y + row / 2 - SELF_LOOP_H / 2 : y + row / 2;
    const line: LineElement = {
      ...BASE_STYLE,
      id: crypto.randomUUID(),
      type: 'line',
      x,
      y: lineY,
      x2,
      y2: self ? lineY + SELF_LOOP_H : lineY,
      strokeColor: message,
      fillColor: 'transparent',
      arrowHead: 'end',
      routing: 'straight',
      // The peak of a quadratic curve lies halfway to its control point.
      ...(self && { cx: x + SELF_LOOP_W * 2, cy: lineY + SELF_LOOP_H / 2 }),
      ...(step.reply && { strokeStyle: 'dashed' as const }),
      ...(step.label && !self && { label: step.label }),
      groupId,
    };
    steps.push(line);
    if (self && step.label) {
      const text: TextElement = {
        ...BASE_STYLE,
        id: crypto.randomUUID(),
        type: 'text',
        x: x + SELF_LOOP_W + SELF_LABEL_GAP,
        y: lineY + SELF_LOOP_H / 2 - label.h / 2,
        content: step.label,
        fontSize: DEFAULT_CONNECTOR_LABEL_FONT_SIZE,
        fontFamily: DEFAULT_LABEL_FONT_FAMILY,
        width: label.w,
        height: label.h,
        strokeColor: message,
        fillColor: 'transparent',
        groupId,
      };
      steps.push(text);
    }
    y += row;
  }

  const bottom = y + LIFELINE_TAIL;
  centers.forEach((x, i) => {
    // Gaps come in top-to-bottom order, as the steps do.
    let from = origin.y + boxH;
    for (const segment of [...gaps[i]!, { top: bottom, bottom }]) {
      if (segment.top > from)
        elements.push(lifelineSegment(x, from, segment.top, groupId));
      from = segment.bottom;
    }
  });
  // Lifelines first, so messages and notes are drawn on top of them.
  elements.push(...steps);
  return { elements, participantIds };
}

/** One dashed stretch of a lifeline. */
function lifelineSegment(
  x: number,
  top: number,
  bottom: number,
  groupId: string,
): LineElement {
  return {
    ...BASE_STYLE,
    strokeWidth: 1.5,
    id: crypto.randomUUID(),
    type: 'line',
    x,
    y: top,
    x2: x,
    y2: bottom,
    strokeColor: NODE_COLORS.gray.stroke,
    fillColor: 'transparent',
    strokeStyle: 'dashed',
    arrowHead: 'none',
    routing: 'straight',
    groupId,
  };
}

// ── Reading back ────────────────────────────────────────────────────────────

export interface SequenceParticipant {
  readonly id: string;
  readonly key: string;
  readonly label: string;
  /** Named color of the box, when it uses one other than the default. */
  readonly color?: NodeColor;
  /** Lifeline x: the box's center. */
  readonly x: number;
}

export type ReadStep =
  | {
      readonly kind: 'message';
      readonly from: string;
      readonly to: string;
      readonly label: string;
      readonly reply: boolean;
    }
  | { readonly kind: 'note'; readonly over: string[]; readonly text: string };

export interface ReadSequence {
  readonly key: string;
  readonly participants: SequenceParticipant[];
  readonly steps: ReadStep[];
  /** Drawing problems a person's edit left, one sentence each. */
  readonly issues: string[];
  /** Top-left of the participant row: where a redraw starts. */
  readonly origin: { readonly x: number; readonly y: number } | null;
  /** Box around every member. */
  readonly bounds: { x: number; y: number; w: number; h: number };
}

function isLine(el: Element): el is LineElement {
  return el.type === 'line';
}

/** The named color whose stroke an element uses, unless it is the default. */
function colorName(el: Element): NodeColor | undefined {
  for (const [name, palette] of Object.entries(NODE_COLORS))
    if (name !== 'default' && palette.stroke === el.strokeColor)
      return name as NodeColor;
  return undefined;
}

/**
 * Every sequence on the board, from its members. `knownKeys` maps the
 * participant ids this server created to the keys the agent gave them;
 * other participants get a key from their label.
 */
export function readSequences(
  elements: ReadonlyArray<Element>,
  knownKeys: ReadonlyMap<string, string> = new Map(),
): ReadSequence[] {
  const groups = new Map<string, Element[]>();
  for (const el of elements) {
    const key = sequenceKeyOf(el);
    if (key === undefined) continue;
    const members = groups.get(key) ?? [];
    members.push(el);
    groups.set(key, members);
  }
  return [...groups].map(([key, members]) => readOne(key, members, knownKeys));
}

function boundsOf(elements: ReadonlyArray<Element>): ReadSequence['bounds'] {
  let x = Infinity;
  let y = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const el of elements) {
    const b = getElementBounds(el);
    x = Math.min(x, b.x);
    y = Math.min(y, b.y);
    right = Math.max(right, b.x + b.w);
    bottom = Math.max(bottom, b.y + b.h);
  }
  return { x, y, w: right - x, h: bottom - y };
}

function readOne(
  key: string,
  members: ReadonlyArray<Element>,
  knownKeys: ReadonlyMap<string, string>,
): ReadSequence {
  const lines = members.filter(isLine);
  const lifelines = lines.filter(
    (el) => (el.arrowHead ?? 'none') === 'none' && el.cx === undefined,
  );
  const lifelineTop = (l: LineElement) => Math.min(l.y, l.y2);
  const boxes = members.filter((el) => el.type === 'rectangle');
  // A participant is the box a lifeline hangs from. A box whose lifeline a
  // person deleted still counts when it sits in the top row with the others.
  // Only the top segment of a lifeline counts: the ones below restart under
  // a note, which must not read as a participant.
  const firstSegments = lifelines.filter(
    (l) =>
      !lifelines.some(
        (o) =>
          o !== l &&
          Math.abs(o.x - l.x) <= END_SLACK &&
          lifelineTop(o) < lifelineTop(l),
      ),
  );
  const hangs = (el: Element) => {
    const b = getElementBounds(el);
    return firstSegments.some(
      (l) =>
        l.x >= b.x &&
        l.x <= b.x + b.w &&
        Math.abs(lifelineTop(l) - (b.y + b.h)) <= END_SLACK,
    );
  };
  const top = Math.min(...boxes.map((el) => getElementBounds(el).y));
  const taken = new Set<string>();
  const participants = boxes
    .filter(
      (el) =>
        hangs(el) || getElementBounds(el).y <= top + PARTICIPANT_ROW_SLACK,
    )
    .map((el) => {
      const b = getElementBounds(el);
      return { el, x: b.x + b.w / 2 };
    })
    .sort((a, b) => a.x - b.x)
    .map(({ el, x }, i): SequenceParticipant => {
      const label = elementLabel(el);
      const base = knownKeys.get(el.id) ?? (slugify(label) || `p${i + 1}`);
      let unique = base;
      for (let n = 2; taken.has(unique); n++) unique = `${base}-${n}`;
      taken.add(unique);
      const color = colorName(el);
      return { id: el.id, key: unique, label, x, ...(color && { color }) };
    });
  const participantIds = new Set(participants.map((p) => p.id));
  const issues: string[] = [];

  const nearest = (x: number): SequenceParticipant | undefined => {
    let best: SequenceParticipant | undefined;
    for (const p of participants)
      if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    return best;
  };
  /**
   * Vertical extent of a participant's lifeline, whose segments (cut around
   * notes) are taken together; null when it has none.
   */
  const lifelineOf = (p: SequenceParticipant) => {
    const segments = lifelines.filter((l) => Math.abs(l.x - p.x) <= END_SLACK);
    if (segments.length === 0) return null;
    return {
      top: Math.min(...segments.map(lifelineTop)),
      bottom: Math.max(...segments.map((l) => Math.max(l.y, l.y2))),
    };
  };
  for (const p of participants)
    if (!lifelineOf(p)) issues.push(`participant ${p.key} has no lifeline`);
  /** Whether the point lies on the participant's lifeline (when it has one). */
  const onLifeline = (p: SequenceParticipant, x: number, y: number) => {
    if (Math.abs(p.x - x) > END_SLACK) return false;
    const l = lifelineOf(p);
    if (!l) return true;
    return y >= l.top - END_SLACK && y <= l.bottom + END_SLACK;
  };

  const texts = members.filter((el): el is TextElement => el.type === 'text');
  /** The text beside a self loop, which holds its label. */
  const loopLabel = (loop: LineElement): string => {
    const loopTop = Math.min(loop.y, loop.y2) - SELF_LOOP_H;
    const loopBottom = Math.max(loop.y, loop.y2) + SELF_LOOP_H;
    const beside = texts.find((t) => {
      const b = getElementBounds(t);
      const mid = b.y + b.h / 2;
      return (
        b.x >= loop.x &&
        b.x <= loop.x + SELF_LOOP_W * 2 + SELF_LABEL_GAP &&
        mid >= loopTop &&
        mid <= loopBottom
      );
    });
    return beside?.content ?? '';
  };

  const ordered: Array<{ y: number; step: ReadStep; problems: string[] }> = [];
  for (const el of lines) {
    if (lifelines.includes(el)) continue;
    const from = nearest(el.x);
    const to = nearest(el.x2);
    if (!from || !to) continue;
    const problems: string[] = [];
    if (!onLifeline(from, el.x, el.y)) problems.push('start');
    if (!onLifeline(to, el.x2, el.y2)) problems.push('end');
    ordered.push({
      y: Math.min(el.y, el.y2),
      problems,
      step: {
        kind: 'message',
        from: from.key,
        to: to.key,
        label:
          el.label ?? (from === to && el.cx !== undefined ? loopLabel(el) : ''),
        reply: el.strokeStyle === 'dashed',
      },
    });
  }
  for (const el of boxes) {
    if (participantIds.has(el.id)) continue;
    const b = getElementBounds(el);
    const inside = participants.filter((p) => p.x >= b.x && p.x <= b.x + b.w);
    const near = nearest(b.x + b.w / 2);
    // A note spanning several lifelines is named by its outermost two, the
    // form diagram_add_sequence takes back.
    const over =
      inside.length > 0
        ? [...new Set([inside[0]!, inside[inside.length - 1]!])]
        : near
          ? [near]
          : [];
    ordered.push({
      y: b.y,
      problems: [],
      step: {
        kind: 'note',
        over: over.map((p) => p.key),
        text: elementLabel(el),
      },
    });
  }
  ordered.sort((a, b) => a.y - b.y);
  // Numbered once sorted, so a warning names the step diagram_read shows.
  ordered.forEach((o, i) => {
    for (const end of o.problems)
      issues.push(`the message at step ${i + 1} does not ${end} on a lifeline`);
  });
  const participantBoxes = boxes.filter((el) => participantIds.has(el.id));
  const row = participantBoxes.length > 0 ? boundsOf(participantBoxes) : null;
  return {
    key,
    participants,
    steps: ordered.map((o) => o.step),
    issues,
    origin: row && { x: row.x, y: row.y },
    bounds: boundsOf(members),
  };
}
