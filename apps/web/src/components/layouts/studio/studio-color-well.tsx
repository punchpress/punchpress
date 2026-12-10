import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { AppearancePanel } from "../../panels/properties/appearance/appearance";
import { StudioPopoverBody } from "./studio-popover-body";
import { useSelectionFillColor } from "./use-selection-fill-color";

// The selection's fill as a big swatch at the foot of the tool rail. It opens
// the fill and stroke stack beside the rail.
export const StudioColorWell = () => {
  const color = useSelectionFillColor();
  const hasAppearance = useEditorValue((editor, state) => {
    const inspection = editor.getSelectionInspection(state.selectedNodeIds);

    return inspection.hasAppearance;
  });

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Fill and stroke"
        className="flex size-(--toolbar-button) cursor-pointer items-center justify-center rounded-(--chrome-radius) outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-40"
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
      <PopoverContent align="end" side="right" sideOffset={10} variant="flush">
        <StudioPopoverBody>
          <AppearancePanel />
        </StudioPopoverBody>
      </PopoverContent>
    </Popover>
  );
};
