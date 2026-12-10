import {
  AnchorPointIcon,
  ArtboardToolIcon,
  ColorsIcon,
  EaseCurveControlPointsIcon,
  EraserIcon,
  Image01Icon,
  LassoSelectIcon,
  LayerMaskIcon,
  Layers01Icon,
  PaintBoardIcon,
  PaintBrush01Icon,
  PaintBucketIcon,
  ShapeCollectionIcon,
  SparklesIcon,
  SquareIcon,
  TextCircleIcon,
  TextFontIcon,
  ZapIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { createContext, type ReactNode, useContext } from "react";

// How inspector sections draw. `divided` is a plain stack split by
// hairlines (as in popovers); `card` gives each section its own rounded card with an icon.
export type SectionLook = "card" | "divided";

const SectionLookContext = createContext<SectionLook>("divided");

export const SectionLookProvider = ({
  children,
  look,
}: {
  children: ReactNode;
  look: SectionLook;
}) => {
  return (
    <SectionLookContext.Provider value={look}>
      {children}
    </SectionLookContext.Provider>
  );
};

export const useSectionLook = () => useContext(SectionLookContext);

// The icon a card section shows beside its title.
export const SECTION_ICONS = {
  Appearance: PaintBoardIcon,
  Brush: PaintBrush01Icon,
  Dynamics: ZapIcon,
  Effects: SparklesIcon,
  Eraser: EraserIcon,
  Fill: PaintBucketIcon,
  Frame: ArtboardToolIcon,
  Image: Image01Icon,
  Layer: Layers01Icon,
  Masks: LayerMaskIcon,
  Path: EaseCurveControlPointsIcon,
  Point: AnchorPointIcon,
  Selection: LassoSelectIcon,
  "Selection colors": ColorsIcon,
  Shape: ShapeCollectionIcon,
  Stroke: SquareIcon,
  Text: TextFontIcon,
  Warp: TextCircleIcon,
};
