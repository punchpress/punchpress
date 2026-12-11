import type { SvgElement } from "../appearance/appearance-elements";
import {
  alphaTransfer,
  getFilterRegion,
  type MaskSpaceTarget,
  shapeMask,
} from "./mask-filter";
import type { PixelMaskPlan } from "./mask-plan";

// feImage puts the pixels at `bounds`; `outside = 255` floods 1 outside
// them (flood out the inverted pixels), then blur, then density.
export const buildPixelMask = (
  plan: PixelMaskPlan,
  target: MaskSpaceTarget,
  editable = false
) => {
  const region = getFilterRegion(plan, target);
  const { height, width, x, y } = plan.bounds;
  const pixelRegion = {
    height: String(height),
    width: String(width),
    x: String(x),
    y: String(y),
  };
  const primitives: SvgElement[] = [
    {
      attributes: {
        href: plan.src,
        preserveAspectRatio: "none",
        ...(editable ? { "punch:role": "layer-mask-image" } : {}),
        ...pixelRegion,
        result: "pixels",
      },
      key: "pixels",
      tag: "feImage",
    },
  ];

  if (plan.outside === 255) {
    primitives.push(
      alphaTransfer("pixels", "inverse", -1, 1, pixelRegion),
      {
        attributes: { "flood-opacity": "1", result: "flood", ...region },
        key: "flood",
        tag: "feFlood",
      },
      {
        attributes: {
          in: "flood",
          in2: "inverse",
          operator: "out",
          result: "filled",
          ...region,
        },
        key: "filled",
        tag: "feComposite",
      }
    );
  }

  return shapeMask(primitives, plan, region);
};
