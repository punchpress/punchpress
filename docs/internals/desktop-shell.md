---
summary: Explains Electron shell ownership for main window lifecycle, preload APIs, native menus, document files and workspace folders, recent documents, local fonts, and auto-updates.
read_when:
  - changing Electron main/preload code, desktop document or folder handlers, application menu, recent documents, local fonts, updater, or app close flow
  - debugging desktop-only differences from the browser editor
---

# Desktop Shell

The desktop shell wraps the web editor with native macOS capabilities.

## Owners

- main window controller creates and manages the renderer window
- preload exposes typed `window.electron` APIs
- document file handlers open/save `.svg` documents, plain-folder workspaces (`workspace-folders.ts`), PNG/JPG images, and recent documents; `openable-files.ts` classifies opened paths, `folder-icon.ts` stamps a best-effort macOS Finder folder icon on saved workspace folders, and `open-links.ts` parses and downloads `punchpress://open` links
- native menu sends document and editor commands (including `Open Folder...` and `Save as Folder...`)
- local font handlers list standalone `.otf`/`.ttf` fonts and read font bytes; sibling `./fonts/*.{otf,ttf}` directories beside opened `.svg` files or folders are loaded automatically
- updater reports status and restarts into downloaded updates

Desktop code should adapt native capability to web/editor commands without owning editor semantics.
