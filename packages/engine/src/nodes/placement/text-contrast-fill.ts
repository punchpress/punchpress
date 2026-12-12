import { parseColor } from "@punchpress/punch-schema";
import { createSolidAppearance } from "../../appearance/appearance-layers";
import type { Editor } from "../../editor";
import { getTopmostArtboardAtPoint } from "../artboard/artboard-hit-test";
import type { Point } from "../primitives/geometry-types";

// Below this luminance white text out-contrasts black text (WCAG ratio).
const DARK_BACKGROUND_LUMINANCE = 0.179;
const LIGHT_TEXT_FILL = "#ffffff";

/**
 * New text on a dark artboard starts white so it is readable the moment it
 * appears. Light and transparent artboards keep the default black text.
 */
export const getContrastTextPatch = (
  editor: Editor,
  point: Point | null | undefined
) => {
  const artboard = point ? getTopmostArtboardAtPoint(editor, point) : null;
  const background =
    artboard?.type === "artboard" ? parseColor(artboard.background) : null;

  if (!(background && background.opacity > 0.5)) {
    return null;
  }

  return getRelativeLuminance(background.color) < DARK_BACKGROUND_LUMINANCE
    ? { appearance: createSolidAppearance({ fill: LIGHT_TEXT_FILL }) }
    : null;
};

// WCAG relative luminance of an opaque `#rrggbb` color.
const getRelativeLuminance = (color: string) => {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;

    return channel <= 0.039_28
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
