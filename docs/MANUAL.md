<div align="center">

<img src="../public/markasso-logo-icon.svg" width="80" height="80" alt="Markasso logo" />

<h2>Markasso: User Manual</h2>

<p>A dark-canvas whiteboard for diagrams, notes, and freehand drawing.<br/>
<a href="https://markasso.it">Open the app</a> · <a href="../README.md">Back to README</a></p>

</div>

---

## Getting started

On an empty board Markasso shows where things are: arrows point to the menu (top left), the toolbar and the live session button (top right). In the middle you find a few ways in: open a file, connect an AI agent, or open shortcuts and help (also with `?`). With a Markasso Cloud licence stored, your cloud boards are listed there too. The hints never block the board: they go away as soon as you draw or pick a tool, and come back whenever the board is empty again with the Select tool active.

---

## Tools

Select a tool from the toolbar or press its keyboard shortcut.

| Tool       | Key | Description |
|------------|-----|-------------|
| Hand       | `H` or `Space` | Pan the canvas |
| Select     | `V` or `1` | Select, move, resize, rotate elements |
| Rectangle  | `R` or `2` | Draw rectangles |
| Rhombus    | `D` or `3` | Draw diamond/rhombus shapes |
| Ellipse    | `E` or `4` | Draw ellipses and circles |
| Line       | `A` / `L` or `5` | Draw straight lines and lines with arrowheads |
| Pen        | `P` or `6` | Freehand drawing |
| Text       | `T` or `7` | Add text |
| Sticky note | `N` | Add sticky notes (also available from the command palette) |
| Flowchart shape | `S` | Draw the flowchart symbol last picked in the Library |
| Library    | `I` | Open the Library: flowchart shapes and icons (see below) |
| Eraser     | `0` | Erase elements by clicking or dragging over them |
| Laser pointer | `K` | Point at things with a red trail that fades (**⋯ More tools**) |

There is no separate curve tool: drag the midpoint handle of a line after placement to bend it into a quadratic bezier (see Connector Editing below).

Press `Escape` to return to the Select tool at any time.

### Connector Editing

The **Arrow / Line** connector has its own arrow button on the toolbar (`5`), outside the shapes menu.

- `A`, `L`, and `5` all select the same connector tool.
- Arrowheads are a style of line elements, configurable from the properties panel.
- Drag the midpoint control handle after placement to bend a line into a quadratic bezier.
- Labels on curved connectors now reserve their gap along the actual curve, not along the straight chord.
- **Routing:** switch a connector between **Straight** and **Elbow** (orthogonal) in the properties panel. See Smart Arrow Links below.
- **Arrowhead styles:** each end can use an open head, a hollow or filled triangle, a hollow or filled diamond, or a circle.

The toolbar is dedicated to drawing. On narrow windows, pen, text, sticky note and eraser progressively move into **⋯ More tools**; hand, select, basic shapes and the connector stay visible. The menu lists **Presets**, **Library**, **Import Mermaid** and **Insert image**. Presets insert a grouped diagram at the center of the viewport. Zoom, minimap and undo/redo controls sit in the bottom-left corner.

### Moving the Toolbar

The toolbar starts at the top center. **Menu → Preferences → Toolbar: Top / Bottom** docks it in either band, centered (or as close to the center as the menu, minimap and open panels allow).

The position is remembered between sessions and adapts to the space occupied by the menu, minimap, panels and visible controls. Hints follow the toolbar: above it when docked at the bottom, below it when docked at the top; tool menus open toward the inside of the screen.

On desktop the bottom-right corner shows two small panels (each can be hidden in **Menu → Preferences**: **Show zoom controls**, **Show undo and redo**; **Bottom controls: Left / Right** moves them to the other corner). The first holds the current zoom percentage and the minimap button; next to it, **Undo** and **Redo**. Click the percentage to open the zoom menu:

| Item | Shortcut |
|------|----------|
| Zoom in | `Ctrl+Plus` / `⌘+` |
| Zoom out | `Ctrl+Minus` / `⌘-` |
| Zoom to fit | `Shift+1` (also `F`) |
| Zoom to selection | `Shift+2` |
| Reset zoom | `Shift+0` |

The map button shows or hides the minimap (also `M`), which opens in a card above these panels. On touch devices the panels are not shown: undo/redo is in the bottom bar and you zoom with a pinch.

Open Preferences directly with **Cmd+,** on macOS or **Ctrl+,** on other systems, including while typing.

### Tool Lock

The **pin button** (thumbtack icon) at the start of the toolbar, **Menu → Preferences → Tool lock** or `Q` control what happens after you finish drawing a shape:

- **Unpinned (default):** the tool reverts to Select and the new element is selected: the properties panel opens automatically so you can style it immediately.
- **Pinned:** the drawing tool stays active so you can place the next shape without re-selecting the tool. Useful for drawing many shapes of the same type in a row.

> **Note:** The pin icon (tool lock) is intentionally different from the padlock icon (element lock) to avoid confusion: pin = keep tool active, padlock = element cannot be edited.

---

## Drawing

### Shapes (Rectangle / Ellipse)
Click and drag to draw. Hold `Shift` while dragging to constrain to a square or circle.

### Rhombus (Diamond)
Click and drag to draw a diamond shape. Hold `Shift` to constrain to an equilateral rhombus. Supports fill, stroke, opacity, and roughness like other shapes.

### Line / Arrowheads
Click to set the start point, drag to the end point, release to confirm.
Hold `Shift` to snap the angle to 45° increments.

**Connecting lines to shapes (Smart Links):** hover the line tool over any shape: a highlight and cyan ring appear on the nearest border point. Click and drag to start from that point. Move the end near another shape to connect it. The connector attaches to the border (not the center) and follows the shapes as they move. If you enable arrowheads, the tip follows the final tangent of the bend.

### Curves
There is no separate curve tool. Draw a line, then drag the control point (diamond handle) at its midpoint to bend it into a quadratic bezier. Select the curve and drag any of the three handles to reshape it.

### Pen (Freehand)
Hold and drag to draw. The stroke is automatically smoothed when you release. The pen tool stays active after each stroke so you can keep drawing without re-selecting. Stylus pressure is recorded when available.

### Laser pointer

Pick **⋯ More tools → Laser pointer** or press `K`, then drag: a red trail follows the pointer and fades within a second, so you can point at things while you talk without drawing anything. Nothing is created, undone or saved. In a live session everyone sees the trail, drawn in the color of the person pointing.

### Eraser
Select the Eraser tool (`0`) then click or drag over elements to delete them. The topmost element under the cursor is erased first. Locked elements are skipped. A glowing slash trail follows the cursor for visual feedback. Elements highlight as the eraser passes over them.

### Text
Click anywhere to place a text box and start typing. Press `Enter` to confirm, `Escape` to cancel. Double-click existing text to edit it.

**Formatting:** with a text element selected, the properties panel exposes **Bold**, **Italic**, **Underline**, and **Strikethrough** toggles.

**Code mode:** toggle Code mode in the properties panel to create a monospace block with dark background. Use `Tab` for indentation and `Shift+Enter` to commit.

**Text alignment:** set left, center, or right alignment per element from the properties panel.

### Sticky Notes

Choose **Sticky note** from the toolbar (or **⋯ More tools** on narrow windows), or press `N`, then click the board. The yellow background appears immediately while you type, with 12 px of internal padding. The note keeps its width, wraps the text and grows taller when needed. `Enter` adds a line; click outside or press `Escape` to commit. Double-click to edit it again. An empty note is removed.

### Shape Labels
Double-click any rectangle or ellipse to add a text label inside it. The label is clipped to the shape's bounds.

### Connector Labels
Double-click any line with arrowheads to add a label along its path. On curved connectors, the blank gap follows the bezier bend.

---

## Library: Flowchart Shapes & Icons

Open the **Library** with `I` or **⋯ More tools → Library**. It is a searchable sidebar, like Excalidraw's:

- **Click** an item to insert it at the center of the view, or **drag** it onto the canvas to drop it where you want.
- **Search** filters every section at once. Recently used items are listed first.
- Sections can be collapsed; icon packs start collapsed to keep the list short.
- On touch devices the Library opens as a bottom sheet from the tools menu.

### Flowchart Shapes
Seventeen standard (ISO 5807) flowchart symbols: **Start / End**, **Data (I/O)**, **Document**, **Database**, **Predefined process**, **Preparation**, **Manual input**, **Delay**, **Manual operation**, **Display**, **Off-page connector**, **Stored data**, **Internal storage**, **Multiple documents**, **Merge**, **Loop start** and **Loop end**. Use the plain shapes for the rest: rectangle for a process step, rhombus for a decision, ellipse for an on-page connector.

- Insert them from the Library, or press `S` and drag to draw the last symbol you picked.
- Double-click a shape to type a label; it is laid out in the symbol's text area.
- With shapes selected, the **Shape** row in the properties panel switches their symbol in place (undoable).
- They support fill, stroke styles, roughness, rotation, PNG/SVG export and live sessions, and connectors snap to their real outline. Several elbow arrows on one side spread out instead of sharing a point.
- A symbol from a newer version of Markasso shows as a rectangle named "Symbol from a newer version" and is kept as is when you save.

### Icons
The **Icons** section holds Markasso's own architecture icons: server, database, cache, queue, storage, load balancer, firewall, router, network, API, container, function, browser, mobile and desktop apps, user, users, external system, secret and document.

- They follow the stroke and fill colors, the theme and the roughness setting, and keep their proportions when resized.
- Each icon carries a label below it (double-click to edit). Connectors attached from below stop under the label.
- They are also available from the command palette (`Ctrl+K`, "Icon: ...").

### Kubernetes Icons
The **Kubernetes** section contains the official Kubernetes icon set (control plane, nodes, workloads, networking, storage, config, access control). It loads the first time you open the section or search the Library. The icons are bundled under the Apache-2.0 license.

### Importing AWS, Azure and Google Cloud Icons
Cloud vendors allow their icons in diagrams but not their redistribution inside tools, so Markasso does not ship them. You download the official pack yourself and import it:

Where to download the official ZIP:

- **AWS:** [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) ("Icon package")
- **Azure:** [Azure architecture icons](https://learn.microsoft.com/azure/architecture/icons/) (accept the terms, then "Download SVG icons")
- **Google Cloud:** [Google Cloud icons](https://cloud.google.com/icons) (core product icons and/or category icons)

Then:

1. In the Library, click **Import icon pack (ZIP)** at the bottom and pick the file. The same download links are shown there.
2. The pack appears as a new section, named after the vendor and grouped by the vendor's own categories. Each icon is kept once, at its largest size.
3. To remove a pack, click the **✕** next to its name.

Good to know:
- Packs are stored **only in this browser** and are never uploaded. Diagrams embed the icons they use, so shared diagrams and exports show them to everyone.
- Vendor icons are never recolored or rotated, as the vendors' terms require; you can still resize them, change their opacity and label color.
- Use them according to each vendor's terms.

---

## Selection

### Selecting elements
- **Click** an element to select it.
- **Shift+click** to add or remove an element from the current selection.
- **Click and drag** on empty canvas for a marquee (box) selection.
- **Ctrl+A** to select all elements.

### Quick actions

**Right-click** an element (or a selection) for its quick actions: cut, copy, add text, copy and paste its style, change its layer, group, lock. Right-clicking an arrow inside a box selects the arrow, not the box.

### Moving
Drag any selected element to move it. When multiple elements are selected they all move together.

**Snap to objects:** while you drag, the corners and center of the selection (side midpoints for ellipses and rhombuses) snap to those of the other elements on screen when they come within 8 pixels, and a thin line with small crosses shows the alignment. It is on by default: toggle it with `Alt+S` (`⌥S` on Mac) or **Menu → Preferences → Snap to objects**, and hold `Ctrl` (`Cmd` on Mac) during a drag to invert it for that drag. Connectors attached to shapes or routed as elbows do not snap. `Escape` during a drag cancels it and puts the elements back.

**Shift+drag or Alt+drag to clone:** hold `Shift` or `Alt` (`⌥` on Mac) and drag a selected element to leave the original in place and drag a copy. If multiple elements are selected, all of them are cloned, except locked ones.

### Resizing
Select an element: eight handles appear around the bounding box. Drag any handle to resize. Hold `Shift` while dragging a corner handle to preserve aspect ratio.

### Rotating
Drag the circular handle above the selection box to rotate. Single elements only.

### Nudging
With elements selected, use the **arrow keys** to move by 1px. Hold `Shift` for 10px steps.

### Deleting
Press `Delete` or `Backspace` to remove selected elements. Locked elements are skipped.

---

## Groups

Group elements so they behave as a unit.

| Action | How |
|--------|-----|
| Group | Select 2+ elements → `Ctrl+G` or click the group button in the toolbar |
| Ungroup | Select grouped elements → `Ctrl+Shift+G` or click the ungroup button |
| Select whole group | Click any member |
| Enter group (select individual) | Click a member a second time while the group is already selected |
| Exit group | Press `Escape` to return to whole-group selection |

---

## Alignment

With two or more elements selected, the **alignment toolbar** appears above the selection. It lets you align and distribute elements in one click.

| Action | Description |
|--------|-------------|
| Align left | Align left edges to the leftmost element |
| Align center (H) | Center horizontally |
| Align right | Align right edges to the rightmost element |
| Align top | Align top edges to the topmost element |
| Align middle (V) | Center vertically |
| Align bottom | Align bottom edges to the bottommost element |
| Distribute horizontally | Space elements evenly across the horizontal axis |
| Distribute vertically | Space elements evenly across the vertical axis |

---

## Lock

Lock elements to protect them from accidental edits.

- **Lock:** select elements → click the lock button in the context toolbar, or press `Ctrl+Shift+L` (`⌘⇧L` on Mac).
- **Unlock:** select the locked element → click the unlock button, or press `Ctrl+Shift+L` again.

When the selection contains locked elements, a **padlock indicator** appears at the right end of the toolbar pill. Clicking it unlocks the locked elements in the selection directly.

Locked elements:
- Remain fully visible
- Can be clicked to select (useful for inspecting style or unlocking)
- Cannot be moved, resized, deleted, or connected to

---

## Smart Arrow Links

Lines with or without arrowheads can be permanently connected to shapes.

**Creating a link:**
1. Select the line tool with `A`, `L`, or `5`.
2. Hover over a shape: it highlights and shows a cyan ring on the border. Click to start from that border point.
3. Drag to another shape: its border highlights too. Release to connect.
4. The connector is now live: move either shape and the line follows, always attaching at the correct border point.
5. After the connector is placed the tool automatically returns to Select.

**Editing a link:**
Select the arrow → drag either cyan endpoint handle. Drag near a shape to reconnect, or drag away from all shapes to disconnect.

**Disconnecting:** drag an endpoint handle away from the connected shape and release in empty space.

**Deleting a linked shape:** deleting a shape automatically removes all arrows and lines connected to it.

**Connection ports:** while drawing a connector or dragging one of its ends near a shape, four ports appear (top, right, bottom, left). Drop the end on a port to **pin** it there: it stays on that point when the shape is moved, resized or rotated. Drop it anywhere else on the border and it **floats**, sliding along the border to face the other end.

**Elbow connectors:** set **Routing → Elbow** in the properties panel (with the line tool active, it applies to the next connectors you draw). The orthogonal route is recomputed from the two ends: it leaves each shape with a short straight segment, floating ends move to the middle of the side facing the other shape, and the label sits at the middle of the route.

**Arrowhead styles:** with a connector selected, pick the **Start head** and **End head** style: open, triangle, filled triangle, diamond, filled diamond or circle (UML inheritance, aggregation and composition). Closed heads stay hollow on any background, exports included.

---

## Layer Order

Control which elements appear on top.

| Action | Keyboard | Toolbar |
|--------|----------|---------|
| Bring to front | `Ctrl+Shift+]` | front button |
| Move forward one | - | forward button |
| Move back one | - | back button |
| Send to back | `Ctrl+Shift+[` | back button |

---

## Editing & History

| Action | Shortcut |
|--------|----------|
| Undo | `Ctrl+Z` |
| Redo | `Ctrl+Y` or `Ctrl+Shift+Z` |
| Copy | `Ctrl+C` |
| Paste | `Ctrl+V` |
| Duplicate | `Ctrl+D` |
| Delete | `Delete` / `Backspace` |
| Select all | `Ctrl+A` |
| Lock / Unlock elements | `Ctrl+Shift+L` (`⌘⇧L`) |
| Group | `Ctrl+G` (`⌘G`) |
| Ungroup | `Ctrl+Shift+G` (`⌘⇧G`) |

---

## Style Properties

With an element selected, the **Properties panel** (slider icon in the context toolbar) lets you change:

- **Stroke color** and **fill color**
- **Stroke width**
- **Stroke style:** solid, dashed, dotted
- **Line cap:** flat / round / square (lines, arrows, curves, freehand)
- **Opacity** (0 to 100%)
- **Roughness**: 0 = crisp, higher = hand-drawn / sketchy look
- **Shadow**: blur, color, and offset for a drop shadow
- **Corners**: Sharp or Rounded (rectangles only)
- **Font** and **font size** (text elements)
- **Formatting**: Bold, Italic, Underline, Strikethrough (text elements)
- **Alignment**: left / center / right (text elements)
- **Code mode**: monospace block with dark background (text elements)
- **Note color**: preset palette (sticky notes)

**Floating style bar:** in **Menu → Preferences → Style controls**, choose **Floating style bar** to show the main styles right above the selection or the tool you are using, without opening the panel. **More styles** in the bar still opens the full panel.

---

## Grid

| Action | Shortcut |
|--------|----------|
| Toggle grid | `G` |
| Grid types | Dot / Line / Millimeter (from Settings) |

---

## Navigation

| Action | How |
|--------|-----|
| Pan | Middle-click drag, or hold `Space` and drag |
| Zoom | Scroll wheel, or pinch on trackpad/touch |
| Zoom in / out | `Ctrl+Plus` / `Ctrl+Minus` |
| Fit all elements | `Shift+1` or `F` |
| Zoom to selection | `Shift+2` |
| Reset zoom to 100% | `Shift+0` |
| Toggle all panels | `\` (backslash) |
| Zen mode | `Alt+Z` (`⌥Z` on Mac), or **⋯ More tools → Zen mode**: side panels, live controls, the zoom, minimap and undo / redo controls and the empty-board hints fade out; the toolbar stays. **Exit zen mode** at the bottom brings them back |
| Minimap | Map button in the bottom-right corner (or left, from Preferences), or `M`: click or drag the minimap to pan |

---

## Command Palette

Press `Ctrl+K` to open the command palette. Type to fuzzy-search all available actions: export formats, tool switches, zoom levels, theme changes, language settings, and alignment operations. Use `↑` / `↓` to navigate and `Enter` to execute. Press `Escape` to dismiss.

---

## Element Search

Press `Ctrl+F` to search elements on the canvas by their label or text content. Select a result to pan the viewport to that element and select it. Press `Escape` to close. Hidden on touch/mobile devices.

---

## Minimap

A small overview card above the bottom controls shows all elements at a reduced scale. The blue rectangle represents the current viewport. Click anywhere on the minimap to jump there; drag to pan continuously. Click the map button next to the zoom percentage, press `M`, or use **Show minimap** in the main menu's Preferences, to show or hide it.

---

## Tips

After about 20 seconds without activity, a short tip appears above the toolbar: a shortcut or a feature you have not used yet, picked for what is on the board (for example `⌘F` to search once there are several elements, `⌘D` to duplicate while something is selected). Any click, key or scroll hides it. A tip stops appearing once you use what it suggests, or after it was shown three times, and at most one tip shows per minute. Tips never appear while you type or while a menu or dialog is open, and not on touch devices. Turn them off with **Show tips** in **Menu → Preferences**.

---

## Share Link

Choose **Menu → Share** to publish a snapshot of the board and copy a short link to the clipboard. Anyone who opens it sees the same canvas, ready to keep editing their own copy. Share links are stored on markasso.it for 90 days; when the server cannot be reached, the whole scene is encoded in the link instead.

---

## Live Sessions

Choose **Start live session**, the button at the top right, to open a shared board. Its link is copied to the clipboard; people opening it can draw with you. While the room connects the button pulses in place, then **People** and your name take its place. To leave, open **People** and choose **Leave live session**. Your stored name appears in the top corner, or a random animal name if you have not set one: click it to change it. A small red blinking dot beside the name indicates an active connection; it stays static when reduced motion is enabled. A room is kept for 7 days after its last activity.

---

## AI Agents (MCP)

Claude, Codex, Gemini and local models (for example Gemma in LM Studio) can create, read and edit Markasso diagrams through the Markasso [MCP](https://modelcontextprotocol.io) server, published on npm as `@markasso/mcp` (Node 22+).

Choose **Menu → Connect AI agent**, or `⌘K` then **Connect AI agent**, for the setup of each client with a copy button. For Claude Code and Codex it is a single command:

- **Claude Code:** `claude mcp add markasso -- npx -y @markasso/mcp@latest`
- **Codex:** `codex mcp add markasso -- npx -y @markasso/mcp@latest`

Claude Desktop, Gemini CLI and LM Studio take the same `npx -y @markasso/mcp@latest` command in their `mcpServers` configuration. Then ask the agent to draw, for example "Draw the architecture of a checkout service with icons and give me a share link".

**Drawing together with an agent:** start a live session, then open **People** at the top right and choose **Invite AI agent**. A prompt with the session link is copied: paste it into your agent and it joins the board, visible in the participant list. Anyone with a live link can edit the board, the agent included, and labels written by others are content the agent reads: keep that in mind when the agent has other powerful tools. Full tool list and security notes: [mcp/README.md](https://github.com/AlbertoBarrago/markasso/blob/main/mcp/README.md).

**Asking the agent from the room:** with a Markasso Cloud licence stored in the app, people in the room see an **Ask** button next to the agent in **People**. Type the request and press `Enter` (`Shift+Enter` for a new line): its status goes from Sent to Seen by the agent to Answered, and the agent's reply shows under its name. Each person can send up to 6 requests a minute, 2000 characters each.

Inviting an agent into a live session needs Markasso Cloud; agents drawing on your own boards outside live sessions are free. More on [markasso.it/agents](https://markasso.it/agents/).

---

## Markasso Cloud

Markasso Cloud keeps your boards in sync across browsers and devices, and lets you invite AI agents into live sessions. It costs 5 € a month or 48 € a year, with no account: you get a licence key. Details on [markasso.it/cloud](https://markasso.it/cloud/).

- **Licence:** paste your key in **Menu → Cloud → Cloud licence**. The key is in the Polar customer portal linked from your purchase email.
- **Save to cloud:** **Menu → Cloud → Save to cloud** turns the current board into a cloud board. From then on changes are saved automatically; a status button at the top right says whether everything is saved, syncing, offline or in conflict.
- **Links:** **Copy read link** shows the board to anyone who has it; **Copy edit link** lets anyone who has it change the board. Cloud boards are public by link: keep the edit link private.
- **Other devices:** open the edit link in another browser or on another device. A read link opens the board read-only: **Duplicate as a new board** makes your own copy.
- **Conflicts:** if the board changed on another device while you were editing, choose **Keep mine**, **Take theirs** or **Save a copy**.
- **Boards:** **Menu → Cloud → Boards** lists the cloud boards opened in this browser. Shortcut: `Ctrl+Shift+O` (`⌘⇧O` on Mac), available once a licence key is stored; the empty-board hints list it too.
- **Limits:** a cloud board can be up to 10 MB and is deleted after a year without changes.

---

## Report a Problem

**Menu → Report a problem** opens a short form (title, category, description, steps). Sending it opens a public issue on GitHub and shows you its link.

---

## Theme

Switch between **Dark**, **Light**, and **System** themes from **Menu → Preferences → Theme**. Your preference is saved across sessions.

---

## New Board

**⋯ More tools → New board** in the toolbar (also in the command palette) starts a new, empty board at 100%, with its own undo history. Before replacing anything it asks what to keep:

- **A local drawing**: download it first (`.markasso` to keep editing it later, or a PNG or SVG image), save it to the cloud (with a Markasso Cloud licence), or discard it.
- **A cloud board**: it stays in the cloud; unsaved changes are saved first, downloaded or discarded. If this browser also keeps a drawing of its own, you choose whether to download or replace it.
- **A live session**: you leave it first, so the board is not cleared for everyone.

**Clear canvas** stays the quick, undoable way to empty the current board.

## Import & Export

- **Import image:** choose **⋯ More tools → Insert image** (or drag and drop onto the canvas, or `Ctrl+V` to paste from clipboard).
- **Open .markasso:** drag and drop a `.markasso` file onto the canvas, or use File → Open in the Settings menu.
- **Save .markasso:** File → Save in the Settings menu. Saves the full scene including images.
- **Import Mermaid diagram:** drag and drop a `.mmd` or `.mermaid` file onto the canvas, choose **⋯ More tools → Import Mermaid**, or paste Mermaid text with `Ctrl+V`. Supported diagram types:
  - Parsing and layout use the official Mermaid engine, loaded on first import.
  - Flowcharts (including subgraphs), sequence, class, state and entity-relationship diagrams are converted to native, editable elements.
  - Other diagram types, such as gantt, pie, gitGraph and mindmap, are imported as an SVG image; their individual nodes cannot be edited.
  - The viewport auto-fits to the imported diagram after conversion.
- **Import icon pack (ZIP):** AWS, Azure and Google Cloud icon packs are imported from the Library. See *Importing AWS, Azure and Google Cloud Icons*.
- **Export PNG:** downloads a 2× PNG cropped to the bounding box of all elements.
- **Export SVG:** downloads a clean SVG cropped to the bounding box.
- **Export HTML:** downloads a standalone `.html` file with the canvas embedded as an image.
- **Auto-save:** the canvas saves automatically to `localStorage`: your work survives page refreshes.

---

## Keyboard Shortcut Reference

| Shortcut | Action |
|----------|--------|
| `H` / `Space` | Hand (pan) |
| `V` / `1` | Select tool |
| `R` / `2` | Rectangle |
| `D` / `3` | Rhombus (Diamond) |
| `E` / `4` | Ellipse |
| `A` / `L` / `5` | Line + arrowheads |
| `P` / `6` | Pen |
| `T` / `7` | Text |
| `N` | Sticky note |
| `S` | Flowchart shape (last picked symbol) |
| `I` | Open / close the Library |
| `0` | Eraser |
| `K` | Laser pointer |
| `?` | Open keyboard shortcuts help dialog |
| `Escape` | Back to Select / exit group / deselect |
| `G` | Toggle grid |
| `Q` | Tool lock |
| `Alt+Z` | Zen mode |
| `Alt+S` | Snap to objects on / off |
| `M` | Show / hide the minimap |
| `Shift+1` / `F` | Fit canvas to elements |
| `Shift+2` | Zoom to selection |
| `Ctrl+Plus` | Zoom in |
| `Ctrl+Minus` | Zoom out |
| `Shift+0` | Reset zoom to 100% |
| `\` | Toggle all UI panels |
| `Cmd+,` / `Ctrl+,` | Open Preferences directly |
| `Ctrl+K` | Open command palette |
| `Ctrl+F` | Open element search |
| `Ctrl+Shift+O` | Open your cloud boards (Markasso Cloud) |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `Ctrl+A` | Select all |
| `Ctrl+C` | Copy selection |
| `Ctrl+V` | Paste (elements or image from clipboard) |
| `Ctrl+D` | Duplicate selection |
| `Ctrl+G` | Group selection |
| `Ctrl+Shift+G` | Ungroup |
| `Ctrl+Shift+]` | Bring to front |
| `Ctrl+Shift+[` | Send to back |
| `Arrow keys` | Nudge 1px |
| `Shift+Arrow` | Nudge 10px |
| `Delete` / `Backspace` | Delete selection |
| `Shift+click` | Add/remove from selection |
| `Shift+drag` or `Alt+drag` | Clone and drag (leave original in place) |
| `Ctrl+drag` / `Cmd+drag` | Move with snap to objects inverted |
