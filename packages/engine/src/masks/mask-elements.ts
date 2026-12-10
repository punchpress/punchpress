import type { SvgElement } from "../appearance/appearance-elements";
import type { Bounds } from "../appearance/appearance-types";
import { format } from "../primitives/math";
import {
  formatMatrix,
  group,
  type MaskSpaceTarget,
  type shapeMask,
  toRegion,
} from "./mask-filter";
import type {
  Matrix,
  MaskPlan,
  PixelMaskPlan,
  VectorMaskPlan,
} from "./mask-plan";
import { buildPixelMask } from "./pixel-mask";
import { applyClip, buildVectorMask } from "./vector-mask";

interface MaskTarget {
  // Everything the masked content can paint, in content space.
  content: Bounds;
  // A mask's own space into content space.
  getToContent: (mask: PixelMaskPlan | VectorMaskPlan) => Matrix;
  makeId: (key: string) => string;
  ownerKey: string;
}

// Wraps content in its masks, inside effects and opacity: the layer mask,
// then the vector mask. Each is one definition plus one group that applies
// it, in content space.
export const wrapMaskElements = (
  children: SvgElement[],
  plan: MaskPlan | null,
  target: MaskTarget
): SvgElement[] => {
  if (!plan) {
    return children;
  }

  let elements = children;

  if (plan.layer?.kind === "uniform") {
    elements = [
      group(
        `${target.ownerKey}-mask`,
        { opacity: format(plan.layer.alpha) },
        elements
      ),
    ];
  } else if (plan.layer) {
    const layerTarget = {
      ...target,
      toContent: target.getToContent(plan.layer),
    };
    elements = applyMask(
      elements,
      buildPixelMask(plan.layer, layerTarget),
      layerTarget,
      "mask"
    );
  }

  if (!plan.vector) {
    return elements;
  }

  const vectorTarget = {
    ...target,
    toContent: target.getToContent(plan.vector),
  };

  if (plan.vector.hard) {
    return applyClip(elements, plan.vector, vectorTarget);
  }

  elements = applyMask(
    elements,
    buildVectorMask(plan.vector, vectorTarget),
    vectorTarget,
    "vector-mask"
  );

  return elements;
};

const applyMask = (
  children: SvgElement[],
  { primitives, region, source }: ReturnType<typeof shapeMask>,
  target: MaskSpaceTarget,
  kind: string
): SvgElement[] => {
  const maskId = target.makeId(JSON.stringify([kind, target.ownerKey]));
  const filterId = target.makeId(
    JSON.stringify([`${kind}-filter`, target.ownerKey])
  );
  const toContent = formatMatrix(target.toContent);
  const filter: SvgElement = {
    attributes: {
      "color-interpolation-filters": "sRGB",
      filterUnits: "userSpaceOnUse",
      id: filterId,
      primitiveUnits: "userSpaceOnUse",
      ...region,
    },
    children: primitives,
    key: filterId,
    tag: "filter",
  };
  const painted: SvgElement = source
    ? group("source", { filter: `url(#${filterId})` }, [source])
    : {
        attributes: { ...region, filter: `url(#${filterId})` },
        key: "source",
        tag: "rect",
      };
  const mask: SvgElement = {
    attributes: {
      id: maskId,
      "mask-type": "alpha",
      maskUnits: "userSpaceOnUse",
      ...toRegion(target.content),
    },
    children: [
      toContent ? group("space", { transform: toContent }, [painted]) : painted,
    ],
    key: maskId,
    tag: "mask",
  };

  return [
    {
      attributes: {},
      children: [filter, mask],
      key: `${maskId}-defs`,
      tag: "defs",
    },
    group(`${maskId}-owner`, { mask: `url(#${maskId})` }, children),
  ];
};
