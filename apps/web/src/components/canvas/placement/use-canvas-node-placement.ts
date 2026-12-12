import { type Editor, measurePerf, PERF_SPANS } from "@punchpress/engine";
import { useLayoutEffect, useRef } from "react";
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

// Places shells durably after store writes, and moves a gesture's resolved
// presentation roots during transform previews. A gesture keeps its last
// preview until a pre-paint handoff applies committed (or restored) durable
// placement and clears the moving roots in one step.
export const useCanvasNodePlacement = (placedNodeIds: readonly string[]) => {
  const editor = useEditor();
  const placedNodeIdsRef = useRef(placedNodeIds);
  const placementStateRef = useRef(createPlacementState());
  const sessionRef = useRef<PreviewSession | null>(null);
  const syncPreviewRef = useRef<() => void>(() => undefined);

  placedNodeIdsRef.current = placedNodeIds;

  useLayoutEffect(() => {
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
      editor.notifyPlacementSurfaceApplied();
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
      editor.notifyPlacementSurfaceApplied();
    };

    const syncPreviewPlacement = () => {
      if (isDisposed) {
        return;
      }

      const preview = editor.selectionDragPreview;
      const plan = hasTransform(preview)
        ? editor.getPreviewPresentationPlan(preview)
        : null;

      if (!plan?.targets.length) {
        // Commit writes the store after clearing the preview, so the last
        // preview stays up until the next frame's handoff.
        if (sessionRef.current) {
          handoffFrameId ||= window.requestAnimationFrame(handOff);
        } else {
          syncDurablePlacement();
        }

        return;
      }

      // A new gesture (or changed roots) retires the previous roots first,
      // including ones still waiting for their handoff frame.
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
        // Exact raster measures its screen matrix after roots move.
        editor.notifyPlacementSurfaceApplied();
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

    // Shells sit in world space, so a camera-only store write moves none.
    const unsubscribeStore = editor.sessionStore.subscribe(
      (state, previousState) => {
        if (!isCameraOnlyChange(state, previousState)) {
          scheduleDurableSync();
        }
      }
    );
    const unsubscribePreview =
      editor.subscribeSelectionDragPreview(syncPreviewPlacement);

    return () => {
      handOff();
      isDisposed = true;
      window.cancelAnimationFrame(durableFrameId);
      unsubscribePreview();
      unsubscribeStore();
    };
  }, [editor]);

  useLayoutEffect(() => {
    // Targets that mounted after the gesture began (an alt-drag copy whose
    // first movement arrived in the same event) join before paint.
    if (sessionRef.current?.pending.length) {
      syncPreviewRef.current();
    }

    const frameId = window.requestAnimationFrame(() => {
      measurePerf(PERF_SPANS.renderPlacementDurable, () => {
        syncDurableNodeShells(
          editor,
          placedNodeIds,
          placementStateRef.current,
          sessionRef.current
        );
      });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [editor, placedNodeIds]);
};

const hasTransform = (
  preview: Editor["selectionDragPreview"]
): preview is NonNullable<Editor["selectionDragPreview"]> => {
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
