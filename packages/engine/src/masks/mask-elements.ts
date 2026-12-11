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
  editable?: boolean;
  // A mask's own space into content space.
  getToContent: (mask: PixelMaskPlan | VectorMaskPlan) => Matrix;
  makeId: (key: string) => string;
  ownerKey: string;
  resolveMaskHref?: (src: string) => string;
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
        {
          ...(target.editable ? { "punch:role": "mask" } : {}),
          opacity: format(plan.layer.alpha),
        },
        elements
      ),
    ];
  } else if (plan.layer) {
    const layerTarget = {
      ...target,
      toContent: target.getToContent(plan.layer),
    };
    const resolvedLayer = target.resolveMaskHref
      ? { ...plan.layer, src: target.resolveMaskHref(plan.layer.src) }
      : plan.layer;
    elements = applyMask(
      elements,
      buildPixelMask(resolvedLayer, layerTarget, target.editable),
      layerTarget,
      "mask",
      target.editable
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
    const clipped = applyClip(elements, plan.vector, vectorTarget);
    if (target.editable && clipped.length > 0) {
      const last = clipped.at(-1);
      if (last && last.tag === "g") {
        return [
          ...clipped.slice(0, -1),
          {
            ...last,
            attributes: { ...last.attributes, "punch:role": "mask" },
          },
        ];
      }
    }
    return clipped;
  }

  elements = applyMask(
    elements,
    buildVectorMask(plan.vector, vectorTarget),
    vectorTarget,
    "vector-mask",
    target.editable
  );

  return elements;
};

const applyMask = (
  children: SvgElement[],
  { primitives, region, source }: ReturnType<typeof shapeMask>,
  target: MaskSpaceTarget,
  kind: string,
  editable = false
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
    group(
      `${maskId}-owner`,
      {
        ...(editable ? { "punch:role": "mask" } : {}),
        mask: `url(#${maskId})`,
      },
      children
    ),
  ];
};
