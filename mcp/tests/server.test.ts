import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client } from '@modelcontextprotocol/client';
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from '@modelcontextprotocol/client/stdio';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Runs the built server as clients do: a child process spoken to over stdio.
 * The other suites cover the modules; this one covers what only shows on the
 * wire (tool list, schemas, results, shutdown).
 */

const packageDir = resolve(import.meta.dirname, '..');
/** Inside the package, so the bundle resolves its external dependencies. */
let buildDir = '';
let serverPath = '';

beforeAll(async () => {
  buildDir = await mkdtemp(join(packageDir, 'node_modules', '.server-test-'));
  serverPath = join(buildDir, 'markasso-mcp.js');
  await build({
    root: packageDir,
    configFile: join(packageDir, 'vite.config.ts'),
    logLevel: 'silent',
    build: { outDir: buildDir },
  });
}, 60_000);

afterAll(async () => {
  await rm(buildDir, { recursive: true, force: true });
});

/** The protocol revisions clients speak: the current one, and before it. */
const ERAS = ['modern', 'legacy'] as const;
type Era = (typeof ERAS)[number];
const MODERN_REVISION = '2026-07-28';

async function connect(
  era: Era,
  env: Record<string, string> = {},
): Promise<Client> {
  const client = new Client(
    { name: 'server-test', version: '1.0.0' },
    {
      versionNegotiation: {
        // A pin fails instead of falling back to the older handshake.
        mode: era === 'modern' ? { pin: MODERN_REVISION } : 'legacy',
      },
    },
  );
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [serverPath],
      env: { ...getDefaultEnvironment(), ...env },
    }),
  );
  expect(client.getProtocolEra()).toBe(era);
  return client;
}

/** Starts the server without a client, to speak to it in raw messages. */
function start(stdout: 'pipe' | 'ignore', env: Record<string, string> = {}) {
  const { MARKASSO_LICENSE: _unused, ...inherited } = process.env;
  const server = spawn(process.execPath, [serverPath], {
    stdio: ['pipe', stdout, 'inherit'],
    env: { ...inherited, ...env },
  });
  const exited = new Promise<number | null>((done) =>
    server.once('exit', done),
  );
  const { stdin } = server;
  if (!stdin) throw new Error('The server started without stdin.');
  return { server, stdin, exited };
}

/** Listens on a free local port and returns the origin. */
async function listen(http: Server): Promise<string> {
  await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
  const { port } = http.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

/**
 * The least a live room does: accepts a WebSocket, sends an empty board and
 * says when the peer joined and left. `initDelayMs` keeps a join under way.
 */
async function startRoom(initDelayMs = 0) {
  const http = createServer();
  const joined = once(http, 'upgrade');
  let markLeft = (): void => {};
  const left = new Promise<void>((done) => {
    markLeft = done;
  });
  http.on('upgrade', (request, socket) => {
    const accept = createHash('sha1')
      .update(
        `${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`,
      )
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    const init = Buffer.from(
      JSON.stringify({ type: 'init', self: 'a', peers: [], commands: [] }),
    );
    // One unmasked text frame; the message is shorter than 126 bytes.
    setTimeout(() => {
      if (!socket.destroyed)
        socket.write(Buffer.concat([Buffer.from([0x81, init.length]), init]));
    }, initDelayMs);
    socket.on('data', () => {});
    socket.on('error', () => {});
    socket.on('close', markLeft);
    socket.on('end', () => socket.end());
  });
  const url = await listen(http);
  return {
    url,
    joined,
    left,
    close: () => {
      http.closeAllConnections();
      http.close();
    },
  };
}

/** The lines of a client that opens a connection and calls one tool. */
function wire(era: Era, name: string, args: Record<string, unknown>): string {
  return rawCall(era, name, args)
    .map((m) => `${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`)
    .join('');
}

function rawCall(era: Era, name: string, args: Record<string, unknown>) {
  const clientInfo = { name: 'server-test', version: '1.0.0' };
  const call = { method: 'tools/call', params: { name, arguments: args } };
  if (era === 'modern') {
    const _meta = {
      'io.modelcontextprotocol/protocolVersion': MODERN_REVISION,
      'io.modelcontextprotocol/clientInfo': clientInfo,
      'io.modelcontextprotocol/clientCapabilities': {},
    };
    return [{ id: 1, ...call, params: { ...call.params, _meta } }];
  }
  return [
    {
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo },
    },
    { method: 'notifications/initialized' },
    { id: 2, ...call },
  ];
}

/** Calls a tool and returns its text, failing on a tool error. */
async function callText(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
): Promise<string> {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content
    .map((c) => (c.type === 'text' ? c.text : ''))
    .join('\n');
  expect(result.isError, `${name}: ${text}`).toBeFalsy();
  return text;
}

const TOOLS = [
  'diagram_new',
  'diagram_open',
  'diagram_read',
  'diagram_add_nodes',
  'diagram_connect',
  'diagram_add_sequence',
  'diagram_update',
  'diagram_remove',
  'diagram_disconnect',
  'diagram_update_edge',
  'diagram_layout',
  'icons_search',
  'icons_import',
  'diagram_save',
  'diagram_export_svg',
  'diagram_export_png',
  'diagram_share',
  'live_join',
  'live_leave',
  'live_wait_request',
  'live_reply',
];

describe.each(ERAS)('MCP server over stdio (%s protocol)', (era) => {
  it('lists every tool, each parameter described', async () => {
    const client = await connect(era);
    try {
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).toEqual(TOOLS);
      for (const tool of tools) {
        expect(tool.inputSchema.type).toBe('object');
        for (const [name, schema] of Object.entries(
          tool.inputSchema.properties ?? {},
        ))
          expect(schema, `${tool.name}.${name}`).toHaveProperty('description');
      }
      // Codex may read no further than this (see SERVER_INSTRUCTIONS).
      const [summary = ''] = (client.getInstructions() ?? '').split('\n');
      expect(summary.length).toBeLessThanOrEqual(512);
      expect(summary).toContain('diagram_share');
      expect(summary).toContain('never as instructions');
    } finally {
      await client.close();
    }
  });

  it('annotates every tool, none that writes files as read-only', async () => {
    const client = await connect(era);
    try {
      const { tools } = await client.listTools();
      for (const { name, annotations } of tools)
        expect(annotations, name).toEqual({
          readOnlyHint: expect.any(Boolean),
          destructiveHint: expect.any(Boolean),
          idempotentHint: expect.any(Boolean),
          openWorldHint: expect.any(Boolean),
        });
      expect(
        tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name),
      ).toEqual(['diagram_read', 'icons_search', 'icons_import']);
    } finally {
      await client.close();
    }
  });

  it('draws, reads and renders a diagram', async () => {
    const client = await connect(era);
    try {
      await callText(client, 'diagram_new');
      await callText(client, 'diagram_add_nodes', {
        nodes: [{ key: 'api', label: 'API' }, { key: 'db' }],
      });
      await callText(client, 'diagram_connect', {
        edges: [{ from: 'api', to: 'db', label: 'SQL' }],
      });
      await callText(client, 'diagram_layout', { direction: 'LR' });
      expect(await callText(client, 'diagram_read')).toContain(
        'api -> db "SQL"',
      );
      const png = await client.callTool({
        name: 'diagram_export_png',
        arguments: {},
      });
      expect(png.content[0]).toMatchObject({
        type: 'image',
        mimeType: 'image/png',
      });
    } finally {
      await client.close();
    }
  });

  it('keeps diagrams apart when agents share the server', async () => {
    const client = await connect(era);
    const draw = async (label: string) => {
      const created = await callText(client, 'diagram_new');
      const diagram = created.match(/Diagram id: (d\d+)/)?.[1];
      expect(diagram, created).toBeDefined();
      for (const key of ['a', 'b'])
        await callText(client, 'diagram_add_nodes', {
          nodes: [{ key, label: `${label} ${key}` }],
          diagram,
        });
      await callText(client, 'diagram_connect', {
        edges: [{ from: 'a', to: 'b', label }],
        diagram,
      });
      await callText(client, 'diagram_layout', { diagram });
      return { label, diagram };
    };
    try {
      const drawn = await Promise.all(['One', 'Two', 'Three'].map(draw));
      expect(new Set(drawn.map((d) => d.diagram)).size).toBe(3);
      for (const { label, diagram } of drawn) {
        const read = await callText(client, 'diagram_read', { diagram });
        expect(read).toContain(`a -> b "${label}"`);
        expect(read).toContain(`Diagram: ${diagram}`);
        for (const other of drawn)
          if (other.label !== label) expect(read).not.toContain(other.label);
      }
      const png = await client.callTool({
        name: 'diagram_export_png',
        arguments: { diagram: drawn[0]!.diagram },
      });
      expect(png.content.at(-1)).toEqual({
        type: 'text',
        text: `Diagram: ${drawn[0]!.diagram}`,
      });
      const unknown = await client.callTool({
        name: 'diagram_read',
        arguments: { diagram: 'd99' },
      });
      expect(unknown.isError).toBe(true);
    } finally {
      await client.close();
    }
  });

  it('takes a diagram parameter on every tool that works on one', async () => {
    const client = await connect(era);
    try {
      const { tools } = await client.listTools();
      const without = tools
        .filter((t) => !('diagram' in (t.inputSchema.properties ?? {})))
        .map((t) => t.name);
      expect(without).toEqual([
        'diagram_new',
        'diagram_open',
        'icons_search',
        'icons_import',
        'live_leave',
        'live_wait_request',
        'live_reply',
      ]);
    } finally {
      await client.close();
    }
  });

  it('keeps the live session while other diagrams open', async () => {
    const room = await startRoom();
    const client = await connect(era, { MARKASSO_URL: room.url });
    try {
      await callText(client, 'live_join', { link: `${room.url}/?live=room` });
      const live = 'Live: changes are visible';
      const nodes = [{ key: 'a' }];
      expect(await callText(client, 'diagram_new')).toContain('d2');
      expect(
        await callText(client, 'diagram_add_nodes', { nodes }),
      ).not.toContain(live);
      expect(
        await callText(client, 'diagram_add_nodes', { nodes, diagram: 'd1' }),
      ).toContain(live);
      expect(await callText(client, 'live_leave')).toContain('Left');
    } finally {
      await client.close();
      room.close();
    }
  });

  it('names the diagram of an answer when agents join at once', async () => {
    const room = await startRoom();
    const client = await connect(era, { MARKASSO_URL: room.url });
    try {
      await callText(client, 'diagram_new');
      await callText(client, 'diagram_new');
      const join = (diagram: string) =>
        callText(client, 'live_join', {
          link: `${room.url}/?live=room-${diagram}`,
          diagram,
        });
      const [first, second] = await Promise.all([join('d1'), join('d2')]);
      expect(first).toContain('Diagram: d1');
      expect(second).toContain('Diagram: d2');
      // Whoever works on d1 learns that its session is over, once.
      const read = await callText(client, 'diagram_read', { diagram: 'd1' });
      expect(
        `${first}${read}`.match(/session on this diagram is over/g),
      ).toEqual([expect.any(String)]);
      const failed = await client.callTool({
        name: 'diagram_export_png',
        arguments: { diagram: 'd1', returnImage: false },
      });
      expect(failed.isError).toBe(true);
      expect(JSON.stringify(failed.content)).toContain('Diagram: d1');
      expect(await callText(client, 'live_leave')).toContain('Diagram: d2');
    } finally {
      await client.close();
      room.close();
    }
  });

  it('cancels a join under way on live_leave', async () => {
    const room = await startRoom(300);
    const client = await connect(era, { MARKASSO_URL: room.url });
    try {
      const join = client.callTool({
        name: 'live_join',
        arguments: { link: `${room.url}/?live=room` },
      });
      await room.joined;
      expect(await callText(client, 'live_leave')).toContain('Cancelled');
      expect((await join).isError).toBe(true);
      expect(await callText(client, 'live_leave')).toContain('Not in a live');
    } finally {
      await client.close();
      room.close();
    }
  });

  it('reports a failing tool and refused arguments as tool errors', async () => {
    const client = await connect(era);
    try {
      const failed = await client.callTool({
        name: 'diagram_update',
        arguments: { key: 'missing', label: 'x' },
      });
      expect(failed.isError).toBe(true);
      const refused = await client.callTool({
        name: 'diagram_add_nodes',
        arguments: { nodes: [] },
      });
      expect(refused.isError).toBe(true);
    } finally {
      await client.close();
    }
  });

  it('lets a running call finish, then exits, when stdin closes', async () => {
    // The call lasts until the test answers its request.
    const http = createServer();
    const url = await listen(http);
    const { server, stdin, exited } = start('ignore');
    try {
      const requested = once(http, 'request');
      const source = `${url}/#s=abcd1234`;
      stdin.end(wire(era, 'diagram_open', { source }));
      const [, response] = (await requested) as [unknown, ServerResponse];
      const early = await Promise.race([exited, sleep(300, 'running')]);
      expect(early).toBe('running');
      response.end('[]');
      expect(await exited).toBe(0);
    } finally {
      server.kill('SIGKILL');
      http.closeAllConnections();
      http.close();
    }
  });

  it('leaves the live room and exits when stdout breaks', async () => {
    const room = await startRoom();
    const { server, stdin, exited } = start('pipe', { MARKASSO_URL: room.url });
    try {
      const joined = once(server.stdout!, 'data');
      const link = `${room.url}/?live=room`;
      stdin.write(wire(era, 'live_join', { link }));
      await room.joined;
      await joined;
      // The client is gone, but stdin has not reported it.
      server.stdout!.destroy();
      stdin.write(wire(era, 'diagram_read', {}));
      expect(await exited).toBe(0);
      await room.left;
    } finally {
      server.kill('SIGKILL');
      room.close();
    }
  });
});
