import { createViewport, type Viewport } from '../core/viewport';
import type { Element } from '../elements/element';
import type { History } from '../engine/history';
import { t } from '../i18n';
import { exportMarkasso } from '../io/markasso';
import { getLiveSessionUrl } from '../io/realtime';
import { flushSession, loadSession, readStoredSession } from '../io/session';
import { exportPNG, exportSVG } from '../rendering/export';
import { imagesReady } from '../rendering/image_cache';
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
 * - `replaceLocalDrawing`: the browser keeps a drawing that is not the one
 *   on the canvas (behind a cloud board link, or saved by another tab while
 *   this one shows an empty board), which a new board replaces.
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
  } else if (s.savedLocalDrawing) {
    questions.push('replaceLocalDrawing');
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
  missing: boolean;
}

function fingerprint(history: History): Fingerprint {
  const cloud = cloudBoardStatus(history);
  return {
    elements: history.present.elements,
    stored: readStoredSession(),
    cloudId: cloud.id,
    dirty: cloud.dirty,
    missing: cloud.missing,
  };
}

function sameFingerprint(a: Fingerprint, b: Fingerprint): boolean {
  return (
    a.elements === b.elements &&
    a.stored === b.stored &&
    a.cloudId === b.cloudId &&
    a.dirty === b.dirty &&
    a.missing === b.missing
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
  // Nothing drawn, nothing to keep: no file would be downloaded.
  if (copy.elements.length === 0) return true;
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
  // A drawing restored from storage may not have drawn its images yet: the
  // PNG is painted at once, so it waits for them instead of a placeholder.
  if (format === 'newBoardFormatPng') {
    await imagesReady(imageSources(copy.elements));
    exportPNG(scene);
  } else if (format === 'newBoardFormatSvg') exportSVG(scene);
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

/** The images an export draws: image elements and embedded icons. */
function imageSources(elements: ReadonlyArray<Element>): string[] {
  const sources: string[] = [];
  for (const el of elements) {
    if (el.type === 'image') sources.push(el.src);
    else if (el.type === 'stencil' && el.source.kind === 'embedded')
      sources.push(el.source.src);
  }
  return sources;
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
    // This tab's own pending autosave first: a drawing stored after it is
    // another tab's, not this canvas.
    if (!cloudBoardStatus(history).onRoute) flushSession();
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
        // What was stored when the questions were asked: another tab may
        // write a different drawing while the upload runs.
        const go = await ask(question, history, () => {
          uploaded = before.stored;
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
