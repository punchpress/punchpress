import {
  type AppearanceDocument,
  type NodeDocument,
  parseColor,
} from "@punchpress/punch-schema";
import { getNodeAppearance } from "../../appearance/node-appearance";
import { supportsNodeProperty } from "../../nodes/node-property-support";
import {
  formatPaintValue,
  getEffectColorFields,
  type NodeColorField,
} from "./effect-color-fields";

type PaintListKey = "fills" | "strokes";

export const getNodeColorFields = (node: NodeDocument): NodeColorField[] => {
  return [...getPaintColorFields(node), ...getEffectColorFields(node)];
};

const getPaintColorFields = (node: NodeDocument): NodeColorField[] => {
  if (supportsNodeProperty(node, "background") && node.type === "artboard") {
    const color = parseColor(node.background)?.color;

    return color
      ? [
          {
            key: "background",
            setValue: (_node, value) => ({ background: value }),
            value: color,
          },
        ]
      : [];
  }

  if (!supportsNodeProperty(node, "appearance")) {
    return [];
  }

  const appearance = getNodeAppearance(node) as AppearanceDocument;

  return (["fills", "strokes"] as const).flatMap((list) => {
    return appearance[list]
      .filter((layer) => layer.enabled)
      .flatMap((layer) => {
        const { paint } = layer;

        if (paint.kind === "linear-gradient") {
          return paint.stops.map((stop) => ({
            key: `${list}.${layer.id}.${stop.id}`,
            setValue: (currentNode, value) =>
              setStopColor(currentNode, list, layer.id, stop.id, value),
            value: formatPaintValue(stop.color, stop.opacity),
          }));
        }

        return [
          {
            key: `${list}.${layer.id}`,
            setValue: (currentNode, value) =>
              setLayerColor(currentNode, list, layer.id, value),
            value: formatPaintValue(paint.color, layer.opacity),
          },
        ];
      });
  });
};

const setLayerColor = (
  node: NodeDocument,
  list: PaintListKey,
  layerId: string,
  value: string
): Record<string, unknown> => {
  const parsed = parseColor(value);
  const appearance = getNodeAppearance(node) as AppearanceDocument;

  if (!parsed) {
    return {};
  }

  return {
    appearance: {
      ...appearance,
      [list]: appearance[list].map((layer) => {
        return layer.id === layerId
          ? {
              ...layer,
              opacity: parsed.opacity,
              paint: { ...layer.paint, color: parsed.color },
            }
          : layer;
      }),
    },
  };
};

const setStopColor = (
  node: NodeDocument,
  list: PaintListKey,
  layerId: string,
  stopId: string,
  value: string
): Record<string, unknown> => {
  const parsed = parseColor(value);
  const appearance = getNodeAppearance(node) as AppearanceDocument;

  if (!parsed) {
    return {};
  }

  return {
    appearance: {
      ...appearance,
      [list]: appearance[list].map((layer) => {
        if (layer.id !== layerId || layer.paint.kind !== "linear-gradient") {
          return layer;
        }

        return {
          ...layer,
          paint: {
            ...layer.paint,
            stops: layer.paint.stops.map((stop) => {
              return stop.id === stopId
                ? { ...stop, color: parsed.color, opacity: parsed.opacity }
                : stop;
            }),
          },
        };
      }),
    },
  };
};
