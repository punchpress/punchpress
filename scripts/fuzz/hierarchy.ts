import type { Editor } from "../../packages/engine/src/index";
import { type Checked, verify } from "./checks";

export const checkArrangement = (
  editor: Editor,
  changeHierarchy: () => void,
  checked: Checked
) => {
  const artwork = editor.nodes.all
    .filter(
      ({ type }) => type === "shape" || type === "path" || type === "text"
    )
    .map(({ id }) => ({ id, bounds: editor.nodes.getWorldBounds(id) }));
  changeHierarchy();
  for (const { id, bounds } of artwork) {
    verify(!!editor.nodes.get(id), "Hierarchy edit lost existing artwork.");
    if (!bounds) continue;
    const after = editor.nodes.getWorldBounds(id);
    verify(
      !!after &&
        Math.abs(bounds.minX - after.minX) < 0.01 &&
        Math.abs(bounds.minY - after.minY) < 0.01 &&
        Math.abs(bounds.maxX - after.maxX) < 0.01 &&
        Math.abs(bounds.maxY - after.maxY) < 0.01,
      "Hierarchy edit changed world bounds of existing artwork."
    );
  }
  checked(
    artwork.length && artwork.every(({ bounds }) => bounds)
      ? "hierarchy-geometry"
      : { skipped: "missing artwork bounds for comparison" }
  );
};
