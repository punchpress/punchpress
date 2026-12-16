import type { ReactNode } from "react";
import { EffectsIcon } from "@/components/icons/color";
import { TransformIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { Toolbar, ToolbarSeparator } from "@/components/ui/toolbar";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorSurfaceValue } from "../../../../editor-react/use-editor-surface-value";
import {
  canRunSelectCommand,
  runSelectCommand,
} from "../../../pixel-selection/select-commands";
import { GenerativeFillPrompt } from "./generative-fill-prompt";
import { TransformBar } from "./transform-bar";
import { useGenerativeFill } from "./use-generative-fill";
import { useTaskBarLayout } from "./use-task-bar-layout";

export const PixelSelectionTaskBar = () => {
  const hasSelection = useEditorSurfaceValue((editor) =>
    Boolean(editor.pixelSelection.current)
  );

  return hasSelection ? <ActivePixelSelectionTaskBar /> : null;
};

const ActivePixelSelectionTaskBar = () => {
  const editor = useEditor();
  const { barRef, isMeasured, position } = useTaskBarLayout();
  const generativeFill = useGenerativeFill();

  const mode = useEditorSurfaceValue(
    (e) => e.pixelSelection.edit.session?.mode
  );
  if (!position) {
    return null;
  }

  const { pixelSelection } = editor;
  if (mode === "Free Transform")
    return (
      <div
        className="pointer-events-auto absolute z-30"
        data-pixel-selection-transform-controls=""
        ref={barRef}
        style={{ ...position, visibility: isMeasured ? undefined : "hidden" }}
      >
        <TransformBar />
      </div>
    );
  const canSelectSubject = canRunSelectCommand(editor, "select.subject");

  return (
    <div
      className="pointer-events-auto absolute z-30"
      data-testid="pixel-selection-task-bar"
      onPointerDown={(event) => event.stopPropagation()}
      ref={barRef}
      style={{
        left: position.left,
        top: position.top,
        visibility: isMeasured ? undefined : "hidden",
      }}
    >
      <Toolbar>
        {generativeFill.state.phase === "closed" ? (
          <>
            {pixelSelection.edit.canTransform && (
              <Button
                variant="ghost"
                size="toolbar"
                title={
                  window.electron?.versions
                    ? "Free Transform (Cmd/Ctrl+T)"
                    : "Free Transform (Cmd/Ctrl+Alt+T)"
                }
                onClick={() => pixelSelection.edit.begin()}
              >
                <TransformIcon /> Free Transform
              </Button>
            )}
            {canSelectSubject ? (
              <TaskBarButton
                onClick={() => runSelectCommand(editor, "select.subject")}
              >
                Select Subject
              </TaskBarButton>
            ) : null}
            {pixelSelection.canEdit ? (
              <TaskBarButton onClick={generativeFill.open}>
                <EffectsIcon />
                Generative Fill
              </TaskBarButton>
            ) : null}
            {canSelectSubject || pixelSelection.canEdit ? (
              <ToolbarSeparator />
            ) : null}
            <TaskBarButton
              onClick={() => runSelectCommand(editor, "select.inverse")}
            >
              Invert
            </TaskBarButton>
            {canRunSelectCommand(editor, "select.modify.feather") ? (
              <TaskBarButton
                onClick={() =>
                  runSelectCommand(editor, "select.modify.feather")
                }
              >
                Feather…
              </TaskBarButton>
            ) : null}
            <TaskBarButton
              onClick={() => runSelectCommand(editor, "select.deselect")}
            >
              Deselect
            </TaskBarButton>
          </>
        ) : (
          <GenerativeFillPrompt fill={generativeFill} />
        )}
      </Toolbar>
    </div>
  );
};

const TaskBarButton = ({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) => (
  <Button
    className="text-foreground/84 font-normal"
    onClick={onClick}
    size="toolbar"
    variant="ghost"
  >
    {children}
  </Button>
);
