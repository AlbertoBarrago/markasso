/**
 * The README agent demo: a teammate (Alex, a real Chromium tab recorded by
 * Playwright) and Claude (the real Markasso MCP server from mcp/dist, driven
 * over stdio) on a live board. Claude draws a checkout architecture; Alex asks
 * in the chat panel for a Redis cache; Claude adds it and replies. Run through
 * scripts/record-demos.mjs, which provides the local room.
 */
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

// The MCP SDK is a dependency of the mcp/ package only.
const mcpRequire = createRequire(
  new URL('../mcp/package.json', import.meta.url),
);
const sdk = (path) =>
  import(
    pathToFileURL(mcpRequire.resolve(`@modelcontextprotocol/sdk/${path}`)).href
  );
const { Client } = await sdk('client/index.js');
const { StdioClientTransport } = await sdk('client/stdio.js');

/**
 * The agent's environment: the demo room as its instance, and never a real
 * licence from the caller's shell, which would otherwise be sent to the demo
 * room and checked with Polar.
 */
function demoEnv(base) {
  const { MARKASSO_LICENSE: _ignored, ...env } = process.env;
  return { ...env, MARKASSO_URL: base };
}

const W = 1440;
const H = 900;
const NODE = (key, label, icon, extra = {}) => ({
  key,
  label,
  kind: 'icon',
  icon,
  ...extra,
});

/**
 * Records the demo and returns the path of the raw WebM.
 *
 * @param {{ base: string, outDir: string, licenseKey: string, log?: (line: string) => void }} options
 *   base: origin of the local room; licenseKey: a key the room accepts, so
 *   the chat can send requests.
 */
export async function recordAgentsDemo({
  base,
  outDir,
  licenseKey,
  log = console.log,
}) {
  const link = `${base}/?live=demo${Date.now()}`;
  // Signals are handled by record-demos.mjs, which cleans up after the
  // recorder unwinds; Playwright's own handler would exit the process first.
  const browser = await chromium.launch({
    handleSIGINT: false,
    handleSIGTERM: false,
  });
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    colorScheme: 'dark',
    locale: 'en-US',
    recordVideo: { dir: outDir, size: { width: W, height: H } },
  });
  await context.addInitScript((key) => {
    localStorage.setItem('markasso-live-name', 'Alex');
    localStorage.setItem('markasso-cloud-license', key);
    localStorage.setItem('markasso-mac-banner-dismissed', '1');
  }, licenseKey);
  const page = await context.newPage();
  const agent = new Client({ name: 'markasso-demo', version: '1.0.0' });
  let listening = Promise.resolve();
  try {
    await page.goto(link);
    await page.waitForSelector('#main');
    await page.evaluate(() => document.querySelector('.wl-cta')?.click());
    await sleep(600);

    await agent.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [
          fileURLToPath(
            new URL('../mcp/dist/markasso-mcp.js', import.meta.url),
          ),
        ],
        env: demoEnv(base),
      }),
    );
    const call = async (name, args = {}) => {
      const result = await agent.callTool({ name, arguments: args });
      const text = result.content.map((c) => c.text).join('\n');
      if (result.isError) throw new Error(`${name}: ${text}`);
      return text;
    };

    /** Caption card above the toolbar, faded in and out. */
    const caption = (title, sub) =>
      page.evaluate(
        ([title, sub]) => {
          let el = document.getElementById('demo-caption');
          if (!el) {
            el = document.createElement('div');
            el.id = 'demo-caption';
            el.style.cssText =
              'position:fixed;bottom:118px;left:50%;transform:translateX(-50%);z-index:99999;padding:14px 26px;border-radius:12px;background:rgba(24,24,27,.94);border:1px solid rgba(255,255,255,.14);color:#fafafa;font:600 26px/1.25 -apple-system,BlinkMacSystemFont,"Inter",sans-serif;pointer-events:none;transition:opacity .35s;box-shadow:0 8px 30px rgba(0,0,0,.4)';
            document.body.appendChild(el);
          }
          el.style.opacity = '0';
          setTimeout(() => {
            el.innerHTML = `${title}<div style="font-weight:500;font-size:17px;color:#a1a1aa;margin-top:4px">${sub}</div>`;
            el.style.opacity = title ? '1' : '0';
          }, 200);
        },
        [title, sub],
      );

    /**
     * Fits the board and goes back to 100% around the center. With the chat
     * open, zooms out around the left edge so the board clears the panel.
     * Waits first: the agent's edits reach the tab a moment after the tool
     * call returns.
     */
    let sideWheel = 0;
    const frame = async () => {
      await sleep(450);
      await page.mouse.move(720, 600);
      await page.evaluate(() => document.activeElement?.blur());
      await page.keyboard.press('f');
      await page.keyboard.press('Shift+Digit0');
      await sleep(150);
      if (!sideWheel) return;
      await page.keyboard.down('Control');
      await page.mouse.move(24, 470);
      await page.mouse.wheel(0, sideWheel);
      await page.keyboard.up('Control');
    };
    const layout = async () => {
      await call('diagram_layout', { direction: 'LR' });
      await frame();
    };

    await caption(
      'Claude joins a live Markasso board',
      'through the Markasso MCP, and draws the architecture',
    );
    await sleep(1800);
    await call('live_join', { link, name: 'Claude' });
    await sleep(700);

    await call('diagram_add_nodes', {
      nodes: [
        { key: 'title', label: 'Checkout service', kind: 'text', fontSize: 40 },
        NODE('customers', 'Customers', 'users'),
        NODE('web', 'Web app', 'browser'),
        NODE('lb', 'Load balancer', 'loadBalancer'),
      ],
    });
    await call('diagram_connect', {
      edges: [
        { from: 'customers', to: 'web' },
        { from: 'web', to: 'lb', label: 'HTTPS' },
      ],
    });
    await layout();
    await sleep(900);
    await call('diagram_add_nodes', {
      nodes: [
        NODE('api', 'Checkout API', 'api'),
        NODE('payments', 'Payments service', 'server'),
        NODE('orders', 'Orders service', 'server'),
      ],
    });
    await call('diagram_connect', {
      edges: [
        { from: 'lb', to: 'api' },
        { from: 'api', to: 'payments' },
        { from: 'api', to: 'orders' },
      ],
    });
    await layout();
    await sleep(900);
    await call('diagram_add_nodes', {
      nodes: [
        NODE('db', 'Orders DB', 'database'),
        NODE('queue', 'Events queue', 'queue'),
        NODE('email', 'Email worker', 'function'),
      ],
    });
    await call('diagram_connect', {
      edges: [
        { from: 'orders', to: 'db' },
        { from: 'orders', to: 'queue', label: 'order.placed', dashed: true },
        { from: 'queue', to: 'email', dashed: true },
      ],
    });
    await layout();
    await sleep(2200);

    await caption('A teammate asks the agent', 'from the chat panel');
    await sleep(1200);
    await page.click('.tb-agent-chat');
    await sleep(500);
    sideWheel = 60;
    await frame();
    await page
      .locator('#agent-chat-panel .ac-input')
      .pressSequentially(
        'Add a Redis cache between the Checkout API and the Orders service',
        { delay: 28 },
      );
    await sleep(500);
    await page.click('#agent-chat-panel .ac-send');

    const waited = await call('live_wait_request', { timeoutSeconds: 20 });
    const id = waited.match(/id ([A-Za-z0-9_-]+), from/)?.[1];
    if (!id) throw new Error(`no request reached the agent: ${waited}`);
    await sleep(1200);
    await caption('The agent edits the board live', 'and replies in the chat');
    sideWheel = 90;
    await call('diagram_add_nodes', {
      nodes: [NODE('redis', 'Redis cache', 'cache', { color: 'red' })],
    });
    await call('diagram_disconnect', {
      edges: [{ from: 'api', to: 'orders' }],
    });
    await call('diagram_connect', {
      edges: [
        { from: 'api', to: 'redis', label: 'read-through' },
        { from: 'redis', to: 'orders', label: 'on miss' },
      ],
    });
    await layout();
    await sleep(800);
    await call('live_reply', {
      requestId: id,
      text: 'Done: the **Checkout API** now reads orders through a **Redis cache**, and goes to the Orders service only on a miss.',
      nodes: ['redis'],
    });
    // Back to listening, so the chat shows the agent as available at the end.
    listening = call('live_wait_request', { timeoutSeconds: 15 }).catch(
      () => {},
    );
    await sleep(5300);
    await caption('', '');
    await sleep(600);
    await page.evaluate(() => {
      const el = document.createElement('div');
      el.style.cssText =
        'position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#141414;opacity:0;transition:opacity .5s;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif';
      el.innerHTML =
        '<img src="/markasso-logo-icon.svg" width="120" height="120" alt="">' +
        '<div style="font:700 44px/1.1 ui-monospace,Menlo,monospace;color:#fafafa;letter-spacing:.02em">Markasso</div>' +
        '<div style="font-size:21px;color:#d4d4d8">The whiteboard your AI agents draw on</div>' +
        '<div style="font-size:21px;font-weight:600;color:#e5484d">markasso.it</div>';
      document.body.appendChild(el);
      requestAnimationFrame(() => {
        el.style.opacity = '1';
      });
    });
    await sleep(3200);
  } finally {
    // Closing the context is what writes the video file.
    await context.close();
    await browser.close();
    await listening;
    await agent.close().catch(() => {});
  }
  const path = await page.video().path();
  log(`agents demo recorded: ${path}`);
  return path;
}
