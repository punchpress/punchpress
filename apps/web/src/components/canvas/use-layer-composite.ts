import type { RenderLayer } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import { useEditor } from "../../editor-react/use-editor";

type LayerComposite = Pick<RenderLayer, "clip" | "effects">;

const noSubscription = () => () => undefined;

export const useLayerComposite = (layer: RenderLayer): LayerComposite => {
  const editor = useEditor();
  const composited = Boolean(layer.effects || layer.clip);
  const cache = useRef<{
    key: unknown[];
    value: LayerComposite;
  } | null>(null);
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!composited) {
        return noSubscription();
      }

      const unsubscribeDrag = editor.selection.preview.subscribeDrag(listener);
      const unsubscribeColor = layer.effects
        ? editor.selection.preview.subscribeInteraction(listener)
        : null;

      return () => {
        unsubscribeDrag();
        unsubscribeColor?.();
      };
    },
    [composited, editor, layer.effects]
  );
  const getSnapshot = () => {
    const key = [
      composited ? editor.selection.preview.getDragRevision() : 0,
      layer.effects ? editor.selectionColorPreviewState : null,
      layer.effects,
      layer.clip,
    ];
    const cached = cache.current;

    if (cached?.key.every((part, index) => part === key[index])) {
      return cached.value;
    }

    const effects = editor.nodes.getLayerPreviewEffects(
      layer.nodeId,
      layer.effects
    );
    const clip = editor.nodes.getLayerPreviewClip(layer.nodeId, layer.clip);
    const value =
      cached && cached.value.effects === effects && cached.value.clip === clip
        ? cached.value
        : { clip, effects };

    cache.current = { key, value };

    return value;
  };

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
