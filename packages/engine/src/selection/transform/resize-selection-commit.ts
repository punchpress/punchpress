import type { NodeDocument } from "@punchpress/punch-schema";
import {
  getBakedEffectContainers,
  scaleEffects,
} from "../../appearance/effects/effect-transform";
import {
  carryMasks,
  scaleAbout,
  scaleResizedMasks,
} from "../../appearance/masks/mask-rebase";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import { getScaledGroupNodeUpdate } from "../../nodes/primitives/group-resize";
import { isAggregateResizeSession } from "./resize-selection-update";
import type { ResizeSelectionSession } from "./transform-session-types";

export const scaleSessionMasks = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined
) => {
  if (session && "baseNode" in session && !session.masksScaled) {
    session.masksScaled = true;
    scaleResizedMasks(editor, [session.baseNode]);
  }
};

export const commitResizeSelection = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined
) => {
  return measurePerf(PERF_SPANS.transformResizeCommit, () => {
    editor.setSnapGuides([]);

    if (session?.mode === "raster-scale" || session?.mode === "raster-box") {
      const nodeId = session.nodeIds[0];
      const nodeUpdate = session.previewNodeUpdate;

      if (!(nodeId && nodeUpdate)) {
        editor.setSelectionDragPreview(null);
        return [];
      }

      return editor
        .resizeRaster(nodeId, {
          height:
            typeof nodeUpdate.height === "number"
              ? nodeUpdate.height
              : undefined,
          transform: nodeUpdate.transform,
          width:
            typeof nodeUpdate.width === "number" ? nodeUpdate.width : undefined,
        })
        .then((didResize: boolean) => (didResize ? [nodeId] : []));
    }

    if (session?.mode === "shape-box") {
      const nodeId = session.nodeIds[0];
      const nodeUpdate = session.previewNodeUpdate;

      editor.setSelectionDragPreview(null);
      editor.run(() => {
        if (nodeId && nodeUpdate) {
          editor.updateNode(nodeId, nodeUpdate);
        }

        scaleSessionMasks(editor, session);
      });
      return nodeId && nodeUpdate ? [nodeId] : [];
    }

    if (!isAggregateResizeSession(session)) {
      editor.setSelectionDragPreview(null);

      editor.run(() => scaleSessionMasks(editor, session));
      return [];
    }

    const scale = session.previewScale;
    editor.setSelectionDragPreview(null);

    if (!Number.isFinite(scale) || scale === 1) {
      return [];
    }

    const containers = getBakedEffectContainers(
      editor,
      editor.selectedNodeIds,
      session.nodeIds
    );

    editor.run(() => {
      editor.updateNodes(
        [...session.nodeIds, ...containers.keys()],
        (node: NodeDocument) => {
          const containerEffects = containers.get(node.id);

          if (containerEffects) {
            return { effects: scaleEffects(containerEffects, scale) };
          }

          const baseNode = session.baseNodes.get(node.id);

          if (!baseNode) {
            return node;
          }

          return getScaledGroupNodeUpdate(
            baseNode,
            baseNode.bbox,
            session.pivotCanvas,
            scale
          );
        }
      );
      scaleResizedMasks(editor, session.baseNodes.values());
      carryMasks(
        editor,
        session.previewNodeIds,
        scaleAbout(session.pivotCanvas, scale)
      );
    });

    return session.nodeIds;
  });
};
