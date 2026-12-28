import { describe, expect, it } from 'vitest';
import type { Element, LineElement } from '../../src/elements/element';
import { getElementBounds } from '../../src/rendering/draw_selection';
import { describeDiagram } from '../src/describe';
import { Diagram } from '../src/diagram';
import {
  buildSequence,
  readSequences,
  type SequenceSpec,
  sequenceKey,
  sequenceKeyOf,
} from '../src/sequence';
import { diagramWarnings, findWarnings } from '../src/warnings';

const LOGIN: SequenceSpec = {
  key: 'login',
  participants: [
    { key: 'user', label: 'User' },
    { key: 'api', label: 'API' },
    { key: 'db', label: 'Database' },
  ],
  steps: [
    { from: 'user', to: 'api', label: 'POST /login' },
    { from: 'api', to: 'db', label: 'SELECT user' },
    { from: 'db', to: 'api', label: 'row', reply: true },
    { note: 'checks the password hash', over: ['api'] },
    { from: 'api', to: 'api', label: 'sign token' },
    { from: 'api', to: 'user', label: '200 OK', reply: true },
  ],
};

const lines = (els: ReadonlyArray<Element>) =>
  els.filter((el): el is LineElement => el.type === 'line');
const messages = (els: ReadonlyArray<Element>) =>
  lines(els).filter((el) => el.arrowHead === 'end');

describe('buildSequence', () => {
  it('groups every element under the sequence key', () => {
    const { elements } = buildSequence(LOGIN, { x: 0, y: 0 });
    expect(elements.every((el) => sequenceKeyOf(el) === 'login')).toBe(true);
    expect(elements.filter((el) => el.type === 'rectangle')).toHaveLength(4);
    // One lifeline per participant (api's cut in two by its note), one line
    // per message.
    expect(lines(elements)).toHaveLength(3 + 1 + 5);
  });

  it('puts messages top to bottom in the order given', () => {
    const { elements } = buildSequence(LOGIN, { x: 0, y: 0 });
    const ys = messages(elements).map((el) => el.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    expect(new Set(ys).size).toBe(ys.length);
  });

  it('draws replies dashed and a self call as a loop right of its lifeline', () => {
    const { elements } = buildSequence(LOGIN, { x: 0, y: 0 });
    const msgs = messages(elements);
    expect(msgs.filter((el) => el.strokeStyle === 'dashed')).toHaveLength(2);
    const self = msgs.find((el) => el.cx !== undefined)!;
    expect(self.x2).toBe(self.x);
    expect(self.cx).toBeGreaterThan(self.x);
    // The label is a text beside the loop, not on the curve it would hide.
    expect(self.label).toBeUndefined();
    const text = elements.find((el) => el.type === 'text')!;
    expect(text).toMatchObject({ content: 'sign token' });
    expect(text.x).toBeGreaterThan(self.x);
  });

  it('leaves room for every label between the lifelines it spans', () => {
    const long = 'a fairly long message label that needs room';
    const { elements } = buildSequence(
      {
        key: 's',
        participants: [{ key: 'a' }, { key: 'b' }],
        steps: [{ from: 'a', to: 'b', label: long }],
      },
      { x: 0, y: 0 },
    );
    const [msg] = messages(elements);
    // Label width at 12 px is well over 6 px per character.
    expect(msg!.x2 - msg!.x).toBeGreaterThan(long.length * 6);
  });

  it('spans a note over two participants between their lifelines', () => {
    const { elements } = buildSequence(
      {
        key: 's',
        participants: [{ key: 'a' }, { key: 'b' }],
        steps: [{ note: 'both', over: ['a', 'b'] }],
      },
      { x: 0, y: 0 },
    );
    const [left, right] = lines(elements).map((el) => el.x);
    const note = elements.find(
      (el) => el.type === 'rectangle' && el.label === 'both',
    )!;
    const b = getElementBounds(note);
    // Opaque, so no lifeline or message shows through the text.
    expect(note.fillColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(b.x).toBeLessThan(left!);
    expect(b.x + b.w).toBeGreaterThan(right!);
  });

  it('refuses steps naming someone who is not a participant', () => {
    expect(() =>
      buildSequence(
        {
          key: 's',
          participants: [{ key: 'a' }],
          steps: [{ from: 'a', to: 'ghost' }],
        },
        { x: 0, y: 0 },
      ),
    ).toThrow(/Step 1 names "ghost"/);
  });

  it('refuses a participant key used twice', () => {
    expect(() =>
      buildSequence(
        { key: 's', participants: [{ key: 'a' }, { key: 'A' }], steps: [] },
        { x: 0, y: 0 },
      ),
    ).toThrow(/used twice/);
  });
});

describe('readSequences', () => {
  it('reads back what was built', () => {
    const { elements, participantIds } = buildSequence(LOGIN, { x: 0, y: 0 });
    const keys = new Map([...participantIds].map(([k, id]) => [id, k]));
    const [seq] = readSequences(elements, keys);
    expect(seq!.key).toBe('login');
    expect(seq!.participants.map((p) => p.key)).toEqual(['user', 'api', 'db']);
    expect(seq!.steps).toEqual([
      {
        kind: 'message',
        from: 'user',
        to: 'api',
        label: 'POST /login',
        reply: false,
      },
      {
        kind: 'message',
        from: 'api',
        to: 'db',
        label: 'SELECT user',
        reply: false,
      },
      { kind: 'message', from: 'db', to: 'api', label: 'row', reply: true },
      { kind: 'note', over: ['api'], text: 'checks the password hash' },
      {
        kind: 'message',
        from: 'api',
        to: 'api',
        label: 'sign token',
        reply: false,
      },
      {
        kind: 'message',
        from: 'api',
        to: 'user',
        label: '200 OK',
        reply: true,
      },
    ]);
    expect(seq!.issues).toEqual([]);
  });

  it('derives participant keys from labels on a reopened board', () => {
    const { elements } = buildSequence(LOGIN, { x: 0, y: 0 });
    const [seq] = readSequences(elements);
    expect(seq!.participants.map((p) => p.key)).toEqual([
      'user',
      'api',
      'database',
    ]);
  });

  it('follows the drawing after a person moves a message', () => {
    const { elements } = buildSequence(LOGIN, { x: 0, y: 0 });
    const first = messages(elements)[0]!;
    // Dragged below every other step.
    const moved = elements.map((el) =>
      el.id === first.id ? { ...first, y: 2000, y2: 2000 } : el,
    );
    const [seq] = readSequences(moved);
    expect(seq!.steps.at(-1)).toMatchObject({ from: 'user', to: 'api' });
  });

  it('reports a lifeline a person deleted', () => {
    const { elements } = buildSequence(LOGIN, { x: 0, y: 0 });
    const lifeline = lines(elements).find((el) => el.arrowHead === 'none')!;
    const [seq] = readSequences(elements.filter((el) => el !== lifeline));
    expect(seq!.issues).toEqual(['participant user has no lifeline']);
  });
});

describe('Diagram sequences', () => {
  it('replaces a sequence with the same key in place, in one undo step', async () => {
    const d = new Diagram();
    await d.addNodes([{ key: 'title', kind: 'text', label: 'Login' }]);
    d.addSequence(LOGIN);
    const before = d.elements.filter((el) => sequenceKeyOf(el) === 'login');
    const top = Math.min(...before.map((el) => getElementBounds(el).y));
    d.addSequence({
      ...LOGIN,
      steps: [{ from: 'user', to: 'api', label: 'GET /me' }],
    });
    const after = d.elements.filter((el) => sequenceKeyOf(el) === 'login');
    expect(after).toHaveLength(3 + 3 + 1);
    expect(Math.min(...after.map((el) => getElementBounds(el).y))).toBe(top);
    d.history.undo();
    expect(
      d.elements.filter((el) => sequenceKeyOf(el) === 'login'),
    ).toHaveLength(before.length);
  });

  it('notifies a live link of the replacement as one change', () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    const old = new Set(
      d.elements.filter((el) => sequenceKeyOf(el)).map((el) => el.id),
    );
    const seen: Array<{ changed: number; removed: number }> = [];
    d.onLocalChange((changed, removed) =>
      seen.push({ changed: changed.size, removed: removed.size }),
    );
    d.addSequence({ ...LOGIN, steps: [] });
    expect(seen).toEqual([{ changed: 3 + 3, removed: old.size }]);
  });

  it('keeps participants out of the node tools', async () => {
    const d = new Diagram();
    await d.addNodes([{ key: 'cache', label: 'Cache' }]);
    d.addSequence(LOGIN);
    expect([...d.nodeKeys().values()]).toEqual(['cache']);
    expect(() => d.update('api', { label: 'X' })).toThrow(
      /participant of sequence "login"/,
    );
    expect(() => d.connect([{ from: 'cache', to: 'api' }])).toThrow(
      /participant of sequence "login"/,
    );
    const lifeline = lines(d.elements).find((el) => sequenceKeyOf(el))!;
    expect(() => d.disconnect([{ id: lifeline.id.slice(0, 8) }])).toThrow(
      /No connection/,
    );
  });

  it('does not move a sequence on layout', async () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    await d.addNodes([{ key: 'a' }, { key: 'b' }]);
    d.connect([{ from: 'a', to: 'b' }]);
    const before = d.elements.filter((el) => sequenceKeyOf(el));
    d.layout('LR');
    expect(d.elements.filter((el) => sequenceKeyOf(el))).toEqual(before);
  });

  it('places new nodes below the whole sequence, lifelines included', async () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    const bottom = Math.max(
      ...d.elements.map((el) => {
        const b = getElementBounds(el);
        return b.y + b.h;
      }),
    );
    await d.addNodes([{ key: 'next' }]);
    const next = d.elements.at(-1)!;
    expect(getElementBounds(next).y).toBeGreaterThan(bottom);
  });

  it('removes a whole sequence by its key', async () => {
    const d = new Diagram();
    await d.addNodes([{ key: 'cache' }]);
    d.addSequence(LOGIN);
    expect(d.remove(['login'])).toBe(1);
    expect(d.elements.some((el) => sequenceKeyOf(el))).toBe(false);
    expect(d.elements).toHaveLength(1);
  });

  it('refuses a sequence key that is already a node key', async () => {
    const d = new Diagram();
    await d.addNodes([{ key: 'login' }]);
    expect(() => d.addSequence(LOGIN)).toThrow(/already a node key/);
  });

  it('describes sequences in their own section, not as loose lines', () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    const text = describeDiagram(d);
    expect(text).not.toContain('Other elements');
    expect(text).toContain('- login: participants user "User", api "API"');
    expect(text).toContain('1. user -> api "POST /login"');
    expect(text).toContain('3. db -> api "row" reply');
    expect(text).toContain('4. note over api "checks the password hash"');
    expect(text).toContain('5. api -> api "sign token"');
  });

  it('adds no geometry warnings for a fresh sequence, and reports a broken one', async () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    const w = findWarnings(d);
    expect(w.throughNodes).toEqual([]);
    expect(w.labelOverlaps).toEqual([]);
    expect(await diagramWarnings(d)).toBe('');
    const lifeline = lines(d.elements).find((el) => el.arrowHead === 'none')!;
    d.history.dispatch({ type: 'DELETE_ELEMENTS', ids: [lifeline.id] });
    expect(await diagramWarnings(d)).toContain(
      'Sequence login: participant user has no lifeline',
    );
  });
});

describe('lifelines around notes', () => {
  it('cuts the lifelines a note covers, and only those', () => {
    const { elements } = buildSequence(
      {
        key: 's',
        participants: [{ key: 'a' }, { key: 'b' }, { key: 'c' }],
        steps: [
          { from: 'a', to: 'b' },
          { note: 'over a and b', over: ['a', 'b'] },
          { from: 'b', to: 'c' },
        ],
      },
      { x: 0, y: 0 },
    );
    const note = getElementBounds(
      elements.find(
        (el) => el.type === 'rectangle' && el.label === 'over a and b',
      )!,
    );
    const lifelines = lines(elements).filter((el) => el.arrowHead === 'none');
    const byX = new Map<number, LineElement[]>();
    for (const l of lifelines) byX.set(l.x, [...(byX.get(l.x) ?? []), l]);
    expect([...byX.values()].map((segments) => segments.length)).toEqual([
      2, 2, 1,
    ]);
    // No segment runs through the note.
    for (const l of lifelines.filter(
      (l) => l.x >= note.x && l.x <= note.x + note.w,
    ))
      expect(l.y2 <= note.y || l.y >= note.y + note.h).toBe(true);
    const [seq] = readSequences(elements);
    expect(seq!.participants.map((p) => p.key)).toEqual(['a', 'b', 'c']);
    expect(seq!.issues).toEqual([]);
  });
});

describe('review fixes', () => {
  const seqMembers = (d: Diagram) =>
    d.elements.filter((el) => sequenceKeyOf(el) === 'login');

  it('keeps a node from taking a sequence key, given or derived', async () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    await expect(d.addNodes([{ key: 'login' }])).rejects.toThrow(
      /already used/,
    );
    await d.addNodes([{ key: 'title', label: 'x' }]);
    // A node created on another client, labeled like the sequence.
    d.history.dispatch({
      type: 'CREATE_ELEMENTS',
      elements: [
        {
          ...d.elements.at(-1)!,
          id: crypto.randomUUID(),
          label: 'Login',
        } as Element,
      ],
    });
    expect([...d.nodeKeys().values()]).toContain('login-2');
    d.remove(['login']);
    expect(seqMembers(d)).toHaveLength(0);
    expect(d.elements).toHaveLength(2);
  });

  it('normalizes a key the same way every time', () => {
    const raw = `ﬃ${'a'.repeat(36)}-b`;
    const once = sequenceKey(raw);
    expect(sequenceKey(once)).toBe(once);
    const d = new Diagram();
    d.addSequence({ ...LOGIN, key: raw });
    d.addSequence({ ...LOGIN, key: raw });
    expect(d.sequences()).toHaveLength(1);
  });

  it('reads a note over non-adjacent participants as its two ends', () => {
    const { elements } = buildSequence(
      {
        key: 's',
        participants: [{ key: 'a' }, { key: 'b' }, { key: 'c' }],
        steps: [{ note: 'shared', over: ['a', 'c'] }],
      },
      { x: 0, y: 0 },
    );
    const [seq] = readSequences(elements);
    expect(seq!.steps).toEqual([
      { kind: 'note', over: ['a', 'c'], text: 'shared' },
    ]);
  });

  it('redraws in place even with a note wider than the first box', () => {
    const d = new Diagram();
    const spec: SequenceSpec = {
      key: 'login',
      participants: [{ key: 'a' }, { key: 'b' }],
      steps: [
        {
          note: 'a very long note that is much wider than the box',
          over: ['a'],
        },
      ],
    };
    d.addSequence(spec);
    const first = d.sequences()[0]!.origin;
    d.addSequence(spec);
    d.addSequence(spec);
    expect(d.sequences()[0]!.origin).toEqual(first);
  });

  it('gives a multiline self call a row tall enough for its label', () => {
    const tall = 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight';
    const { elements } = buildSequence(
      {
        key: 's',
        participants: [{ key: 'a' }, { key: 'b' }],
        steps: [
          { from: 'a', to: 'a', label: tall },
          { from: 'a', to: 'a', label: tall },
        ],
      },
      { x: 0, y: 0 },
    );
    const texts = elements
      .filter((el) => el.type === 'text')
      .map((el) => getElementBounds(el));
    const boxBottom = getElementBounds(elements[0]!);
    expect(texts[0]!.y).toBeGreaterThan(boxBottom.y + boxBottom.h);
    expect(texts[1]!.y).toBeGreaterThanOrEqual(texts[0]!.y + texts[0]!.h);
  });

  it('still finds a participant nudged down with its lifeline in place', () => {
    const { elements } = buildSequence(LOGIN, { x: 0, y: 0 });
    const api = elements.find(
      (el) => el.type === 'rectangle' && el.label === 'API',
    )!;
    const moved = elements.map((el) =>
      el.id === api.id ? { ...el, y: el.y + 26 } : el,
    );
    const [seq] = readSequences(moved);
    expect(seq!.participants.map((p) => p.key)).toEqual([
      'user',
      'api',
      'database',
    ]);
  });

  it('moves a connector a person drew to a participant onto its redrawn box', async () => {
    const d = new Diagram();
    await d.addNodes([{ key: 'cache', label: 'Cache' }]);
    d.addSequence(LOGIN);
    const api = d.sequences()[0]!.participants.find((p) => p.key === 'api')!;
    const user = d.sequences()[0]!.participants.find((p) => p.key === 'user')!;
    const cache = d.elements[0]!;
    const { groupId: _group, ...template } = lines(d.elements)[0]!;
    const link = (to: string): Element => ({
      ...template,
      id: crypto.randomUUID(),
      startElementId: cache.id,
      endElementId: to,
    });
    const toApi = link(api.id);
    const toUser = link(user.id);
    d.history.dispatch({ type: 'CREATE_ELEMENTS', elements: [toApi, toUser] });
    // "user" is gone from the new sequence: its connector goes with it.
    d.addSequence({
      key: 'login',
      participants: [{ key: 'api', label: 'API' }],
      steps: [],
    });
    const newApi = d.sequences()[0]!.participants[0]!;
    const kept = d.elements.find((el) => el.id === toApi.id) as LineElement;
    expect(kept.endElementId).toBe(newApi.id);
    expect(d.elements.some((el) => el.id === toUser.id)).toBe(false);
  });

  it('keeps participant keys through undo', () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    d.remove(['login']);
    d.history.undo();
    expect(d.sequences()[0]!.participants.map((p) => p.key)).toEqual([
      'user',
      'api',
      'db',
    ]);
  });

  it('reads participant colors back', () => {
    const d = new Diagram();
    d.addSequence({
      key: 's',
      participants: [{ key: 'a', color: 'blue' }, { key: 'b' }],
      steps: [],
    });
    expect(describeDiagram(d)).toContain('participants a "a" blue, b "b"');
  });

  it('numbers a broken message as diagram_read does, and checks its height', async () => {
    const d = new Diagram();
    d.addSequence({
      key: 'login',
      participants: [{ key: 'a' }, { key: 'b' }],
      steps: [
        { note: 'first', over: ['a'] },
        { from: 'a', to: 'b' },
      ],
    });
    const msg = messages(d.elements)[0]!;
    d.history.dispatch({
      type: 'PATCH_ELEMENTS',
      update: [{ id: msg.id, set: { y: 5000, y2: 5000 } }],
    });
    const text = await diagramWarnings(d);
    expect(text).toContain(
      'the message at step 2 does not start on a lifeline',
    );
  });

  it('warns about a node drawn over a sequence', async () => {
    const d = new Diagram();
    d.addSequence(LOGIN);
    const box = getElementBounds(d.elements[0]!);
    await d.addNodes([{ key: 'stray', x: box.x, y: box.y + 80 }]);
    expect(await diagramWarnings(d)).toContain(
      'Nodes on top of sequence login: stray',
    );
  });
});
