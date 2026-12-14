export const workspaceCatalog = [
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
    slug: "progress",
    title: "Progress",
    description: "Change the percentage to preview an update download.",
    group: "Feedback",
    path: "ui/progress",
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
];
