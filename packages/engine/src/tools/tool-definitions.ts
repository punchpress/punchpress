// The canvas tools a host can offer, in rail order. `kbd` is display data
// and matches the shortcuts in `tool.ts` (`R` picks the shape tool's
// rectangle). Icons stay host-side, keyed by `id`.
export const TOOL_DEFINITIONS = [
  { id: "pointer", kbd: "v", label: "Select" },
  { id: "node", kbd: "a", label: "Node" },
  { id: "pen", kbd: "p", label: "Pen" },
  { id: "shape", kbd: "r", label: "Shape" },
  { id: "text", kbd: "t", label: "Text" },
  { id: "brush", kbd: "b", label: "Brush" },
  { id: "eraser", kbd: "e", label: "Eraser" },
  { id: "hand", kbd: "h", label: "Hand" },
] as const;

export type ToolDefinition = (typeof TOOL_DEFINITIONS)[number];
export type ToolId = ToolDefinition["id"];
