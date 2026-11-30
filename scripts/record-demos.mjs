/**
 * Re-records the README demos after a UI change, end to end:
 *
 * 1. builds the app and the MCP server;
 * 2. starts the built app with `wrangler dev` on a free port, over a
 *    throwaway state directory, with live agents allowed without a licence
 *    and a demo licence seeded in the local KV cache (so the chat panel can
 *    send requests without reaching Polar);
 * 3. records scripts/demo-agents.mjs and scripts/demo-hand.mjs;
 * 4. encodes them with ffmpeg into the files the README and the /agents page
 *    use, then stops the room and removes the temporary files.
 *
 * Nothing leaves the machine: the room, its KV and the licence are local.
 * Requires ffmpeg on the PATH.
 *
 * Usage: pnpm demo:record            (both demos)
 *        pnpm demo:record agents     (or: hand)
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { recordAgentsDemo } from './demo-agents.mjs';
import { recordHandDemo } from './demo-hand.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const which = process.argv[2] ?? 'all';
if (!['all', 'agents', 'hand'].includes(which)) {
  console.error('Usage: pnpm demo:record [agents|hand]');
  process.exit(2);
}
// Any key matching the worker's format; it is only ever valid in this room.
const LICENSE_KEY = 'demo-local-licence-0001';

try {
  execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
} catch {
  console.error(
    'ffmpeg is required to encode the demos (brew install ffmpeg).',
  );
  process.exit(1);
}
if (!existsSync(chromium.executablePath())) {
  console.error(
    "Playwright's Chromium is missing: run pnpm exec playwright install chromium.",
  );
  process.exit(1);
}

const run = (cmd, args) =>
  execFileSync(cmd, args, { cwd: repo, stdio: 'inherit' });

console.log('Building the app and the MCP server...');
run('pnpm', ['build']);
run('pnpm', ['mcp:build']);

const temp = mkdtempSync(join(tmpdir(), 'markasso-demos-'));
const state = join(temp, 'state');
// Encoded files land here first and replace the tracked ones only once every
// requested output exists, so a failure never leaves a mix of old and new.
const staging = join(temp, 'out');
/** Published paths encoded in this run, replaced together by publish(). */
const outputs = [];
const port = await freePort();
const base = `http://localhost:${port}`;
let room = null;
let roomStopped = null;
let forceExit = null;
let cleaned = null;

/** Stops the room once and waits for it to exit. */
function stopRoom() {
  roomStopped ??= room ? stopTree(room) : Promise.resolve();
  return roomStopped;
}

/** Stops the room, then removes the temporary files (once). */
function cleanUp() {
  cleaned ??= stopRoom().then(() =>
    rmSync(temp, { recursive: true, force: true }),
  );
  return cleaned;
}

/*
 * On Ctrl+C the browser gets the signal too and the recorder unwinds on its
 * own, writing its video as it closes: the cleanup in the finally below runs
 * after that. The timer covers a recorder that never returns; it must stay
 * referenced, or Node exits on a hung recorder without running the finally.
 */
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    console.error(`\n${signal}: stopping the room and cleaning up...`);
    process.exitCode = 130;
    void stopRoom();
    forceExit = setTimeout(() => {
      cleanUp().finally(() => process.exit(130));
    }, 15_000);
  });
}

try {
  seedLicense();
  room = spawn(
    'pnpm',
    [
      'exec',
      'wrangler',
      'dev',
      '--persist-to',
      state,
      '--port',
      String(port),
      '--var',
      'LIVE_AGENT_REQUIRES_LICENSE:false',
    ],
    { cwd: repo, stdio: 'ignore', detached: true },
  );
  await waitUp();
  console.log(`Room up on ${base}`);

  if (which !== 'hand') {
    const raw = await recordAgentsDemo({
      base,
      outDir: join(temp, 'agents'),
      licenseKey: LICENSE_KEY,
    });
    encodeAgents(raw);
  }
  if (which !== 'agents') {
    const raw = await recordHandDemo({ base, outDir: join(temp, 'hand') });
    encodeHand(raw);
  }
  publish();
  console.log('Done. Review the files before committing them.');
} catch (error) {
  // An interrupted run fails wherever it was; the tracked files are untouched.
  if (process.exitCode !== 130) throw error;
  console.error('Interrupted: nothing was replaced.');
} finally {
  await cleanUp();
  clearTimeout(forceExit);
}

/** A port nothing listens on right now. */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, () => {
      const { port: free } = server.address();
      server.close(() => resolve(free));
    });
  });
}

async function waitUp() {
  for (let i = 0; i < 240; i++) {
    try {
      const response = await fetch(`${base}/`);
      // The title proves it is our worker, not something else on the port.
      if (response.ok && (await response.text()).includes('<title>Markasso'))
        return;
    } catch {
      // Not listening yet.
    }
    await sleep(250);
  }
  throw new Error('the room did not start within 60 s');
}

/**
 * Writes a valid answer for LICENSE_KEY into the local KV, in the cache
 * format of src/worker/license.ts (licenseKeyValid), so the room accepts the
 * key without asking Polar. The namespace and scope come from the built
 * worker config, the one `wrangler dev` runs.
 */
function seedLicense() {
  const config = JSON.parse(
    readFileSync(join(repo, 'dist/markasso/wrangler.json'), 'utf8'),
  );
  const kv = config.kv_namespaces.find((n) => n.binding === 'SHARE_LINKS');
  const scope = `${config.vars.POLAR_ORGANIZATION_ID}:${config.vars.POLAR_BENEFIT_ID}`;
  const hash = createHash('sha256').update(LICENSE_KEY).digest('hex');
  execFileSync(
    'pnpm',
    [
      'exec',
      'wrangler',
      'kv',
      'key',
      'put',
      '--local',
      '--persist-to',
      state,
      `--namespace-id=${kv.id}`,
      `license:${hash}`,
      JSON.stringify({ valid: true, checkedAt: Date.now(), scope }),
    ],
    { cwd: repo, stdio: 'ignore' },
  );
}

/**
 * Stops the room and everything it started: workerd does not stay in the
 * process group of the spawned process, so the tree is walked down.
 */
async function stopTree(root) {
  const pids = [String(root.pid)];
  for (let i = 0; i < pids.length; i++) {
    try {
      const children = execFileSync('pgrep', ['-P', pids[i]]).toString().trim();
      if (children) pids.push(...children.split('\n'));
    } catch {
      // pgrep exits 1 when there are none.
    }
  }
  const alive = (pid) => {
    try {
      process.kill(Number(pid), 0);
      return true;
    } catch {
      return false;
    }
  };
  for (const pid of pids) {
    try {
      process.kill(Number(pid), 'SIGTERM');
    } catch {
      // Already gone.
    }
  }
  for (let i = 0; i < 50 && pids.some(alive); i++) await sleep(100);
  for (const pid of pids.filter(alive)) process.kill(Number(pid), 'SIGKILL');
}

function ffmpeg(args) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
}

function duration(file) {
  return Number(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      file,
    ]).toString(),
  );
}

/**
 * README GIF: 900 px wide, 10 fps. The denoise and the dropping of
 * near-identical frames keep it near 1-2 MB: Playwright's WebM is noisy
 * enough that every frame would otherwise differ. `max=8` keeps at least one
 * frame per 0.8 s, so still stretches (the end card) keep their duration.
 */
function gif(raw, start, colors, out) {
  ffmpeg([
    '-ss',
    String(start),
    '-i',
    raw,
    '-vf',
    `fps=10,scale=900:-1:flags=lanczos,hqdn3d=4:4:8:8,mpdecimate=hi=512:lo=256:frac=0.5:max=8,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
    '-fps_mode',
    'vfr',
    out,
  ]);
}

function mp4(raw, start, fps, out) {
  ffmpeg([
    '-ss',
    String(start),
    '-i',
    raw,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '26',
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(fps),
    '-movflags',
    '+faststart',
    '-an',
    out,
  ]);
}

/** Published path (relative to the repo) to its staged file. */
function staged(path) {
  const file = join(staging, path);
  mkdirSync(dirname(file), { recursive: true });
  return file;
}

function encodeAgents(raw) {
  // The first moments are the board loading: trimmed.
  const start = 0.8;
  const paths = {
    mp4: 'docs/media/markasso-agents-demo.mp4',
    gif: 'docs/media/markasso-agents-demo.gif',
    pageMp4: 'public/agents/markasso-agents-demo.mp4',
    poster: 'public/agents/markasso-agents-demo.jpg',
  };
  const mp4File = staged(paths.mp4);
  mp4(raw, start, 30, mp4File);
  gif(raw, start, 48, staged(paths.gif));
  copyFileSync(mp4File, staged(paths.pageMp4));
  // Poster: the finished board with the reply, before the end card.
  const poster = Math.max(0, duration(mp4File) - 5);
  ffmpeg([
    '-ss',
    String(poster),
    '-i',
    mp4File,
    '-frames:v',
    '1',
    '-q:v',
    '3',
    staged(paths.poster),
  ]);
  outputs.push(...Object.values(paths));
  console.log(`agents demo: ${duration(mp4File).toFixed(1)} s`);
}

function encodeHand(raw) {
  const start = 0.6;
  const paths = {
    mp4: 'docs/media/markasso-demo.mp4',
    gif: 'docs/media/markasso-demo.gif',
  };
  mp4(raw, start, 24, staged(paths.mp4));
  gif(raw, start, 64, staged(paths.gif));
  outputs.push(...Object.values(paths));
  console.log(`hand demo: ${duration(staged(paths.mp4)).toFixed(1)} s`);
}

/** Replaces the tracked files once every staged output exists. */
function publish() {
  const missing = outputs.filter((path) => !existsSync(join(staging, path)));
  if (missing.length > 0)
    throw new Error(`not encoded, nothing replaced: ${missing.join(', ')}`);
  for (const path of outputs)
    copyFileSync(join(staging, path), join(repo, path));
}
