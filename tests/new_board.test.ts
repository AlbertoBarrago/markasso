import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScene } from '../src/core/scene';
import type { RectangleElement } from '../src/elements/element';
import { History } from '../src/engine/history';
import type { CloudBoardStatus } from '../src/ui/cloud_boards';

const mocks = vi.hoisted(() => ({
  dialog: vi.fn<(options: { message: string }) => Promise<string | null>>(),
  status: vi.fn<() => CloudBoardStatus>(),
  saveNow: vi.fn<() => Promise<boolean>>(),
  detach: vi.fn(),
  liveUrl: vi.fn<() => string | null>(() => null),
  leaveLive: vi.fn(() => true),
  loadSession: vi.fn<() => unknown>(() => null),
  stored: vi.fn<() => string | null>(() => null),
  flushSession: vi.fn(),
  exportMarkasso: vi.fn(),
  exportPNG: vi.fn(),
  exportSVG: vi.fn(),
}));

vi.mock('../src/i18n', () => ({ t: (key: string) => key }));
vi.mock('../src/ui/dialog', () => ({ dialog: mocks.dialog }));
vi.mock('../src/ui/cloud_boards', () => ({
  cloudBoardStatus: mocks.status,
  cloudSaveNow: mocks.saveNow,
  cloudDetachToLocal: mocks.detach,
}));
vi.mock('../src/io/realtime', () => ({ getLiveSessionUrl: mocks.liveUrl }));
vi.mock('../src/ui/live_leave', () => ({ leaveLiveFromUi: mocks.leaveLive }));
vi.mock('../src/io/session', () => ({
  loadSession: mocks.loadSession,
  readStoredSession: mocks.stored,
  flushSession: mocks.flushSession,
}));
vi.mock('../src/io/markasso', () => ({ exportMarkasso: mocks.exportMarkasso }));
vi.mock('../src/rendering/export', () => ({
  exportPNG: mocks.exportPNG,
  exportSVG: mocks.exportSVG,
}));

const { newBoardQuestions, startNewBoard } = await import(
  '../src/ui/new_board'
);

const local: CloudBoardStatus = {
  onRoute: false,
  id: null,
  editable: false,
  dirty: false,
  busy: false,
  missing: false,
  canCreate: false,
};
const cloudBoard: CloudBoardStatus = {
  ...local,
  onRoute: true,
  id: 'board',
  editable: true,
};

function rect(id: string): RectangleElement {
  return {
    id,
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    strokeColor: '#000',
    fillColor: 'transparent',
    strokeWidth: 1,
    opacity: 1,
    roughness: 0,
  };
}

/** A board with one element and an undo step, panned and zoomed. */
function boardWithHistory(): History {
  const history = new History(createScene());
  history.dispatch({ type: 'CREATE_ELEMENT', element: rect('a') });
  history.dispatch({ type: 'SET_VIEWPORT', offsetX: 50, offsetY: 20, zoom: 2 });
  return history;
}

/** Answers the dialogs in order. */
function answers(...keys: (string | null)[]): void {
  for (const key of keys) mocks.dialog.mockResolvedValueOnce(key);
}

let address = 'https://markasso.it/';
beforeEach(() => {
  address = 'https://markasso.it/';
  vi.stubGlobal('location', {
    get href() {
      return address;
    },
  });
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: false }),
    history: {
      replaceState: (_: unknown, __: string, url: string) => {
        address = new URL(url, address).href;
      },
    },
  });
  mocks.status.mockReturnValue(local);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  mocks.liveUrl.mockReturnValue(null);
  mocks.loadSession.mockReturnValue(null);
  mocks.stored.mockReturnValue(null);
});

describe('newBoardQuestions', () => {
  const base = {
    live: false,
    cloud: local,
    elements: 0,
    savedLocalDrawing: false,
  };
  it('asks nothing for an empty local board', () => {
    expect(newBoardQuestions(base)).toEqual([]);
  });
  it('protects a local drawing', () => {
    expect(newBoardQuestions({ ...base, elements: 3 })).toEqual([
      'keepLocalBoard',
    ]);
  });
  it('leaves a live session first', () => {
    expect(newBoardQuestions({ ...base, live: true, elements: 1 })).toEqual([
      'leaveLive',
      'keepLocalBoard',
    ]);
  });
  it('asks about the browser drawing first and unsaved cloud edits last', () => {
    expect(
      newBoardQuestions({
        ...base,
        cloud: { ...cloudBoard, dirty: true },
        elements: 5,
        savedLocalDrawing: true,
      }),
    ).toEqual(['replaceLocalDrawing', 'cloudChanges']);
  });
  it('protects a read-only board gone from the server', () => {
    expect(
      newBoardQuestions({
        ...base,
        cloud: { ...cloudBoard, editable: false, missing: true },
        elements: 5,
      }),
    ).toEqual(['cloudChanges']);
  });
  it('does not ask about pending edits a read-only board cannot have', () => {
    expect(
      newBoardQuestions({
        ...base,
        cloud: { ...cloudBoard, editable: false, dirty: true },
        elements: 5,
      }),
    ).toEqual([]);
  });
  it('asks nothing for a saved cloud board when the browser keeps no drawing', () => {
    expect(
      newBoardQuestions({ ...base, cloud: cloudBoard, elements: 5 }),
    ).toEqual([]);
  });
  it('protects the browser drawing behind a board that failed to open', () => {
    expect(
      newBoardQuestions({
        ...base,
        cloud: { ...local, onRoute: true },
        savedLocalDrawing: true,
      }),
    ).toEqual(['replaceLocalDrawing']);
  });
});

describe('startNewBoard', () => {
  it('starts an empty board at once, with no undo history and 100%', async () => {
    const history = new History(createScene());
    history.dispatch({ type: 'SET_VIEWPORT', offsetX: 5, offsetY: 5, zoom: 3 });
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.dialog).not.toHaveBeenCalled();
    expect(history.present.viewport.zoom).toBe(1);
    expect(mocks.flushSession).toHaveBeenCalled();
  });

  it('keeps the board when the question is cancelled', async () => {
    const history = boardWithHistory();
    answers(null);
    expect(await startNewBoard(history)).toBe(false);
    expect(history.present.elements).toHaveLength(1);
    expect(history.canUndo()).toBe(true);
  });

  it('starts a new document on discard: undo cannot bring the old one back', async () => {
    const history = boardWithHistory();
    answers('newBoardDiscard');
    expect(await startNewBoard(history)).toBe(true);
    expect(history.present.elements).toEqual([]);
    expect(history.canUndo()).toBe(false);
    history.undo();
    expect(history.present.elements).toEqual([]);
  });

  it('downloads first, then starts only when confirmed', async () => {
    const history = boardWithHistory();
    answers('newBoardDownload', 'newBoardFormatMarkasso', null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.exportMarkasso).toHaveBeenCalledTimes(1);
    expect(history.present.elements).toHaveLength(1);
  });

  it.each([
    ['newBoardFormatPng', 'exportPNG'],
    ['newBoardFormatSvg', 'exportSVG'],
  ] as const)('downloads the drawing as %s', async (format, exporter) => {
    const history = boardWithHistory();
    answers('newBoardDownload', format, 'newBoardStart');
    const elements = history.present.elements;
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks[exporter]).toHaveBeenCalledTimes(1);
    expect(mocks[exporter].mock.calls[0]![0].elements).toBe(elements);
    expect(mocks.exportMarkasso).not.toHaveBeenCalled();
    expect(history.present.elements).toEqual([]);
  });

  it('keeps the board when the format choice is cancelled', async () => {
    const history = boardWithHistory();
    answers('newBoardDownload', null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.exportMarkasso).not.toHaveBeenCalled();
    expect(mocks.exportPNG).not.toHaveBeenCalled();
    expect(history.present.elements).toHaveLength(1);
  });

  it('downloads the drawing the browser keeps, not the cloud board on screen', async () => {
    mocks.status.mockReturnValue(cloudBoard);
    mocks.stored.mockReturnValue('{"elements":["mine"]}');
    const mine = [rect('mine')];
    mocks.loadSession.mockReturnValue({
      elements: mine,
      viewport: { offsetX: 0, offsetY: 0, zoom: 1 },
    });
    const history = boardWithHistory();
    answers('newBoardDownload', 'newBoardFormatSvg', 'newBoardStart');
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.exportSVG.mock.calls[0]![0].elements).toBe(mine);
  });

  it('clears a shared link from the address', async () => {
    address = 'https://markasso.it/#json=abc';
    const history = boardWithHistory();
    answers('newBoardDiscard');
    await startNewBoard(history);
    expect(address).toBe('https://markasso.it/');
  });

  it('leaves the live session before anything else', async () => {
    mocks.liveUrl.mockReturnValue('https://markasso.it/?live=room');
    mocks.leaveLive.mockImplementationOnce(() => {
      mocks.liveUrl.mockReturnValue(null);
      return true;
    });
    const history = boardWithHistory();
    answers('newBoardLeaveLive', 'newBoardDiscard');
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.leaveLive).toHaveBeenCalledTimes(1);
    expect(history.present.elements).toEqual([]);
  });

  it('never replaces the scene while the session is still on', async () => {
    mocks.liveUrl.mockReturnValue('https://markasso.it/?live=room');
    mocks.leaveLive.mockReturnValue(false);
    const history = boardWithHistory();
    mocks.dialog.mockResolvedValue('newBoardLeaveLive');
    expect(await startNewBoard(history)).toBe(false);
    expect(history.present.elements).toHaveLength(1);
    mocks.dialog.mockReset();
    mocks.leaveLive.mockReturnValue(true);
  });

  it('keeps asking until unsaved cloud edits are saved, then detaches', async () => {
    mocks.status.mockReturnValue({ ...cloudBoard, dirty: true });
    mocks.saveNow.mockResolvedValueOnce(false).mockImplementationOnce(() => {
      mocks.status.mockReturnValue(cloudBoard);
      return Promise.resolve(true);
    });
    const history = boardWithHistory();
    answers('newBoardSaveCloud', 'newBoardSaveCloud');
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.saveNow).toHaveBeenCalledTimes(2);
    expect(mocks.dialog.mock.calls[1]![0].message).not.toBe(
      mocks.dialog.mock.calls[0]![0].message,
    );
    expect(mocks.detach).toHaveBeenCalledTimes(1);
    expect(history.present.elements).toEqual([]);
  });

  it('asks before replacing the drawing the browser keeps behind a cloud board', async () => {
    mocks.status.mockReturnValue(cloudBoard);
    mocks.stored.mockReturnValue('{"elements":[]}');
    mocks.loadSession.mockReturnValue({
      elements: [rect('mine')],
      viewport: { offsetX: 0, offsetY: 0, zoom: 1 },
    });
    const history = boardWithHistory();
    answers(null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.detach).not.toHaveBeenCalled();
    answers('newBoardReplace');
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.detach).toHaveBeenCalledTimes(1);
  });

  it('saving a local drawing to the cloud does not ask about that same drawing again', async () => {
    mocks.status.mockReturnValue({ ...local, canCreate: true });
    // The browser keeps this same drawing, autosaved.
    mocks.stored.mockReturnValue('{"elements":["a"]}');
    mocks.saveNow.mockImplementationOnce(() => {
      // Now a saved cloud board; the browser still keeps the same drawing.
      mocks.status.mockReturnValue(cloudBoard);
      return Promise.resolve(true);
    });
    const history = boardWithHistory();
    answers('newBoardSaveCloud');
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.dialog).toHaveBeenCalledTimes(1);
    expect(mocks.detach).toHaveBeenCalledTimes(1);
  });

  it('waits for a cloud request in flight instead of asking', async () => {
    mocks.status.mockReturnValue({ ...cloudBoard, busy: true });
    const history = boardWithHistory();
    answers(null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.dialog.mock.calls[0]![0].message).toBe('newBoardBusy');
    expect(history.present.elements).toHaveLength(1);
  });

  it('asks again when the board changes while a dialog is open', async () => {
    const history = boardWithHistory();
    mocks.dialog.mockImplementationOnce(() => {
      // An image import lands while the question is open.
      history.dispatch({ type: 'CREATE_ELEMENT', element: rect('late') });
      return Promise.resolve('newBoardDownload');
    });
    answers('newBoardFormatMarkasso', 'newBoardStart', null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.dialog).toHaveBeenCalledTimes(4);
    expect(history.present.elements).toHaveLength(2);
  });

  it('asks again when another tab replaces the stored drawing', async () => {
    mocks.status.mockReturnValue(cloudBoard);
    mocks.stored.mockReturnValue('A');
    const history = boardWithHistory();
    mocks.dialog.mockImplementationOnce(() => {
      mocks.stored.mockReturnValue('B');
      return Promise.resolve('newBoardReplace');
    });
    answers(null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.dialog).toHaveBeenCalledTimes(2);
    expect(mocks.detach).not.toHaveBeenCalled();
  });

  it('offers download or discard for a board gone from the server', async () => {
    mocks.status.mockReturnValue({ ...cloudBoard, missing: true });
    const history = boardWithHistory();
    answers('newBoardDiscard');
    expect(await startNewBoard(history)).toBe(true);
    const keys = (
      mocks.dialog.mock.calls[0]![0] as unknown as {
        choices: { key: string }[];
      }
    ).choices.map((c) => c.key);
    expect(keys).toEqual(['newBoardDownload', 'newBoardDiscard']);
  });

  it('ignores a declined live invitation left in the address', async () => {
    address = 'https://markasso.it/?live=room';
    const history = boardWithHistory();
    answers('newBoardDiscard');
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.leaveLive).not.toHaveBeenCalled();
    expect(address).toBe('https://markasso.it/');
  });

  it('asks when another tab stores a drawing while the upload runs', async () => {
    mocks.status.mockReturnValue({ ...local, canCreate: true });
    mocks.stored.mockReturnValue('A');
    mocks.saveNow.mockImplementationOnce(() => {
      mocks.status.mockReturnValue(cloudBoard);
      mocks.stored.mockReturnValue('B');
      return Promise.resolve(true);
    });
    const history = boardWithHistory();
    answers('newBoardSaveCloud', null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.dialog.mock.calls[1]![0].message).toBe('newBoardLocalDrawing');
    expect(mocks.detach).not.toHaveBeenCalled();
  });

  it("protects another tab's drawing from an empty board", async () => {
    mocks.stored.mockReturnValue('theirs');
    const history = new History(createScene());
    answers(null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.dialog.mock.calls[0]![0].message).toBe('newBoardLocalDrawing');
    expect(mocks.flushSession).toHaveBeenCalledTimes(1);
  });

  it('asks again when the cloud board goes missing during a question', async () => {
    mocks.status.mockReturnValue(cloudBoard);
    mocks.stored.mockReturnValue('mine');
    const history = boardWithHistory();
    mocks.dialog.mockImplementationOnce(() => {
      mocks.status.mockReturnValue({ ...cloudBoard, missing: true });
      return Promise.resolve('newBoardReplace');
    });
    answers('newBoardReplace', null);
    expect(await startNewBoard(history)).toBe(false);
    expect(mocks.dialog.mock.calls[2]![0].message).toBe('newBoardCloudMissing');
    expect(mocks.detach).not.toHaveBeenCalled();
  });

  it('skips the download when there is nothing drawn', async () => {
    mocks.status.mockReturnValue({ ...cloudBoard, dirty: true });
    const history = new History(createScene());
    answers('newBoardDownload');
    expect(await startNewBoard(history)).toBe(true);
    expect(mocks.dialog).toHaveBeenCalledTimes(1);
    expect(mocks.exportPNG).not.toHaveBeenCalled();
  });
});
