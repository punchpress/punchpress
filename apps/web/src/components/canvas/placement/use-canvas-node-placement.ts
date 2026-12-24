import type { Editor } from "@punchpress/engine";
import { useCallback, useRef } from "react";
import { useAppliedValue } from "@/editor-react/use-applied-value";
import { useCanvasSession } from "@/editor-react/use-canvas-session";
import { measurePerf, PERF_SPANS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import {
  createPlacementState,
  invalidateNodeShells,
  syncDurableNodeShells,
} from "./durable-placement";
import {
  applyPreviewSession,
  beginPreviewSession,
  continuePreviewSession,
  endPreviewSession,
  type PreviewSession,
} from "./preview-presentation";

export const useCanvasNodePlacement = (placedNodeIds: readonly string[]) => {
  const editor = useEditor();
  const placedNodeIdsRef = useRef(placedNodeIds);
  const placementStateRef = useRef(createPlacementState());
  const sessionRef = useRef<PreviewSession | null>(null);
  const syncPreviewRef = useRef<() => void>(() => undefined);

  placedNodeIdsRef.current = placedNodeIds;

  useCanvasSession(
    useCallback(() => {
      let durableFrameId = 0;
      let handoffFrameId = 0;
      let isDisposed = false;

      const syncDurablePlacement = () => {
        durableFrameId = 0;

        if (isDisposed) {
          return;
        }

        measurePerf(PERF_SPANS.renderPlacementDurable, () => {
          syncDurableNodeShells(
            editor,
            placedNodeIdsRef.current,
            placementStateRef.current,
            sessionRef.current
          );
        });
        editor.nodes.notifyPlacementSurfaceApplied();
      };

      const handOff = () => {
        window.cancelAnimationFrame(handoffFrameId);
        handoffFrameId = 0;

        const session = sessionRef.current;

        if (!session || isDisposed) {
          return;
        }

        sessionRef.current = null;
        measurePerf(PERF_SPANS.renderPlacementHandoff, () => {
          invalidateNodeShells(
            session.shells.map((entry) => entry.nodeId),
            placementStateRef.current
          );
          syncDurableNodeShells(
            editor,
            placedNodeIdsRef.current,
            placementStateRef.current,
            null
          );
          endPreviewSession(session);
        });
        editor.nodes.notifyPlacementSurfaceApplied();
      };

      const syncPreviewPlacement = () => {
        if (isDisposed) {
          return;
        }

        const preview = editor.selection.preview.drag;
        const plan = hasTransform(preview)
          ? editor.nodes.getPreviewPresentationPlan(preview)
          : null;

        if (!plan?.targets.length) {
          if (sessionRef.current?.isRasterResize) {
            handOff();
          } else if (sessionRef.current) {
            handoffFrameId ||= window.requestAnimationFrame(handOff);
          } else {
            syncDurablePlacement();
          }

          return;
        }

        if (
          handoffFrameId ||
          (sessionRef.current &&
            !continuePreviewSession(sessionRef.current, plan))
        ) {
          handOff();
        }

        sessionRef.current ??= beginPreviewSession(plan);

        const session = sessionRef.current;
        const activePreview = preview;
        if (!activePreview) {
          return;
        }
        const didApply = measurePerf(PERF_SPANS.renderPlacementPreview, () =>
          applyPreviewSession(
            editor,
            session,
            activePreview,
            placementStateRef.current
          )
        );

        if (didApply) {
          editor.nodes.notifyPlacementSurfaceApplied();
        }
      };

      const scheduleDurableSync = () => {
        if (!(isDisposed || durableFrameId)) {
          durableFrameId = window.requestAnimationFrame(syncDurablePlacement);
        }
      };

      syncPreviewRef.current = syncPreviewPlacement;
      syncDurablePlacement();
      syncPreviewPlacement();

      const unsubscribeStore = editor.sessionStore.subscribe(
        (state, previousState) => {
          if (!isCameraOnlyChange(state, previousState)) {
            scheduleDurableSync();
          }
        }
      );
      const unsubscribePreview =
        editor.selection.preview.subscribeDrag(syncPreviewPlacement);

      return () => {
        handOff();
        isDisposed = true;
        window.cancelAnimationFrame(durableFrameId);
        unsubscribePreview();
        unsubscribeStore();
      };
    }, [editor])
  );

  useAppliedValue(placedNodeIds, (nodeIds) => {
    if (sessionRef.current?.pending.length) {
      syncPreviewRef.current();
    }

    measurePerf(PERF_SPANS.renderPlacementDurable, () => {
      syncDurableNodeShells(
        editor,
        nodeIds,
        placementStateRef.current,
        sessionRef.current
      );
    });
    editor.nodes.notifyPlacementSurfaceApplied();
  });
};

const hasTransform = (
  preview: Editor["selection"]["preview"]["drag"]
): preview is NonNullable<Editor["selection"]["preview"]["drag"]> => {
  return Boolean(
    preview?.nodeIds?.length &&
    (preview.delta || preview.resize || preview.rotate)
  );
};

const isCameraOnlyChange = (state: object, previousState: object) => {
  for (const key of Object.keys(state)) {
    if (
      key !== "viewport" &&
      (state as Record<string, unknown>)[key] !==
        (previousState as Record<string, unknown>)[key]
    ) {
      return false;
    }
  }

  return true;
};
