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
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { recordAgentsDemo } from './demo-agents.mjs';
import { recordHandDemo } from './demo-hand.mjs';

const repo = new URL('..', import.meta.url).pathname;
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

const run = (cmd, args) =>
  execFileSync(cmd, args, { cwd: repo, stdio: 'inherit' });

console.log('Building the app and the MCP server...');
run('pnpm', ['build']);
run('pnpm', ['mcp:build']);

const temp = mkdtempSync(join(tmpdir(), 'markasso-demos-'));
const state = join(temp, 'state');
const port = await freePort();
const base = `http://localhost:${port}`;
let room = null;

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
  console.log('Done. Review the files before committing them.');
} finally {
  if (room) stopTree(room);
  rmSync(temp, { recursive: true, force: true });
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
      if ((await fetch(`${base}/`)).status < 500) return;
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
function stopTree(root) {
  const pids = [String(root.pid)];
  for (let i = 0; i < pids.length; i++) {
    try {
      const children = execFileSync('pgrep', ['-P', pids[i]]).toString().trim();
      if (children) pids.push(...children.split('\n'));
    } catch {
      // pgrep exits 1 when there are none.
    }
  }
  for (const pid of pids) {
    try {
      process.kill(Number(pid), 'SIGTERM');
    } catch {
      // Already gone.
    }
  }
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

function encodeAgents(raw) {
  // The first moments are the board loading: trimmed.
  const start = 0.8;
  const media = join(repo, 'docs/media/markasso-agents-demo');
  const page = join(repo, 'public/agents/markasso-agents-demo');
  mp4(raw, start, 30, `${media}.mp4`);
  gif(raw, start, 48, `${media}.gif`);
  copyFileSync(`${media}.mp4`, `${page}.mp4`);
  // Poster: the finished board with the reply, before the end card.
  const poster = Math.max(0, duration(`${media}.mp4`) - 5);
  ffmpeg([
    '-ss',
    String(poster),
    '-i',
    `${media}.mp4`,
    '-frames:v',
    '1',
    '-q:v',
    '3',
    `${page}.jpg`,
  ]);
  console.log(`agents demo: ${duration(`${media}.mp4`).toFixed(1)} s`);
}

function encodeHand(raw) {
  const start = 0.6;
  const media = join(repo, 'docs/media/markasso-demo');
  mp4(raw, start, 24, `${media}.mp4`);
  gif(raw, start, 64, `${media}.gif`);
  console.log(`hand demo: ${duration(`${media}.mp4`).toFixed(1)} s`);
}
