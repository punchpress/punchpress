import type { Bounds } from "../../appearance/appearance-types";
import type { EffectPresentation } from "../../appearance/effects/effect-filter";
import { getNodeEffects } from "../../appearance/effects/effect-model";
import { scaleEffects } from "../../appearance/effects/effect-transform";
import type { Editor } from "../../editor";
import { unionBounds } from "./output-ink";

interface LayerDragPreview {
  delta?: { x?: number; y?: number } | null;
  nodeIdSet?: ReadonlySet<string>;
  resize?: {
    anchorCanvas?: { x: number; y: number } | null;
    frame?: { bounds?: Bounds | null } | null;
    scale?: number;
  } | null;
}

export const getLayerPreviewEffects = (
  editor: Editor,
  layerId: string,
  layerEffects: EffectPresentation | null
): EffectPresentation | null => {
  const effects = withSelectionColorPreview(editor, layerId, layerEffects);
  const preview = editor.selectionDragPreview;

  if (!(
    effects &&
    preview &&
    editor.getPreviewPresentationPlan(preview).affectedLayerIds.has(layerId)
  )) {
    return effects;
  }

  const moved = getPreviewedBounds(preview, effects.ink);
  const scale = preview.resize?.scale;
  const scaled =
    typeof scale === "number" &&
    Number.isFinite(scale) &&
    preview.nodeIdSet?.has(layerId)
      ? scaleEffects(effects.effects, scale)
      : effects.effects;

  return keepIdentity(editor, layerId, {
    effects: scaled,
    ink: moved ? widenInSteps(effects.ink, moved) : effects.ink,
  });
};

export const getLayerPreviewClip = (
  editor: Editor,
  layerId: string,
  clip: Bounds | null
): Bounds | null => {
  const preview = editor.selectionDragPreview;

  if (
    !(clip && preview?.delta && preview.nodeIdSet?.has(layerId)) ||
    editor.getPreviewPresentationPlan(preview).carriedLayerIds.has(layerId)
  ) {
    return clip;
  }

  return translate(clip, preview.delta.x || 0, preview.delta.y || 0);
};

const withSelectionColorPreview = (
  editor: Editor,
  layerId: string,
  effects: EffectPresentation | null
): EffectPresentation | null => {
  if (!(effects && editor.selectionColorPreviewState)) {
    return effects;
  }

  const node = editor.getNode(layerId);
  const paintNode = editor.getPaintNode(layerId);

  if (!node || paintNode === node) {
    return effects;
  }

  const previewById = new Map(
    getNodeEffects(paintNode).map((effect) => [effect.id, effect])
  );

  return {
    ...effects,
    effects: effects.effects.map((effect) => {
      const previewEffect = previewById.get(effect.id);

      return previewEffect
        ? {
            ...effect,
            color: previewEffect.color,
            opacity: previewEffect.opacity,
          }
        : effect;
    }),
  };
};

const lastPreviewByEditor = new WeakMap<
  object,
  Map<string, EffectPresentation>
>();

const keepIdentity = (
  editor: Editor,
  layerId: string,
  next: EffectPresentation
): EffectPresentation => {
  let lastByLayer = lastPreviewByEditor.get(editor);

  if (!lastByLayer) {
    lastByLayer = new Map();
    lastPreviewByEditor.set(editor, lastByLayer);
  }

  const last = lastByLayer.get(layerId);

  if (
    last &&
    haveSameBounds(last.ink, next.ink) &&
    (last.effects === next.effects ||
      JSON.stringify(last.effects) === JSON.stringify(next.effects))
  ) {
    return last;
  }

  lastByLayer.set(layerId, next);

  return next;
};

const haveSameBounds = (left: Bounds, right: Bounds) => {
  return (
    left.minX === right.minX &&
    left.minY === right.minY &&
    left.maxX === right.maxX &&
    left.maxY === right.maxY
  );
};

const getPreviewedBounds = (
  preview: LayerDragPreview,
  ink: Bounds
): Bounds | null => {
  if (preview.delta) {
    return translate(ink, preview.delta.x || 0, preview.delta.y || 0);
  }

  const resize = preview.resize;

  if (
    resize?.anchorCanvas &&
    typeof resize.scale === "number" &&
    Number.isFinite(resize.scale)
  ) {
    const { x, y } = resize.anchorCanvas;
    const scale = Math.abs(resize.scale);

    return {
      height: ink.height * scale,
      maxX: x + (ink.maxX - x) * scale,
      maxY: y + (ink.maxY - y) * scale,
      minX: x + (ink.minX - x) * scale,
      minY: y + (ink.minY - y) * scale,
      width: ink.width * scale,
    };
  }

  return resize?.frame?.bounds ?? null;
};

const translate = (bounds: Bounds, dx: number, dy: number): Bounds => ({
  ...bounds,
  maxX: bounds.maxX + dx,
  maxY: bounds.maxY + dy,
  minX: bounds.minX + dx,
  minY: bounds.minY + dy,
});

const PREVIEW_INK_STEP = 512;

const widenInSteps = (ink: Bounds, moved: Bounds): Bounds => {
  const union = unionBounds([ink, moved]) ?? ink;
  const grow = (from: number, to: number, direction: 1 | -1) => {
    const distance = Math.abs(to - from);

    return (
      from +
      direction * Math.ceil(distance / PREVIEW_INK_STEP) * PREVIEW_INK_STEP
    );
  };
  const minX = grow(ink.minX, union.minX, -1);
  const minY = grow(ink.minY, union.minY, -1);
  const maxX = grow(ink.maxX, union.maxX, 1);
  const maxY = grow(ink.maxY, union.maxY, 1);

  return { height: maxY - minY, maxX, maxY, minX, minY, width: maxX - minX };
};
