<div align="center">

<img src="public/markasso-logo-icon.svg" width="128" height="128" alt="Markasso logo" />

<h1>MARKASSO</h1>

<p>is a zero-latency, framework-agnostic whiteboard engine. Built with vanilla TypeScript and the Canvas 2D API, it delivers a high-performance drawing experience with a zero-dependency core and a keyboard-first workflow. It’s the "Vesper" of whiteboards: dark, fast, and focused.</p>

<p>
  <a href="docs/media/markasso-agents-demo.mp4">
    <img src="docs/media/markasso-agents-demo.gif" width="900" alt="Markasso demo: Claude joins a live board through the Markasso MCP and draws a checkout service architecture; a teammate asks it in the chat panel to add a Redis cache, and the agent adds it, reroutes the connections and replies in the chat." />
  </a>
  <br/>
  <a href="docs/media/markasso-agents-demo.mp4">Watch the 30-second agent demo</a> · <a href="docs/media/markasso-demo.mp4">Drawing by hand (34 s)</a> · <a href="https://markasso.it/agents/">Markasso for AI agents</a>
</p>

<a href="https://markasso.it">
  <img src="https://img.shields.io/badge/▶_Try_it_live-Markasso-c42020?style=for-the-badge" alt="Live Demo" />
</a>

<br/><br/>

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.x-646cff?logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Tested-Vitest-6e9f18?logo=vitest&logoColor=white)
![Coverage](https://img.shields.io/badge/coverage-83%25-brightgreen)
![Status](https://img.shields.io/badge/status-stable-blue)
![Zero-dependency core](https://img.shields.io/badge/core%20dependencies-0-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
[![Sponsor](https://img.shields.io/badge/sponsor-%E2%99%A5-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/AlbertoBarrago)

[![AlbertoBarrago/markasso MCP server](https://glama.ai/mcp/servers/AlbertoBarrago/markasso/badges/score.svg)](https://glama.ai/mcp/servers/AlbertoBarrago/markasso)

<br/>

[User Manual](./docs/MANUAL.md) · [MCP for AI agents](./mcp/README.md) · [Architecture](./docs/ARCHITECTURE.md) · [Contributing](./docs/CONTRIBUTING.md) · [Report an Issue](https://github.com/AlbertoBarrago/markasso/issues)

</div>

---

## Featured in

[TypeScript.fm, Episode 87](https://typescript.fm/87) · October 29, 2026

Markasso was featured in **Library Watch**. [Listen at 25:49](https://typescript.fm/87#t=25m49s).

Thanks to Erik Onarheim and Kamran Ayub for the shout-out!

---

## Draw with AI agents (MCP)

Markasso ships an [MCP](https://modelcontextprotocol.io) server: Claude, Codex, Gemini and local models (e.g. Gemma in LM Studio) can create, read and edit diagrams, and even draw live on a shared board.

[![Markasso MCP server](https://mcprush.com/badge/markasso-mcp/card.svg)](https://mcprush.com/to/markasso-mcp?ref=badge)

[![M8ven Score](https://m8ven.ai/badge/mcp/albertobarrago-markasso-plugin-11tlsa?v=63135e66be2fd1f63d57e713ce4b42e4)](https://m8ven.ai/mcp/albertobarrago-markasso-plugin-11tlsa?s=readme)

**1. Connect your agent** (Node 22+):

```bash
# Claude Code: the plugin adds the server and a skill that knows when to draw
claude plugin marketplace add AlbertoBarrago/markasso-plugin
claude plugin install markasso@markasso

# Claude Code, server only
claude mcp add markasso -- npx -y @markasso/mcp@latest

# Codex CLI
codex mcp add markasso -- npx -y @markasso/mcp@latest
```

Claude Desktop, Gemini CLI and LM Studio use the same `npx -y @markasso/mcp@latest` command in their `mcpServers` config: see [`mcp/README.md`](mcp/README.md) for every client, the tool list, building from source and the security notes.

**2. Ask for a diagram**, for example: *"Draw the architecture of a checkout service with icons, lay it out left to right and give me a share link"*. For live mode, start a session with **Start live session** at the top right in Markasso, then **People → Invite AI agent** copies a prompt that brings the agent onto the board. **Menu → Connect AI agent** shows the setup for every client.

---

## Project Status

Markasso is **stable and actively developed**. The core (scene, reducer, renderer, tools) stays small and dependency-free on purpose; new work goes into AI agents and live collaboration: the MCP server, agents drawing on shared boards, and Markasso Cloud. Bug fixes and refinements are welcome; for larger features, open an issue first to discuss.

---

## Why Markasso

Excalidraw excels at freehand sketching and draw.io at comprehensive diagramming. **Markasso occupies a different niche**: smaller, faster, keyboard-first, with no sign-in, cookies or workspace to create. This repository is the source of truth for the production deployment.

It started as a game: a project small enough to finish and complex enough to be honest, to stay sharp with LLMs by actually using them. A whiteboard from scratch, vanilla TypeScript, zero dependencies. It didn't stay small. Colleagues started using it, then remote teammates, then people I've never met, to sketch ideas, run retrospectives and think out loud together.

The core (scene, reducer, renderer, tools) stays dependency-free. A dependency is fine only for an isolated, lazy-loaded feature where building it ourselves would mean re-solving someone else's solved problem, worse: Mermaid import runs on [`@excalidraw/mermaid-to-excalidraw`](https://github.com/excalidraw/mermaid-to-excalidraw) and costs nothing until first use.

---

## Features

- **Drawing**: rectangle, rhombus, ellipse, lines with UML-ready arrowheads, curves, freehand pen with stylus pressure, text, sticky notes, shape and connector labels
- **Smart connections**: arrows attach to shape borders and ports, follow moves, resizes and rotations, with elbow routing
- **Diagram libraries**: flowchart shapes, generic architecture icons, the Kubernetes icon set, and official AWS, Azure and Google Cloud packs imported from their ZIP (kept local, never redistributed)
- **Realtime collaboration**: live sessions over a Cloudflare Durable Object, with remote cursors and shared undo
- **AI agents**: an MCP server lets agents build diagrams or draw live on a shared board (see above)
- **Markasso Cloud** (optional, paid): cloud boards synced across browsers and devices, AI agents invited into live sessions
- **Import & export**: `.markasso` files, Mermaid (flowchart, sequence, class, state, ER as native elements), images, PNG, SVG, standalone HTML, short share links
- **Keyboard-first**: command palette (`Ctrl+K`), element search (`Ctrl+F`), one-key tools, hide all panels with `\`
- **Canvas**: infinite pan and zoom, dot, line and millimeter grids, minimap, dark and light themes, auto-save to `localStorage`

**Markasso for Mac** was an experiment. It is now in maintenance mode: we received no feedback from users, so for now all new development on it is paused and new downloads are closed. Existing installs keep working with `.markasso` files and cloud boards.

Every tool, option and shortcut is documented in the [User Manual](./docs/MANUAL.md) (see the [keyboard shortcut reference](./docs/MANUAL.md#keyboard-shortcut-reference)).

---

## Getting Started

### Install

```bash
pnpm install
```

### Develop

```bash
pnpm dev        # Start dev server at http://localhost:5173
```

### Build & Test

```bash
pnpm build      # Type-check and bundle into dist/
pnpm typecheck  # TypeScript validation
pnpm test       # Run Vitest unit tests
pnpm mcp:build  # Build the MCP server → mcp/dist/markasso-mcp.js
```

Local development needs no `.env` file, API key or container. Cloud boards and licensing are off unless `VITE_CLOUD_ENABLED=true` (set in `.env.production` for release builds). `pnpm preview` serves the production build together with the worker through `wrangler dev`.

`pnpm coverage` runs the suite with coverage; `pnpm coverage:badge` also updates the coverage badge (done in each release commit). UI and rendering modules need a browser and are excluded from Node tests by design. How the code is organized: [AGENTS.md](./AGENTS.md) (repository and module map, conventions) and [ARCHITECTURE.md](./docs/ARCHITECTURE.md) (data flow, realtime, backend).

---

## Contributing

See [CONTRIBUTING.md](./docs/CONTRIBUTING.md) for guidelines.

## License

MIT · © 2026 Alberto Barrago. Bundled third-party material (Kubernetes icons, Apache-2.0) is listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

_Draw things. Ship things. Touch grass._
