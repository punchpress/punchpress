import {
  isTransparentArtboardBackground,
  PERF_COUNTERS,
} from "@punchpress/engine";
import { GridIcon } from "@/components/icons/navigation";
import { Toggle } from "@/components/ui/toggle";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { ColorField, FieldPair, FieldRow, Section } from "./field-primitives";
import { NumberField } from "./number-field";

const DEFAULT_ARTBOARD_BACKGROUND = "#ffffff";

export const ArtboardFields = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const fields = useEditorValue((editor, state) => {
    const node = editor.getNode(nodeId);
    const read = (propertyId: string) => {
      return editor.getSelectionProperty(propertyId, state.selectedNodeIds);
    };
    const width = read("width");
    const height = read("height");
    const background = read("background");

    const artboard = node?.type === "artboard" ? node : null;

    return {
      available: Boolean(artboard && width && height && background),
      background: background?.isMixed
        ? null
        : ((background?.value as string | null | undefined) ?? null),
      height: (height?.value as number | undefined) ?? artboard?.height,
      isBackgroundMixed: Boolean(background?.isMixed),
      isTransparent:
        !background?.isMixed &&
        isTransparentArtboardBackground(background?.value),
      width: (width?.value as number | undefined) ?? artboard?.width,
    };
  });

  if (!fields.available) {
    return null;
  }

  return (
    <Section title="Frame">
      <FieldPair label="Size">
        <FieldRow label="W">
          <NumberField
            min={1}
            onValueChange={(nextWidth) => {
              editor.setSelectionProperty("width", nextWidth);
            }}
            value={fields.width ?? 0}
          />
        </FieldRow>

        <FieldRow label="H">
          <NumberField
            min={1}
            onValueChange={(nextHeight) => {
              editor.setSelectionProperty("height", nextHeight);
            }}
            value={fields.height ?? 0}
          />
        </FieldRow>
      </FieldPair>

      <FieldRow label="Color">
        <div className="flex min-w-0 items-center gap-(--field-gap)">
          <div className="min-w-0 flex-1">
            <ColorField
              onChange={(nextBackground) => {
                editor.setSelectionProperty("background", nextBackground);
              }}
              placeholder={getBackgroundPlaceholder(fields)}
              stateKey="artboard-background"
              value={fields.isTransparent ? null : fields.background}
            />
          </div>
          <Toggle
            aria-label="Transparent background"
            onPressedChange={(transparent) => {
              editor.setSelectionProperty(
                "background",
                transparent ? null : DEFAULT_ARTBOARD_BACKGROUND
              );
            }}
            pressed={fields.isTransparent}
            size="icon-field"
            title="Transparent background"
            type="button"
          >
            <GridIcon />
          </Toggle>
        </div>
      </FieldRow>
    </Section>
  );
};

const getBackgroundPlaceholder = ({
  isBackgroundMixed,
  isTransparent,
}: {
  isBackgroundMixed: boolean;
  isTransparent: boolean;
}) => {
  if (isBackgroundMixed) {
    return "Mixed";
  }

  return isTransparent ? "Transparent" : undefined;
};
