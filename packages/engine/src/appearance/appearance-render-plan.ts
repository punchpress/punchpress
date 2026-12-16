import {
  type CachedStyleSnapshot,
  getActiveExtrusions,
  haveSamePaintBox,
  haveSameStyleSnapshots,
} from "./appearance-style-cache";
import type {
  Appearance,
  AppearanceDraw,
  AppearanceObject,
  AppearancePass,
  AppearancePath,
} from "./appearance-types";
import { getNodeAppearance } from "./node-appearance";
import { getPaintPrimaryColor } from "./paint";

interface GeometryPath extends AppearancePath {
  styleNodeId?: string;
}

interface PaintGeometry {
  paintBox?: AppearanceObject["paintBox"];
  paths?: readonly GeometryPath[] | null;
}

interface CachedObjects {
  objects: readonly AppearanceObject[];
  paintBox: AppearanceObject["paintBox"];
  styles: readonly (CachedStyleSnapshot | null)[];
}

const objectsByPaths = new WeakMap<readonly GeometryPath[], CachedObjects>();
const alignedDrawsByAppearance = new WeakMap<
  Appearance,
  readonly AppearanceDraw[]
>();
const centeredDrawsByAppearance = new WeakMap<
  Appearance,
  readonly AppearanceDraw[]
>();
const pairedPassesByDraws = new WeakMap<
  readonly AppearanceDraw[],
  readonly AppearancePass[]
>();
const separatePassesByDraws = new WeakMap<
  readonly AppearanceDraw[],
  readonly AppearancePass[]
>();

export const buildAppearanceObjects = (
  node: { id: string; opacity?: number } | null | undefined,
  geometry: PaintGeometry | null | undefined,
  getNode: (nodeId: string) => unknown
): readonly AppearanceObject[] => {
  const paths = geometry?.paths;

  if (!(node && paths?.length)) {
    return [];
  }

  const styleNodeIds = getStyleNodeIds(node.id, paths);
  const paintBox = geometry?.paintBox ?? null;
  const styles: (CachedStyleSnapshot | null)[] = styleNodeIds.map(
    (styleNodeId) => {
      const styleNode = (
        styleNodeId === node.id ? node : getNode(styleNodeId)
      ) as { opacity?: number } | undefined;

      if (!styleNode) {
        return null;
      }

      return {
        appearance: getNodeAppearance(styleNode),
        extrusions: getActiveExtrusions(styleNode),
        opacity:
          styleNodeId === node.id
            ? 1
            : typeof styleNode.opacity === "number"
              ? styleNode.opacity
              : 1,
      };
    }
  );
  const cached = objectsByPaths.get(paths);

  if (
    cached &&
    haveSamePaintBox(cached.paintBox, paintBox) &&
    haveSameStyleSnapshots(cached.styles, styles)
  ) {
    return cached.objects;
  }

  const pathsByStyleNodeId = groupPathsByStyleNode(node.id, paths);
  const objects = styleNodeIds.flatMap((styleNodeId, index) => {
    const style = styles[index];

    if (!style) {
      return [];
    }

    const objectPaths = pathsByStyleNodeId.get(styleNodeId) ?? [];
    const draws = getAppearanceDraws(
      style.appearance,
      canAlignPaths(objectPaths)
    );
    const childPaintBox = objectPaths.find((path) => path.paintBox)?.paintBox;

    return [
      {
        draws,
        extrusions: style.extrusions,
        key: `${node.id}:${styleNodeId}`,
        opacity: style.opacity,
        paintBox: childPaintBox ?? paintBox,
        paintSpace: childPaintBox ? ("path" as const) : ("node" as const),
        passes: getAppearancePasses(draws, objectPaths.length === 1),
        paths: objectPaths,
        styleNodeId,
      },
    ];
  });

  objectsByPaths.set(paths, { objects, paintBox, styles });

  return objects;
};

export const getAppearanceDraws = (
  appearance: Appearance,
  alignable = true
): readonly AppearanceDraw[] => {
  const cache = alignable
    ? alignedDrawsByAppearance
    : centeredDrawsByAppearance;
  const cached = cache.get(appearance);

  if (cached) {
    return cached;
  }

  const fills: AppearanceDraw[] = [];
  const outside: AppearanceDraw[] = [];
  const strokes: AppearanceDraw[] = [];

  for (const layer of appearance.fills) {
    if (layer.enabled && layer.opacity > 0) {
      fills.push({
        kind: "fill",
        layerId: layer.id,
        opacity: layer.opacity,
        paint: layer.paint,
      });
    }
  }

  for (const layer of appearance.strokes) {
    if (layer.enabled && layer.opacity > 0 && layer.width > 0) {
      const align = alignable ? layer.align : "center";
      const draw = {
        align,
        cap: layer.cap,
        join: layer.join,
        kind: "stroke" as const,
        layerId: layer.id,
        miterLimit: layer.miterLimit,
        opacity: layer.opacity,
        paint: layer.paint,
        width: layer.width,
      };

      (align === "outside" ? outside : strokes).push(draw);
    }
  }

  const draws = [...outside, ...fills, ...strokes];

  cache.set(appearance, draws);

  return draws;
};

export const canAlignPaths = (paths: readonly AppearancePath[]) => {
  return paths.every(
    (path) => path.d === "" || path.hasClosedContour !== false
  );
};

export const getAppearancePasses = (
  draws: readonly AppearanceDraw[],
  canPair: boolean
): readonly AppearancePass[] => {
  const cache = canPair ? pairedPassesByDraws : separatePassesByDraws;
  const cached = cache.get(draws);

  if (cached) {
    return cached;
  }

  const passes: AppearancePass[] = [];

  for (const draw of draws) {
    const previous = passes.at(-1);

    if (
      canPair &&
      draw.kind === "stroke" &&
      draw.align === "center" &&
      previous?.fill &&
      !previous.stroke
    ) {
      previous.stroke = draw;
      previous.key = `${previous.key}+${draw.layerId}`;
      continue;
    }

    passes.push({
      fill: draw.kind === "fill" ? draw : null,
      key: draw.layerId,
      stroke: draw.kind === "stroke" ? draw : null,
    });
  }

  cache.set(draws, passes);

  return passes;
};

export const getPrimaryPaint = (appearance: Appearance) => {
  const draws = getAppearanceDraws(appearance);
  const fill = draws.find((draw) => draw.kind === "fill");
  const stroke = draws.find((draw) => draw.kind === "stroke");

  return {
    fill: fill ? getPaintPrimaryColor(fill.paint) : "none",
    fillOpacity: fill?.opacity ?? 1,
    stroke: stroke ? getPaintPrimaryColor(stroke.paint) : "none",
    strokeOpacity: stroke?.opacity ?? 1,
    strokeWidth: stroke?.kind === "stroke" ? stroke.width : 0,
  };
};

const getStyleNodeIds = (nodeId: string, paths: readonly GeometryPath[]) => {
  const ids = new Set<string>();

  for (const path of paths) {
    ids.add(path.styleNodeId ?? nodeId);
  }

  return [...ids];
};

const groupPathsByStyleNode = (
  nodeId: string,
  paths: readonly GeometryPath[]
) => {
  const buckets = new Map<string, GeometryPath[]>();

  for (const path of paths) {
    const styleNodeId = path.styleNodeId ?? nodeId;
    const bucket = buckets.get(styleNodeId);

    if (bucket) {
      bucket.push(path);
    } else {
      buckets.set(styleNodeId, [path]);
    }
  }

  return buckets;
};
