import { HugeiconsIcon } from "@hugeicons/react";
import { NodeEditIcon } from "@hugeicons-pro/core-stroke-rounded";
import {
  ARCH_BEND_LIMIT,
  clamp,
  getDefaultWarp,
  PERF_COUNTERS,
  toNumber,
  WAVE_CYCLES_MAX,
  WAVE_CYCLES_MIN,
} from "@punchpress/engine";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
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
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { FieldPair, FieldRow, Section } from "./field-primitives";
import { useSectionLook } from "./section-look";
import { warpIcons } from "./warp-icons";

const ARCH_BEND_RANGE = { min: -ARCH_BEND_LIMIT, max: ARCH_BEND_LIMIT };
const CIRCLE_RADIUS_RANGE = { min: 1, max: 5000 };
const CIRCLE_SWEEP_RANGE = { min: -360, max: 360 };
const WAVE_CYCLES_RANGE = { min: WAVE_CYCLES_MIN, max: WAVE_CYCLES_MAX };
const WAVE_AMPLITUDE_SCRUB_RANGE = { min: -500, max: 500 };
const SLANT_RISE_SCRUB_RANGE = { min: -400, max: 400 };
const FINITE_NUMBER_RANGE = {
  min: Number.NEGATIVE_INFINITY,
  max: Number.POSITIVE_INFINITY,
};
const formatWarpValue = (value: number) => value.toString();

const startPathEditing = (editor, nodeId) => {
  if (editor.startPathEditing(nodeId)) {
    editor.setActiveTool("node");
  }
};

export const TextWarpFields = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  // Cards title the section "Warp" already, so the kinds sit in one row with
  // no "Type" label and no slots held for future kinds.
  const isCard = useSectionLook() === "card";
  // The warp and its font readiness only; other edits to the node leave
  // these unchanged.
  const { warp, warpAvailable } = useEditorValue((editor) => {
    const textNode = editor.getNode(nodeId);

    return {
      warp: textNode?.warp ?? null,
      warpAvailable: Boolean(
        textNode &&
          editor.getFontAvailability(textNode.font) === "available" &&
          editor.getFontPreviewState(textNode.font) === "ready"
      ),
    };
  });

  if (!warp) {
    return null;
  }

  const node = { id: nodeId, warp };
  const kindPicker = (
    <IconSegmentedControl
      className={isCard ? "grid-cols-4" : "grid-cols-3"}
      disabled={!warpAvailable}
      onValueChange={(values) => {
        const nextKind = values[0] ?? "none";
        editor.updateSelectedNode({
          warp: getDefaultWarp(nextKind, editor.getNode(nodeId)),
        });

        if (nextKind === "circle") {
          startPathEditing(editor, node.id);
          return;
        }

        if (editor.isPathEditing(node.id)) {
          editor.stopPathEditing();
        }
      }}
      value={node.warp.kind === "none" ? [] : [node.warp.kind]}
      variant="unframed"
    >
      {(["arch", "wave", "circle", "slant"] as const).map((kind) => {
        const { icon: Icon, label } = warpIcons[kind];

        return (
          <IconSegmentedControlItem
            aria-label={label}
            key={kind}
            size="field"
            title={label}
            value={kind}
          >
            <Icon />
          </IconSegmentedControlItem>
        );
      })}
      {isCard ? null : <WarpOptionPlaceholder />}
      {isCard ? null : <WarpOptionPlaceholder />}
    </IconSegmentedControl>
  );

  return (
    <Section title="Warp">
      {warpAvailable ? null : (
        <output className="block text-muted-foreground text-xs">
          The saved font must be loaded to preview or edit warp controls.
        </output>
      )}
      {isCard ? kindPicker : <FieldRow label="Type">{kindPicker}</FieldRow>}

      {node.warp.kind !== "none" ? (
        <TextWarpKindFields disabled={!warpAvailable} node={node} />
      ) : null}

      {node.warp.kind !== "none" ? (
        <Button
          className="w-full"
          onClick={() =>
            editor.updateSelectedNode({ warp: getDefaultWarp("none") })
          }
          size="field"
          type="button"
          variant="outline"
        >
          Clear warp
        </Button>
      ) : null}
    </Section>
  );
};

const WarpOptionPlaceholder = () => {
  return (
    <span
      aria-hidden="true"
      className="flex h-(--field-segment-height) items-center justify-center"
    >
      <span className="size-2.5 rounded-full bg-muted-foreground/10" />
    </span>
  );
};

const TextWarpKindFields = ({ disabled, node }) => {
  const editor = useEditor();
  const isPathEditing = useEditorValue((editor) =>
    editor.isPathEditing(node.id)
  );
  const update = (warpPatch) => {
    editor.updateSelectedNode({
      warp: {
        ...node.warp,
        ...warpPatch,
      },
    });
  };

  if (node.warp.kind === "arch") {
    const setBend = (value) => {
      const bend = clamp(
        toNumber(value, node.warp.bend),
        ARCH_BEND_RANGE.min,
        ARCH_BEND_RANGE.max
      );
      update({ bend });
    };

    return (
      <FieldRow label="Bend">
        <ScrubSlider
          ariaLabel="Bend"
          disabled={disabled}
          max={ARCH_BEND_RANGE.max}
          min={ARCH_BEND_RANGE.min}
          onValueChange={setBend}
          size="field"
          step={0.01}
          value={node.warp.bend}
        />
      </FieldRow>
    );
  }

  if (node.warp.kind === "wave") {
    const setAmplitude = (value) => {
      const amplitude = toNumber(value, node.warp.amplitude);
      update({ amplitude });
    };

    const setCycles = (value) => {
      const cycles = clamp(
        toNumber(value, node.warp.cycles),
        WAVE_CYCLES_RANGE.min,
        WAVE_CYCLES_RANGE.max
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
            value={node.warp.amplitude}
          />
        </FieldRow>
        <FieldRow label="Cycles">
          <ScrubSlider
            ariaLabel="Cycles"
            disabled={disabled}
            max={WAVE_CYCLES_RANGE.max}
            min={WAVE_CYCLES_RANGE.min}
            onValueChange={setCycles}
            size="field"
            step={0.1}
            value={node.warp.cycles}
          />
        </FieldRow>
      </FieldPair>
    );
  }

  if (node.warp.kind === "circle") {
    const setSide = (values) => {
      const nextSide = values[0] ?? "outside";
      update({ inverted: nextSide === "inside" });
    };

    const setRadius = (value) => {
      update({
        radius: Math.max(1, toNumber(value, node.warp.radius)),
      });
    };

    const setSweep = (value) => {
      update({
        sweepDeg: toNumber(value, node.warp.sweepDeg),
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
                      editor.setActiveTool("pointer");
                      return;
                    }

                    startPathEditing(editor, node.id);
                  }}
                  size="field"
                  type="button"
                  variant={isPathEditing ? "secondary" : "outline"}
                >
                  <HugeiconsIcon
                    color="currentColor"
                    icon={NodeEditIcon}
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
            value={[node.warp.inverted ? "inside" : "outside"]}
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
              value={node.warp.radius}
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
              value={node.warp.sweepDeg}
            />
          </FieldRow>
        </FieldPair>
      </>
    );
  }

  if (node.warp.kind === "slant") {
    const setRise = (value) => {
      const rise = toNumber(value, node.warp.rise);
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
          value={node.warp.rise}
        />
      </FieldRow>
    );
  }

  return null;
};
