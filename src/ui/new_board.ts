import { createViewport, type Viewport } from '../core/viewport';
import type { Element } from '../elements/element';
import type { History } from '../engine/history';
import { t } from '../i18n';
import { exportMarkasso } from '../io/markasso';
import { getLiveSessionUrl } from '../io/realtime';
import { flushSession, loadSession, readStoredSession } from '../io/session';
import { exportPNG, exportSVG } from '../rendering/export';
import {
  type CloudBoardStatus,
  cloudBoardStatus,
  cloudDetachToLocal,
  cloudSaveNow,
} from './cloud_boards';
import { dialog } from './dialog';
import { leaveLiveFromUi } from './live_leave';

/**
 * What a new board would leave behind, and therefore what to ask first:
 *
 * - `leaveLive`: a live session is on; replacing the scene would clear the
 *   board for everyone, so the session is left first.
 * - `replaceLocalDrawing`: on a cloud board link the browser still keeps a
 *   drawing of its own, which a new board (on the root URL) replaces.
 * - `cloudChanges`: the cloud board has edits not on the server yet, or is
 *   gone from the server (the canvas is its last copy).
 * - `keepLocalBoard`: the local drawing on the canvas only lives in this
 *   browser and would be replaced.
 *
 * `cloudChanges` comes after `replaceLocalDrawing` so that Discard is the
 * last answer: the new board starts right after it, with no await in
 * between, before a debounced write could send the discarded edits.
 */
export type NewBoardQuestion =
  | 'leaveLive'
  | 'replaceLocalDrawing'
  | 'cloudChanges'
  | 'keepLocalBoard';

export interface NewBoardSituation {
  live: boolean;
  cloud: CloudBoardStatus;
  /** Elements on the canvas. */
  elements: number;
  /** The browser keeps a saved drawing of its own not yet accounted for. */
  savedLocalDrawing: boolean;
}

/** The questions to ask, in order; none means start at once. */
export function newBoardQuestions(s: NewBoardSituation): NewBoardQuestion[] {
  const questions: NewBoardQuestion[] = [];
  if (s.live) questions.push('leaveLive');
  if (s.cloud.onRoute) {
    if (s.savedLocalDrawing) questions.push('replaceLocalDrawing');
    if ((s.cloud.editable && s.cloud.dirty) || s.cloud.missing)
      questions.push('cloudChanges');
  } else if (s.elements > 0) {
    questions.push('keepLocalBoard');
  }
  return questions;
}

/**
 * What the answers were given for: the canvas, the drawing stored in this
 * browser, the cloud board and its pending edits. If any of it changes while
 * a dialog is open (an image import landing, another tab saving, a write
 * finishing), the answers no longer cover it and the questions start over.
 */
interface Fingerprint {
  elements: ReadonlyArray<Element>;
  stored: string | null;
  cloudId: string | null;
  dirty: boolean;
}

function fingerprint(history: History): Fingerprint {
  const cloud = cloudBoardStatus(history);
  return {
    elements: history.present.elements,
    stored: readStoredSession(),
    cloudId: cloud.id,
    dirty: cloud.dirty,
  };
}

function sameFingerprint(a: Fingerprint, b: Fingerprint): boolean {
  return (
    a.elements === b.elements &&
    a.stored === b.stored &&
    a.cloudId === b.cloudId &&
    a.dirty === b.dirty
  );
}

/** A copy to download before the board is replaced. */
interface Copy {
  elements: ReadonlyArray<Element>;
  viewport: Viewport;
}

/**
 * Asks for a format and downloads `copy` in it, then asks to go on; false
 * when either is cancelled. Only .markasso can be opened again, so it comes
 * first; PNG and SVG keep the canvas background, the export menu's default,
 * so a third dialog is not needed.
 */
async function downloadThenConfirm(
  history: History,
  copy: Copy,
): Promise<boolean> {
  const format = await dialog({
    title: t('newBoardFormatTitle'),
    message: t('newBoardFormatMessage'),
    choices: [
      { key: 'newBoardFormatMarkasso', hint: 'newBoardFormatMarkassoHint' },
      { key: 'newBoardFormatPng', hint: 'newBoardFormatPngHint' },
      { key: 'newBoardFormatSvg', hint: 'newBoardFormatSvgHint' },
    ],
  });
  if (format === null) return false;
  const scene = { ...history.present, ...copy };
  if (format === 'newBoardFormatPng') exportPNG(scene);
  else if (format === 'newBoardFormatSvg') exportSVG(scene);
  else exportMarkasso(copy);
  // The browser only starts the download: starting blank stays a choice.
  return (
    (await dialog({
      title: t('newBoardTitle'),
      message: t('newBoardDownloaded'),
      choices: [{ key: 'newBoardStart', primary: true }],
    })) === 'newBoardStart'
  );
}

/** What is on the canvas now. */
function canvasCopy(history: History): Copy {
  return {
    elements: history.present.elements,
    viewport: history.present.viewport,
  };
}

/** Asks one question; true to go on, false to stop. */
async function ask(
  question: NewBoardQuestion,
  history: History,
  onUploaded: () => void,
): Promise<boolean> {
  switch (question) {
    case 'leaveLive': {
      const leave =
        (await dialog({
          title: t('newBoardTitle'),
          message: t('newBoardLiveMessage'),
          choices: [{ key: 'newBoardLeaveLive', primary: true }],
        })) === 'newBoardLeaveLive';
      // Left at once, not at the end: saving to the cloud refuses to start
      // during a session, and the board stays here as a local copy.
      if (leave) leaveLiveFromUi();
      return leave;
    }
    case 'replaceLocalDrawing': {
      const choice = await dialog({
        title: t('newBoardTitle'),
        message: t('newBoardLocalDrawing'),
        choices: [
          { key: 'newBoardDownload', primary: true },
          { key: 'newBoardReplace', danger: true },
        ],
      });
      if (choice === 'newBoardDownload') {
        const saved = loadSession();
        if (!saved) return true;
        return downloadThenConfirm(history, {
          elements: saved.elements,
          viewport: saved.viewport,
        });
      }
      return choice === 'newBoardReplace';
    }
    case 'cloudChanges': {
      // A board gone from the server has nowhere to save to.
      const missing = cloudBoardStatus(history).missing;
      let message = t(
        missing ? 'newBoardCloudMissing' : 'newBoardUnsavedCloud',
      );
      for (;;) {
        const choice = await dialog({
          title: t('newBoardTitle'),
          message,
          choices: [
            ...(missing ? [] : [{ key: 'newBoardSaveCloud', primary: true }]),
            { key: 'newBoardDownload', primary: missing },
            { key: 'newBoardDiscard', danger: true },
          ],
        });
        if (choice === 'newBoardSaveCloud') {
          if (await cloudSaveNow(history)) return true;
          message = t('newBoardStillUnsaved');
          continue;
        }
        if (choice === 'newBoardDownload')
          return downloadThenConfirm(history, canvasCopy(history));
        return choice === 'newBoardDiscard';
      }
    }
    case 'keepLocalBoard': {
      const canCreate = cloudBoardStatus(history).canCreate;
      const choice = await dialog({
        title: t('newBoardTitle'),
        message: t(canCreate ? 'newBoardLocalCloud' : 'newBoardLocalOnly'),
        choices: [
          ...(canCreate ? [{ key: 'newBoardSaveCloud', primary: true }] : []),
          { key: 'newBoardDownload', primary: !canCreate },
          { key: 'newBoardDiscard', danger: true },
        ],
      });
      if (choice === 'newBoardSaveCloud') {
        if (!(await cloudSaveNow(history))) return false;
        onUploaded();
        return true;
      }
      if (choice === 'newBoardDownload')
        return downloadThenConfirm(history, canvasCopy(history));
      return choice === 'newBoardDiscard';
    }
  }
}

let running = false;

/**
 * Starts a new, empty local board: asks what to keep first (see
 * newBoardQuestions), then unlinks any cloud board, returns to the root URL
 * and replaces the scene with a fresh one at 100%, with its own undo
 * history. Clear canvas stays the undoable edit; this is a new document.
 *
 * The answers are bound to a fingerprint of what they cover: if it changed
 * by the last answer, the questions start over (three rounds at most). The
 * scene is then replaced synchronously, with no await after the check.
 * Resolves true when the new board was started.
 */
export async function startNewBoard(history: History): Promise<boolean> {
  if (running) return false;
  running = true;
  try {
    // A cloud create, open or write in flight would land on the new board.
    if (cloudBoardStatus(history).busy) {
      await dialog({ title: t('newBoardTitle'), message: t('newBoardBusy') });
      return false;
    }
    /** The stored drawing just saved to the cloud: nothing to ask for it. */
    let uploaded: string | null = null;
    for (let round = 0; round < 3; round++) {
      const before = fingerprint(history);
      const questions = newBoardQuestions({
        // The active session only: a declined ?live= invitation is no room.
        live: getLiveSessionUrl() !== null,
        cloud: cloudBoardStatus(history),
        elements: history.present.elements.length,
        savedLocalDrawing: before.stored !== null && before.stored !== uploaded,
      });
      for (const question of questions) {
        const go = await ask(question, history, () => {
          uploaded = readStoredSession();
        });
        if (!go) return false;
      }
      // Something changed while a dialog was open: ask again, afresh. A
      // save that just ran changes the fingerprint too; the next round then
      // finds nothing left to ask.
      if (
        questions.length > 0 &&
        !sameFingerprint(before, fingerprint(history))
      )
        continue;
      // Never replace a scene peers share, nor one a late answer would land on.
      if (getLiveSessionUrl() !== null || cloudBoardStatus(history).busy)
        return false;
      if (cloudBoardStatus(history).onRoute) cloudDetachToLocal(history);
      // The root URL, without a declined live invitation or a shared hash.
      window.history.replaceState(null, '', '/');
      history.replaceScene([], createViewport());
      if (history.present.appState.activeTool !== 'select')
        history.dispatch({ type: 'SET_TOOL', tool: 'select' });
      // The empty board replaces the saved drawing now, not after a debounce.
      flushSession();
      return true;
    }
    await dialog({ title: t('newBoardTitle'), message: t('newBoardChanged') });
    return false;
  } finally {
    running = false;
  }
}
