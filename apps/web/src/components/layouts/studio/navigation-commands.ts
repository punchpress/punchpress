import { MinusIcon, PlusIcon } from "@/components/icons/editing";
import { FitIcon } from "@/components/icons/navigation";

export const navigationCommands = [
  { id: "actual", label: "Actual size (100%)", shortcut: "⇧0", icon: FitIcon },
  { id: "all", label: "Fit all", shortcut: "⇧1", icon: FitIcon },
  { id: "selection", label: "Fit selection", shortcut: "⇧2", icon: FitIcon },
  { id: "frame", label: "Fit active Frame", shortcut: "⇧3", icon: FitIcon },
  { id: "in", label: "Zoom in", shortcut: "=", icon: PlusIcon },
  { id: "out", label: "Zoom out", shortcut: "-", icon: MinusIcon },
] as const;
