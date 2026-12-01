---
name: verify
description: Verify a change to Markasso before saying "ready for testing" or committing. Runs typecheck, Biome (check only) and vitest, the MCP build when mcp/ changed, then boots the web app on a private dev server and drives it in a real browser with Playwright MCP (boot smoke plus drawing on the canvas), and runs the live room from source (pnpm live:smoke) when the live path changed. Reports the evidence plus the Verified trailer value.
---

# Verify Markasso

Run the steps in order from the repo root and stop at the first failure. Fix the code, not the check.

## Rules

- Never add retries, sleeps or skips, and never edit the existing tests, `biome.json`, `tsconfig*.json`, `vitest.config.ts` or this skill to make a step pass.
- If a step still fails after three fix attempts, stop and report the failing output and what was tried.
- Use `pnpm lint:ci`, never `pnpm lint`: the latter rewrites files.
- Never reuse or stop a dev server you did not start: other sessions and agents run their own (5173 is usually the user's). Start your own on a free port picked at runtime and always stop it, even when a step fails.

## 1. Cheap checks

    pnpm typecheck
    pnpm lint:ci
    pnpm lint:css
    pnpm test

`pnpm lint:css` fails on any CSS off the design token scales (#184). Fix the value or add a token in `src/design/tokens.ts` (then `pnpm tokens`); never wrap a value to slip past a rule.

`pnpm test` also runs `mcp/tests/`. If the diff touches `mcp/`, also build the server:

    pnpm mcp:build

## 2. Visual baselines

When the diff touches CSS, inline styles, the HTML pages or anything drawn in the UI chrome, run the visual suite (`visual/`, both themes at 1280, 720, 600 and 375px touch). It starts its own dev server: give it a free port so parallel sessions never share one:

    VISUAL_PORT=$(node -e "const s=require('net').createServer();s.listen(0,()=>{console.log(s.address().port);s.close()})") pnpm test:visual

Baselines are macOS-only (`-darwin` suffix): font rasterization differs on Linux, so the suite is not in CI. A failure writes expected, actual and diff images under `test-results/`: look at them. An intended visual change is accepted with `pnpm test:visual:update` and listed in the PR as an expected diff; never update baselines to silence a change you did not intend.

## 3. Run it in a real browser (Playwright MCP)

Start a private dev server on a free port and wait until it answers. The loop fails if the server dies, so a port taken in the meantime can never make you test someone else's server:

    PORT=$(node -e "const s=require('net').createServer();s.listen(0,()=>{console.log(s.address().port);s.close()})")
    pnpm dev --port $PORT --strictPort > <scratchpad>/markasso-dev.log 2>&1 &
    PID=$!
    until curl -fs -o /dev/null http://localhost:$PORT/; do
      kill -0 $PID 2>/dev/null || { tail -20 <scratchpad>/markasso-dev.log; exit 1; }
      sleep 0.5
    done
    echo $PORT

With the Playwright MCP tools (`mcp__playwright__*`: headless Chrome, isolated profile, 1280x800 viewport, real mouse input). The browser UI language follows the system, so never select by translated text: use ids, shortcuts and the shortcut hint in titles (`(R /`).

Boot smoke:

1. `browser_navigate` to `http://localhost:$PORT/`. Expected: title starts with `Markasso` (any other title means you reached a server that is not yours: stop).
2. `browser_console_messages`. Expected: no errors.
3. `browser_evaluate`:

       () => ({ canvas: !!document.getElementById('main'), toolbarButtons: document.querySelectorAll('#toolbar button').length, rectangle: !!document.querySelector('#toolbar button[title*="(R /"]') })

   Expected: `canvas: true`, `toolbarButtons` greater than 0, `rectangle: true`.

Canvas flow (draw a rectangle):

4. The isolated profile starts on an empty board, which shows the empty-canvas hints (`#empty-hints`). They are not modal: `browser_press_key` `r` picks the Rectangle tool right away, and `browser_evaluate` `() => document.getElementById('empty-hints').hidden` must then be `true`.
5. `browser_mouse_drag_xy` from (400, 200) to (540, 300). Stay right of x = 260: the style panel covers the left edge of the canvas, and a drag that starts on it selects text instead of drawing.
6. `browser_wait_for` 1.5 seconds (the session save is debounced), then `browser_evaluate`:

       () => (JSON.parse(localStorage.getItem('markasso-session') ?? '{"elements":[]}').elements).map((e) => ({ type: e.type, x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.width), h: Math.round(e.height) }))

   Expected: exactly one element of type `rectangle`, about 140 x 100.
7. `browser_take_screenshot` as evidence. Playwright MCP only writes under its output directory (`~/.cache/playwright-mcp`, set with `--output-dir` in `~/.claude.json`): leave the file name to it and report the path it returns.

Flows for the changed area: `docs/MANUAL.md` is the feature map (tools, shortcuts, menus). Pick the flows that cover the diff and drive them the same way: keyboard shortcuts and coordinates on the canvas, state checks through `localStorage` or the DOM.

8. `browser_close`, then stop the server:

       kill $(lsof -tiTCP:$PORT -sTCP:LISTEN)

## 4. Live room from source

`pnpm dev` serves no worker, so step 3 never reaches a live room. When the diff touches the live path (`src/worker.ts`, `src/worker/`, `src/io/realtime.ts`, `src/io/live_*`, `src/io/agent_requests*`, `mcp/src/live.ts`), run:

    pnpm live:smoke

`scripts/live-smoke.mjs` starts the room from source on a free port with a throwaway state directory, and removes both when it ends. It checks that peers are admitted on their first message and a silent socket is not, that the room answers pings (to the asking peer only), that an edit reaches the other peer, and that the edit survives a crash of the room and a restart over the same storage. Each check prints `PASS` or `FAIL`; the exit code is 0 only when all passed.

Never test the worker with plain `wrangler dev` after `pnpm build`: it follows the redirect in `.wrangler/deploy/config.json` and serves the last built bundle (`dist/markasso`), not `src/worker.ts`. Run anything else on the room the way the script does (`--config wrangler.jsonc --assets public --persist-to <fresh dir>`), and to simulate a crash kill the whole process tree: `workerd` leaves the group of the process that started it.

## 5. Report

Reply with:

- each command with its exit code, and the vitest totals;
- the visual suite result when it ran, the results of steps 3.1 to 3.6 and the screenshot path;
- the `pnpm live:smoke` checks when step 4 ran;
- the `Verified:` trailer value: `verify` when steps 1 and 3 passed (and 2 and 4 when they applied), `tests` when only step 1 ran, `manual` when the user checked a visible change, `none (<reason>)` otherwise.
