import { EMPTY_APPEARANCE } from "./appearance-layers";
import type { Appearance } from "./appearance-types";

export const getNodeAppearance = (node: unknown): Appearance => {
  return (
    (node as { appearance?: Appearance } | null | undefined)?.appearance ??
    EMPTY_APPEARANCE
  );
};
