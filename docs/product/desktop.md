---
summary: Defines desktop-shell product behavior for update visibility, agent connection setup, native document commands, open-file events, local files, and packaged app expectations.
read_when:
  - changing how connected agents create editable artwork through MCP
  - changing Electron shell behavior, update indicators, native menus, desktop file opening, or packaged app UX
  - debugging update prompts, app relaunch behavior, or desktop commands that target the wrong tab
  - deciding whether a browser feature needs a desktop-specific product contract
---

# Desktop App

PunchPress desktop wraps the same editor in an Electron shell.

## Product Contract

- Desktop features extend the web editor; they do not redefine editor behavior.
- Native document commands act on the active workspace tab.
- Desktop open-file events open or focus file-backed tabs. PunchPress also
  appears under Open With for PNG and JPG (without becoming their default
  app); those open as new image documents.
- `punchpress://open?url=<image url>[&name=<file name>]` downloads an HTTPS
  PNG or JPG and opens it as a new image document, so a web page (such as
  Atlas's Export menu) can hand artwork to the app. Plain HTTP is accepted
  only from localhost. Failures show a native error dialog.
- Local file and local font capabilities are platform boundaries around the
  same editor and document model.

## Menu Bar

- Object › Flip Horizontal and Flip Vertical mirror the selection; their
  Shift+H and Shift+V shortcuts are shown but handled by the editor, so typing
  in text fields is unaffected.
- View › Snap shows and toggles whether moves and handle resizes snap
  (Shift+Command+;).

## Auto-Update Visibility

- Packaged builds check for updates after launch and periodically while open.
- Automatic checks stay quiet until an update is ready to install.
- The PunchPress menu offers Check for Updates. A manual check shows checking,
  download progress, an up-to-date result, or an error. Completed results clear
  from the titlebar after a short delay.
- Downloaded updates prompt the user to restart and install.
- Update UI appears only in desktop builds.
- The titlebar may show a compact update pill placed clear of macOS traffic
  lights and primary document controls.
- A user-initiated download shows progress as a percentage.
- When ready, update UI switches to a restart/install action.
- Update UI is visible enough for users to act without interrupting normal
  editing.
- Manual install DMGs and auto-update ZIP artifacts are separate release
  surfaces.

## Artwork through MCP

Agents can mix up to four editable shadows and extrusions on a title and give
it a round outside outline. Changing the words or warp keeps the treatment.
Agents can also place an inline SVG illustration as a group of editable
paths. Summary reads expose geometry and conservative ink bounds without
path contours. The operation rejects reported import issues, text and images so
an agent can fix the artwork before committing a partial design. The MCP
`read_guide` tool documents both workflows under `ops`.

Agents can preview a different background for one screenshot. Omit
`background` for the current frame color, pass a six-digit hex color to
replace it or pass `null` for transparency. The preview leaves the frame,
undo history and subsequent exports unchanged.

## Connecting Agents

Settings › Agents connects coding agents to the desktop app's local MCP
server (`http://127.0.0.1:29981/mcp`, or `PUNCHPRESS_MCP_PORT`).

- Each listed agent (Claude Code, Codex, Cursor, OpenCode, Antigravity,
  GitHub Copilot CLI, VS Code) opens a setup page. Add writes a `punchpress`
  entry to that agent's own config file; Remove takes it out.
- Edits change only the `punchpress` entry. Comments, key order and other
  servers survive. A file that is unreadable or fails to parse is never
  written; the page shows the error and the copyable command or snippet.
- Every write is atomic, and the previous file is backed up to
  `agent-config-backups/` in the app's data folder (last five per agent).
- "Connected" means the agent has a live MCP session right now, matched by
  the client name it sends. Agents load configs at startup, so after Add the
  page says to start a new session.
- `bun run --cwd apps/desktop build:mcpb` packs `punchpress.mcpb` for Claude
  Desktop; it proxies stdio to the same local endpoint.

## Intentionally Missing

- Desktop-only document semantics.
- Separate desktop document model.
- Multi-window editing until it has a product contract.
