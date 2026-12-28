import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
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
let filesDir = '';
let serverPath = '';

beforeAll(async () => {
  buildDir = await mkdtemp(join(packageDir, 'node_modules', '.server-test-'));
  filesDir = await mkdtemp(join(tmpdir(), 'markasso-mcp-'));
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
  await rm(filesDir, { recursive: true, force: true });
});

async function connect(): Promise<Client> {
  const client = new Client({ name: 'server-test', version: '1.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [serverPath],
    }),
  );
  return client;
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

describe('MCP server over stdio', () => {
  it('lists every tool, each parameter described', async () => {
    const client = await connect();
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
      expect(client.getInstructions()).toContain('diagram_new');
    } finally {
      await client.close();
    }
  });

  it('annotates every tool, none that writes files as read-only', async () => {
    const client = await connect();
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
    const client = await connect();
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

  it('reports a failing tool and refused arguments as tool errors', async () => {
    const client = await connect();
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

  it('finishes a running save, then exits, when stdin closes', async () => {
    const path = join(filesDir, 'closing.markasso');
    const server = spawn(process.execPath, [serverPath], {
      stdio: ['pipe', 'ignore', 'inherit'],
    });
    const exited = new Promise<number | null>((done) =>
      server.once('exit', done),
    );
    const messages = [
      {
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'server-test', version: '1.0.0' },
        },
      },
      { method: 'notifications/initialized' },
      {
        id: 2,
        method: 'tools/call',
        params: { name: 'diagram_save', arguments: { path } },
      },
    ];
    server.stdin.end(
      messages
        .map((m) => `${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`)
        .join(''),
    );
    expect(await exited).toBe(0);
    expect(JSON.parse(await readFile(path, 'utf8'))).toMatchObject({
      version: 1,
      elements: [],
    });
  });
});
