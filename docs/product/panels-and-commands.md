---
summary: Defines the Properties inspector (selection scopes, mixed values, draft/commit semantics) and the Cmd/Ctrl+K Command Menu including custom pages like Assets.
read_when:
  - changing properties panel fields, draft/blur/Escape commit rules, mixed-value controls, or `Cmd/Ctrl+K` command menu navigation
  - adding a new inspector control or command-menu page
---

# Panels & Command Menu

## Properties Panel

The Properties panel reads editor state and dispatches editor commands for the
active selection:

- Single selection shows controls for that node; multi-selection shows shared
  controls and `Mixed` states; unsupported controls are hidden rather than
  guessed.
- The panel scrolls independently within the window; every row aligns to the
  panel's right content edge.
- **Draft & commit rules:**
  - Frame dimension inputs keep empty/incomplete/invalid drafts local (never
    coercing blank to `0` or min). Valid drafts apply live; `Enter`/blur
    normalizes or restores last accepted value; `Esc` discards draft and blurs.
  - Color hex drafts commit on `Enter`, blur, or pressing outside the field as
    one undo step; `Esc` discards without committing. Valid opacity drafts apply
    live.
- **Selection scopes:**
  - **Artboard:** size and background (with Transparent toggle).
  - **Text / Shape / Path:** node opacity, appearance stack, effects, plus
    typography/warp (Text), shape-kind/live corner radius (Shape), or path
    geometry (Path).
  - **Vector / Group:** object controls and aggregate selection colors
    (recoloring all matching paints live); direct child path selection exposes
    path-specific controls.
  - **Image:** linked integer Width/Height (link on by default; disables during
    slow resampling without flashing).
  - **Active Brush/Eraser/Selection tool:** tool options appear even with no
    layer selected.

## Command Menu (`Cmd/Ctrl+K`)

- Opens over the active workspace as a searchable list of command rows.
- View commands include zoom steps, actual size and fitting visible artwork,
  the selection or the active Frame when available.
- Selecting a command executes it or switches to a custom command page (such as
  **Assets**, which displays a search bar and dense preview grid).
- Switching to/from a command page clears the query; `Esc`, `Cmd/Ctrl+K`, or
  outside dismissal closes and resets the menu.

## Related

- [Appearance & masks](appearance-and-masks.md)
- [Documents, workspace & desktop](documents-and-workspace.md)
- [Keyboard shortcuts & commands](../reference/keyboard-shortcuts.md)
