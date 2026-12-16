import { placementCancel, vectorPen } from "./scenario-creation";
import { selectionModifiers } from "./scenario-selection";
import type { ScenarioDefinition } from "./scenario-types";
import { artboardReparent, saveReopen } from "./scenario-workspace";

export type { ScenarioContext, ScenarioDefinition } from "./scenario-types";

export const scenarios: ScenarioDefinition[] = [
  {
    description:
      "Canvas selection, Shift-axis movement, Alt duplication, and keyboard undo",
    id: "selection-modifiers",
    run: selectionModifiers,
  },
  {
    description:
      "Pen shortcut, closed contour authoring, and editable path state",
    id: "vector-pen",
    run: vectorPen,
  },
  {
    description:
      "Held rectangle placement cancellation and a successful follow-up placement",
    id: "placement-cancel",
    run: placementCancel,
  },
  {
    description: "Dragging artwork outside artboards, reparenting, and undo",
    id: "artboard-reparent",
    run: artboardReparent,
  },
  {
    description:
      "Native design Save, Home navigation, reopen, and state persistence",
    id: "save-reopen",
    run: saveReopen,
  },
];
