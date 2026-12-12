import { COLOR_RANGE_FUZZINESS } from "@punchpress/engine";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { Toggle } from "@/components/ui/toggle";
import {
  ToggleGroup,
  Toggle as ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorPreviewValue } from "../../editor-react/use-editor-preview-value";
import { ColorRangePreview } from "./color-range-preview";

const EYEDROPPERS = [
  { label: "Sample", value: "set" },
  { label: "Add", value: "add" },
  { label: "Subtract", value: "subtract" },
] as const;

const STATUS_HINTS = {
  loading: "Reading pixels…",
  ready: "Click the canvas to sample. Shift adds, Option subtracts.",
  unavailable: "There are no Raster pixels to sample here.",
};

// Select > Color Range. Non-modal so canvas clicks reach the eyedropper.
export const ColorRangeDialog = () => {
  const editor = useEditor();
  const state = useEditorPreviewValue(
    (editor) => editor.pixelSelection.colorRange.state
  );
  const canCommit = useEditorPreviewValue(
    (editor) => editor.pixelSelection.colorRange.canCommit
  );
  const colorRange = editor.pixelSelection.colorRange;

  return (
    <Dialog
      disablePointerDismissal
      modal={false}
      onOpenChange={(open) => {
        if (!open) {
          colorRange.close();
        }
      }}
      open={Boolean(state)}
    >
      <DialogPopup
        backdrop={false}
        bottomStickOnMobile={false}
        className="max-w-72"
        variant="prompt"
        viewportClassName="justify-items-end"
      >
        <DialogHeader>
          <DialogTitle>Color Range</DialogTitle>
        </DialogHeader>
        {state ? (
          <DialogPanel className="flex flex-col gap-3">
            <ToggleGroup
              aria-label="Eyedropper"
              className="grid grid-cols-3 gap-1"
              onValueChange={(values) => {
                const next = values[0];
                if (next === "set" || next === "add" || next === "subtract") {
                  colorRange.update({ eyedropper: next });
                }
              }}
              value={[state.eyedropper]}
            >
              {EYEDROPPERS.map((option) => (
                <ToggleGroupItem
                  key={option.value}
                  size="field"
                  value={option.value}
                >
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground">Fuzziness</span>
              <ScrubSlider
                ariaLabel="Fuzziness"
                max={COLOR_RANGE_FUZZINESS.max}
                min={COLOR_RANGE_FUZZINESS.min}
                onValueChange={(fuzziness) => colorRange.update({ fuzziness })}
                size="field"
                value={state.fuzziness}
              />
            </div>
            <ColorRangePreview preview={state.preview} />
            <p className="text-muted-foreground">
              {STATUS_HINTS[state.status]}
            </p>
            <div className="flex gap-1">
              <Toggle
                onPressedChange={(invert) => colorRange.update({ invert })}
                pressed={state.invert}
                size="field"
                type="button"
              >
                Invert
              </Toggle>
              <Toggle
                onPressedChange={(sampleAllLayers) =>
                  colorRange.update({ sampleAllLayers })
                }
                pressed={state.sampleAllLayers}
                size="field"
                type="button"
              >
                Sample All Layers
              </Toggle>
            </div>
          </DialogPanel>
        ) : null}
        <DialogFooter variant="bare">
          <Button onClick={() => colorRange.close()} variant="outline">
            Cancel
          </Button>
          <Button disabled={!canCommit} onClick={() => colorRange.commit()}>
            OK
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
};
