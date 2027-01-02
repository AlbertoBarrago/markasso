# Changelog

All notable changes to this project will be documented here.

---

## [Unreleased]

### Added
- **The Befana visits the empty board.** From 2 to 10 January her pointed hat replaces the Christmas one on the logo, and she flies by on her broom through the snow. Like the rest of the decoration, she leaves as soon as you draw, stays out of exports, and holds still when your system asks for reduced motion.

---

## [1.37.0] - 2026-12-16

### Added
- **A festive empty board.** From 8 December to 10 January the empty board wears a hat on the logo and a light snowfall. It goes away as soon as you draw, stays out of exports, and holds still when your system asks for reduced motion.

### Fixed
- **Dialogs close again.** In Connect AI agent, Report a problem and Guide, the X, `Esc` and a click outside did nothing ([#249](https://github.com/AlbertoBarrago/markasso/pull/249)).

### Dev
- The visual suite starts the page clock on a fixed date, so date-driven UI never changes its baselines.

---

## [1.36.2] - 2026-12-09

### Dev
- The pre-commit hook no longer rewrites the README coverage badge: `pnpm coverage` only measures, and `pnpm coverage:badge` refreshes the badge once per release.

---

## [1.36.1] - 2026-12-09

### Fixed
- **A shorter style sheet on phones.** In the touch style sheet, stroke width and stroke style, and roughness and corners, share a row when they fit and stack when they do not, so the sheet covers less of the canvas. The custom stroke width field is now as tall as the buttons beside it, an easier touch target ([#242](https://github.com/AlbertoBarrago/markasso/issues/242)).

---

## [1.36.0] - 2026-12-04

### Added
- **Sponsor Markasso.** A **Sponsor** item in the main menu, links on the `/agents/` and `/cloud/` pages and a README badge lead to [GitHub Sponsors](https://github.com/sponsors/AlbertoBarrago), and the repository shows the Sponsor button.

---

## [1.35.0] - 2026-12-04

### Added
- **Privacy page.** [markasso.it/privacy](https://markasso.it/privacy/) explains what stays in your browser and what reaches our servers (shared links, cloud boards, live rooms, licence checks). It is linked from the main menu, the `/agents/` and `/cloud/` pages and the sitemap.

---

## [1.34.1] - 2026-12-03

### Fixed
- **Alt+drag clones, as in Excalidraw.** Holding `Alt` (`⌥` on Mac) and dragging an element leaves the original in place and drags a copy, like `Shift+drag`. Alt+click used to pan the board before the tool saw it, so the clone never happened: pan with `Space`+drag or the middle mouse button instead.
- **A clone drag never moves the originals.** When someone in a live session deletes the element you started to Alt+drag or Shift+drag, the rest of your selection stays where it is instead of being moved.

---

## [1.34.0] - 2026-12-02

### Added
- **Snap to objects, as in Excalidraw.** Moving a selection snaps its corners and center (the side midpoints of ellipses and rhombuses) to those of the other elements on screen within 8 pixels, and thin lines with small crosses show the alignment. On by default: **Preferences → Snap to objects**, `Alt+S` (`⌥S` on Mac) or the command palette toggle it, and holding `Ctrl` (`Cmd` on Mac) during a drag inverts it. Connectors attached to shapes or routed as elbows do not snap. It replaces the alignment guides, which were drawn but never snapped.

### Changed
- **Escape cancels a drag.** Pressing `Escape` while dragging puts the elements back where the drag began, as in Excalidraw, instead of clearing the selection under the drag.

### Fixed
- **No empty undo step.** A drag that ends exactly where it began no longer adds an undo step that changes nothing.

---

## [1.33.0] - 2026-12-01

### Added
- **New board.** **⋯ More tools → New board** in the toolbar (and the command palette) starts a new, empty board with its own undo history. It first asks what to keep: a local drawing can be downloaded (`.markasso`, PNG or SVG), saved to the cloud or discarded; a cloud board stays in the cloud, with unsaved changes saved, downloaded or discarded, and the drawing this browser keeps protected; a live session is left first so nobody else's board is cleared.
- **Laser pointer, as in Excalidraw.** **⋯ More tools → Laser pointer** or `K`: drag to leave a red trail that fades within a second, to point at things without drawing. In a live session everyone sees it, in the color of the person pointing.

### Changed
- **Invite AI agent** lives only in **People** during a live session: the robot button beside it in the top-right corner, which copied the same prompt, is gone.
- **Softer chrome, as in Excalidraw.** Buttons have no outline at rest or on hover and the selected one is marked by its accent fill alone; floating panels have a hairline and a soft shadow instead of a full border, in both themes. Colour swatches keep their outline and keyboard focus its ring.
- **Zen mode is quieter.** It also hides the zoom level, which stayed as stray text without its panel, and the empty-board hints; Exit zen mode sits in the bottom-right corner, as in Excalidraw.
- **The toolbar band is a preference.** **Preferences → Toolbar: Top / Bottom** replaces Move toolbar in More tools, next to the bottom controls' side. GitHub is the last item of the main menu, after the canvas background, under a divider.

### Fixed
- **Exit zen mode stays reachable.** With the toolbar at the bottom of a narrow window, the toolbar steps around the button instead of covering it.
- **More tools shows what is on.** The current tool (the laser pointer, or a tool moved there on narrow windows) and zen mode, when on, are highlighted like the selected tool on the toolbar.

---

## [1.32.1] - 2026-12-01

### Added
- **Zen mode, as in Excalidraw.** `Alt+Z` (`⌥Z` on Mac) or **⋯ More tools → Zen mode** fades out the side panels, the live controls, undo / redo and the minimap, and leaves the toolbar and the zoom level without their island chrome. **Exit zen mode** at the bottom brings everything back; the choice is remembered. Not on touch screens.

### Fixed
- **Zoom to selection fits what is drawn.** `Shift+2` fits a bound connector between its shapes, not at its stored points, and counts rotated shapes and elbow routes in full.
- **Keys on a menu stay in the menu.** With the zoom menu open, `Delete` or the arrow keys no longer erase or move the selection on the canvas; the menu closes when focus leaves it. `Alt+Z` is ignored behind an open dialog.
- **A short window no longer changes the saved toolbar band.** When the chosen band has no room, the toolbar falls back for as long as needed and returns afterwards.
- **Touch layouts get Fit to content and Reset zoom back** in Preferences, and no longer show Move toolbar or Zen mode in More tools.
- **Smaller fixes.** The zoom menu opens above the library and agent chat; the empty-canvas hints step aside while they are open; Preferences fits phone screens; the minimap toggle hides below 48rem; `Cmd` + Plus / Minus zoom the board on macOS; the shortcuts help focuses Close and gives focus back.
- **The shortcuts help lists the current shortcuts.** The toolbar handle keys are gone, Tool lock (`Q`), Zoom to fit (`Shift+1` / `F`) and Zoom to selection (`Shift+2`) are listed.

---

## [1.32.0] - 2026-12-01

### Changed
- **The toolbar docks at the top or the bottom.** The left and right positions are gone: the toolbar sits centred in its band, moving aside only when the menu, the minimap or an open panel takes the space. A toolbar saved on the left or right keeps its band. New visitors get it at the top; a saved band is kept.
- **The toolbar moves from the More tools panel.** The drag handle is gone: **⋯ More tools → Move toolbar to the top / to the bottom** switches band. The panel now lists Insert image, Library and Templates, then a Generate section with Import Mermaid.
- **GitHub is a menu item.** The menu footer is gone: GitHub sits with Guide and Report a problem, with the version beside it, and the Buy me a coffee button and its support dialog are removed.
- **Preferences in one place.** The theme (as icons) and the style controls are segmented choices at the top of Preferences, followed by Tool lock (new shortcut `Q`), grid, minimap, zoom controls, undo and redo, and tips. Fit to content and Reset zoom left Preferences: they are in the zoom menu. GitHub is the last menu item, and Markasso for AI agents moved into the Connect AI agent dialog, next to the MCP docs.
- **The first visit no longer blocks the board.** The welcome card is gone: an empty board now shows hints instead, with arrows to the menu, the toolbar and the live session button, plus a few ways in (open a file, connect an AI agent, shortcuts and help). They go away as soon as you draw or pick a tool, and come back on an empty board.
- **Zoom and undo controls now sit together in a bottom corner, the right one by default.** Click the zoom percentage to open a zoom menu (zoom in, zoom out, zoom to fit, zoom to selection, reset zoom); the map button next to it shows or hides the minimap, which opens in a card above. **Zoom to selection** (`Shift+2`) is new, and `Shift+1` now zooms to fit alongside `F`. The "Show zoom controls" preference is gone: on desktop the controls are always there, while touch layouts keep their bottom bar. Each of the two panels can be hidden from Preferences (Show zoom controls, Show undo and redo). Preferences moves them to the bottom-left corner (Bottom controls: Left / Right).

### Fixed
- **The live disconnected status no longer uses a dash.** It now reads "Live session disconnected, reconnecting…", in every language.

---

## [1.31.3] - 2026-12-01

### Removed
- **Markasso for Mac is in maintenance mode ([#233](https://github.com/AlbertoBarrago/markasso/pull/233)).** It was an experiment and we received no feedback from users, so new development is paused and new downloads are closed. The `/mac/` page, the download link, the menu entry, the Mac banner and the "Open in the Mac app" action on cloud boards are gone; old `/mac/` and `/download/mac` links go to the home page. Existing installs keep updating and keep working with `.markasso` files and cloud boards.

---

## [1.31.2] - 2026-11-30

### Added
- **Re-record the README demos with one command ([#230](https://github.com/AlbertoBarrago/markasso/pull/230)).** `pnpm demo:record` builds the app, runs it in a throwaway local live room, records the agent demo (the real MCP server) and the hand-drawing demo with Playwright, and encodes them with ffmpeg into the README and `/agents` media. Nothing leaves the machine.

### Changed
- **New demos ([#227](https://github.com/AlbertoBarrago/markasso/pull/227)).** The README and the `/agents` page show the current app: elbow connectors, the agent chat with its working and listening states, and the theme switch from the menu.
- **The `/agents` page points to the chat ([#229](https://github.com/AlbertoBarrago/markasso/pull/229)).** It now says to ask the agent in the chat, in every language.

### Fixed
- **Reset zoom keeps your place ([#228](https://github.com/AlbertoBarrago/markasso/pull/228)).** Shift+0 and the menu's "Reset zoom (100%)" now keep what is at the center of the window in place, like the 100% button and the command palette, instead of jumping to the start of the board.

---

## [1.31.1] - 2026-11-29

### Fixed
- **Live edits survive a restart of the room ([#221](https://github.com/AlbertoBarrago/markasso/pull/221)).** Every edit is saved before the others see it, so a restart of the room can no longer drop an edit someone already saw. A board accepted earlier always loads whole.
- **Two tabs in one live session ([#224](https://github.com/AlbertoBarrago/markasso/pull/224)).** Each tab of a browser is a participant of its own, so opening the session in a second tab no longer closes it in the first.
- **A dead connection is noticed ([#225](https://github.com/AlbertoBarrago/markasso/pull/225)).** After sleep or a network change, a live session that stopped answering reconnects within half a minute instead of looking connected while edits go nowhere. "Connected" now shows once the room has really let the tab in.
- **Joining a live session is more robust ([#220](https://github.com/AlbertoBarrago/markasso/pull/220), [#223](https://github.com/AlbertoBarrago/markasso/pull/223)).** A connection attempt that was given up on can no longer close the live one, and a dropped attempt no longer leaves a ghost participant behind.
- **Agent chat access follows the licence ([#222](https://github.com/AlbertoBarrago/markasso/pull/222)).** Removing the licence always turns the chat off, and a tab that reconnects proves its licence again instead of keeping or losing access from an older check.

---

## [1.31.0] - 2026-11-28

### Added
- **A real chat with the AI agents in a live room ([#213](https://github.com/AlbertoBarrago/markasso/pull/213)).** The conversation with an agent moves out of the People menu into its own sidebar: one thread per agent with times and status, answers formatted (lists, code, links), drafts kept per agent, and the history kept across a reload of the tab. The library and the chat share the right edge, one open at a time.
- **Replies don't go unnoticed ([#214](https://github.com/AlbertoBarrago/markasso/pull/214)).** The chat button counts the unread replies, and a short notice names the agent that replied, with Open to jump to its thread. A thread on screen is read as it updates.
- **Show on canvas ([#215](https://github.com/AlbertoBarrago/markasso/pull/215)).** A reply points at the elements the agent changed for that request: one click selects them and zooms to them, clear of the sidebar. Needs Markasso MCP 0.10.0.
- **See what the agent is doing ([#216](https://github.com/AlbertoBarrago/markasso/pull/216)).** Next to its name: listening, working or not listening; a request it has not picked up yet says why. Needs Markasso MCP 0.10.0.

---

## [1.30.0] - 2026-11-27

### Changed
- **Elbow arrows go around boxes instead of through them ([#210](https://github.com/AlbertoBarrago/markasso/pull/210)).** An elbow arrow that ran across another box now switches to the other pair of sides when that clears it, as long as it does not cross or overlap other arrows instead: a top-to-bottom fan-out leaves its hub from the bottom and reaches each box from above, with the outer arrows on the outer slots. Arrows that crossed nothing are unchanged, and everyone in a live session sees the same routes.

---

## [1.29.0] - 2026-11-27

### Added
- **Nine more flowchart symbols ([#208](https://github.com/AlbertoBarrago/markasso/pull/208)).** The Library and the Shape row now offer the full ISO 5807 set: Manual operation, Display, Off-page connector, Stored data, Internal storage, Multiple documents, Merge, Loop start and Loop end, next to the eight existing ones. They snap, spread their arrows and export like the others; the off-page connector and the merge triangle are inserted at their own proportions.

### Fixed
- **Switching to a new symbol in a live session ([#208](https://github.com/AlbertoBarrago/markasso/pull/208)).** A participant on 1.28 no longer refuses a switch to a kind it does not know, so the room stays in sync.

---

## [1.28.0] - 2026-11-27

### Changed
- **Arrows no longer pile up on flowchart symbols ([#205](https://github.com/AlbertoBarrago/markasso/pull/205)).** The spreading of elbow arrows that share a side, added in 1.27 for boxes, now works on the flowchart symbols too: a request and its response on a Start / End shape, reads and writes on a database cylinder, two arrows on the slanted side of a data shape each get their own line. Ends sit exactly on the outline, on slanted and curved sides too, and an arrow between a symbol and a box that face each other runs straight. Decisions keep their arrows on the corners.
- **Invite AI agent shows when Cloud is needed ([#200](https://github.com/AlbertoBarrago/markasso/pull/200)).** Without a Markasso Cloud licence, the robot button in the live island carries a small cloud, like the Cloud tag on the People item.
- **Releases deploy once ([#199](https://github.com/AlbertoBarrago/markasso/pull/199)).** Production follows main; a release tag now only publishes the GitHub Release.

### Fixed
- **Boards from newer versions keep their symbols ([#206](https://github.com/AlbertoBarrago/markasso/pull/206)).** A flowchart symbol this version does not know (from a newer one) is kept and drawn as a rectangle, named "Symbol from a newer version", instead of being dropped, so saving the board never deletes it. This prepares the new flowchart symbols coming next.
- **Labels of elbow arrows that used to be curves ([#205](https://github.com/AlbertoBarrago/markasso/pull/205)).** An arrow switched from curved to elbow no longer has its label follow the old curve when it becomes a straight line.
- **Spread arrows keep their order ([#205](https://github.com/AlbertoBarrago/markasso/pull/205)).** Nearly coincident arrows on a side are ordered the same for everyone in a live session, whatever the order of the elements.
- **Share toast spacing.** The green toast clears the top-right islands instead of touching them.
- **Chinese and Japanese What's New ([#201](https://github.com/AlbertoBarrago/markasso/pull/201))** use the app's own word for AI agent.

---

## [1.27.1] - 2026-11-26

### Changed
- **Copy the link and invite an AI agent from People ([#197](https://github.com/AlbertoBarrago/markasso/pull/197)).** During a live session the People menu now lists Copy link and Invite AI agent above Leave, so you no longer have to find the icons in the corner. Invite copies a ready-made prompt for your agent; without Markasso Cloud it shows a small Cloud tag and opens the Cloud page, since agents join live sessions with Cloud. The toast shown when a session starts points to People.

---

## [1.27.0] - 2026-11-26

### Added
- **What's New for 1.27.** Returning visitors see the release notice once more, with three highlights: smoother diagrams, the refreshed look and AI agents drawing on the board.
- **Flow gallery for contributors ([#194](https://github.com/AlbertoBarrago/markasso/pull/194)).** `pnpm flow-gallery` renders six typical agent-made flows in both directions and routings, with their layout warnings, so layout and routing changes can be compared before and after.

### Changed
- **Rounded elbow arrows ([#194](https://github.com/AlbertoBarrago/markasso/pull/194)).** Elbow connectors turn with rounded corners, on the canvas and in SVG and PNG exports alike. Clicking a turn selects the arrow where it is drawn, and a sketchy elbow arrow is drawn as one stroke, so dashes flow through its turns.
- **Arrows no longer pile up on a side ([#194](https://github.com/AlbertoBarrago/markasso/pull/194)).** Elbow arrows leaving the same side of a box used to share its middle point, so a request and its response, or a read and a write, looked like one line with their labels stacked. Each now gets its own line, moved apart only as much as needed: arrows that ran straight stay straight, and they never cross each other. Endpoint handles sit where the arrow is drawn.

---

## [1.26.2] - 2026-11-25

### Fixed
- **Text box after a font change ([#192](https://github.com/AlbertoBarrago/markasso/issues/192)).** Switching a text to another font (monospace, for example) resizes its box to the new text, so the selection outline matches it again.

### Changed
- **Static pages' code in one place.** The scripts and styles of /agents/, /cloud/ and /mac/ moved to `src/site/`; nothing changes on the pages.

---

## [1.26.1] - 2026-11-25

### Fixed
- **A lighter toolbar.** 1.26.0 drew a box around every tool; buttons inside the toolbar and the corner islands are transparent again, with the hover and the selected style unchanged.

---

## [1.26.0] - 2026-11-25

### Added
- **Open your cloud boards from the keyboard ([#178](https://github.com/AlbertoBarrago/markasso/pull/178)).** Cmd/Ctrl+Shift+O opens the cloud boards panel when Markasso Cloud is available.
- **Design tokens ([#186](https://github.com/AlbertoBarrago/markasso/pull/186)).** Every color, spacing, type size, radius and breakpoint of the app and of the site now comes from one set of design tokens, designed together with the project's designer ([#184](https://github.com/AlbertoBarrago/markasso/issues/184)). They are also exported as Figma Variables, so design and code use the same names.

### Changed
- **A refreshed, more consistent look ([#186](https://github.com/AlbertoBarrago/markasso/pull/186)).** Spacing and text sizes follow one scale (menus and panels read at 14px), hover states are clearer in the dark theme and use the accent color in the light theme, and panels, dialogs and toasts share the same surfaces. Below 768px the minimap hides to leave room for the toolbar.
- **Buttons, fields, panels and dialogs share one style ([#187](https://github.com/AlbertoBarrago/markasso/issues/187)).** Every button looks the same at rest and when active, whatever toolbar or panel it is in.
- **The welcome card sits in the middle of the free space**, above the toolbar instead of close to it ([#177](https://github.com/AlbertoBarrago/markasso/pull/177)).

### Fixed
- **Rotating with the floating style bar.** The bar no longer covers the rotation handle of the selection.
- **Cmd/Ctrl+K and Cmd/Ctrl+F on narrow windows.** Where the command palette and element search are not available, the shortcuts leave the keys to the browser instead of swallowing them.
- **Library panel.** On desktop it opens below the live button, which used to cover its close button ([#189](https://github.com/AlbertoBarrago/markasso/issues/189)); on phones it no longer covers the buttons at the top of the screen.
- **/cloud/ on phones** no longer scrolls sideways ([#188](https://github.com/AlbertoBarrago/markasso/issues/188)).
- **Contrast and keyboard focus.** Text format buttons and form errors meet the 4.5:1 contrast ratio, and the size fields show a focus ring when reached with the keyboard.
- **Security policy ([#183](https://github.com/AlbertoBarrago/markasso/pull/183)).** SECURITY.md explains how to report a vulnerability privately.

---

## [1.25.0] - 2026-11-17

### Added
- **llms.txt ([#168](https://github.com/AlbertoBarrago/markasso/pull/168)).** [markasso.it/llms.txt](https://markasso.it/llms.txt) tells AI agents and crawlers what Markasso is and where its docs, agent page and MCP server live, and robots.txt now allows search, AI input and training ([#167](https://github.com/AlbertoBarrago/markasso/pull/167)).

### Fixed
- **Deleted shapes coming back in live sessions ([#175](https://github.com/AlbertoBarrago/markasso/pull/175)).** If you started a session from your board, cleared it, and your connection dropped later, the reconnect sent your starting board again: the deleted shapes came back for everyone else. A reconnect now sends the board as it is now.
- **Welcome card on a first visit ([#171](https://github.com/AlbertoBarrago/markasso/pull/171)).** A first visit showed What's New instead of the welcome card, so newcomers never saw the Connect AI agent button. What's New is now for returning visitors.

### Changed
- **Documentation ([#170](https://github.com/AlbertoBarrago/markasso/pull/170)).** The docs live in docs/ and describe the app as it is today.

---

## [1.24.0] - 2026-11-16

### Added
- **A page for AI agents ([#163](https://github.com/AlbertoBarrago/markasso/pull/163)).** [markasso.it/agents](https://markasso.it/agents/) shows what Markasso does with AI agents: the live demo, how agents and people draw together, and the command to connect Claude Code, Codex, Claude Desktop, Gemini CLI or LM Studio. The install tabs are the same as in the Connect AI agent dialog.
- **Find it from the app and from search ([#164](https://github.com/AlbertoBarrago/markasso/pull/164)).** The main menu has Markasso for AI agents next to Markasso for Mac, and the site now has a sitemap.

### Fixed
- **Live session hints ([#163](https://github.com/AlbertoBarrago/markasso/pull/163)).** The Connect AI agent dialog and the Draw together tip point to the controls at the top right, where live sessions start, instead of the More tools menu.
- **robots.txt ([#164](https://github.com/AlbertoBarrago/markasso/pull/164)).** It ended with the app's page; it now lists the sitemap.

### Changed
- **Tests ([#162](https://github.com/AlbertoBarrago/markasso/pull/162)).** The flowchart symbol tool and the Shift and cancel cases of the shape tools are covered: statement coverage is above 80%.

---

## [1.23.0] - 2026-11-16

### Added
- **AI agents up front ([#158](https://github.com/AlbertoBarrago/markasso/pull/158)).** The welcome card says Markasso is the whiteboard your AI agents draw on and has a Connect AI agent button under Start drawing. The page title, description and sharing previews, and the Cloud page, lead with agents too.

### Changed
- **Starting a live session ([#160](https://github.com/AlbertoBarrago/markasso/pull/160)).** The Start live session button stays in place and pulses while the room connects, instead of disappearing. Invite AI agent, People and your name then spring into the top-right bar, and "Link copied" shows after them. With reduced motion turned on, the controls appear without animation.

---

## [1.22.4] - 2026-11-15

### Fixed
- **Edits the live room refuses ([#150](https://github.com/AlbertoBarrago/markasso/pull/150)).** When the room refuses an edit (too large, too many at once, room board full, or not applicable), you now get a notice, instead of quietly seeing a board the others do not have. Images added during a live session are scaled down so they fit and reach everyone; drawings outside a session keep the original image.
- **Long gestures in live sessions ([#148](https://github.com/AlbertoBarrago/markasso/pull/148)).** Moving, resizing or rotating several elements no longer piles up edits that reach the others seconds late.
- **Reconnecting to a full room ([#149](https://github.com/AlbertoBarrago/markasso/pull/149)).** A participant whose connection drops gets back into a room with 20 people, instead of being told it is full because of their own old seat.
- **Bring forward, send backward ([#151](https://github.com/AlbertoBarrago/markasso/pull/151)).** With several elements selected, the layer actions move them as one block whatever order you selected them in. "Send backward" could move an element up.
- **Undo after changing a default ([#152](https://github.com/AlbertoBarrago/markasso/pull/152)).** Changing the default font size, font, alignment or text mode with nothing selected is no longer an undo step, and undoing an older edit keeps the default you chose since.

---

## [1.22.3] - 2026-11-15

### Fixed
- **Your name in a live session ([#142](https://github.com/AlbertoBarrago/markasso/pull/142)).** A long name ends with an ellipsis instead of being cut off mid-letter, and on phones the chip has room for a longer one.
- **Server limits ([#144](https://github.com/AlbertoBarrago/markasso/pull/144)).** Rate limits count an IPv6 connection by its /64, so rotating addresses no longer gets around them. The report form's quota can no longer be exceeded by sending reports in parallel, and the site caps reports per day. Opening live sessions is rate limited per client. The daily cleanup checks cloud boards with a single query and live rooms a page at a time.

### Changed
- **Cleanup ([#143](https://github.com/AlbertoBarrago/markasso/pull/143), [#145](https://github.com/AlbertoBarrago/markasso/pull/145)).** Unused commands, app state and styles are gone, and releases fail on a lint issue instead of fixing it on the build machine.

---

## [1.22.2] - 2026-11-15

Completes 1.22.1, which was deployed but never got a published release: it carries all of its fixes.

### Fixed
- **Full live rooms ([#141](https://github.com/AlbertoBarrago/markasso/pull/141)).** A room at its size limit no longer rebuilds its whole board for every edit it has to refuse, which slowed the server down.

---

## [1.22.1] - 2026-11-15

A review pass over the whole app: live sessions, cloud boards, selection, undo, export and storage.

### Fixed
- **Live sessions ([#127](https://github.com/AlbertoBarrago/markasso/pull/127)-[#132](https://github.com/AlbertoBarrago/markasso/pull/132)).** The room checks every command it relays and replays, so a malformed one can no longer break the board for everyone who joins. Font and text-mode changes reach the same texts on every client, a reconnect keeps your tool, style and view, and the room keeps the whole board in a compact form instead of dropping its oldest edits. Commands are paced to the room's limit, a large board is seeded in pieces, and leaving sends the last edits first. The client id stays private, and a second tab no longer causes reconnect loops.
- **Your local drawing ([#125](https://github.com/AlbertoBarrago/markasso/pull/125), [#126](https://github.com/AlbertoBarrago/markasso/pull/126)).** Opening a shared or live link asks before it replaces the drawing saved in this browser, and a cloud board never overwrites it. An edit link no longer replaces the saved edit token of a board until the link's token is proven.
- **Selection ([#133](https://github.com/AlbertoBarrago/markasso/pull/133), [#134](https://github.com/AlbertoBarrago/markasso/pull/134)).** A click on an arrow end no longer detaches it, ends follow the pointer while dragged, and locked elements show no handles and stay put on arrow keys. Rotated elements resize along their own axes, lines and arrows no longer offer a rotation handle, and rotated elements are no longer cut off in exports.
- **Keyboard and clipboard ([#135](https://github.com/AlbertoBarrago/markasso/pull/135)).** Shortcuts stay off while a dialog is open, Cmd/Ctrl+F only opens the search, Shift+0 and the layer shortcuts work on every keyboard layout (⌥⌘[ / ] on Mac), Cmd/Ctrl+X cuts, and pasting into a text field no longer pastes on the canvas too.
- **Undo ([#136](https://github.com/AlbertoBarrago/markasso/pull/136)).** Undo no longer records steps that change nothing, keeps your tool choices, undoes a text edit in one step, and Bring to front keeps the stacking of the selection. Code blocks keep their indentation when edited.
- **Blocked browser storage ([#137](https://github.com/AlbertoBarrago/markasso/pull/137)).** The app and the Cloud page start with site data blocked, and warn that the drawing is not kept across reloads.
- **SVG export ([#138](https://github.com/AlbertoBarrago/markasso/pull/138)).** SVG follows the current theme like PNG, and exports code blocks, rotated labels, underline and strikethrough, rounded rhombus corners and line caps as drawn. Dotted strokes no longer produce an invalid file.
- **Cloud boards ([#139](https://github.com/AlbertoBarrago/markasso/pull/139)).** A board that no longer exists takes you back to your drawing instead of an empty read-only canvas, Save to cloud can be retried after a failure, and Enter confirms dialogs with a text field. The command palette names Select all correctly and asks about the background when exporting an image.

---

## [1.22.0] - 2026-11-12

### Added
- **Floating style bar ([#120](https://github.com/AlbertoBarrago/markasso/pull/120)).** Settings > Preferences now let you choose where style controls live: the context panel, as before, or a compact bar floating above the selection, or next to the toolbar while a drawing tool is active, as in the Mac app. More styles opens the full panel. The bar hides while you drag or type and is desktop only.
- **Right-click menu.** Right-click an element to cut, copy or paste it, copy it as PNG or SVG, add or edit its text, copy and paste its style, change its layer order, group or ungroup, duplicate, lock or delete it. On empty canvas it offers paste and select all. Paste style is also on Ctrl/⌘+Alt+V.

### Fixed
- **Arrows inside a box ([#121](https://github.com/AlbertoBarrago/markasso/pull/121)).** An arrow drawn below an unfilled rectangle, ellipse, rhombus or flowchart shape can be selected and labelled: a click or double click on its stroke picks the arrow instead of the shape around it. Near the shape's outline, or when the shape is filled, the shape still wins.

### Changed
- **What's New.** The notice now opens with the floating style bar and the right-click menu, next to Markasso Cloud and the Mac app.
- **Locked elements.** Deleting from the style panel now skips locked elements, like the Delete key.

### Removed
- **Share to X, Reddit and Bluesky.** The Share menu entry now copies the board's link directly, like the Command Palette; the social compose shortcuts are gone.
- **Mobile share button.** The share button in the bottom bar on phones and tablets is gone: copying the link and the Cloud actions are in the main menu, and during a live session the people list now sits in the top-right corner, as on desktop.

---

## [1.21.1] - 2026-11-10

### Fixed
- **Cloud saves.** Local edits respect retry delays after rate limits and service failures, and a save whose reply was lost no longer reports a conflict when the cloud already holds the same elements.
- **Text editing and undo.** Committing text before another tool handles a canvas press keeps text edits separate from moves and cancelled drags.
- **Undo during a drag.** Undo and redo pressed while dragging cancel the gesture and restore where it started, instead of leaving one undo step per movement.
- **Icon pack import.** A stored ZIP entry is limited by its actual size, not only by the size it declares.

---

## [1.21.0] - 2026-11-09

### Added
- **Ask the AI agent in a live session ([#108](https://github.com/AlbertoBarrago/markasso/pull/108)).** With a Markasso Cloud licence stored in the app, an **Ask** button appears next to each AI agent in the People panel. Your request goes to that agent only, and its progress (sent, seen by the agent, answered) and its replies show up under its name. Without a licence the button does not appear and the room refuses requests. Agents need `@markasso/mcp` 0.7.0 or later, which adds `live_wait_request` and `live_reply`.

### Changed
- **A roomier request box ([#110](https://github.com/AlbertoBarrago/markasso/pull/110)).** The request box grows with its text, shows the key hint below it and has a Send button, handy on mobile where Enter adds a new line.
- **What's New.** The notice now opens with requests to AI agents, next to Markasso Cloud and the Mac app.

---

## [1.20.0] - 2026-11-06

### Added
- **Boards panel for Markasso Cloud ([#100](https://github.com/AlbertoBarrago/markasso/issues/100)).** Cloud, then Boards lists the cloud boards created or opened in this browser, grouped by day, with search and thumbnails. From each row you can open a board, copy its read or edit link, rename it, remove it from the list, or delete it from the cloud. The list stays in your browser: nothing new is stored on the server.

### Changed
- **Live controls on the top right ([#102](https://github.com/AlbertoBarrago/markasso/issues/102)).** Start a live session and invite an AI agent from the top-right corner, next to People and your name, instead of the toolbar menu. Leave the session from the People panel, which now stays visible for the whole session.

### Fixed
- **Translations.** The People panel and the search entry on the welcome card now follow the app's language.

---

## [1.19.0] - 2026-11-06

### Changed
- **Zoom controls on the bottom right.** The zoom panel now sits in the bottom-right corner, under the minimap.
- **Aligned top corners.** The settings button and the top-right controls sit at the same height as a toolbar docked at the top, as they already did at the bottom.
- **Light theme, readable everywhere.** The Mermaid import dialog, the People panel, the live name field, modal backgrounds and scrollbars now follow the light theme. Secondary text is a dark grey again, so it stands apart from primary text, and warning and delete colors keep their contrast.
- **Canvas in both themes.** The grid, the selection handles, snap and anchor highlights, the eraser trail, code blocks and the minimap now show on a light canvas too. Black drawn in the light theme is shown light in the dark theme (unless it sits on its own fill), just as the dark theme's default ink already turned black in the light theme.

### Removed
- **Undo/redo panel.** The floating undo and redo buttons and their setting are gone. Undo and redo stay on Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z, the command palette and the mobile bottom bar.

### Fixed
- **Text editing while you scroll ([#93](https://github.com/AlbertoBarrago/markasso/issues/93)).** The text being edited now moves and zooms with the canvas instead of staying stuck on screen, keeps the color the canvas draws it with, and no longer covers the toolbar and the style panel.

---

## [1.18.5] - 2026-11-06

### Fixed
- **Mac download.** The Download for Mac button now gives the full package, with the install script that clears the macOS quarantine on first launch, instead of the update archive meant for the app's own updater.

---

## [1.18.4] - 2026-11-06

### Added
- **Cloud boards follow changes made elsewhere.** An open cloud board picks up what was saved in the Mac app or in another tab: when you come back to the tab, and every 30 seconds while it is visible. The change arrives as one step you can undo, and Markasso waits while you drag or type. If you changed the board here too, the conflict dialog asks which version to keep. Read-only boards follow the cloud as well.

### Changed
- **Lighter cloud checks.** When a board has not changed, the server says so without sending it again.
- **Open in Mac app.** It has its own group in the cloud menu and only shows on Mac desktops.

---

## [1.18.3] - 2026-11-05

### Added
- **New version notice.** When a new version of Markasso is deployed, an open tab shows a notice with a **Reload the page** button. It checks when you come back to the tab and every 15 minutes while it is visible. Your board is saved before the reload.

---

## [1.18.2] - 2026-11-05

### Fixed
- **Open and Save shortcuts.** **Ctrl+O / ⌘O** opens a `.markasso` file in the board and **Ctrl+S / ⌘S** saves it. Before, Chrome kept its own shortcuts: Open showed the file as raw JSON in a new tab and Save downloaded the web page.
- **Open from the command palette.** New **Open file** entry next to Save.

---

## [1.18.1] - 2026-11-05

### Changed
- **What's new.** The notice opens once more for 1.18 and presents Markasso's own dialogs next to Markasso Cloud and the Mac app.

---

## [1.18.0] - 2026-11-05

### Changed
- **Markasso's own dialogs.** Confirmations and notices use the app's card dialog instead of the browser's popups, translated and themed, with Escape to cancel. Destructive actions are drawn in red and start on Cancel.
- **Clear canvas.** The menu and the command palette ask the same way, and the dialog says the truth: **Ctrl+Z / ⌘Z** brings everything back.
- **Image export.** PNG and SVG exports ask for **Transparent** or **With background**, and can now be cancelled.
- **Icon packs.** Deleting an imported pack asks in the same dialog.
- **Share from the command palette.** Copies the link with the same confirmation as the menu, showing the link to copy when the clipboard is unavailable.

### Fixed
- **Import errors.** An invalid `.markasso` file or a Mermaid diagram that cannot be parsed is reported in your language, with the parser's own message under it.

---

## [1.17.3] - 2026-11-05

### Changed
- **Maintenance.** No visible changes: unused helpers and stale translation keys are removed, and the codebase is formatted consistently.

---

## [1.17.2] - 2026-11-05

### Fixed
- **Licence check.** A valid key pasted in **Menu → Cloud → Licence** is confirmed right away with confetti, instead of always waiting for the next save to be checked. First shipped in 1.17.1, whose GitHub release was not published.
- **Release pipeline.** The lint step passes again on the site animations.

---

## [1.17.1] - 2026-11-05

### Fixed
- **Licence check.** A valid key pasted in **Menu → Cloud → Licence** is confirmed right away with confetti, instead of always waiting for the next save to be checked.

---

## [1.17.0] - 2026-11-04

### Added
- **Markasso Cloud.** Boards in sync between the web and the Mac app, and AI agents drawing with you in live sessions, for 5 € a month or 48 € a year, without an account. Sold through Polar: the licence key arrives by email and lives in the Polar customer portal. **Menu → Cloud** saves a board to the cloud and copies its read and edit links; reading cloud boards stays free. The `/cloud` page has the plans, the checkout and what happens after paying.
- **Licence check with confetti.** A pasted key is checked before it is stored: a valid one celebrates, a wrong or expired one is refused with a clear message. Without a licence the Cloud menu shows a short note, the licence entry and **Subscription and pricing**; the cloud actions appear once a key is stored.
- **AI agents in live sessions need a licence.** Agents (non-browser peers) join a live room only with a valid Markasso Cloud key, sent by the MCP server from `MARKASSO_LICENSE`. Live sessions between people stay free. **Invite AI agent** says why it is unavailable.
- **Leave a live session.** During a session, **⋯ More tools → Leave live session** closes it for you: the board stays as a local copy and a reload no longer rejoins.
- **Markasso for Mac.** The `/mac` page presents the native app (macOS 26 or later, Apple Silicon and Intel) with a download link that always serves the latest build, and the install steps for a build that is not notarized yet. Mac users see a small banner, and the menu has a **Markasso for Mac** item.
- **Support.** `assistenza@markasso.it` on the `/cloud` page and in the licence messages.

### Changed
- **Cloud menu.** Grouped with separators (saving, the open board, the account), one icon per action, the licence state shown as **Active**.
- **What's new.** The notice presents Markasso Cloud, the Mac app and leaving a live session, and sits in the upper part of the screen.
- **Repository links.** They point to the renamed `AlbertoBarrago/markasso` repository.

---

## [1.16.2] - 2026-11-03

### Fixed
- **Report category dropdown.** The chevron sits 12 px from the right edge, centered vertically, with room reserved for the selected text in both themes.
- **Code block editing.** The editor matches the code block's appearance, preserves its size and line height, and scales its padding, border and minimum width with zoom.
- **Menus on narrow screens.** Submenus expand inline when they do not fit beside the panel. The Preferences shortcut no longer opens the menu over a modal dialog.

### Added
- **Native port verification tools.** Fixture generators, a `.markasso` round-trip corpus and a compatibility checker support validation of the native macOS port.

---

## [1.16.1] - 2026-10-28

### Fixed
- **Minimap matches the board.** Connectors follow the shapes they link, so boards drawn by AI agents no longer show stray bars, elements line up with the viewport frame instead of sitting off-center, and lines and arrows appear as lines rather than boxes.

---

## [1.16.0] - 2026-10-28

### Added
- **Connect an AI agent.** **Menu → Connect AI agent** (also in the command palette) shows how to add the Markasso MCP server to Claude Code, Codex, Claude Desktop, Gemini CLI and LM Studio, one tab per client with a copy button, plus example prompts and a link to the full setup and security notes.
- **Invite an AI agent into a live session.** During a live session, **⋯ More tools → Invite AI agent** copies a prompt with the session link: pasted into an MCP-enabled agent, it joins the board and draws with you.
- **Discoverability.** A new idle tip points to the agent setup, the What's new notice covers AI agents and tips, and the manual (English and Italian) has an "AI Agents (MCP)" section.

---

## [1.15.0] - 2026-10-27

### Added
- **Tips while you pause.** After about 20 seconds of inactivity a short tip appears above the toolbar: a shortcut or feature you have not used yet (command palette, search, duplicate, group, library, live sessions and more), chosen for what is on the board. Tips retire once used or after three showings, appear at most once a minute, never while typing or with a menu open, and not on touch devices. **Show tips** in Preferences turns them off. They are translated in all eight languages, including the startup hint about `?`, which was English only.

---

## [1.14.1] - 2026-10-27

### Changed
- **Label fonts have one set of defaults.** Shape, icon and connector labels read their default size and font from a single module, shared by the canvas, the SVG export, the label editor and the MCP server. Nothing changes on screen.
- **AI agents can size text.** With MCP server 0.4.0, agents set the font size of text, shape, icon and connector labels, so a diagram can have a real heading.

---

## [1.14.0] - 2026-10-27

### Added
- **Direct Preferences shortcut.** Cmd+, on macOS and Ctrl+, elsewhere opens the main menu directly on Preferences; the shortcut is shown in the menu and documented in the guide.
- **Live connection indicator.** A small red dot beside the live name pulses only while connected, and remains static with reduced motion enabled.
- **Sticky notes in the toolbar (N).** Notes show their background immediately during editing, keep their box size, wrap and grow with the text, and have 12 px of internal padding on the canvas and in exports.
- **Six magnetic toolbar positions.** Dock the toolbar at the top or bottom, aligned left, center or right. Dragging shows arrows, a destination preview and a short guide. Click-to-place and arrow keys work too; Home or double-click restores bottom-center, and Escape cancels positioning. The saved dock adapts to visible controls and panels.
- **Corner controls.** Zoom and undo/redo panels sit in the bottom corners and are visible by default; Preferences can hide each one, with settings remembered across sessions. The minimap moves above the history panel when both are visible. Touch layouts do not show them, since the bottom bar already has undo/redo and zoom is a pinch.
- **View shortcuts.** Press `M` to toggle the minimap and `Ctrl+Plus` / `Ctrl+Minus` to zoom the canvas. Manuals and the `?` shortcut reference include them and the toolbar docking keys.
- **Updated What's New notice** covering the toolbar, quick actions, optional controls and sticky notes in all eight languages.

### Fixed
- **Hints follow the toolbar**, above it when docked at the bottom and below it when docked at the top, with space reserved on the inside of the viewport.
- **Reset zoom (100%) stays on one line** in Preferences.
- **Grid styles are hidden when the grid is off**, including keyboard menu navigation.

### Changed
- **A drawing-focused toolbar.** Hand, select, shapes, arrow/line, pen, text, sticky note and eraser are visible when space permits. A keyboard-accessible More tools menu contains presets, the library, Mermaid import and image insertion, followed by a quick action to start a live session. On narrow windows it also receives secondary tools; basic shapes and connectors remain visible.
- **Zoom and undo/redo move to corner panels**, outside the drawing toolbar. The minimap remains independently toggleable.
- **Accessible toolbar tooltips.** Toolbar buttons show their name and shortcut in a tooltip on hover and on keyboard focus, instead of the browser's native one. Escape dismisses it, it stays open while the pointer moves onto it, and screen readers announce it as the button's description.
- **One menu in the top-left island.** The menu button shows a gear instead of the hamburger and holds file, export, share and preference actions; the top-right corner now only shows your live name and the people in a live session.
- **Export lives in the main menu.** The PNG and SVG entries of the menu are replaced by an Export submenu with PNG, SVG and HTML; saving as .markasso stays its own entry.
- **Share stays in the main menu**, after Export, for copy link, X, Reddit and Bluesky. Starting a live session is a direct More tools action, using your stored name or a random animal name; the live name chip shows the name peers see and edits it.
- **One place for insertion actions.** More tools lists presets, library, Mermaid import and image insertion in that order, with live collaboration in a separate group. The settings menu no longer duplicates them; the same actions are available on touch devices.
- **The main menu follows the WAI-ARIA menu pattern.** Export, share, preferences and language open as submenus on the right, on hover, click or the Right arrow. The arrow keys, Home and End move through the items, typing a letter jumps to the next item starting with it, Left or Escape closes a submenu, Escape closes the menu and returns focus to its button; Tab moves to the support and GitHub footer controls. Grid, minimap, grid type, canvas background, theme and language are announced as checkable items, and the language picker is a list instead of a dropdown.
- **The library sidebar reaches the top of the screen**, now that the top-right corner is free.
- **Shadows in the light theme.** Islands, panels and menus keep their shadows in the light theme too.

### Removed
- **The once/continuous label next to the tool lock button**, on desktop and mobile: the lock button already shows the mode.
- **The second toolbar row on narrow desktop windows**, replaced by the docked toolbar.
- **More tools stays open when the window resizes**, for example when a virtual keyboard appears; it only closes when the tools it lists change.
- **Translations:** the live link toast is translated in all eight languages, and unused strings are removed.
- **Shape labels wrap where you type them.** The label editor, the canvas and the SVG export share one wrap width per shape, so text breaks at the same points after editing; overlong words break inside the shape instead of overflowing. Editing a label that has no font of its own keeps the size and font it is drawn with.

---

## [1.13.3] - 2026-10-23

### Added
- **GitHub link in the menu.**

### Fixed
- **Connector labels stay readable.** Each label sits on a stretch of its own connector, away from other connectors, other labels and shapes, and is drawn on top with a solid background.
- **Connectors respect icon labels.** Arrows attach below or around an icon's label (wrapped lines included) instead of crossing the text, and elbow routes turn clear of it.
- **Elbow connectors run straight between nearly aligned shapes**, instead of making a small step.
- **SVG export matches the canvas.** Straight connectors stop at the shape border and follow moved shapes, straight connector labels and rhombus text are exported, labels wrap like on the canvas, rectangle corners are rounded.
- **Top bar on small screens.** On phones the top islands no longer overlap; on narrow desktop windows the tools move to a second row.

---

## [1.13.2] - 2026-10-23

### Fixed
- **Undo is per-user and stays in sync in live sessions.** Undo, redo and a cancelled drag revert only your own changes and reach everyone in the room, so a peer's (or an AI agent's) edits made in the meantime are kept. Before, they could be wiped on your screen, another participant's undo reverted your last action instead of theirs, and people joining later saw undone changes come back. If someone changed the same property after you, their change wins.

---

## [1.13.1] - 2026-10-21

### Added
- **What's new notice.** Visitors see the highlights of the release once (AI agents via MCP, flowcharts and connectors, icon library, text resize), with a link to the release notes. It is skipped when arriving from a shared or live link, so invited people see the board first.

### Changed
- **The interface follows the browser language.** Without a language picked in Settings, Markasso uses the first supported language of the browser and falls back to English (it used to default to Italian). The page `lang` attribute follows it.

---

## [1.13.0] - 2026-10-21

### Added
- **MCP server for AI agents.** A new `mcp/` package lets Claude, Codex, Gemini and local models (e.g. Gemma in LM Studio) work with Markasso diagrams through the [Model Context Protocol](https://modelcontextprotocol.io). Build it with `pnpm mcp:build`; setup for each client is in [`mcp/README.md`](mcp/README.md).
  - **Document mode:** agents add nodes (shapes, flowchart symbols, generic and Kubernetes icons) and connections by short keys, update or remove them, read the diagram back as compact text, then save a `.markasso` file, export SVG or publish a markasso.it share link.
  - **Live mode:** an agent joins a live session from its `?live=` link and draws on the shared board in real time. People see it in the room and follow its cursor; the agent reads what they drew. Board labels are passed to the model as data, not instructions.
  - Every change goes through Markasso's own reducer and validation, so agent diagrams match hand-made ones and undo works. Vendor icon packs stay out of reach of agents, as their terms require.
- **Layered auto-layout.** Nodes can be arranged in layers, top-to-bottom or left-to-right, following their connections (used by the MCP `diagram_layout` tool).

### Changed
- **Standalone text resizes proportionally.** Dragging a corner of a text box scales the font together with the box; dragging a side keeps the font size and reflows the text. Multi-selections with text keep their aspect ratio from the corners.
- **SVG export is a pure function** of the elements and the canvas color, shared by the app and the MCP server.

### Fixed
- **Elbow connectors pick the side facing the free space.** A floating elbow end between a wide shape and a shape below it no longer cuts across a neighbor: the side is chosen by the gap between the two shapes, as in draw.io.
- **Remote changes no longer steal your selection.** Elements created by another participant in a live session were selected on your screen; your selection now stays as it was.

---

## [1.12.1] - 2026-10-21

### Added
- **Connector routing and arrowhead styles on mobile.** The touch style sheet now offers the same routing (straight / elbow) and start/end head styles as the desktop panel.

### Fixed
- **Shapes stay editable after editing a label.** Editing a shape or connector label switched to the text tool and left it active, so the next clicks created text or reopened labels instead of selecting, and shapes (most visibly in the presets, e.g. the mind map) could no longer be moved, resized or restyled. Closing the editor (click elsewhere, `Esc`, `Enter` on connectors) now brings back the previous tool, and a click on the canvas closes the editor before it is handled, on touch devices too.
- **Live session messages are translated** in German, Spanish, French, Japanese, Portuguese and Chinese.
- **The manual's Mermaid section** describes the current Mermaid engine.

---

## [1.12.0] - 2026-10-21

### Added
- **Flowchart shapes.** Eight standard flowchart symbols, inserted from the Library sidebar or drawn with the shape tool (`S`): start/end, data (I/O), document, database, predefined process, preparation, manual input and delay.
  - Pick the symbol in the Library, the command palette, or the context panel, which also switches the symbol of selected shapes in place (undoable).
  - Shapes support labels, fill, stroke styles, hand-drawn roughness, rotation, PNG/SVG export and live sessions.
  - Connectors snap to the real outline of each symbol (the slanted side of a data block, the wavy edge of a document, the cylinder caps of a database).
  - Every symbol is defined once as a parametric outline; bounds, snapping, rendering, export and toolbar icons are all derived from it.
- **Connection ports.** While drawing or dragging a connector end, shapes show four ports (top, right, bottom, left). Dropping the end on a port pins it there: it stays on that point when the shape is moved, resized or rotated. Dropping anywhere else on the border keeps the floating behavior, where the end slides along the border to face the other side.
- **Elbow connectors.** Lines and arrows can be routed orthogonally (context panel, "Routing"). The route is recomputed from the two ends: attached ends leave their shape with a short stub, floating ends move to the mid-side port facing the other end, and labels sit at the middle of the route. Elbow connectors export to SVG with their full route.
- **Arrowhead styles.** Each end of a line or arrow can use an open head, a hollow or filled triangle, a hollow or filled diamond, or a circle (context panel, "Start head" / "End head"), covering UML inheritance, aggregation and composition. Closed heads cut the line out of their area, so hollow heads stay hollow on any background, including transparent PNG and SVG exports.

- **Architecture icons.** A new icon element ships with Markasso's own set of 20 generic architecture icons (server, database, cache, queue, storage, load balancer, firewall, router, network, API, container, function, browser, mobile and desktop apps, user, users, external system, secret, document). Icons follow the stroke and fill colors, the theme and rough mode, keep their proportions in any box, carry a label below, expose connection ports and export to SVG.
  - Icons from vendor packs imported by the user (coming next) are embedded in the diagram and are never recolored or rotated, as the vendors' terms require.

- **Library sidebar.** Shapes and icons live in a searchable sidebar on the right, modeled on Excalidraw's library: toggle it with `I` or the library button in the top-right toolbar. Click an item to insert it at the center of the view, or drag it onto the canvas; recently used items are listed first. On touch devices it opens as a bottom sheet from the tools menu. Icons are also reachable from the command palette (`Ctrl/Cmd+K`, "Icon: ...").
- **Kubernetes icons.** The official Kubernetes icon set (39 icons: control plane, nodes, workloads, networking, storage, config and access control) is available in the Library. It loads on demand in a separate chunk the first time its section is opened or searched, so the initial bundle is unchanged. Bundled under Apache-2.0, see `THIRD_PARTY_NOTICES.md`.
- **Import vendor icon packs (AWS, Azure, Google Cloud).** Their icons can't be redistributed, so Markasso doesn't ship them: download the official ZIP from the vendor ([AWS](https://aws.amazon.com/architecture/icons/), [Azure](https://learn.microsoft.com/azure/architecture/icons/), [Google Cloud](https://cloud.google.com/icons); the Library links to these pages) and import it from the Library ("Import icon pack"). The ZIP is read in the browser (no dependency, built on the platform's `DecompressionStream`), each icon is kept once (the largest size variant), named and grouped by the vendor's own categories, and its SVG is sanitized. Packs stay in this browser (IndexedDB) and can be deleted; only the icons placed in a diagram are embedded in it, so shared diagrams render for everyone. Vendor icons are never recolored or rotated.
- **Connectors stop under icon labels.** An arrow attached to the bottom of a labeled icon now ends below the label instead of crossing it.

### Fixed
- **Hidden elements no longer catch connector snaps.**
- **Arrows from Mermaid import and presets show the stroke style and roughness options** in the desktop context panel, as they already did on mobile.
- **Images redraw as soon as they finish loading** instead of keeping their placeholder until the next interaction.
- **SVG export centers shape labels vertically**, matching the canvas.
- **Hover highlight follows connected lines.** Hovering a line or arrow bound to shapes highlighted its stored endpoints instead of the drawn ones; it now traces the actual path, including elbow routes.

---

## [1.11.0] - 2026-10-19

### Changed
- **Mermaid import runs on the real Mermaid engine.** The hand-rolled parser and layout engine are gone, replaced by [`@excalidraw/mermaid-to-excalidraw`](https://github.com/excalidraw/mermaid-to-excalidraw) on top of the official `mermaid` package. Some features are worth adopting rather than reinventing: this one had already cost someone else far more hours than it would ever be worth re-spending here.
  - Flowcharts (including subgraphs and all node shapes), sequence, class, state and ER diagrams are converted to native, editable Markasso shapes with Mermaid's own layout.
  - Every other Mermaid diagram type (gantt, pie, gitGraph, mindmap, timeline, ...) is inserted as an SVG image instead of being rejected. gitGraph, previously converted to native shapes, now arrives as an image.
  - The Mermaid engine is lazy-loaded on the first import, so the initial bundle is unchanged.
  - The insert dialog stays open on a syntax error (showing Mermaid's error message) so the source can be fixed in place.
  - Pasting Mermaid text is recognized for all diagram types, not just `graph` / `flowchart` / `sequenceDiagram` / `gitGraph`.
- **First runtime dependency.** The core stays dependency-free; isolated, lazy-loaded features may now use a dependency when it saves re-solving a solved problem.

### Fixed
- **Live sessions keep each user's default style** and apply `APPLY_STYLE` deterministically across peers.
- **A remote `CREATE_ELEMENT` no longer hijacks a peer's `lastCreatedId` fallback.**
- **The people island is hidden entirely** when no other participants are present.

---

## [1.10.4] — 2026-09-02

### Fixed
- **No empty people button when alone** — the "people" button now appears only while a live session is connected **and** at least one other participant is present. Previously it showed as an empty dot for the host with nobody else in the room.

---

## [1.10.3] — 2026-09-02

### Fixed
- **Canvas background color now updates** — changing the board background color in Settings didn't repaint the canvas because the renderer caches the background and `applySettings` never invalidated that cache (a regression from the theme-cache perf work). It now invalidates the cache, so the new color appears immediately.

---

## [1.10.2] — 2026-09-02

### Fixed
- **Name input closes on confirm** — editing your name in the toolbar/mobile chip now closes the input on Enter (confirm) or Esc (cancel). Previously the chip was detached from the DOM when the input replaced it, so the input stayed open after confirming.

---

## [1.10.1] — 2026-09-02

### Fixed
- **No empty people button without a live session** — the "people" button (and name chip) are now shown only while a live session is actually connected, and hidden again on disconnect, instead of being revealed on page load for link-joiners. No more stray dot between Share and Export when there is no live session.

---

## [1.10.0] — 2026-09-02

### Added
- **Connected people list** — a new "people" button (toolbar) and a section in the mobile share sheet list everyone online during a live session, each with a color dot; your own row is editable inline to rename yourself.

### Fixed
- **Name chip visible to everyone** — the editable name chip previously only appeared for the host: the single-slot reveal registry meant the mobile bar's hidden element overwrote the desktop toolbar's, so link-joiners on desktop saw nothing. The registry now supports multiple callbacks, and both the chip and the people button are revealed for any participant (creator or link-joiner).

---

## [1.9.0] — 2026-09-02

### Added
- **Per-user identity in live sessions** — each client now sends a stable `clientId` (a random secret kept in `localStorage`) on connect. The server keys peers by it, so a peer keeps their name/color across reconnects and can only ever modify their own properties; a reconnect with the same `clientId` replaces any stale socket instead of creating a duplicate identity.
- **Daily cleanup of inactive sessions** — a cron trigger (`0 12 * * *`) enumerates every room tracked in the KV index and asks each `SessionRoom` Durable Object to reclaim itself when it has no connected peers and has been idle for 7 days, wiping its persisted command log.
- **Editable name chip in live sessions** — a small "your name" chip appears in the toolbar (and mobile action bar) while a live session is active; clicking it lets any participant — creator or link-joiner — set or change their own name at any time, broadcast to peers and remembered locally.
- **Animal guest names** — peers without a chosen name now get a fun two-word animal name (e.g. "Sunny Otter") instead of "Guest42".

### Security
- **Server-side enforcement of per-user properties** — the presence handler is keyed by the connection's `clientId`, so a peer can never update another peer's name/color. Per-user drawing settings (stroke color, fill, width, tool) remain ephemeral and are never shared, while the shared scene stays fully collaborative.

---

## [1.8.1] — 2026-09-01

### Fixed
- **Live sessions on mobile / Firefox** — clipboard copy for share/live links now reflects the real result of `navigator.clipboard.writeText` instead of always trusting the legacy `execCommand('copy')` fallback, which could silently report success on Firefox mobile without actually copying anything.
- **Mobile share entry point** — the bottom action bar had no way to copy a share link or start a live session; added a share button with a "Go live" / "Copy link" bottom sheet.
- **Mobile bottom-sheet CSS specificity** — the style and share bottom sheets never appeared on touch because an ID selector's `display:none` always beat the class-based rule meant to show them.
- **Remote cursor on touch** — drawing with touch never broadcast the local cursor (only `mousemove` did), so a mobile participant's pointer was invisible to other peers even though their drawings synced.
- **Live session resilience** — `joinLiveSession` now reconnects with capped exponential backoff on drop, and every entry point (toolbar, mobile bar, shared-link join) shows a toast on disconnect/reconnect instead of silently losing sync.
- **Settings menu on short mobile screens** — the hamburger menu had no height cap or scroll, so entries past the visible area were unreachable; it's now capped to the available space and scrolls.

---

## [1.8.0] — 2026-09-01

### Added
- **Real-time collaboration** — share a live editing session via a `?live=roomId` link; multiple people draw on the same infinite canvas over WebSocket, powered by a Cloudflare Durable Object. Each room gets its own `SessionRoom` DO that serializes commands into the room's log (persisted in DO storage) and relays them to peers in server order.
- **Seeding** — "Share live session" publishes your current board into a new room, so invitees open it already populated.
- **Remote cursors + presence** — other participants' cursors and name tags are rendered on the canvas (screen-space, drawn in the rAF loop); name is set once and remembered in `localStorage`.
- **Convergent undo/redo** — `UNDO` / `REDO` are shared session commands relayed in global order; ephemeral view commands (pan/zoom/selection/tool) stay local per peer.
- **Room limits** — max 20 peers per room, a per-peer command rate limit, and a max message size guard on the Worker.

### Changed
- **Undo model** moved from per-client (A) to shared/convergent (B): undo now propagates across collaborators in server order.
- `History` gained `applyRemote`, `resetForLiveReplay`, and `setOnCommand`; ephemeral-command classification moved to a shared `engine/ephemeral.ts` usable both client- and server-side.

---

## [1.7.4] — 2026-09-01

### Fixed
- **Guide not scrollable on iOS** — the content panel grew beyond the card instead of scrolling (missing `min-height` in the mobile column layout); also re-enabled panning inside the modal and kept safe-area padding from overflowing the card.

---

## [1.7.3] — 2026-09-01

### Fixed
- **Guide on mobile** — the guide panel is now usable on phones and touch devices: it goes full-screen, the sidebar becomes a horizontally scrollable row of section chips, the search field meets tap-target size and no longer triggers iOS zoom on focus, and tables and code blocks scroll inside their own box instead of overflowing.

---

## [1.7.2] — 2026-09-01

### Fixed
- **Guide panel overflow** — long sections could render past the panel's rounded bottom edge instead of scrolling inside it.

### Added
- **Guide navigation** — a sidebar lists every section with a search filter, and the active section is highlighted automatically as you scroll.

---

## [1.7.1] — 2026-09-01

### Changed
- **Guide** — the "Guide" menu item now opens an in-app panel rendering the user manual, instead of linking out to the file on GitHub.

---

## [1.7.0] — 2026-09-01

### Added
- **Report a problem** — a form in the menu lets you send a bug/visual/performance report straight to a public GitHub issue on this repository, no login required.

### Removed
- **Gesture Mode** — the optional webcam hand-tracking feature (selecting, dragging, drawing and deleting shapes via hand poses) has been removed. Despite repeated tuning, the underlying MediaPipe hand-tracking model's own periodic re-detection cycle produced visible cursor/anchor jumps that could not be reliably corrected from application code without breaking legitimate fast-stroke tracking.

---

## [1.6.2] — 2026-08-19

### Fixed
- **Freehand pen tool pausing mid-stroke** — resuming a stroke after a brief pause no longer produces a pressure spike (a sudden thick blob right at the resume point); the stale time gap from the pause is no longer read as "very slow movement"
- **Session autosave data loss** — a single malformed element saved to the browser session (e.g. a corrupted text element) no longer wipes out every other valid shape on the next reload; only the malformed element is dropped

---

## [1.6.1] — 2026-08-18

### Changed
- **Freehand pen tool** — strokes now taper with pressure (real stylus pressure, or synthesized from gesture speed for mouse/trackpad) instead of a constant width; point sampling scales with zoom so curves stay smooth when zoomed in; the live preview no longer lags behind the cursor while drawing
- **Renderer** — canvas theme lookups (background color, dark/light) are now cached instead of re-read from the DOM every frame; elements outside the visible viewport are skipped during render, improving performance on boards with many elements

---

## [1.6.0] — 2026-08-12

### Added
- **Gesture resize** — pinch a corner of the selected element's bounding box to resize it, reusing the same math as the mouse resize handles
- **Gesture rotation** — pinch the rotation handle above a selected element to rotate it, with a wide gesture-friendly hit tolerance
- **Gesture select-all** — hold an open, still hand for ~600ms while idle to select every unlocked element
- **Gesture delete (double-pinch)** — pinch an element, release without dragging it, then pinch it again within half a second to delete it immediately; replaces the earlier fist-hold delete, whose fingertip tracking was unreliable once the hand closed

### Changed
- **Gesture camera frame rate** — raised from 30fps to 60fps to match the inference loop's ceiling
- **Gesture hit tolerances** — now scale with the tracked hand's apparent size, so a smaller or more distant hand isn't less forgiving than one held close to the camera
- **Element resize floor** — now scales with the current zoom instead of a fixed world-space minimum, so an element can no longer be resized down to an invisible sub-pixel size at low zoom

### Fixed
- **Curved gesture strokes** — tracing a curved shape (e.g. a "C") no longer stalls mid-stroke on a single frame of ambiguous hand-pose classification
- **Canvas vanishing below ~13% zoom** — the default dot/line grid's cell count grew as roughly 1/zoom², stalling the render frame for seconds; grid step is now capped so on-screen cell spacing never drops below a fixed floor
- **Zero-area ellipse rendering** — guards against a NaN in the rough-stroke perturbation that could silently drop the whole stroke path
- **Gesture camera field of view** — requesting a 4:3 frame from a typically 16:9 camera cropped the sides of the sensor, narrowing the real horizontal area a hand could move within before tracking dropped; now requests 16:9 at roughly the same pixel count

---

## [1.5.1] — 2026-05-09

### Fixed
- **Arrow connector anchors** — endpoint handles of a selected arrow now sit on the shape's border instead of its geometric center; selection bounding box and rotation handle likewise reflect the true visible extent of the connector
- **Arrow selection with connected shapes** — `drawSelection` and `getRotationHandleScreen` now receive the full element list, so `resolveArrowEndpoints` can locate connected shapes and clip correctly in all cases
- **Border point for rotated shapes** — `getElementBorderPoint` now accounts for element rotation; the computed anchor point lands on the actual rotated boundary rather than the axis-aligned bounding box

---

## [1.5.0] — 2026-05-09

### Added
- **Mermaid gitGraph import** — paste or load a `gitGraph` diagram; branches, commits, and merge arrows are rendered as canvas elements automatically
- **Mermaid import dialog** — replaces the old file-only button with a textarea dialog (paste code directly or load a `.mmd` file); supports Cmd/Ctrl+Enter to confirm

### Changed
- **Grid on by default** — new sessions start with the dot grid visible

### Fixed
- **gitGraph paste** — Ctrl+V with a gitGraph diagram was silently ignored; the global paste handler now recognises `gitGraph` as a valid Mermaid prefix

---

## [1.4.2] — 2026-05-07

### Fixed
- **Text tool font size** — switching away from the text tool now resets the font size to the default (20px), so a large size set on one text element no longer carries over to new elements created later

### Changed
- **Support CTA** — toolbar coffee button replaces the GitHub star button; Buy Me a Coffee is now the primary support action

---

## [1.4.1] — 2026-04-28

### Changed
- **Menu** — "About" CTA replaced with inline version number; About modal removed
- **Star CTA modal** — header now shows the Markasso logo instead of a star; credits text updated
- **Star button pulse** — pulses twice on load and once more after 7 seconds, then stops

---

## [1.4.0] — 2026-04-28

### Added
- **Diagram presets panel** — one-click presets for flowchart, mind map, SWOT, and sequence diagrams
- **Social share dropdown** — share the canvas link to Reddit, LinkedIn, Facebook, and Instagram
- **GitHub star CTA** — toolbar button with support modal (includes Buy Me a Coffee link)
- **Contextual hint bar** — per-tool hints displayed at the bottom of the canvas
- **Lock/unlock button in context panel** — toggle element lock directly from the properties panel
- **Google Analytics** — lightweight usage tracking via GA script

### Changed
- **Menu** — "About" entry replaced with the current version number displayed inline
- **Arrow label UX** — smaller text size, click-on-label to edit, no ghost element on edit start
- **Grid persistence** — grid type and visibility are now persisted across sessions

### Fixed
- Label color decoupled from stroke color; Enter/Esc and text resize behavior corrected
- Backspace delete handler: double-dispatch guard and `contenteditable` protection added
- Mobile: freehand zigzag, style panel rendering, and delete behavior
- Wrong bounding-box calculation for polygon in PNG/SVG export
- `lineCap` control removed from line tool mode panel (not applicable to lines)

---

## [1.2.1] — 2026-04-17

### Added
- **Lock / Unlock shortcut** (`Ctrl+Shift+L` / `⌘⇧L`) — toggle element lock directly from the keyboard
- **Locked-elements toolbar indicator** — padlock badge appears at the right of the tools pill when locked elements are selected; clicking it unlocks them immediately

### Changed
- **Tool-lock icon** — changed from padlock to pin/thumbtack to distinguish it visually from the element-lock padlock
- **Single-key shortcuts guard** — tool hotkeys (`L`, `R`, `A`, etc.) no longer fire when modifier keys (Ctrl/Cmd/Alt) are held, preventing accidental tool switches during modifier combos

---

## [1.1.0] — 2026-04-13

### Added
- **Curve tool** (`C`) — quadratic bezier with draggable control point; supports stroke style, linecap, opacity, roughness
- **Polygon tool** (`O`) — click to place vertices, double-click to close; open or closed polyline/polygon with fill
- **Sticky notes tool** (`N`) — colored sticky with editable text; pick from preset note colors in the properties panel
- **Command palette** (`Ctrl+K`) — fuzzy-search all commands (tools, export, zoom, theme, language, alignment)
- **Element search** (`Ctrl+F`) — search canvas elements by label/content; click result to pan and select
- **Minimap** — collapsible overview panel (bottom-right); click or drag to pan the viewport in real time
- **Share link** — encode the full scene into a URL hash; one click to copy, recipients open the same canvas
- **HTML export** — export canvas as a standalone `.html` file with embedded image
- **Text formatting** — bold, italic, underline, strikethrough for text elements
- **Shadow** — optional drop-shadow on any element (blur, color, offset)
- **Stylus pressure** — freehand strokes record per-point pressure for future variable-width rendering
- **Linecap icons** — flat/round/square linecap buttons now show SVG icons instead of text labels

### Changed
- **Line group button** — split into main (activates last-used tool directly) and chevron (opens flyout to switch curve/polygon/line); no more forced dropdown on every click
- **Mobile tool popup** — curve and polygon now appear after arrow in the mobile tools popup
- **Export dark mode** — all export formats (PNG, SVG, HTML) now read `--canvas-bg` and render the correct background instead of forcing white

### Removed
- **PDF export** — browser `window.print()` approach proved unreliable (blank output) across browsers; removed from toolbar and command palette

### Fixed
- Split button active outline bled onto chevron border causing a double red bar; active indicator moved to the container
- Share toast position adjusted to clear the toolbar island

---

## [1.0.0] — 2026-04-10

First stable release.

### Added
- **Spatial alignment toolbar** — multi-element alignment and distribution controls (align left/center/right/top/middle/bottom, distribute horizontally/vertically)
- **Keyboard shortcuts help dialog** — `?` opens an overlay listing all shortcuts
- **SEO & social sharing** — OG tags and Twitter `summary_large_image` card for link previews

### Improved
- **Mobile toolbox FAB** — cleaner icon, more consistent with desktop toolbar style
- **Tool cursors** — eraser and text tools now use purpose-built cursors instead of fallback defaults

### Fixed
- Canvas hint position adjusted to sit above the bottom toolbar islands on mobile
- Hide fill/background color pickers for line and arrow in the mobile style panel

---

## [0.0.8] — 2026-04-09

### Added
- **Keyboard shortcuts help dialog** — accessible via `?` key

### Improved
- Mobile toolbox FAB icon redesigned for clarity

### Fixed
- Fill and background color controls no longer appear for line/arrow elements in the mobile style panel

---

## [0.0.7] — 2026-04-08

### Improved
- **Text tool — fluid editing (Excalidraw-style)** — clicking to create or edit text no longer shows a dashed outline while typing; `Enter` inserts a newline instead of committing; clicking outside (blur) confirms the text. The element auto-resizes both width and height to fit the actual content after every edit.

---

## [0.0.6] — 2026-04-08

### Fixed
- **Mermaid paste hang on cyclic diagrams** — pasting a flowchart with back edges (e.g. `D --> B` where B is an ancestor of D) caused the layout BFS to loop infinitely, freezing the browser tab. A depth cap (`nodeIds.length`) now guarantees termination; DAG layouts are unaffected.

### Dev
- Added `vitest.config.ts` to decouple the test runner from the Cloudflare Vite plugin, restoring `pnpm test` after the Vite 8 dependency update.

---

## [0.0.3] — 2026-03-31

### Added
- **Mermaid import** — import `.mmd` / `.mermaid` files via drag-and-drop or the new toolbar button; paste Mermaid text directly from the clipboard (`Ctrl+V`)
- Supported diagram types: `graph` / `flowchart` (directions TD, LR, RL, BT) and `sequenceDiagram`
- Node shapes auto-mapped: `[]` → rectangle, `(())` → ellipse, `{}` → rhombus
- Edge types: solid arrows `-->`, dashed arrows `-.->`, plain lines `---`; inline labels preserved
- Viewport auto-fits to the imported diagram after conversion

---

## [0.0.1] — 2026-03-31

### Added
- Initial release
- Zero-dependency whiteboard engine built with vanilla TypeScript and Canvas 2D API
- Drawing tools: Hand, Select, Rectangle, Ellipse, Rhombus, Arrow, Line, Pen (freehand), Text, Eraser
- Infinite canvas with pan (`Alt+drag`, middle-click) and zoom (`Ctrl+scroll`)
- Grid modes: Dot, Line, mm graph paper
- Selection with resize handles, rotation, endpoint editing, multi-select
- Smart arrow connections with border attachment, hover preview, and cascade delete
- Groups (`Ctrl+G`) with nested group editing
- Shape labels (double-click on rect/ellipse), arrow labels, text scaling
- Shift constraints for proportional drawing and angle snapping
- Undo/redo with full command history (`Ctrl+Z` / `Ctrl+Y`)
- Session persistence via `localStorage`; `.markasso` file save/load
- PNG and SVG export with bounding-box auto-fit
- Image import via drag-and-drop, file picker, or `Ctrl+V` paste
- Dark/light/system theme with CSS variables
- Multi-language i18n (8 languages)
- Mobile support with compact action bar and touch-friendly UI
- Keyboard-first workflow with full shortcut coverage
