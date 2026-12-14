import type { Editor } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import {
  ToggleGroup,
  Toggle as ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { useCornerSliderPresentation } from "./corner-slider-presentation";
import { FieldPair, FieldRow, Section } from "./field-primitives";

const SHAPE_SIZE_RANGE = { min: 1, max: 5000 };
const CORNER_RADIUS_RANGE = { min: 0 };
const CORNER_RADIUS_KEYBOARD_STEP = 1;
const CORNER_RADIUS_STEP = 0.01;
const formatCornerRadiusDisplay = (value: number) => {
  return Math.round(value).toString();
};

export const ShapeFields = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const fields = useShapeFieldValues(nodeId);
  const kindValues = getShapeKindValues(editor);
  const {
    displayValue,
    preserveDisplayValueWhileDragging,
    valueBadge,
    visualMax,
  } = useCornerSliderPresentation({
    currentValue: fields.cornerValue,
    formatValue: formatCornerRadiusDisplay,
    isMixed: fields.cornerIsMixed,
    max: fields.cornerMax,
  });

  if (!fields.available) {
    return null;
  }

  return (
    <Section title="Shape">
      <FieldRow label="Type">
        <ToggleGroup
          className="grid grid-cols-3 gap-1"
          onValueChange={(values) => {
            const nextShape = values[0];
            if (!nextShape) {
              return;
            }

            editor.selection.setProperty("shape", nextShape);
            editor.tools.setNextShapeKind(
              nextShape as "ellipse" | "polygon" | "star"
            );
          }}
          value={fields.shape ? [fields.shape] : []}
        >
          {kindValues.map((option: { label: string; value: string }) => {
            return (
              <ToggleGroupItem
                key={option.value}
                size="field"
                value={option.value}
              >
                {option.label}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </FieldRow>

      <FieldPair label="Size">
        <FieldRow label="W">
          <ScrubSlider
            ariaLabel="Shape width"
            max={SHAPE_SIZE_RANGE.max}
            min={SHAPE_SIZE_RANGE.min}
            onValueChange={(nextWidth) => {
              editor.selection.setProperty("width", nextWidth);
            }}
            size="field"
            value={fields.width ?? 0}
          />
        </FieldRow>

        <FieldRow label="H">
          <ScrubSlider
            ariaLabel="Shape height"
            max={SHAPE_SIZE_RANGE.max}
            min={SHAPE_SIZE_RANGE.min}
            onValueChange={(nextHeight) => {
              editor.selection.setProperty("height", nextHeight);
            }}
            size="field"
            value={fields.height ?? 0}
          />
        </FieldRow>
      </FieldPair>

      {fields.hasCorners ? (
        <FieldRow label="Corners">
          <ScrubSlider
            ariaLabel="Shape corner radius"
            displayValue={displayValue}
            formatValue={formatCornerRadiusDisplay}
            keyboardStep={CORNER_RADIUS_KEYBOARD_STEP}
            max={visualMax || fields.cornerMax}
            min={CORNER_RADIUS_RANGE.min}
            onValueChange={(nextCornerRadius) => {
              editor.selection.setProperty("cornerRadius", nextCornerRadius);
            }}
            preserveDisplayValueWhileDragging={
              preserveDisplayValueWhileDragging
            }
            size="field"
            step={CORNER_RADIUS_STEP}
            value={fields.cornerValue}
            valueBadge={valueBadge}
          />
        </FieldRow>
      ) : null}
    </Section>
  );
};

const useShapeFieldValues = (nodeId: string) => {
  return useEditorValue((editor, state) => {
    const node = editor.nodes.get(nodeId);
    const read = (propertyId: string) => {
      return editor.selection.getProperty(propertyId, state.selectedNodeIds);
    };
    const shape = read("shape");
    const width = read("width");
    const height = read("height");
    const cornerRadius = read("cornerRadius");
    const cornerSummary = editor.document.paths.corners.getSummary(nodeId);

    const shapeNode = node?.type === "shape" ? node : null;

    return {
      available: Boolean(shapeNode && shape && width && height),
      cornerIsMixed: Boolean(cornerSummary?.isMixed || cornerRadius?.isMixed),
      cornerMax: (cornerSummary?.max as number | undefined) ?? 0,
      cornerValue:
        (cornerSummary?.value as number | undefined) ??
        (cornerRadius?.value as number | undefined) ??
        shapeNode?.cornerRadius ??
        0,
      hasCorners: Boolean(cornerRadius && cornerSummary),
      height: (height?.value as number | undefined) ?? shapeNode?.height,
      shape: (shape?.value as string | null | undefined) ?? null,
      width: (width?.value as number | undefined) ?? shapeNode?.width,
    };
  });
};

const getShapeKindValues = (editor: Editor) => {
  const spec = editor.document.options
    .getTool("shape")
    ?.options.find(
      (option: { spec: { id: string } }) => option.spec.id === "kind"
    )?.spec;

  return spec?.kind === "enum"
    ? (spec.values as { label: string; value: string }[])
    : [];
};
