import type { Editor } from "@punchpress/engine";
import { type EffectDocument, MAX_EFFECTS } from "@punchpress/punch-schema";
import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { MixedRow, Section } from "../field-primitives";
import { EffectPicker } from "./effect-picker";

export const EffectsRoot = ({ children }: { children: ReactNode }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const readSelection = (
    editor: Editor,
    state: { selectedNodeIds: string[] }
  ) => {
    const { effects, isMixed, targetCount } =
      editor.appearance.effects.getSelection(state.selectedNodeIds);

    return {
      available: targetCount > 0,
      compatible:
        !(
          isMixed &&
          effects.some((effect: EffectDocument) => effect.kind === "extrude")
        ) || editor.appearance.effects.canExtrude(state.selectedNodeIds),
      count: effects.length,
      isMixed,
      scopeKey: state.selectedNodeIds.join("\0"),
    };
  };
  const selection = useEditorValue(readSelection) as ReturnType<
    typeof readSelection
  >;

  if (!selection.available) {
    return null;
  }

  return (
    <Section
      actions={
        <EffectPicker
          disabled={selection.isMixed || selection.count >= MAX_EFFECTS}
          scopeKey={selection.scopeKey}
        />
      }
      data-testid="effects"
      title="Effects"
    >
      {selection.isMixed ? (
        <MixedRow>
          <Button
            className="shrink-0"
            disabled={!selection.compatible}
            onClick={() => {
              editor.appearance.effects.set(
                editor.appearance.effects.getSelection().effects
              );
            }}
            render={undefined}
            size="field"
            title={
              selection.compatible
                ? undefined
                : "Extrude needs text, shapes or standalone paths"
            }
            variant="outline"
          >
            Use first
          </Button>
        </MixedRow>
      ) : (
        <Fragment key={selection.scopeKey}>{children}</Fragment>
      )}
    </Section>
  );
};
