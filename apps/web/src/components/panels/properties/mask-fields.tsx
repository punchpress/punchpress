import type { Editor } from "@punchpress/engine";
import { InvertIcon } from "@/components/icons/color";
import { CheckIcon, DeleteIcon } from "@/components/icons/editing";
import { HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { ActionHint } from "@/components/pixel-selection/action-hint";
import { Button } from "@/components/ui/button";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import {
  ToggleGroup,
  Toggle as ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { FieldRow, Section } from "./field-primitives";

const MAX_FEATHER = 250;

type MaskKind = "mask" | "vectorMask";

export const MaskFields = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const fields = useEditorValue((nextEditor) =>
    getMaskFieldValues(nextEditor, nodeId)
  );
  const history = usePropertyScrubHistory("edit mask");

  if (!fields) {
    return null;
  }

  const { kind } = fields;
  const setSettings = (patch: {
    density?: number;
    enabled?: boolean;
    feather?: number;
    invert?: boolean;
  }) =>
    kind === "mask"
      ? editor.appearance.masks.set(patch, nodeId)
      : editor.appearance.masks.setVector(patch, nodeId);

  return (
    <Section
      data-mask-fields=""
      title="Masks"
      actions={
        <>
          <ActionHint label={fields.enabled ? "Disable mask" : "Enable mask"}>
            <Button
              size="icon-field"
              variant="ghost"
              aria-label={fields.enabled ? "Disable" : "Enable"}
              onClick={() => setSettings({ enabled: !fields.enabled })}
            >
              {fields.enabled ? <VisibleIcon /> : <HiddenIcon />}
            </Button>
          </ActionHint>
          <ActionHint label="Invert mask">
            <Button
              size="icon-field"
              variant="ghost"
              aria-label="Invert"
              onClick={() =>
                kind === "mask"
                  ? editor.appearance.masks.invert(nodeId)
                  : editor.appearance.masks.setVector(
                      { invert: !fields.inverted },
                      nodeId
                    )
              }
            >
              <InvertIcon />
            </Button>
          </ActionHint>
          {fields.canApply && (
            <ActionHint label="Apply mask to pixels">
              <Button
                size="icon-field"
                variant="ghost"
                aria-label="Apply"
                onClick={() => editor.appearance.masks.apply(nodeId)}
              >
                <CheckIcon />
              </Button>
            </ActionHint>
          )}
          <ActionHint label="Delete mask">
            <Button
              size="icon-field"
              variant="ghost"
              aria-label="Delete"
              onClick={() =>
                kind === "mask"
                  ? editor.appearance.masks.delete(nodeId)
                  : editor.appearance.masks.deleteVector(nodeId)
              }
            >
              <DeleteIcon />
            </Button>
          </ActionHint>
        </>
      }
    >
      {fields.hasMask && fields.hasVectorMask ? (
        <ToggleGroup
          className="grid grid-cols-2 gap-1"
          onValueChange={(values) => {
            const nextKind = values[0];
            if (nextKind === "mask" || nextKind === "vectorMask") {
              editor.appearance.masks.edit(nextKind, nodeId);
            }
          }}
          value={fields.editPart === kind ? [kind] : []}
        >
          <ToggleGroupItem size="field" value="mask">
            Layer mask
          </ToggleGroupItem>
          <ToggleGroupItem size="field" value="vectorMask">
            Vector mask
          </ToggleGroupItem>
        </ToggleGroup>
      ) : null}
      <FieldRow label="Density">
        <ScrubSlider
          ariaLabel="Mask density"
          formatValue={(value) => `${Math.round(value)}%`}
          max={100}
          min={0}
          onScrubEnd={history.onScrubEnd}
          onScrubStart={history.onScrubStart}
          onValueChange={(value) => setSettings({ density: value / 100 })}
          size="field"
          value={Math.round(fields.density * 100)}
        />
      </FieldRow>
      <FieldRow label="Feather">
        <ScrubSlider
          ariaLabel="Mask feather"
          formatValue={(value) => `${Math.round(value * 10) / 10} px`}
          max={MAX_FEATHER}
          min={0}
          onScrubEnd={history.onScrubEnd}
          onScrubStart={history.onScrubStart}
          onValueChange={(value) => setSettings({ feather: value })}
          size="field"
          step={0.1}
          value={fields.feather}
        />
      </FieldRow>
    </Section>
  );
};

const getMaskFieldValues = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);
  const state = editor.appearance.masks.getLayerState(nodeId);

  if (!(node && state && (state.mask || state.vectorMask))) {
    return null;
  }

  const kind: MaskKind =
    state.editPart === "vectorMask" || !state.mask ? "vectorMask" : "mask";
  const mask =
    kind === "vectorMask"
      ? "vectorMask" in node
        ? node.vectorMask
        : undefined
      : "mask" in node
        ? node.mask
        : undefined;

  if (!mask) {
    return null;
  }

  return {
    canApply: kind === "mask" && node.type === "image",
    density: mask.density,
    editPart: state.editPart,
    enabled: mask.enabled,
    feather: mask.feather,
    hasMask: Boolean(state.mask),
    hasVectorMask: Boolean(state.vectorMask),
    inverted: kind === "vectorMask" && "invert" in mask && Boolean(mask.invert),
    kind,
  };
};
