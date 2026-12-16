import { createContext, type ReactNode, useContext } from "react";
import {
  ArtboardIcon,
  BrushIcon,
  EraserIcon,
  LassoIcon,
  RectangleIcon,
  TextIcon,
} from "@/components/canvas/tool-glyphs";
import {
  BoltIcon,
  BucketIcon,
  ContrastIcon,
  LevelsIcon,
  EffectsIcon,
  PaletteIcon,
  SwatchesIcon,
} from "@/components/icons/color";
import { ImageIcon } from "@/components/icons/documents";
import { TransformIcon } from "@/components/icons/editing";
import { LayersIcon, MaskIcon } from "@/components/icons/layers";
import { AnchorIcon, CurveIcon, ShapesIcon } from "@/components/icons/paths";
import { TextCircleIcon } from "@/components/icons/type";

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

export const SECTION_ICONS = {
  "Brightness / Contrast": ContrastIcon,
  "Hue / Saturation": PaletteIcon,
  Levels: LevelsIcon,
  "Paint Bucket": BucketIcon,
  "Free Transform": TransformIcon,
  Appearance: PaletteIcon,
  Brush: BrushIcon,
  Dynamics: BoltIcon,
  Effects: EffectsIcon,
  Eraser: EraserIcon,
  Fill: BucketIcon,
  Frame: ArtboardIcon,
  Image: ImageIcon,
  Layer: LayersIcon,
  Masks: MaskIcon,
  Path: CurveIcon,
  Point: AnchorIcon,
  Selection: LassoIcon,
  "Selection colors": SwatchesIcon,
  Shape: ShapesIcon,
  Stroke: RectangleIcon,
  Text: TextIcon,
  Warp: TextCircleIcon,
};
