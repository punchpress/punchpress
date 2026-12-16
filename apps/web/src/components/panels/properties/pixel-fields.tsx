import { ResetIcon } from "@/components/icons/editing";
import { HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { ActionHint } from "@/components/pixel-selection/action-hint";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { AdjustmentFields } from "./adjustment-fields";
import { Section } from "./field-primitives";
import { TransformFields } from "./transform-fields";

export const PixelFields = () => {
  const { edit } = useEditor().pixelSelection;
  const session = useEditorSurfaceValue((e) => e.pixelSelection.edit.session);
  if (!session) return null;
  const transform = session.mode === "Free Transform";
  return (
    <Section
      title={session.mode}
      actions={
        <>
          {!transform && (
            <ActionHint
              label={session.comparing ? "Show adjusted" : "Show original"}
            >
              <Button
                size="icon-field"
                variant="ghost"
                aria-label="Show original"
                aria-pressed={session.comparing}
                className="aria-pressed:bg-info/10 aria-pressed:text-info-foreground"
                onClick={() => edit.compare(!session.comparing)}
              >
                {session.comparing ? <HiddenIcon /> : <VisibleIcon />}
              </Button>
            </ActionHint>
          )}
          <ActionHint
            label={transform ? "Reset transform" : "Reset adjustment"}
          >
            <Button
              aria-label={transform ? "Reset transform" : "Reset"}
              size="icon-field"
              variant="ghost"
              onClick={() => edit.reset()}
            >
              <ResetIcon />
            </Button>
          </ActionHint>
        </>
      }
    >
      {transform ? (
        <TransformFields />
      ) : (
        <>
          <AdjustmentFields />
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 border-t border-(--pane-divider) pt-2">
            <ActionHint label="Cancel adjustment" shortcut="Esc">
              <Button
                size="chrome"
                variant="outline"
                aria-keyshortcuts="Escape"
                onClick={() => edit.cancel()}
              >
                Cancel
              </Button>
            </ActionHint>
            <ActionHint label="Apply adjustment" shortcut="Enter">
              <Button
                size="chrome"
                aria-keyshortcuts="Enter"
                onClick={() => edit.commit()}
              >
                Apply
              </Button>
            </ActionHint>
          </div>
        </>
      )}
    </Section>
  );
};
