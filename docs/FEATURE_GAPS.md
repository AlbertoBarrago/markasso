# Feature gaps

Features other whiteboards (Excalidraw above all) offer and Markasso does not, kept here so each can be weighed and planned as its own task. A row leaves this list when it ships or is rejected (with the reason).

Status: `idea` (not evaluated), `wanted` (agreed, not planned), `planned` (has a plan), `rejected`.

## Tools

| Feature | What it does | What Markasso has today | Status |
|---|---|---|---|
| Agent laser pointer | An AI agent in a live session points at elements with the laser while it explains | The laser for people (`K`); agents can only edit | idea |
| Frame | A titled container that groups elements, exports on its own and works as a slide | Groups (`Ctrl+G`), no title or own export | idea |
| Web embed | An element that shows a live web page or video | Images only | idea |
| Draw to shape | Freehand strokes recognised as rectangles, ellipses, arrows | The Shape tool (`S`); to be compared before deciding | idea |
| Bucket fill | Click an element to apply the current fill color | Fill from the style panel | idea |
| Lasso selection | Free-form selection outline | Rectangle marquee | idea |

## Generate

| Feature | What it does | What Markasso has today | Status |
|---|---|---|---|
| Text to diagram | Describe a diagram, get it drawn | AI agents draw through the MCP server and in live sessions; an in-app entry point is the open question | idea |
| Wireframe to code | Turn a drawn wireframe into HTML | Nothing | idea |

## Preferences

| Feature | What it does | What Markasso has today | Status |
|---|---|---|---|
| Snap to objects | Moving elements snap to the edges and centers of others, with guides | Grid snapping and connector endpoint snapping | idea |
| Snap to midpoints | Connectors snap to the middle of a side | Connectors snap to the outline | idea |
| Arrow binding toggle | Turn off connectors attaching to shapes | Always on | idea |
| View mode | A local read-only mode to look around without editing | Read-only only for cloud boards without an edit link | idea |
| Input: trackpad or mouse | Picks how the wheel behaves (pan or zoom) | One behavior for both: the wheel pans, `Ctrl` + wheel or a pinch zooms | idea |
| Select on wrap or overlap | Marquee selects elements fully inside or merely touched | Fully inside only | idea |

## Storage

| Feature | What it does | What Markasso has today | Status |
|---|---|---|---|
| External storage | Open and autosave a `.markasso` file in the user's own Google Drive, OneDrive or iCloud Drive (asked for by users, 2026-12-01) | Browser storage, file download and upload, Markasso Cloud | wanted |

Notes for the plan of External storage:

- Google Drive (Picker plus Drive API, `drive.file` scope) and OneDrive (Microsoft Graph plus its file picker) work from the browser alone, with no worker in between. Each needs an OAuth app registration and a consent screen review.
- iCloud Drive has no web API for files: CloudKit JS stores data in the app's own container, not as files the user sees. The File System Access API (a real file in a synced folder) reaches iCloud Drive, Dropbox and OneDrive on desktop Chrome and Edge, not Safari: the cheapest first step.
- It needs a "where the board lives" abstraction (local, Markasso Cloud, external file) instead of more branches in the cloud code: a refactor of its own.
- Commercial question first: free saving to Drive removes a reason to pay for Markasso Cloud, which would keep live sessions and agents.
