/**
 * Live room smoke test, run by the verify skill when a change touches the
 * live path (src/worker.ts, src/worker/, src/io/realtime.ts, src/io/live_*,
 * mcp/src/live.ts).
 *
 * It runs the room from source: plain `wrangler dev` after `pnpm build`
 * follows the redirect in .wrangler/deploy/config.json and serves the last
 * built bundle (dist/markasso), so a source change would go untested. Peers
 * send a same-origin Origin header, so they take the browsers' path (no
 * licence gate), and speak first, as the app does.
 *
 * Checks: peers are admitted on their first message and a silent socket is
 * not; the room advertises the heartbeat and answers a ping to the asking
 * peer only; an edit reaches the other peer; and that edit survives a crash
 * of the room (every process killed at once, well within the old 800 ms save
 * delay) and a restart over the same storage.
 *
 * Usage: pnpm live:smoke   (exit code 0 when every check passed)
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const port = await freePort();
const base = `http://localhost:${port}`;
const room = `smoke${Date.now()}`;
const state = mkdtempSync(join(tmpdir(), 'markasso-live-smoke-'));
const results = [];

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

function check(ok, label) {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
}

/** The room from source, over `state`, in its own process group. */
function startRoom() {
  return spawn(
    'pnpm',
    [
      'exec',
      'wrangler',
      'dev',
      '--config',
      'wrangler.jsonc',
      '--assets',
      'public',
      '--persist-to',
      state,
      '--port',
      String(port),
    ],
    { cwd: repo, stdio: 'ignore', detached: true },
  );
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
 * Every process started for the room. workerd does not stay in the group of
 * the spawned process, so the tree is walked down from it.
 */
function processTree(root) {
  const pids = [String(root.pid)];
  for (let i = 0; i < pids.length; i++) {
    let children = '';
    try {
      children = execFileSync('pgrep', ['-P', pids[i]]).toString().trim();
    } catch {
      // pgrep exits 1 when there are none.
    }
    if (children) pids.push(...children.split('\n'));
  }
  return pids;
}

/** Kills the room at once, like a crash: no shutdown, no pending save. */
function crash(root) {
  for (const pid of processTree(root)) {
    try {
      process.kill(Number(pid), 'SIGKILL');
    } catch {
      // Already gone.
    }
  }
}

async function waitDown() {
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${base}/`);
    } catch {
      return;
    }
    await sleep(100);
  }
  throw new Error('the crashed room still answers');
}

/** A peer of the room; it speaks first unless `silent`. */
function peer(name, { silent = false } = {}) {
  const ws = new WebSocket(
    `ws://localhost:${port}/session/ws?room=${room}&clientId=${name}-smoke-client`,
    { headers: { Origin: base } },
  );
  const inbox = [];
  const waiters = [];
  ws.addEventListener('open', () => {
    if (!silent)
      ws.send(JSON.stringify({ type: 'presence', name, color: '#fff' }));
  });
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    inbox.push(message);
    for (const waiter of [...waiters])
      if (waiter.test(message)) {
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(message);
      }
  });
  return {
    inbox,
    send: (message) => ws.send(JSON.stringify(message)),
    close: () => ws.close(),
    /** The first message matching `test`, or null after `ms`. */
    next: (test, ms = 10_000) =>
      new Promise((resolve) => {
        const found = inbox.find(test);
        if (found) return resolve(found);
        const waiter = { test, resolve };
        waiters.push(waiter);
        setTimeout(() => {
          const index = waiters.indexOf(waiter);
          if (index >= 0) waiters.splice(index, 1);
          resolve(null);
        }, ms);
      }),
  };
}

const rectangle = {
  id: 'smoke-edit',
  type: 'rectangle',
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  strokeColor: '#000',
  fillColor: 'transparent',
  strokeWidth: 1,
  opacity: 1,
  roughness: 0,
};

let roomProcess = startRoom();
try {
  await waitUp();
  const alice = peer('alice');
  const bob = peer('bob');
  const silent = peer('silent', { silent: true });
  const aliceInit = await alice.next((m) => m.type === 'init');
  const bobInit = await bob.next((m) => m.type === 'init');
  check(
    Boolean(aliceInit && bobInit),
    'peers are admitted on their first message',
  );
  check(
    (await silent.next((m) => m.type === 'init', 1500)) === null,
    'a socket that sends nothing is not admitted',
  );
  silent.close();
  check(aliceInit?.heartbeat === true, 'the room advertises the heartbeat');

  alice.send({ type: 'ping' });
  const pong = await alice.next((m) => m.type === 'pong', 3000);
  await sleep(300);
  check(
    Boolean(pong) && !bob.inbox.some((m) => m.type === 'pong'),
    'a ping is answered, to the asking peer only',
  );

  const sentAt = Date.now();
  alice.send({
    type: 'command',
    command: { type: 'CREATE_ELEMENT', element: rectangle },
  });
  const applied = await bob.next((m) => m.type === 'apply');
  check(Boolean(applied), 'an edit reaches the other peer');

  crash(roomProcess);
  const crashedAfter = Date.now() - sentAt;
  check(
    crashedAfter < 800,
    `the room crashed ${crashedAfter} ms after the edit`,
  );
  await waitDown();
  roomProcess = startRoom();
  await waitUp();
  const carol = peer('carol');
  const carolInit = await carol.next((m) => m.type === 'init');
  check(
    JSON.stringify(carolInit?.commands ?? []).includes('"smoke-edit"'),
    'the edit survived the crash and the restart',
  );
  carol.close();
  alice.close();
  bob.close();
} catch (error) {
  check(
    false,
    `unexpected error: ${error instanceof Error ? error.message : error}`,
  );
} finally {
  crash(roomProcess);
  rmSync(state, { recursive: true, force: true });
}

const failed = results.filter((ok) => !ok).length;
console.log(
  failed === 0 ? 'live smoke: all passed' : `live smoke: ${failed} failed`,
);
process.exit(failed === 0 ? 0 : 1);
