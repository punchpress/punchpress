import { canExtrude, type Editor, PERF_COUNTERS } from "@punchpress/engine";
import { type EffectDocument, MAX_EFFECTS } from "@punchpress/punch-schema";
import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { MixedRow, Section } from "../field-primitives";
import { EffectPicker } from "./effect-picker";

// Shows the selection's effect owners (a vector child path routes to its
// vector). Multi-selections share a stack only when every stack is equal apart
// from effect ids; otherwise the list is replaced by a mixed row that can copy
// the first stack onto the whole selection. Subscribes to structure only.
export const EffectsRoot = ({ children }: { children: ReactNode }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const readSelection = (
    editor: Editor,
    state: { selectedNodeIds: string[] }
  ) => {
    const { effects, isMixed, targetCount } = editor.getSelectionEffects(
      state.selectedNodeIds
    );

    return {
      available: targetCount > 0,
      compatible:
        !(
          isMixed &&
          effects.some((effect: EffectDocument) => effect.kind === "extrude")
        ) || canExtrude(editor, state.selectedNodeIds),
      count: effects.length,
      isMixed,
      // Different owners can reuse the same effect ids, so the list remounts
      // when the selection changes; a control never carries a gesture or
      // picker state over to another node's effect.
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
          key={selection.scopeKey}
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
              editor.setEffects(editor.getSelectionEffects().effects);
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
