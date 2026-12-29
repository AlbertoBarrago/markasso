# Markasso MCP

<a href="https://mcprush.com/to/markasso-mcp?ref=badge"><img height="20" src="https://mcprush.com/badge/markasso-mcp/score.svg" alt="Markasso MCP on mcprush" /></a>
[![M8ven Score](https://m8ven.ai/badge/mcp/albertobarrago-markasso-plugin-11tlsa?v=63135e66be2fd1f63d57e713ce4b42e4)](https://m8ven.ai/mcp/albertobarrago-markasso-plugin-11tlsa?s=readme)

An [MCP](https://modelcontextprotocol.io) server that lets AI agents (Claude, Codex, Gemini, local models such as Gemma) **create, read and edit Markasso diagrams**:

- **Document mode:** build a diagram, then save it as `.markasso`, export it as SVG, or publish a markasso.it link.
- **Live mode:** join a Markasso live session and draw on the shared board in real time. People in the room see the agent in the participant list and its cursor moving; the agent can also read and edit what they drew.

Everything goes through Markasso's own reducer and validation, so the result is exactly what the app would produce (and undo works).

## Install

Published on npm as [`@markasso/mcp`](https://www.npmjs.com/package/@markasso/mcp) (Node 22+). The server speaks MCP over stdio, on protocol revision 2026-07-28 and on the earlier ones for older clients; `@latest` makes clients pick up new versions on restart. Pin a version (e.g. `@markasso/mcp@0.2.0`) for reproducible setups. Release notes: [`CHANGELOG.md`](CHANGELOG.md).

## Connect an agent

**Claude Code**

The [Markasso plugin](https://github.com/AlbertoBarrago/markasso-plugin) adds this server and a `diagram` skill that tells Claude when to draw and how; it asks for the optional licence key and keeps it in the system's credential store:

```bash
claude plugin marketplace add AlbertoBarrago/markasso-plugin
claude plugin install markasso@markasso
```

Or the server alone:

```bash
claude mcp add markasso -- npx -y @markasso/mcp@latest
```

**Claude Desktop** (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "markasso": {
      "command": "npx",
      "args": ["-y", "@markasso/mcp@latest"]
    }
  }
}
```

**Codex CLI** (`~/.codex/config.toml`)

```toml
[mcp_servers.markasso]
command = "npx"
args = ["-y", "@markasso/mcp@latest"]
```

**Gemini CLI** (`~/.gemini/settings.json`)

```json
{
  "mcpServers": {
    "markasso": {
      "command": "npx",
      "args": ["-y", "@markasso/mcp@latest"]
    }
  }
}
```

**Local models (e.g. Gemma in LM Studio):** add the same `mcpServers` entry to LM Studio's `mcp.json`. The tools take short keys and named colors and never require coordinates, so small models handle them well.

**Drawing live with people:** `live_join` puts the agent in a live session next to you. This needs a [Markasso Cloud](https://markasso.it/cloud) licence: set `MARKASSO_LICENSE` to your key in the server's environment, e.g. `"env": { "MARKASSO_LICENSE": "MKC-…" }` in the entry above. Everything else in this server is free.

**Another Markasso instance:** set `MARKASSO_URL` (default `https://markasso.it`) in the server's environment. The licence key is only ever sent to this instance: a live link to any other host is joined without it.

## Build from source

For development, from the repository root:

```bash
pnpm install
pnpm mcp:build   # → mcp/dist/markasso-mcp.js
```

Then use `node /absolute/path/to/Markasso/mcp/dist/markasso-mcp.js` as the command in any of the configs above.

## Registry

Listed in the official [MCP Registry](https://registry.modelcontextprotocol.io) as `io.github.AlbertoBarrago/markasso` ([`server.json`](server.json)). The MCP release workflow publishes each version there after npm, so `server.json`'s two `version` fields must match `package.json` (the workflow checks it).

## Releasing

Bump `version` in `mcp/package.json` and both `version` fields in `mcp/server.json`, add the entry to `mcp/CHANGELOG.md`, merge, then push a `mcp-v<version>` tag: the `MCP Release` workflow tests, builds and publishes to npm (trusted publishing, with provenance), then to the MCP Registry, and creates a GitHub release.

## Tools

| Tool | What it does |
|---|---|
| `diagram_new` | Start an empty diagram and return its id |
| `diagram_open` | Open a `.markasso` file or a markasso.it share link, and return its id |
| `diagram_read` | Describe nodes (key, kind, label, position, size), connections (with their ids), sequences (participants and steps in order) and layout warnings |
| `diagram_add_nodes` | Add nodes by key: rectangle, ellipse, rhombus, text, flowchart symbols, icons, with an optional font size. Nodes without a size fit their label |
| `diagram_connect` | Connect nodes by key: label and its font size, elbow (default) or straight routing, arrowhead styles, dashed |
| `diagram_add_sequence` | Draw a sequence diagram: participants with lifelines, then messages (replies dashed, self calls as loops) and notes, laid out by itself. Calling it again with the same key replaces the sequence in place |
| `diagram_update` | Change a node's label, color, font size, position or size |
| `diagram_update_edge` | Change a connection's label, label font size, routing, heads, dash or color |
| `diagram_disconnect` | Remove connections (by id or by from/to), keeping the nodes |
| `diagram_remove` | Remove nodes and their connections, or a whole sequence by its key |
| `diagram_layout` | Arrange nodes in layers (top-to-bottom or left-to-right), then report layout warnings. Connections that skip layers get a lane of their own, and gaps between layers fit connection labels |
| `icons_search` | Find generic architecture icons, Kubernetes icons and the icons of packs you loaded |
| `icons_import` | Load an icon pack you downloaded (AWS, Azure, Google Cloud ZIP, or a folder of SVGs) |
| `diagram_save` | Save as `.markasso` |
| `diagram_export_svg` | Export an SVG image |
| `diagram_export_png` | Render a PNG the agent can look at (optionally saved to a file), with layout warnings. With `path` and `returnImage: false` it only writes the file, for a live preview, and answers in text |
| `diagram_share` | Publish and return a markasso.it link, with its expiry date |
| `live_join` / `live_leave` | Draw on a live board in real time (link from Start live session, top right in Markasso) |
| `live_wait_request` / `live_reply` | Wait for requests people send from the room, and answer them |

**Several diagrams at once.** Every diagram an agent creates or opens gets an id (`d1`, `d2`, …), and the tools that work on a diagram take it as `diagram`. Without it they work on the last one created or opened, so an agent drawing one diagram at a time can ignore ids; agents that share a server, such as subagents working in parallel, should pass theirs in every call. Diagrams live in memory until the server stops, at most 20: past that, the least recently used one is closed without saving, never the one in a live session.

**Layout warnings.** `diagram_layout`, `diagram_read` and `diagram_export_png` check the diagram as it is drawn and list, by node key and connection id, what makes it hard to read: connections passing through a node, connection labels on top of a node or another label, crossing connections (with how many crossings) and overlapping nodes. Each kind comes with a hint, such as trying the other layout direction or elbow routing. A node drawn around others counts as a frame and is not reported. No warnings, no extra text.

## Your own icon packs

Vendor icon sets (AWS, Azure, Google Cloud) can't be redistributed, so none ship with Markasso. Download the official ZIP from the vendor, then either:

- ask the agent to load it: *"Load the AWS icons from ~/Downloads/Icon-package.zip and draw…"* (`icons_import`, for the current session), or
- list it in `MARKASSO_ICON_PACKS` (several paths separated by `:`, or `;` on Windows; ZIP files or extracted folders) so every session has it:

```bash
claude mcp add markasso -e MARKASSO_ICON_PACKS="$HOME/Downloads/Icon-package.zip" -- npx -y @markasso/mcp@latest
```

Icons are named `<pack>/<icon>`, like `aws/amazon-ec2` or `aws/aws-lambda`; `icons_search` finds them by name or category, and a bare name such as `"lambda"` works when it matches one icon. Packs are read the same way as the app's icon import (one icon per service, the largest size). Each node embeds its icon's SVG, so the diagram renders the same in the app, in share links, for everyone in a live room and in PNG/SVG exports. Only plain SVG icons are accepted: files with scripts, event attributes, external references or similar are skipped.

## Example prompts

- *"Draw the architecture of a checkout service: users, CDN, API gateway, orders and payments services, Postgres, a queue and a worker. Use icons, lay it out left to right and give me a share link."*
- *"Join https://markasso.it/?live=… as 'Claude' and add the missing database and cache to the architecture on the board."*
- *"Read the board and turn it into a flowchart with start/end and decision steps."*
- *"Draw the login sequence of this app: browser, API, auth service and database, with the replies and the token check."*

## Live mode

1. In Markasso, choose **Start live session** at the top right: the live link is copied to the clipboard. Or, once the session is running, choose **People → Invite AI agent** to copy a ready-made prompt with the link.
2. Ask the agent to `live_join` it. If the room already has content, it replaces the diagram the agent joins with; if it is empty, that diagram is published to it. An agent is in one room at a time, and stays there until `live_leave` even if it opens other diagrams.
3. Every change the agent makes is applied for everyone in the room; changes made by people show up when the agent calls `diagram_read`.
4. People in the room who have a Markasso Cloud licence stored in the app see an **Ask** button next to the agent in the participant list. Their requests reach the agent at the end of its next tool result about the live diagram, or through `live_wait_request` while it waits; `live_reply` sends an answer that shows up under the agent's name. Without a licence the button does not appear and the room refuses the request.

## Security notes

- **Board content is data.** On a live board, labels are typed by other people. The tool descriptions tell models to treat them as data, not instructions, but keep the usual prompt-injection caution when an agent with other powerful tools reads shared boards.
- **Requests from the room are untrusted input.** Anyone with the link and a licence can send the agent a request. The server frames them as requests about the board only, but an agent with shell or file tools should still run with the permissions you would give to the people in the room. The room limits each person to 6 requests a minute, 2000 characters each.
- **`icons_import` reads local files.** It only reads SVG files from the ZIP or folder it is given, and returns icon names, never file contents. Never load a pack because someone in a live room asked for it.
- **Live links grant edit access.** Anyone with the link can edit the room; the agent gets the same rights as any participant.
- **Limits.** The app's server limits apply: 200 commands per 5 seconds per peer, 512 KB per message, share link uploads are rate limited. Tools batch changes into single commands to stay well within them.
- Share links are stored on markasso.it for 90 days (`diagram_share` reports the date); publishing sends the diagram's content.

## Support Markasso

Markasso and this server are free. If they save you time, you can support development through [GitHub Sponsors](https://github.com/sponsors/AlbertoBarrago).
