import {
  PipetteIcon,
  DefaultColorsIcon,
  LocalFillIcon,
  GlobalFillIcon,
} from "@/components/icons/color";
import { SwapIcon } from "@/components/icons/editing";
import { ActionHint } from "@/components/pixel-selection/action-hint";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { ColorField, FieldRow, Section } from "./field-primitives";

export const PaintActions = ({
  samplerOnly = false,
  onSample,
}: {
  samplerOnly?: boolean;
  onSample?: () => void;
}) => {
  const { paint } = useEditor().pixelSelection;
  const sampling = useEditorSurfaceValue(
    (e) => e.pixelSelection.paint.sampling
  );
  return (
    <>
      <ActionHint
        label="Sample color"
        shortcut={navigator.platform.includes("Mac") ? "Hold ⌥" : "Hold Alt"}
      >
        <Button
          aria-label="Sample color"
          aria-pressed={sampling}
          className="aria-pressed:bg-info/10 aria-pressed:text-info-foreground"
          size="icon-field"
          variant="ghost"
          onClick={() => {
            paint.setSampling(!sampling);
            onSample?.();
          }}
        >
          <PipetteIcon />
        </Button>
      </ActionHint>
      {!samplerOnly && (
        <>
          <ActionHint label="Swap colors" shortcut="X">
            <Button
              aria-label="Swap colors"
              size="icon-field"
              variant="ghost"
              onClick={() => paint.swap()}
            >
              <SwapIcon />
            </Button>
          </ActionHint>
          <ActionHint label="Default colors" shortcut="D">
            <Button
              aria-label="Default colors"
              size="icon-field"
              variant="ghost"
              onClick={() => paint.reset()}
            >
              <DefaultColorsIcon />
            </Button>
          </ActionHint>
        </>
      )}
    </>
  );
};

export const PaintColors = ({ scope = "" }: { scope?: string }) => {
  const editor = useEditor();
  const colors = useEditorSurfaceValue((e) => [
    e.pixelSelection.paint.foreground,
    e.pixelSelection.paint.background,
  ]);
  return (
    <>
      <FieldRow label="Foreground">
        <ColorField
          stateKey={scope + "brush-color"}
          value={colors[0]}
          onChange={(color) =>
            editor.tools.setBrushSettings({ color }, "brush")
          }
        />
      </FieldRow>
      <FieldRow label="Background">
        <ColorField
          stateKey={scope + "background-color"}
          value={colors[1]}
          onChange={(color) => editor.pixelSelection.paint.setBackground(color)}
        />
      </FieldRow>
    </>
  );
};

export const BucketFields = () => {
  const { paint } = useEditor().pixelSelection;
  const { tolerance, contiguous } = useEditorSurfaceValue(
    (e) => e.pixelSelection.paint.bucket
  );
  return (
    <Section title="Paint Bucket" actions={<PaintActions />}>
      <PaintColors />
      <FieldRow label="Tolerance">
        <ScrubSlider
          ariaLabel="Tolerance"
          min={0}
          max={255}
          value={tolerance}
          onValueChange={(value) => paint.setBucket({ tolerance: value })}
          size="field"
        />
      </FieldRow>
      <FieldRow label="Fill">
        <IconSegmentedControl
          aria-label="Fill area"
          className="grid-cols-[1.5fr_1fr]"
          variant="unframed"
          value={[contiguous ? "local" : "global"]}
          onValueChange={([next]) => {
            if (next) paint.setBucket({ contiguous: next === "local" });
          }}
        >
          <ActionHint label="Fill connected pixels">
            <IconSegmentedControlItem
              value="local"
              className="data-pressed:bg-info/10 data-pressed:text-info-foreground gap-1 text-(length:--field-text) [&_svg]:size-3.5"
            >
              <LocalFillIcon />
              Contiguous
            </IconSegmentedControlItem>
          </ActionHint>
          <ActionHint label="Fill matching pixels across this layer">
            <IconSegmentedControlItem
              value="global"
              className="data-pressed:bg-info/10 data-pressed:text-info-foreground gap-1 text-(length:--field-text) [&_svg]:size-3.5"
            >
              <GlobalFillIcon />
              All
            </IconSegmentedControlItem>
          </ActionHint>
        </IconSegmentedControl>
      </FieldRow>
    </Section>
  );
};
