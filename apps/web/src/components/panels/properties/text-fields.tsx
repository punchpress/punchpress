import {
  createLocalFontDescriptor,
  createLocalFontOption,
} from "@punchpress/punch-schema";
import { FontPicker } from "@/components/fonts-picker/font-picker";
import { Input } from "@/components/ui/input";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePropertyScrubHistory } from "../../../editor-react/use-property-scrub-history";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { FieldLabelsProvider } from "./field-layout";
import { FieldPair, FieldRow, Section } from "./field-primitives";
import { TextCharacterFields } from "./text-character-fields";

const FONT_SIZE_RANGE = { min: 1, max: 2000 };
const TRACKING_SCRUB_RANGE = { min: -500, max: 500 };
const FONT_STATUS_MESSAGES = {
  "action-required":
    "Enable local font access to render this saved font accurately.",
  error: "Local font access failed. The saved font is unchanged.",
  loading: "Checking local fonts. The saved font is unchanged.",
  "load-error":
    "This font was found but could not be loaded. The saved font is unchanged.",
  missing:
    "This font is not installed. The saved font is unchanged until you choose another.",
  "permission-denied":
    "Local font access was denied. The saved font is unchanged.",
  unsupported:
    "This browser cannot access local fonts. The saved font is unchanged.",
};

export const TextFields = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const fontSizeScrub = usePropertyScrubHistory("change font size");
  const trackingScrub = usePropertyScrubHistory("change tracking");
  const availableFonts = useEditorValue((editor) => editor.availableFonts);
  const fontCatalogState = useEditorValue(
    (editor) => editor.nodes.fonts.catalogState
  );
  const fontCatalogError = useEditorValue(
    (editor) => editor.nodes.fonts.bootstrapError
  );
  const text = useEditorValue((editor) => {
    const rawNode = editor.nodes.get(nodeId);
    const node = rawNode?.type === "text" ? rawNode : null;

    return {
      font: node?.font ?? null,
      fontAvailability: node
        ? editor.nodes.fonts.getAvailability(node.font)
        : null,
      fontSize: node?.fontSize,
      text: node?.text,
      tracking: node?.tracking,
    };
  });

  if (!text.font) {
    return null;
  }

  const fontStatus =
    text.fontAvailability && text.fontAvailability in FONT_STATUS_MESSAGES
      ? FONT_STATUS_MESSAGES[
          text.fontAvailability as keyof typeof FONT_STATUS_MESSAGES
        ]
      : undefined;

  return (
    <Section title="Text">
      <FieldLabelsProvider labels="inline">
        <FieldRow label="Text">
          <Input
            aria-label="Text"
            nativeInput
            onChange={(event) =>
              editor.selection.setProperty("text", event.target.value)
            }
            size="field"
            value={text.text}
          />
        </FieldRow>

        <FieldRow
          label="Font"
          className="[&_button]:ps-[calc(var(--field-px)+var(--field-label-inset))] [&_label]:flex [&_label]:h-(--field-height)"
        >
          <div className="min-w-0">
            <FontPicker
              fonts={availableFonts}
              onRequestFonts={() => {
                editor.nodes.fonts.requestLocal().catch((error) => {
                  console.error("[fonts] failed to request local fonts", error);
                });
              }}
              onValueChange={(font) => {
                editor.nodes.fonts.setLastUsed(font);
                editor.selection.setProperty(
                  "font",
                  createLocalFontDescriptor(font)
                );
              }}
              state={fontCatalogState}
              stateMessage={fontCatalogError}
              value={createLocalFontOption(text.font)}
            />
            {fontStatus ? (
              <output className="text-muted-foreground mt-2 block text-xs">
                {fontStatus}
              </output>
            ) : null}
          </div>
        </FieldRow>
      </FieldLabelsProvider>
      <FieldPair label="Type">
        <FieldRow label="Size">
          <ScrubSlider
            ariaLabel="Font size"
            max={FONT_SIZE_RANGE.max}
            min={FONT_SIZE_RANGE.min}
            onScrubEnd={fontSizeScrub.onScrubEnd}
            onScrubStart={fontSizeScrub.onScrubStart}
            onValueChange={(nextFontSize) => {
              editor.selection.setProperty("fontSize", nextFontSize);
            }}
            size="field"
            value={text.fontSize ?? 0}
          />
        </FieldRow>

        <FieldRow label="Tracking">
          <ScrubSlider
            ariaLabel="Tracking"
            max={editor.nodes.textFieldLimits.trackingRange.max}
            min={editor.nodes.textFieldLimits.trackingRange.min}
            onScrubEnd={trackingScrub.onScrubEnd}
            onScrubStart={trackingScrub.onScrubStart}
            onValueChange={(nextTracking) => {
              editor.selection.setProperty("tracking", nextTracking);
            }}
            scrubMax={TRACKING_SCRUB_RANGE.max}
            scrubMin={TRACKING_SCRUB_RANGE.min}
            size="field"
            value={text.tracking ?? 0}
          />
        </FieldRow>
      </FieldPair>

      <TextCharacterFields />
    </Section>
  );
};
