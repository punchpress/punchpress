import type {
  PerformanceBenchmarkContext,
  PerformanceBenchmarkDefinition,
} from "../performance-benchmark-types";
import { loadAppearanceBenchmarkScene } from "./appearance-benchmark-scene";
import {
  APPEARANCE_ZOOM_LADDER,
  type AppearanceViewportVariant,
  createVariantBenchmarks,
} from "./appearance-viewport-factories";
import {
  applyEffects,
  blurShadow,
  hardShadow,
} from "./drop-shadow-benchmark-scene";

export { APPEARANCE_ZOOM_LADDER };

const loadScene = async (
  { editor, options, waitForFrame }: PerformanceBenchmarkContext,
  sceneOptions: Parameters<typeof loadAppearanceBenchmarkScene>[3] = {}
) => {
  const scene = await loadAppearanceBenchmarkScene(
    editor,
    options.nodeCount,
    waitForFrame,
    sceneOptions
  );

  editor.selection.clear();
  return scene;
};

const loadShadowedScene = async (
  context: PerformanceBenchmarkContext,
  shadow: typeof hardShadow
) => {
  const { children } = await loadScene(context);

  applyEffects(
    context.editor,
    children.map((node) => node.id),
    [shadow()]
  );
};

export const appearanceViewportBenchmarks: PerformanceBenchmarkDefinition[] = (
  [
    {
      ids: {
        pan: "appearance-pan-200-plain",
        pinch: "appearance-viewport-200-plain",
        stops: "appearance-zoom-stops-200-plain",
      },
      label: "200, plain",
      load: async (context) => {
        await loadScene(context);
      },
      scene: "200 solid-fill shapes and text in one 4500 × 5400 artboard",
    },
    {
      ids: {
        pan: "appearance-pan-200-shadow-hard",
        pinch: "appearance-viewport-200-shadow-hard",
        stops: "appearance-zoom-stops-200-shadow-hard",
      },
      label: "200, shadow hard",
      load: (context) => loadShadowedScene(context, hardShadow),
      scene:
        "the 200-node appearance scene with one hard 8/8 drop shadow per node",
    },
    {
      ids: {
        pan: "appearance-pan-200-shadow-blur24",
        pinch: "appearance-viewport-200-shadow-blur24",
        stops: "appearance-zoom-stops-200-shadow-blur24",
      },
      label: "200, shadow blur 24",
      load: (context) => loadShadowedScene(context, blurShadow),
      scene:
        "the 200-node appearance scene with one blur-24 8/8 drop shadow per node",
    },
    {
      ids: {
        pan: "appearance-nested-groups-pan-200",
        pinch: "appearance-nested-groups-viewport-200",
        stops: "appearance-nested-groups-zoom-stops-200",
      },
      label: "200, nested 60% groups",
      load: async (context) => {
        await loadScene(context, { nestedGroups: true });
      },
      scene: "the 200 nodes in 20 stacks of three nested 60%-opacity groups",
    },
    {
      ids: {
        pan: "appearance-nested-groups-opaque-pan-200",
        pinch: "appearance-nested-groups-opaque-viewport-200",
        stops: "appearance-nested-groups-opaque-zoom-stops-200",
      },
      label: "200, nested opaque groups",
      load: async (context) => {
        await loadScene(context, { nestedGroupOpacity: 1, nestedGroups: true });
      },
      scene:
        "the nested-groups control: the same 20 stacks of three groups at opacity 1",
    },
  ] satisfies AppearanceViewportVariant[]
).flatMap(createVariantBenchmarks);
