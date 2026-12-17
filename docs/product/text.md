---
summary: Defines live editable text nodes, inline canvas text editing, kerning/baseline shifts, tracking, text tool placement, and text warping (arch, wave, slant, circle).
read_when:
  - changing text node creation, styling, tracking, kerning, inline editing, caret/selection rendering, or text warps
  - debugging text geometry or appearance mismatches between editing, canvas rendering, and export
---

# Text & Warping

Text nodes store live editable text (font descriptor, font size, tracking,
appearance stack, warp, and transform) rather than baked outlines. Export may
outline text for production reliability, while editing surfaces always keep
source text.

## Styling & Tracking

- Strokes paint centered on the text outline and over every fill (or aligned
  per-letter for straight/circle text and merged-outline for deformation warps).
- Tracking uses `1/1000 em` relative to current font size; extreme negative
  tracking compresses evenly without inverting glyph order or drifting center.
- Font size, tracking, stroke widths, and warp controls support direct numeric
  entry and bounded scrubbing.

## Text Tool & Inline Editing

- Clicking with the Text tool places centered starter text (ergonomic
  whole-number size, balanced contrast on dark artboards, no warp) and enters
  edit mode immediately; font loading after placement preserves the intended
  center. Clicking outside exits back to pointer behavior.
- Ending an edit with the original text and formatting preserves Undo and
  Redo. Canceling an edit restores the original character adjustments.
- Edit mode shows a thin bottom underline instead of a selection box, a
  zoom-constant caret visible on light and dark artwork, and opaque highlight
  only when text is selected.
- Editing may use a simplified straight preview for reliable caret/selection
  behavior while preserving fill, stroke, and spacing.
- **Kerning & baseline shift:** `Option+Left/Right` kerns at the caret or after
  each selected character (`20/1000 em`); `Option+Shift+Up/Down` shifts
  baseline (`20/1000 em`); holding `Cmd` multiplies either step by 5. Character
  controls in Properties edit the same values without leaving edit mode (with
  the layer selected outside edit mode, Baseline shifts all characters and
  Kerning is unavailable). Adjustments travel with characters, scale with font
  size, and follow warps. Deleting or inserting a repeated letter preserves
  the surviving letter’s adjustments. Undo and Redo while typing restore its
  adjustments along with the text. Clicks, Shift-clicks, and drag selection
  follow the displayed caret positions, including manually kerned gaps.
  Zero-advance accents stay with their base letter without adding another
  tracking gap. Clicking or kerning an accented letter treats it and its
  combining marks as one character.

## Text Warping

Warps are live parameters, not bakes. Supported kinds: `none`, `arch`, `wave`,
`slant`, and `circle`.

- **Circle warp:** Starts with restrained sweep and node-scaled radius; text can
  sit outside or inside the circle without reversing reading order; extreme
  tracking clamps before inversion; moving text along the path keeps the path
  anchored without drift or jitter.
- **Inline warps (`arch`, `wave`, `slant`):** Guides center through the text;
  `wave` defaults to restrained amplitude and clamps to at most 3 cycles;
  numeric inputs preserve any finite amplitude/rise outside scrub bounds.
- **Handles:** Warp handle icons inherit node rotation (circle path-position
  handles follow path tangent); static handles may show subtle spring feedback
  while moving handles do not; `Esc` or pointer cancel restores the pre-drag
  warp value with no undo step.

## Related

- [Fonts](fonts.md)
- [Appearance & masks](appearance-and-masks.md)
- [Font loading internals](../internals/font-loading.md)
