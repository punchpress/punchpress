---
summary: Defines inline canvas text editing, caret behavior, edit commit/cancel semantics, new text placement, starter sizing, and editing-mode styling.
read_when:
  - changing text placement, inline editing, caret display, text commit, cancel, starter size, or editing preview behavior
  - debugging text edit mode that feels detached from the designed object
  - deciding whether editing mode may simplify rendering without changing text meaning
---

# Text Editing

Text editing happens directly on the canvas.

## Editing Mode

- Edit mode marks the text with a thin underline along its bottom edge instead
  of a selection box.
- Edit mode shows a caret and does not pre-highlight text by default.
- The caret keeps a constant on-screen weight at any zoom and stays visible on
  both light and dark artwork.
- Opaque editing backgrounds appear only when the user is selecting text.
- The editing surface preserves material styling: fill, stroke, spacing, and
  centered stroke behavior.
- Editing may use a simplified straight preview for reliable caret and text
  selection behavior, as long as styling remains aligned with the designed text.

## Kerning And Baseline Shift

- Option+Left/Right kerns the gap at the caret; with a selection it adjusts the
  space after each selected character. Each press is 20/1000 em.
- Option+Shift+Up/Down raises or lowers the selected characters by 20/1000 em.
- Holding Command makes either step five times larger.
- The properties panel's Character row shows and sets Kerning and Baseline for
  the caret or selection; using it keeps edit mode. With the layer selected
  but not in edit mode, Baseline shifts every character and Kerning is
  unavailable.
- The caret and selection highlight follow the kerned, shifted glyphs.
- Adjustments stay with their characters as text is typed or deleted, scale
  with the font size, and follow warps.

## Create Text

- Placing a text node immediately enters edit mode.
- After placement, canvas behavior returns to pointer behavior outside the
  active text field.
- Click-created text centers on the placement point.
- Font loading after placement must not change the intended center.
- New text starts at an ergonomic whole-number size and stroke width.
- New text starts with a balanced outline treatment and no warp.
- New text on a dark artboard starts white; otherwise it starts black.

## Commit And Cancel

- Commit updates the same text node.
- Enter, Escape, and clicking away all commit; Escape does not discard typing.
- Cancel (the editor command) restores prior text content.
- Leaving edit mode without content changes is a no-op for history.
