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
  EffectsIcon,
  PaletteIcon,
  SwatchesIcon,
} from "@/components/icons/color";
import { ImageIcon } from "@/components/icons/documents";
import { LayersIcon, MaskIcon } from "@/components/icons/layers";
import { AnchorIcon, CurveIcon, ShapesIcon } from "@/components/icons/paths";
import { TextCircleIcon } from "@/components/icons/type";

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
