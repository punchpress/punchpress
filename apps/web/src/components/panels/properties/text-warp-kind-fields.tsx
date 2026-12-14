import type { Editor } from "@punchpress/engine";
import type { WarpDocument } from "@punchpress/punch-schema";
import { Icon as GlyphView } from "@/components/icons/icon";
import { EditPathIcon } from "@/components/icons/paths";
import { Button } from "@/components/ui/button";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import {
  ToggleGroup,
  Toggle as ToggleGroupItem,
} from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { clamp, toNumber } from "@/lib/math";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { FieldPair, FieldRow } from "./field-primitives";

const CIRCLE_RADIUS_RANGE = { min: 1, max: 5000 };
const CIRCLE_SWEEP_RANGE = { min: -360, max: 360 };
const WAVE_AMPLITUDE_SCRUB_RANGE = { min: -500, max: 500 };
const SLANT_RISE_SCRUB_RANGE = { min: -400, max: 400 };
const FINITE_NUMBER_RANGE = {
  min: Number.NEGATIVE_INFINITY,
  max: Number.POSITIVE_INFINITY,
};
const formatWarpValue = (value: number) => value.toString();

export const startWarpPathEditing = (editor: Editor, nodeId: string) => {
  if (editor.tools.pathEditing.start(nodeId)) {
    editor.tools.setActive("node");
  }
};

export const TextWarpKindFields = ({
  disabled,
  node,
}: {
  disabled: boolean;
  node: { id: string; warp: WarpDocument };
}) => {
  const editor = useEditor();
  const { archBendLimit, waveCyclesMax, waveCyclesMin } =
    editor.nodes.textFieldLimits;
  const archBendRange = { max: archBendLimit, min: -archBendLimit };
  const waveCyclesRange = { max: waveCyclesMax, min: waveCyclesMin };
  const isPathEditing = useEditorValue((editor) =>
    editor.tools.pathEditing.isActive(node.id)
  );
  const update = (warpPatch: Record<string, unknown>) => {
    editor.nodes.updateSelected({
      warp: {
        ...node.warp,
        ...warpPatch,
      },
    });
  };

  if (node.warp.kind === "arch") {
    const warp = node.warp;
    const setBend = (value: number) => {
      const bend = clamp(
        toNumber(value, warp.bend),
        archBendRange.min,
        archBendRange.max
      );
      update({ bend });
    };

    return (
      <FieldRow label="Bend">
        <ScrubSlider
          ariaLabel="Bend"
          disabled={disabled}
          max={archBendRange.max}
          min={archBendRange.min}
          onValueChange={setBend}
          size="field"
          step={0.01}
          value={warp.bend}
        />
      </FieldRow>
    );
  }

  if (node.warp.kind === "wave") {
    const warp = node.warp;
    const setAmplitude = (value: number) => {
      const amplitude = toNumber(value, warp.amplitude);
      update({ amplitude });
    };

    const setCycles = (value: number) => {
      const cycles = clamp(
        toNumber(value, warp.cycles),
        waveCyclesRange.min,
        waveCyclesRange.max
      );
      update({ cycles });
    };

    return (
      <FieldPair label="Wave">
        <FieldRow label="Amplitude">
          <ScrubSlider
            ariaLabel="Amplitude"
            disabled={disabled}
            formatValue={formatWarpValue}
            max={FINITE_NUMBER_RANGE.max}
            min={FINITE_NUMBER_RANGE.min}
            onValueChange={setAmplitude}
            preserveTypedValue
            scrubMax={WAVE_AMPLITUDE_SCRUB_RANGE.max}
            scrubMin={WAVE_AMPLITUDE_SCRUB_RANGE.min}
            size="field"
            step={1}
            value={warp.amplitude}
          />
        </FieldRow>
        <FieldRow label="Cycles">
          <ScrubSlider
            ariaLabel="Cycles"
            disabled={disabled}
            max={waveCyclesRange.max}
            min={waveCyclesRange.min}
            onValueChange={setCycles}
            size="field"
            step={0.1}
            value={warp.cycles}
          />
        </FieldRow>
      </FieldPair>
    );
  }

  if (node.warp.kind === "circle") {
    const warp = node.warp;
    const setSide = (values: string[]) => {
      const nextSide = values[0] ?? "outside";
      update({ inverted: nextSide === "inside" });
    };

    const setRadius = (value: number) => {
      update({
        radius: Math.max(1, toNumber(value, warp.radius)),
      });
    };

    const setSweep = (value: number) => {
      update({
        sweepDeg: toNumber(value, warp.sweepDeg),
      });
    };

    return (
      <>
        <FieldRow label="Path">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  className="w-full justify-center"
                  disabled={disabled}
                  onClick={() => {
                    if (isPathEditing) {
                      editor.tools.setActive("pointer");
                      return;
                    }

                    startWarpPathEditing(editor, node.id);
                  }}
                  size="field"
                  type="button"
                  variant={isPathEditing ? "secondary" : "outline"}
                >
                  <GlyphView
                    color="currentColor"
                    icon={EditPathIcon}
                    size={14}
                    strokeWidth={1.7}
                  />
                  {isPathEditing ? "Done editing" : "Edit path"}
                </Button>
              }
            />
            <TooltipContent>
              {isPathEditing ? "Return to selection" : "Edit path with Node"}
            </TooltipContent>
          </Tooltip>
        </FieldRow>
        <FieldRow label="Side">
          <ToggleGroup
            className="grid grid-cols-2 gap-1"
            disabled={disabled}
            onValueChange={setSide}
            value={[warp.inverted ? "inside" : "outside"]}
          >
            <ToggleGroupItem size="field" value="outside">
              Outside
            </ToggleGroupItem>
            <ToggleGroupItem size="field" value="inside">
              Inside
            </ToggleGroupItem>
          </ToggleGroup>
        </FieldRow>
        <FieldPair label="Arc">
          <FieldRow label="Radius">
            <ScrubSlider
              ariaLabel="Radius"
              disabled={disabled}
              max={CIRCLE_RADIUS_RANGE.max}
              min={CIRCLE_RADIUS_RANGE.min}
              onValueChange={setRadius}
              size="field"
              step={1}
              value={warp.radius}
            />
          </FieldRow>
          <FieldRow label="Sweep">
            <ScrubSlider
              ariaLabel="Sweep"
              disabled={disabled}
              max={CIRCLE_SWEEP_RANGE.max}
              min={CIRCLE_SWEEP_RANGE.min}
              onValueChange={setSweep}
              size="field"
              step={1}
              value={warp.sweepDeg}
            />
          </FieldRow>
        </FieldPair>
      </>
    );
  }

  if (node.warp.kind === "slant") {
    const warp = node.warp;
    const setRise = (value: number) => {
      const rise = toNumber(value, warp.rise);
      update({ rise });
    };

    return (
      <FieldRow label="Slant">
        <ScrubSlider
          ariaLabel="Slant"
          disabled={disabled}
          formatValue={formatWarpValue}
          max={FINITE_NUMBER_RANGE.max}
          min={FINITE_NUMBER_RANGE.min}
          onValueChange={setRise}
          preserveTypedValue
          scrubMax={SLANT_RISE_SCRUB_RANGE.max}
          scrubMin={SLANT_RISE_SCRUB_RANGE.min}
          size="field"
          step={1}
          value={warp.rise}
        />
      </FieldRow>
    );
  }

  return null;
};
