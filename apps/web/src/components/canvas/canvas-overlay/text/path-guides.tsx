import type { Editor } from "@punchpress/engine";
import { type PointerEvent as ReactPointerEvent, useCallback } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorSelectionDragSurfaceValue } from "../../../../editor-react/use-editor-selection-drag-surface-value";
import { useEditorSurfaceSelection } from "../../../../editor-react/use-editor-surface-selection";
import { CanvasGuide } from "../visuals/guide";
import {
  getTextPathGuideMatrix,
  getTextPathHostMetrics,
  getTextPathTransformTargetStyle,
} from "./path-geometry";
import { TextPathHandles } from "./path-guide-handles";
import type { TextPathGuideData } from "./path-handle-math";

type TextPathOverlayState = NonNullable<
  ReturnType<Editor["nodes"]["getTextPathOverlayState"]>
>;

const getTextPathGuideRenderState = (
  editor: Editor,
  overlayState: TextPathOverlayState | null,
  isPathEditing: boolean
) => {
  const metrics = overlayState ? getTextPathHostMetrics(editor) : null;
  const geometry = overlayState?.geometry || null;
  const node = overlayState?.node || null;
  const previewDelta = overlayState?.previewDelta || null;
  const transformTargetStyle =
    geometry && node && isPathEditing
      ? getTextPathTransformTargetStyle(
          editor,
          node,
          geometry,
          previewDelta,
          true
        )
      : null;
  const matrix =
    geometry && metrics && node
      ? getTextPathGuideMatrix(
          node,
          geometry,
          metrics,
          editor.viewport.zoom,
          previewDelta
        )
      : null;
  const guide =
    (geometry?.guide as TextPathGuideData | null | undefined) || null;
  const matrixTransform = matrix
    ? `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`
    : null;

  return {
    geometry,
    guide,
    matrix,
    matrixTransform,
    metrics,
    node,
    transformTargetStyle,
  };
};

export const CanvasTextPathGuides = ({
  viewportRevision,
}: {
  viewportRevision: number;
}) => {
  const editor = useEditor();
  const isBrowsingFonts = useEditorSurfaceSelection((activeEditor) =>
    activeEditor.nodes.fonts.isBrowsing()
  );
  const overlayState = useEditorSelectionDragSurfaceValue((activeEditor) =>
    isBrowsingFonts ? null : activeEditor.nodes.getTextPathOverlayState()
  );
  const nodeId = overlayState?.node.id || null;
  const isPathEditing = Boolean(overlayState?.isPathEditing);

  const registerTransformTarget = useCallback(
    (element: HTMLDivElement | null) => {
      if (!(nodeId && isPathEditing && element)) {
        return;
      }

      editor.nodes.registerTransformElement(nodeId, element);
      editor.onViewportChange?.();

      return () => {
        if (editor.nodes.getTransformElement(nodeId) === element) {
          editor.nodes.registerTransformElement(nodeId, null);
          editor.onViewportChange?.();
        }
      };
    },
    [editor, isPathEditing, nodeId]
  );

  if (!overlayState) {
    return null;
  }

  const isSelectionRotating = overlayState.isSelectionRotating;
  const isTextPathPositioning = overlayState.isTextPathPositioning;
  const {
    geometry,
    guide,
    matrix,
    matrixTransform,
    metrics,
    node,
    transformTargetStyle,
  } = getTextPathGuideRenderState(editor, overlayState, isPathEditing);
  const shouldRenderGuide = Boolean(
    !isSelectionRotating &&
    guide &&
    metrics &&
    matrixTransform &&
    (isPathEditing || isTextPathPositioning || guide.kind === "circle")
  );
  const startCirclePathEditing = (event: ReactPointerEvent<SVGPathElement>) => {
    if (!(guide?.kind === "circle" && !isPathEditing && node)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (editor.tools.pathEditing.start(node.id)) {
      editor.tools.setActive("node");
    }
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      data-viewport-revision={viewportRevision}
    >
      {isPathEditing && transformTargetStyle && node ? (
        <div
          className="canvas-text-path-target pointer-events-none absolute"
          data-node-id={node.id}
          ref={registerTransformTarget}
          style={transformTargetStyle}
        />
      ) : null}

      {shouldRenderGuide && guide && metrics && matrixTransform ? (
        <CanvasGuide
          activePathD={guide.activePathD ?? ""}
          height={metrics.height}
          isEditing={isPathEditing}
          onActivePathPointerDown={
            guide.kind === "circle" && !isPathEditing
              ? startCirclePathEditing
              : undefined
          }
          pathD={guide.pathD}
          transform={matrixTransform}
          width={metrics.width}
        />
      ) : null}

      <TextPathHandles
        bbox={geometry?.bbox || null}
        editor={editor}
        guide={guide}
        isPathEditing={isPathEditing}
        matrix={matrix}
        nodeId={node?.id || null}
      />
    </div>
  );
};
