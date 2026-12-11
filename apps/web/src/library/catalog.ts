export const catalog = [
  {
    slug: "colors",
    title: "Colors",
    group: "Foundations",
    description:
      "Click a swatch to copy its CSS variable. Switch themes to compare semantic colors.",
    path: "../styles/global.css",
    fixture: "shape",
  },
  {
    slug: "metrics",
    title: "Sizing and radius",
    group: "Foundations",
    description:
      "Live token values for standard controls. The bottom dock overrides toolbar sizes locally.",
    path: "../styles/panel-container.css",
    fixture: "shape",
  },
  {
    slug: "tool-icons",
    title: "Icons",
    group: "Foundations",
    description:
      "Try the dock, browse by family, or click an icon to copy its name.",
    path: "icons/icon",
    fixture: "shape",
  },
  {
    slug: "sounds",
    title: "Interface sounds",
    group: "Foundations",
    fixture: "shape",
    path: "../sound/sound-settings",
    description:
      "Try each sound, then turn on interface sounds and drag either range handle. Faster movement raises the pitch.",
  },
  {
    slug: "warp-icons",
    title: "Warp icons",
    group: "Foundations",
    description: "Compare the custom warp glyphs at their production size.",
    path: "panels/properties/warp-icons",
    fixture: "shape",
  },
  {
    slug: "button",
    title: "Button",
    description:
      "Use a primary action once per group. Compare all seven treatments, three heights, icon buttons and disabled states.",
    group: "Actions",
    path: "ui/button",
    fixture: "shape",
  },
  {
    slug: "toggle",
    title: "Toggle",
    description:
      "Use pressed state for an independent setting. Compare accent, standard and disabled controls.",
    group: "Actions",
    path: "ui/toggle",
    fixture: "shape",
  },
  {
    slug: "toggle-group",
    title: "Toggle group",
    description:
      "Compare a single alignment choice with independent type styles.",
    group: "Actions",
    path: "ui/toggle-group",
    fixture: "shape",
  },
  {
    slug: "icon-segmented-control",
    title: "Icon segmented control",
    description:
      "Select one mode in a fixed grid. Each icon has a keyboard-accessible name.",
    group: "Actions",
    path: "ui/icon-segmented-control",
    fixture: "shape",
  },
  {
    slug: "toolbar",
    title: "Toolbar",
    description:
      "Group related actions and use the arrow keys to move between them.",
    group: "Actions",
    path: "ui/toolbar",
    fixture: "shape",
  },
  {
    slug: "autocomplete",
    title: "Autocomplete",
    description:
      "Filter suggestions as you type. Arrow keys and Enter select a result.",
    group: "Forms",
    path: "ui/autocomplete",
    fixture: "shape",
  },
  {
    slug: "checkbox",
    title: "Checkbox",
    description:
      "Toggle visibility and compare checked, unchecked, mixed and disabled states.",
    group: "Forms",
    path: "ui/checkbox",
    fixture: "shape",
  },
  {
    slug: "field",
    title: "Field",
    description:
      "Associate a label, help text and validation feedback with a control. Clear the name and leave the field to see the error.",
    group: "Forms",
    path: "ui/field",
    fixture: "shape",
  },
  {
    slug: "input",
    title: "Input",
    description:
      "Compare chrome and inspector fields, a placeholder and a disabled value.",
    group: "Forms",
    path: "ui/input",
    fixture: "shape",
  },
  {
    slug: "input-group",
    title: "Input group",
    description: "Keep units and icons outside the editable value.",
    group: "Forms",
    path: "ui/input-group",
    fixture: "shape",
  },
  {
    slug: "label",
    title: "Label",
    description: "Click the text to focus the linked field.",
    group: "Forms",
    path: "ui/label",
    fixture: "shape",
  },
  {
    slug: "radio-group",
    title: "Radio group",
    description:
      "Choose one export format. Use arrow keys to move between options.",
    group: "Forms",
    path: "ui/radio-group",
    fixture: "shape",
  },
  {
    slug: "select",
    title: "Select",
    description:
      "Choose a value from a fixed list. The popup and trigger use the editor\u2019s own sizes.",
    group: "Forms",
    path: "ui/select",
    fixture: "shape",
  },
  {
    slug: "scrub-slider",
    title: "Scrub slider",
    description:
      "Drag horizontally for continuous changes or double-click to type an exact value.",
    group: "Forms",
    path: "ui/scrub-slider",
    fixture: "shape",
  },
  {
    slug: "slider",
    title: "Slider",
    description:
      "Compare a single value, a two-handle range and the comfortable control.",
    group: "Forms",
    path: "ui/slider",
    fixture: "shape",
  },
  {
    slug: "color-picker",
    title: "Color picker",
    description:
      "Edit hue, saturation and alpha. Switch color formats or start from a swatch.",
    group: "Color",
    path: "ui/color-picker/color-picker",
    fixture: "shape",
  },
  {
    slug: "color-picker-field",
    title: "Color picker field",
    description:
      "Open the picker from the compact swatch or edit the color and opacity directly.",
    group: "Color",
    path: "ui/color-picker/color-picker-field",
    fixture: "shape",
  },
  {
    slug: "card",
    title: "Card",
    description:
      "Combine a title, description, content and footer inside one surface.",
    group: "Layout",
    path: "ui/card",
    fixture: "shape",
  },
  {
    slug: "kbd",
    title: "Keyboard shortcut",
    description:
      "Pair individual keycaps to make a shortcut readable beside a command.",
    group: "Layout",
    path: "ui/kbd",
    fixture: "shape",
  },
  {
    slug: "scroll-area",
    title: "Scroll area",
    description:
      "Scroll through a long list with a stable gutter and edge fades.",
    group: "Layout",
    path: "ui/scroll-area",
    fixture: "shape",
  },
  {
    slug: "separator",
    title: "Separator",
    description:
      "Divide columns or split a stack without adding another container.",
    group: "Layout",
    path: "ui/separator",
    fixture: "shape",
  },
  {
    slug: "sortable-list",
    title: "Sortable list",
    description:
      "Drag a handle to reorder the stack. The array updates when the item is dropped.",
    group: "Layout",
    path: "ui/sortable-list",
    fixture: "shape",
  },
  {
    slug: "tab",
    title: "Tab",
    description:
      "Switch files, close a document or hover over the unsaved indicator. The home tab stays pinned.",
    group: "Layout",
    path: "ui/tab",
    fixture: "shape",
  },
  {
    slug: "command",
    title: "Command",
    description:
      "Search actions by typing, then choose a result with the pointer or keyboard.",
    group: "Overlays",
    path: "ui/command",
    fixture: "shape",
  },
  {
    slug: "context-menu",
    title: "Context menu",
    description:
      "Right-click the target. Open Arrange to inspect nested commands and keyboard hints.",
    group: "Overlays",
    path: "ui/context-menu",
    fixture: "shape",
  },
  {
    slug: "dialog",
    title: "Dialog",
    description:
      "Open the dialog, tab between actions and press Escape to return to the trigger.",
    group: "Overlays",
    path: "ui/dialog",
    fixture: "shape",
  },
  {
    slug: "menu",
    title: "Menu",
    description:
      "Open the menu to compare grouped commands, a shortcut and an unavailable action.",
    group: "Overlays",
    path: "ui/menu",
    fixture: "shape",
  },
  {
    slug: "popover",
    title: "Popover",
    description:
      "Keep a temporary editor attached to its trigger. Adjust opacity without leaving the preview.",
    group: "Overlays",
    path: "ui/popover",
    fixture: "shape",
  },
  {
    slug: "tooltip",
    title: "Tooltip",
    description: "Hover or focus the icon to reveal its action and shortcut.",
    group: "Overlays",
    path: "ui/tooltip",
    fixture: "shape",
  },
  {
    slug: "alert",
    title: "Alert",
    description:
      "Compare inline messages for neutral, informational, successful, warning and error states.",
    group: "Feedback",
    path: "ui/alert",
    fixture: "shape",
  },
  {
    slug: "toast",
    title: "Toast",
    description: "Trigger a transient notification in each status color.",
    group: "Feedback",
    path: "ui/toast",
    fixture: "shape",
  },
  {
    slug: "editor-toasts",
    title: "Editor toasts",
    description:
      "Send a message through the active editor and dismiss it by ID.",
    group: "Feedback",
    path: "ui/editor-toasts",
    fixture: "shape",
  },
  {
    slug: "header",
    title: "Workspace header",
    description:
      "Check the menu, file tabs, panel toggles and Export together. File commands show a local confirmation in this preview.",
    group: "Workspace",
    path: "layouts/studio/studio-title-bar",
    fixture: "shape",
  },
  {
    slug: "tool-dock",
    title: "Tool dock",
    description:
      "Hover, hold or right-click a grouped tool. Pick a variant and switch back to confirm the dock remembers your choice.",
    group: "Workspace",
    path: "layouts/studio/studio-tool-rail",
    fixture: "shape",
  },
  {
    slug: "layers",
    title: "Layers",
    description:
      "Expand the artboard, select a layer, reorder rows or add a layer. Reset restores the sample document.",
    group: "Workspace",
    path: "layouts/studio/studio-layers",
    fixture: "shape",
  },
  {
    slug: "history",
    title: "History",
    description:
      "Add a shape, then undo and redo the change. The count follows this preview\u2019s own editor.",
    group: "Workspace",
    path: "layouts/studio/history-buttons",
    fixture: "shape",
  },
  {
    slug: "zoom",
    title: "Zoom",
    description:
      "Drag the percentage to zoom or click it to open the Navigator. Drag on the overview to pan.",
    group: "Workspace",
    path: "layouts/studio/zoom-pill",
    fixture: "shape",
  },
  {
    slug: "color-well",
    title: "Color well",
    description: "Open the dock swatch to inspect the fill and stroke stack.",
    group: "Workspace",
    path: "layouts/studio/studio-color-well",
    fixture: "shape",
  },
  {
    slug: "document",
    title: "Document properties",
    description:
      "Adjust snapping, jump to an artboard or check missing fonts with nothing selected.",
    group: "Workspace",
    path: "layouts/studio/properties/document/document-properties",
    fixture: "document",
  },
  {
    slug: "new-file",
    title: "New file",
    description:
      "Compare the preset picker and custom artboard dimensions. Create previews the choice without opening a real file.",
    group: "Workspace",
    path: "../workspace/new-file-dialog",
    fixture: "shape",
  },
  {
    slug: "unsaved",
    title: "Unsaved changes",
    group: "Workspace",
    description:
      "Preview the four confirmation flows. Choices only display a notification.",
    path: "panels/unsaved-document-dialog",
    fixture: "shape",
  },
  {
    slug: "missing-fonts",
    title: "Missing fonts",
    group: "Workspace",
    description:
      "Review the warning shown when an export needs a font that cannot be resolved.",
    path: "panels/missing-fonts-export-dialog",
    fixture: "shape",
  },
  {
    slug: "numeric-dialog",
    title: "Numeric dialog",
    description:
      "Enter a radius between 0 and 100 pixels. Enter applies the draft and Escape cancels it.",
    group: "Workspace",
    path: "numeric-dialog",
    fixture: "shape",
  },
  {
    slug: "inspector",
    title: "Properties",
    description:
      "Explore the assembled inspector with a text selection. Each section can collapse independently.",
    group: "Inspector",
    path: "layouts/studio/properties/card-properties",
    fixture: "text",
  },
  {
    slug: "appearance",
    title: "Appearance",
    description:
      "Edit opacity, fills and strokes. Open a settings icon to change how a paint is applied.",
    group: "Inspector",
    path: "panels/properties/appearance/appearance",
    fixture: "shape",
  },
  {
    slug: "field-pair",
    title: "Field layout",
    group: "Inspector",
    description:
      "Compare inline width and height labels with a single left-aligned field.",
    path: "panels/properties/field-primitives",
    fixture: "shape",
  },
  {
    slug: "shape",
    title: "Shape",
    description: "Switch shape type and edit dimensions or corner radius.",
    group: "Inspector",
    path: "panels/properties/shape-fields",
    fixture: "shape",
  },
  {
    slug: "artboard",
    title: "Artboard",
    description: "Change the size and background of a sample frame.",
    group: "Inspector",
    path: "panels/properties/artboard-fields",
    fixture: "artboard",
  },
  {
    slug: "font-picker",
    title: "Font picker",
    group: "Inspector",
    description:
      "Browse a small sample font list. No local font permission is needed for this example.",
    path: "fonts-picker/font-picker",
    fixture: "shape",
  },
  {
    slug: "type",
    title: "Typography",
    description:
      "Edit the text and explore the font picker, size, tracking and character controls. Font availability depends on local access.",
    group: "Inspector",
    path: "panels/properties/text-fields",
    fixture: "text",
  },
  {
    slug: "warp",
    title: "Text warp",
    description:
      "Switch between warp types and adjust the controls exposed by each mode.",
    group: "Inspector",
    path: "panels/properties/text-warp-fields",
    fixture: "text",
  },
  {
    slug: "brush",
    title: "Brush",
    description:
      "Adjust the active brush\u2019s size, flow and other painting settings.",
    group: "Inspector",
    path: "panels/properties/brush-fields",
    fixture: "brush",
  },
  {
    slug: "marquee",
    title: "Marquee",
    description: "Compare selection modes and the settings for this tool.",
    group: "Inspector",
    path: "panels/properties/selection-tool-fields/selection-tool-fields",
    fixture: "marquee",
  },
  {
    slug: "lasso",
    title: "Lasso",
    description: "Compare selection modes and the settings for this tool.",
    group: "Inspector",
    path: "panels/properties/selection-tool-fields/selection-tool-fields",
    fixture: "lasso",
  },
  {
    slug: "magic-wand",
    title: "Magic wand",
    description: "Compare selection modes and the settings for this tool.",
    group: "Inspector",
    path: "panels/properties/selection-tool-fields/selection-tool-fields",
    fixture: "magicWand",
  },
  {
    slug: "quick-selection",
    title: "Quick selection",
    description: "Compare selection modes and the settings for this tool.",
    group: "Inspector",
    path: "panels/properties/selection-tool-fields/selection-tool-fields",
    fixture: "quickSelection",
  },
  {
    slug: "path-corner-fields",
    title: "Path corners",
    group: "Inspector",
    description: "Change all eligible corners of the sample path together.",
    path: "panels/properties/path-corner-fields",
    fixture: "path",
  },
  {
    slug: "path-point-fields",
    title: "Anchor point",
    group: "Inspector",
    description: "Scrub the corner radius of a selected anchor.",
    path: "panels/properties/path-point-fields",
    fixture: "point",
  },
  {
    slug: "mask-fields",
    title: "Masks",
    group: "Inspector",
    description: "Inspect and adjust a reveal mask on the selected shape.",
    path: "panels/properties/mask-fields",
    fixture: "mask",
  },
  {
    slug: "image-fields",
    title: "Image",
    group: "Inspector",
    description: "Inspect the raster layer size and the aspect ratio lock.",
    path: "panels/properties/image-fields",
    fixture: "image",
  },
  {
    slug: "selection-colors-fields",
    title: "Selection colors",
    group: "Inspector",
    description: "Replace a color used by the selected shapes.",
    path: "panels/properties/selection-colors-fields",
    fixture: "colors",
  },
  {
    slug: "text-character-fields",
    title: "Character spacing",
    group: "Inspector",
    description: "Fine-tune kerning and baseline spacing.",
    path: "panels/properties/text-character-fields",
    fixture: "character",
  },
  {
    slug: "eraser",
    title: "Eraser",
    group: "Inspector",
    description: "Review the active eraser settings and tip dynamics.",
    path: "panels/properties/brush-fields",
    fixture: "eraser",
  },
  {
    slug: "quick-actions",
    title: "Quick actions",
    description:
      "Duplicate, reorder, flip or delete the selection. Reset the preview to restore the sample.",
    group: "Inspector",
    path: "layouts/studio/properties/quick-actions",
    fixture: "shape",
  },
  {
    slug: "number-field",
    title: "Number field",
    description:
      "Edit a numeric draft. Blur or press Enter to commit a valid value.",
    group: "Inspector",
    path: "panels/properties/number-field",
    fixture: "shape",
  },
  {
    slug: "effects",
    title: "Effects stack",
    description:
      "Inspect, reorder and hide individual effects. Use the plus button to preview additional presets.",
    group: "Effects",
    path: "panels/properties/effects/effects",
    fixture: "depth",
  },
  {
    slug: "effect-picker",
    title: "Effect picker",
    description:
      "Click the plus icon and hover over a preset. The picker uses the selected geometry and the available effect budget.",
    group: "Effects",
    path: "panels/properties/effects/effect-picker",
    fixture: "shape",
  },
  {
    slug: "effect-sample",
    title: "Effect previews",
    description:
      "See each preset rendered with the editor\u2019s SVG appearance pipeline.",
    group: "Effects",
    path: "panels/properties/effects/effect-sample",
    fixture: "shape",
  },
  {
    slug: "depth-pad",
    title: "Depth pad",
    description:
      "Drag the handle to edit the angle and distance of a vector extrusion.",
    group: "Effects",
    path: "panels/properties/effects/depth-pad",
    fixture: "depth",
  },
  {
    slug: "effects-shadow-fields",
    title: "Effect settings",
    description:
      "Adjust direction, color and depth with the same controls as the effect popover.",
    group: "Effects",
    path: "panels/properties/effects/effects-shadow-fields",
    fixture: "depth",
  },
  {
    slug: "effect-label",
    title: "Effect indicator",
    description:
      "The effect thumbnail identifies the treatment alongside its settings.",
    group: "Effects",
    path: "panels/properties/effects/effect-label",
    fixture: "depth",
  },
];
