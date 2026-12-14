import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { MixedRow, Section } from "../field-primitives";

export const AppearanceRoot = ({ children }: { children: ReactNode }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const selection = useEditorValue((editor, state) => {
    const appearance = editor.getSelectionAppearance(state.selectedNodeIds);

    return {
      available: Boolean(appearance),
      isMixed: Boolean(appearance?.isMixed),
      scopeKey: `${state.selectedNodeIds.join("\0")}|${state.pathEditingNodeId ?? ""}`,
    };
  });

  if (!selection.available) {
    return null;
  }

  if (selection.isMixed) {
    return <AppearanceMixed />;
  }

  return <Fragment key={selection.scopeKey}>{children}</Fragment>;
};

const AppearanceMixed = () => {
  const editor = useEditor();
  const canUseFirst = useEditorValue((editor, state) => {
    return Boolean(
      editor.getSelectionAppearance(state.selectedNodeIds)?.appearance
    );
  });

  return (
    <Section title="Appearance">
      <MixedRow>
        <Button
          disabled={!canUseFirst}
          onClick={() => {
            const first = editor.getSelectionAppearance()?.appearance;

            if (first) {
              editor.setAppearance(first);
            }
          }}
          size="field"
          variant="outline"
        >
          Use first
        </Button>
      </MixedRow>
    </Section>
  );
};
