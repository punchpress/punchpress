---
summary: Defines document behavior for editable SVG files and plain-folder workspaces, active tabs, open/save/save-as, import/export scope, dirty state, and editable source preservation.
read_when:
  - changing file-backed document flows, save/load behavior, dirty state, document identity, or import/export command scope
  - deciding whether behavior belongs to workspace tabs, document commands, or the SVG / workspace reference format
---

# Documents

PunchPress documents store editable design recipes.

## Contract

- Editable SVG documents (`<name>.svg`) and plain-folder workspaces
  (`punchpress.json`, `<frame>.svg`, `assets/`, `fonts/`) preserve editable
  source data.
- File-backed tabs can be opened, saved, saved as, and closed.
- Save and export act on the active tab.
- Opening a file creates or focuses a file-backed tab.
- Opening a PNG or JPG creates a new untitled tab: one transparent artboard
  sized to the image, with the image inside it and no undo history. Like any
  untitled tab it shows as unsaved until saved. Saving writes an editable `.svg`
  or folder workspace (Save As and Export can also write it back out as PNG or JPG);
  the source image is never overwritten and images do not appear in recent
  documents.
- Dirty state belongs to file-backed tabs.
- Scratchpad content is not a file-backed document unless the user copies,
  exports, or saves content through normal product flows.

For exact schema, see [Punch format](../reference/punch-format.md).
