import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { AppearancePanel } from "../../panels/properties/appearance/appearance";
import { PaintWell } from "./paint-well";
import { StudioPopoverBody } from "./studio-popover-body";
import { useSelectionFillColor } from "./use-selection-fill-color";

export const StudioColorWell = () => {
  const painting = useEditorValue((e) =>
    ["brush", "eraser", "bucket"].includes(e.tools.active)
  );
  return painting ? <PaintWell /> : <AppearanceWell />;
};

const AppearanceWell = () => {
  const color = useSelectionFillColor();
  const hasAppearance = useEditorValue((editor, state) => {
    const inspection = editor.selection.getInspection(state.selectedNodeIds);

    return inspection.hasAppearance;
  });

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Fill and stroke"
        className="hover:bg-accent focus-visible:ring-ring flex size-(--toolbar-button) cursor-pointer items-center justify-center rounded-(--chrome-radius) outline-none focus-visible:ring-2 disabled:cursor-default disabled:opacity-40"
        disabled={!hasAppearance}
        title={
          hasAppearance ? "Fill and stroke" : "Select something to color it"
        }
      >
        <span
          className="size-4.5 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/14%)]"
          style={{
            background:
              color ??
              "conic-gradient(#ff5a5f, #ffb547, #3ecf8e, #3b82f6, #a855f7, #ff5a5f)",
          }}
        />
      </PopoverTrigger>
      <PopoverContent align="end" side="top" sideOffset={10} variant="flush">
        <StudioPopoverBody>
          <AppearancePanel />
        </StudioPopoverBody>
      </PopoverContent>
    </Popover>
  );
};
