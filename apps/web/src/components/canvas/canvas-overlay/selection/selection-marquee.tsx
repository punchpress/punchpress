import { memo, useCallback, useMemo, useRef, useState } from "react";
import Selecto from "react-selecto";
import { useAppliedValue } from "@/editor-react/use-applied-value";
import { useCanvasHostElement } from "../../../../editor-react/use-canvas-host-element";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { useContainer } from "../../../../embed/container-context";
import { shouldBlockSelectionStart } from "../canvas-overlay-interactions";
import { CanvasNodePathPreview } from "../visuals/node-path-preview";
import {
  canStartObjectMarquee,
  getMarqueeCandidatePreview,
  getNodeToolMarqueeNodeIds,
  getPointerToolMarqueeNodeIds,
  getUniqueNodeIds,
  isSelectedArtboardMoveableTarget,
  type MarqueeCandidatePreviewData,
  type MarqueeClientRect,
  startsOutsideEditor,
} from "./selection-marquee-geometry";

const TOGGLE_CONTINUE_SELECT_KEYS = ["shift"];

const MarqueeCandidatePreview = ({
  preview,
}: {
  preview: MarqueeCandidatePreviewData;
}) => {
  if (preview.kind === "path") {
    return (
      <CanvasNodePathPreview
        className="canvas-marquee-candidate-preview"
        preview={preview}
      />
    );
  }

  return (
    <div
      className="canvas-hover-preview canvas-marquee-candidate-preview pointer-events-none absolute"
      data-node-id={preview.nodeId}
      data-preview-kind="bounds"
      style={{
        height: `${preview.rect.height + 2}px`,
        left: `${preview.rect.left - 1}px`,
        top: `${preview.rect.top - 1}px`,
        transform: preview.rect.transform,
        transformOrigin: "center center",
        width: `${preview.rect.width + 2}px`,
      }}
    />
  );
};

const MarqueeCandidatePreviews = ({ nodeIds }: { nodeIds: string[] }) => {
  const editor = useEditor();
  const previews = nodeIds
    .map((nodeId) => getMarqueeCandidatePreview(editor, nodeId))
    .filter((preview): preview is MarqueeCandidatePreviewData =>
      Boolean(preview)
    );

  return previews.map((preview) => (
    <MarqueeCandidatePreview key={preview.nodeId} preview={preview} />
  ));
};

export const CanvasSelectionMarquee = memo(function CanvasSelectionMarquee() {
  const editor = useEditor();
  const selectoRef = useRef<Selecto | null>(null);
  const dragStartClientPointRef = useRef<{ x: number; y: number } | null>(null);
  const dragRectRef = useRef<MarqueeClientRect | null>(null);
  const [candidateNodeIds, setCandidateNodeIds] = useState<string[]>([]);

  const activeTool = useEditorValue((_, state) => state.activeTool);
  const editingNodeId = useEditorValue((_, state) => state.editingNodeId);
  const pathEditingNodeId = useEditorValue(
    (_, state) => state.pathEditingNodeId
  );
  const spacePressed = useEditorValue((_, state) => state.spacePressed);
  const canSelectFromInside = useEditorValue(
    (_, state) =>
      state.activeTool === "node" &&
      !state.editingNodeId &&
      !state.pathEditingNodeId
  );
  const selectedTargets = useEditorValue((activeEditor, state) =>
    activeEditor.nodes
      .getEffectiveSelectionIds(state.selectedNodeIds)
      .filter((nodeId) => activeEditor.nodes.isEffectivelyVisible(nodeId))
      .map(
        (nodeId) =>
          activeEditor.nodes.getTransformElement(nodeId) ||
          activeEditor.nodes.getElement(nodeId)
      )
      .filter((element): element is HTMLElement => Boolean(element))
  );

  const hostElement = useCanvasHostElement(editor);
  const container = useContainer();
  const dragContainer = container.ownerDocument.defaultView;
  const getSelectableNodes = useCallback(
    () => [...container.querySelectorAll<HTMLElement>(".canvas-node")],
    [container]
  );
  const selectableTargets = useMemo(
    () => [getSelectableNodes],
    [getSelectableNodes]
  );
  const suppressHover = () => {
    editor.selection.setHoveringSuppressed(true);
  };
  const restoreHover = () => {
    editor.selection.setHoveringSuppressed(false);
  };
  const clearDragRect = () => {
    dragStartClientPointRef.current = null;
    dragRectRef.current = null;
  };
  const updateDragRect = (event: {
    inputEvent?: { clientX?: number; clientY?: number };
  }) => {
    const inputEvent = event.inputEvent;
    const start = dragStartClientPointRef.current;

    if (!(
      start &&
      typeof inputEvent?.clientX === "number" &&
      typeof inputEvent?.clientY === "number"
    )) {
      return null;
    }

    const current = {
      x: inputEvent.clientX,
      y: inputEvent.clientY,
    };
    const nextRect: MarqueeClientRect = {
      bottom: Math.max(start.y, current.y),
      left: Math.min(start.x, current.x),
      right: Math.max(start.x, current.x),
      top: Math.min(start.y, current.y),
    };

    dragRectRef.current = nextRect;
    return nextRect;
  };

  useAppliedValue(selectedTargets, (targets) => {
    selectoRef.current?.setSelectedTargets?.(targets);
  });

  return (
    <>
      <Selecto
        boundContainer={hostElement}
        className="canvas-selecto"
        container={hostElement}
        dragContainer={dragContainer}
        hitRate={100}
        keyContainer={container}
        onDrag={(event) => {
          const dragRect = updateDragRect(event);

          if (
            editor.tools.active !== "node" ||
            editingNodeId ||
            pathEditingNodeId
          ) {
            setCandidateNodeIds([]);
            return;
          }

          setCandidateNodeIds(
            getNodeToolMarqueeNodeIds(editor, event, dragRect)
          );
        }}
        onDragStart={(event) => {
          const inputEvent = event.inputEvent as PointerEvent;
          if (
            startsOutsideEditor(inputEvent, hostElement ?? container) ||
            spacePressed ||
            editingNodeId ||
            pathEditingNodeId ||
            inputEvent.button !== 0 ||
            !canStartObjectMarquee(activeTool) ||
            shouldBlockSelectionStart(inputEvent.target) ||
            (inputEvent.target instanceof Element &&
              inputEvent.target.closest(".canvas-moveable") &&
              !isSelectedArtboardMoveableTarget(editor, inputEvent.target))
          ) {
            event.stop();
            restoreHover();
            setCandidateNodeIds([]);
            clearDragRect();
            return;
          }

          suppressHover();
          setCandidateNodeIds([]);
          dragStartClientPointRef.current = {
            x: inputEvent.clientX,
            y: inputEvent.clientY,
          };
          dragRectRef.current = null;
        }}
        onSelect={(event) => {
          if (
            editor.tools.active !== "node" ||
            editingNodeId ||
            pathEditingNodeId
          ) {
            setCandidateNodeIds([]);
            return;
          }

          setCandidateNodeIds(
            getNodeToolMarqueeNodeIds(editor, event, dragRectRef.current)
          );
        }}
        onSelectEnd={(event) => {
          const currentTool = editor.tools.active;

          if (
            !canStartObjectMarquee(currentTool) ||
            editingNodeId ||
            pathEditingNodeId
          ) {
            restoreHover();
            setCandidateNodeIds([]);
            clearDragRect();
            return;
          }

          const nextSelectedNodeIds =
            currentTool === "node"
              ? getNodeToolMarqueeNodeIds(editor, event, dragRectRef.current)
              : getPointerToolMarqueeNodeIds(
                  editor,
                  event,
                  dragRectRef.current
                );

          restoreHover();
          setCandidateNodeIds([]);
          clearDragRect();

          const shiftKey = Boolean(
            (event.inputEvent as PointerEvent | undefined)?.shiftKey
          );

          if (currentTool === "node") {
            editor
              .getState()
              .selectNodes(
                getUniqueNodeIds(
                  shiftKey
                    ? [...editor.selection.ids, ...nextSelectedNodeIds]
                    : nextSelectedNodeIds
                )
              );
            return;
          }

          if (shiftKey) {
            editor.selection.set([
              ...editor.selection.ids,
              ...nextSelectedNodeIds,
            ]);
            return;
          }

          editor.selection.set(nextSelectedNodeIds);
        }}
        preventClickEventOnDrag
        preventClickEventOnDragStart
        ref={selectoRef}
        rootContainer={hostElement}
        selectableTargets={selectableTargets}
        selectByClick={false}
        selectFromInside={canSelectFromInside}
        toggleContinueSelectWithoutDeselect={TOGGLE_CONTINUE_SELECT_KEYS}
      />
      <MarqueeCandidatePreviews nodeIds={candidateNodeIds} />
    </>
  );
});
