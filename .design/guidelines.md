---
summary: Defines PunchPress UI component ownership, Base UI policy, COSS UI sourcing, and stale Radix guidance.
read_when:
  - adding or changing shared UI primitives, component wrappers, or feature-level controls
  - deciding whether to copy a COSS UI pattern, use Base UI directly, or extend a local component
  - finding old Radix guidance in docs, examples, dependencies, or copied component code
---

# Design System

## Summary

This repo uses a shadcn-style component system with local components in `src/components/ui/*`.
Paths in this doc are inside `apps/web`.
We copy components into the repo, own the implementation locally, and adapt them to the product as needed.

For shared UI primitives and component behavior, Base UI is the only foundation we use.
Radix UI is not part of the active design system and should not be introduced for new work.

## Source of Truth

New shared components should come from COSS UI first:

- Docs and component catalog: `https://coss.com/ui/`
- LLM index: `https://coss.com/ui/llms.txt`

COSS UI is built on Base UI and Tailwind CSS, which matches the component model already used in this repo.

## Working Rules

1. Prefer existing local components from `src/components/ui/*` over bespoke feature-level implementations.
2. When a shared component does not exist yet, start from the closest COSS UI component or pattern, then adapt it into `src/components/ui/*`.
3. Keep Base UI imports inside the shared UI layer whenever practical. Feature code should usually consume the local wrapper components instead.
4. Do not add Radix UI packages, Radix-based examples, or Radix-specific APIs for new shared UI work.
5. Keep styling aligned with the existing Tailwind and shadcn-style token usage in the repo.

## Field Density

Inspector controls take `size="field"` (`Input`, `SelectTrigger`, `ScrubSlider`,
`ColorPickerField`, `Toggle`, `IconSegmentedControlItem`, and `Button` `field` /
`icon-field`; `Toggle` also has `icon-field`). Field sizes read the `--field-*`,
`--panel-*`, and `--section-*` tokens in `src/styles/global.css`, so density
changes in one token block rather than per panel.

The density is "Pro": 22px rows, 4px radii, 11px text, a 68px left label
column, and small uppercase muted section headers that collapse. Icon
segmented controls read `--field-segment-height`, with glyphs sized by
`--field-segment-icon`.

Properties sections compose `Section`, `FieldRow`, and `FieldPair` from
`panels/properties/field-primitives.tsx`. `FieldPair` puts related scalars
(X/Y, W/H) on one row under its left label, labels the fields inline, and
takes an optional trailing `action` such as an aspect lock. Stacked fill,
stroke, and shadow rows use `panels/properties/layer-row.tsx`; their secondary
settings open in `LayerRow.Settings`, a popover beside the panel.

## Chrome Density

Everything outside the inspector uses the same Pro scale through the
"Chrome density" tokens in `src/styles/global.css`: `--chrome-text` (12px),
`--chrome-text-sm` (11px), `--chrome-icon` (14px), `--chrome-radius` (4px) for
controls, and `--surface-radius` (8px) for floating surfaces.

- Menus, context menus, and the command menu share the class constants in
  `ui/menu-styles.ts`: 24px rows (`--menu-item-height`), `--menu-pad` popups, and
  group labels in the section-header style.
- `PopoverContent` pads with `--popover-pad`; `variant="flush"` drops it for
  popups with edge-to-edge sections. `PopoverTitle` is a section header.
- Tooltips are 20px, 11px text; dialogs use `--dialog-radius`, `--dialog-pad`,
  a 13px title, and `chrome` footer buttons. `DialogFooter` shares the dialog
  background and uses spacing alone to separate actions from the content.
- Use `Progress` for tasks with a known percentage. Pass a value from 0 to 100
  and an accessible label. The rounded bar uses the information color and
  skips its fill transition when reduced motion is enabled.
- The selection toolbar (the `Toolbar` primitive) and Studio tool rail (`Rail`)
  share the `--toolbar-radius` surface, `--toolbar-pad`, and `icon-toolbar`
  buttons sized by `--toolbar-button` (`toolbar` for text actions). The rail
  overrides these tokens with larger values in `styles/panel-container.css`.
- The Navigator is one opaque 176 × 112 px map with a hairline edge. Miniature
  and Pixel art share a smooth, high-contrast viewport outline inset from
  the rounded corners. Keep the map free of toolbar controls.
- Layers rows read `--layer-row-height`, `--layer-indent`, and `--layer-icon`.

Button sizes: `chrome` / `icon-chrome` (24px, the default), `toolbar` /
`icon-toolbar` (`--toolbar-button`), `field` / `icon-field` (22px / 20px). Toggle has
`field`, `icon-field`, and `icon-toolbar`. `Input` has `chrome` (the default,
for search boxes in popovers and the command menu) and `field`. `SelectTrigger`,
`ScrubSlider`, `ColorPickerField`, and `IconSegmentedControlItem` only come in
`field`. These are the only sizes; add a token-backed size before reaching for
a one-off height.

## Title Bar and Tabs

The full-width 48px title bar (`DesignerTitleBar`) floats over the canvas.
The editor keeps the bar and control groups transparent. The Punch Press menu button, tabs and panel toggles use the same
`--pane-surface` as Layers. Only the Punch Press button has a menu chevron.
Home retains its full-width Riso fade. Keep `no-drag` on individual controls so
empty space drags the window. Center controls at 24px. Electron places
traffic lights at (17, 17) with a left inset of 88px before the controls.

Use the `Tab` family in `ui/tab.tsx`. Each file keeps its thumbnail and
position in the row. Selecting a file expands its 40×32px thumbnail to
180×32px while the previous tab collapses. Use the same 245ms easing for
both widths and skip motion when reduced motion is requested. Long titles
truncate. Keep the active tab in view when the strip overflows. `TabClose`
swaps the dirty dot for a close button on hover or keyboard focus, and
keeps it visible on a clean active file. Reserve the right slot on the
active pill and the upper right corner on previews. Follow the previews
with a borderless `icon-chrome` add button.

## UI Typography

The UI font is the platform face: SF Pro on macOS, Segoe UI Variable on
Windows (`--font-sans`, `--font-heading`), with `ui-monospace` for mono. The
app ships no UI web font. UI text also reads `--font-features` (OpenType
features, `normal`) and `--ui-tracking` from `:root`; `.canvas-surface`
resets both so document text keeps its own. Uppercase section headers track
at 0.04em. Numeric field values (`ScrubSlider`, field `Input`) use tabular
figures.

## Pane Containers

Studio's Layers card and inspector cards float over a full-window canvas
below the title bar. Layers sits on the left at a resizable width and the
inspector on the right, both `--pane-inset` from the edge. The tool rail is
centered at the bottom. Cards use a hairline border (`--pane-border`), an almost
flat shadow, and `--panel-px` padding. The tokens live in
`styles/panel-container.css` on the shell root (they derive from its
`--desktop-*` chrome variables): `--pane-*` for placement and the card,
`--pane-hover` / `--pane-selected` for rows. `DesignerPane` is the Layers
card. The canvas never moves or resizes with the cards.

Selected layer rows are a quiet neutral tint (`--pane-selected`, the foreground
mixed into the pane surface; `--pane-selected-hover` on hover)
under normal text and icons (`--pane-selected-foreground`). Hidden rows stay
dimmed when selected. Settings and the Export preview reuse these tokens; the
canvas selection keeps the saturated accent.

## Migration Guidance

If you find older references to Radix UI in docs, examples, or dependencies, treat them as stale unless the source code proves otherwise.
The intended direction is:

- local `src/components/ui/*` ownership
- Base UI primitives and helpers
- COSS UI as the upstream source for new components
