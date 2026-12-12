---
summary: Routes exact PunchPress lookup contracts for file format, editor APIs, geometry, shortcuts, commands, import, export, embedding, raster contracts, and performance tests.
read_when:
  - looking up an exact schema, command, keyboard shortcut, payload, coordinate space, or precedence rule
  - changing code where an incorrect name, order, id, or format would break compatibility
---

# Reference

Reference docs are exact, terse lookup surfaces.

| Contract                                                       | Doc                                                            |
| -------------------------------------------------------------- | -------------------------------------------------------------- |
| File format, folder workspaces, records, migrations, clipboard | [Punch format](punch-format.md)                                |
| Public `Editor` API, node capabilities, tool lifecycle hooks   | [Editor API](editor-api.md)                                    |
| Embedding props, slots, focus, CSS scoping, theme tokens       | [Embedding](embedding.md)                                      |
| Coordinate spaces, geometry frames, canvas cursor precedence   | [Geometry, coordinates & cursors](geometry-and-coordinates.md) |
| Keyboard shortcuts, document commands, desktop menu bridge     | [Keyboard shortcuts & commands](keyboard-shortcuts.md)         |
| Finite Raster strokes, dabs, surfaces, presets, and fixtures   | [Raster engine contracts](raster-engine-contracts.md)          |
| SVG import behavior and normalization                          | [SVG import](svg-import.md)                                    |
| SVG export and headless `@punchpress/render` CLI/API           | [SVG export & render](svg-export.md)                           |
| Performance test labels, artifacts, and trace integration      | [Performance tests](performance-tests.md)                      |
