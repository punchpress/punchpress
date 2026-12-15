import { invertMatrix } from "../affine-matrix";
import type { Editor } from "../editor";
import { createDefaultImageNode } from "../nodes";
import {
  createLayerSelection,
  trimLayerSelection,
  getPlaneToWorldMatrix,
  resolveSelectionPlane,
  insertLayerAbove,
} from "../raster";
import { exportLayers } from "./export-layers";
import { planLayers, type Action } from "./plan-layers";
export const createCompositeActions = (
  editor: Editor,
  targets: () => readonly string[]
) => ({
  canComposite: (action: Action, ids = targets()) =>
    Boolean(planLayers(editor, action, ids)),
  composite: (action: Action, ids = targets()) =>
    attempt(editor, async () => {
      const plan = planLayers(editor, action, ids);
      const render = editor.rasterSurface?.renderLayers;
      if (!plan || !render) return false;
      const { sources, parentId } = plan;
      const state = editor.nodes.all;
      const active = editor.nodes.activeLayerId;
      const selection = editor.pixelSelection.current;
      const prepare = async () => {
        const output = await exportLayers(
          editor,
          sources.map((n) => n.id),
          { integer: true }
        );
        const plane = resolveSelectionPlane(editor, sources[0].id);
        const frame =
          plane?.kind === "frame" ? editor.nodes.get(plane.id) : null;
        const selectionPlane = editor.pixelSelection.getPlane();
        const mask =
          action === "copy-merged" &&
          selectionPlane?.id === resolveSelectionPlane(editor, ids[0])?.id
            ? editor.pixelSelection.getMask()
            : null;
        const inverse =
          mask && selectionPlane?.kind === "raster"
            ? getPlaneToWorldMatrix(editor, selectionPlane)
            : null;
        const local = inverse ? invertMatrix(inverse) : null;
        const full =
          action === "merge-visible" ||
          action === "stamp-visible" ||
          action === "copy-merged";
        const rect =
          full && frame?.type === "artboard"
            ? {
                x: frame.transform.x,
                y: frame.transform.y,
                width: frame.width,
                height: frame.height,
              }
            : output;
        const pixels = await render({
          svg: output.svg,
          rect:
            local && selectionPlane
              ? {
                  x: 0,
                  y: 0,
                  width: selectionPlane.width,
                  height: selectionPlane.height,
                }
              : rect,
          matrix: local
            ? {
                ...local,
                e: local.e + local.a * output.x + local.c * output.y,
                f: local.f + local.b * output.x + local.d * output.y,
              }
            : {
                a: 1,
                b: 0,
                c: 0,
                d: 1,
                e: output.x - rect.x,
                f: output.y - rect.y,
              },
          mask: mask ?? undefined,
        });
        if (
          !pixels.src ||
          editor.nodes.all !== state ||
          editor.nodes.activeLayerId !== active ||
          editor.pixelSelection.current !== selection
        )
          return null;
        return { ...rect, src: pixels.src };
      };
      if (action === "copy-merged") {
        if (!editor.rasterSurface?.copyMerged) return false;
        await editor.rasterSurface.copyMerged(
          prepare().then((result) => {
            if (!result) throw new Error("Artwork changed during copy");
            return result.src;
          })
        );
        return true;
      }
      const pixels = await prepare();
      if (!pixels) return false;
      const top = sources.at(-1)!;
      const image = createDefaultImageNode({
        ...pixels,
        name:
          action === "stamp-visible"
            ? "Visible artwork"
            : sources.length === 1
              ? (editor.nodes.getLayerRow(top.id)?.label ?? "Raster")
              : "Merged",
      });
      image.transform.x = pixels.x;
      image.transform.y = pixels.y;
      if (action === "rasterize") {
        if ("blendMode" in top && top.blendMode)
          image.blendMode = top.blendMode;
        if ("clipped" in top && top.clipped) image.clipped = true;
      }
      editor.run(() => {
        insertLayerAbove(editor, image, { anchorId: top.id, parentId });
        if (action !== "stamp-visible")
          for (const source of sources)
            editor.getState().deleteNodeById(source.id);
        editor.selection.select(image.id);
      });
      return true;
    }),
  loadTransparency: (
    id: string,
    {
      altKey = false,
      shiftKey = false,
    }: { altKey?: boolean; shiftKey?: boolean } = {}
  ) =>
    attempt(editor, async () => {
      const plane = resolveSelectionPlane(editor, id);
      const matrix = plane && getPlaneToWorldMatrix(editor, plane);
      const inverse = matrix && invertMatrix(matrix);
      const render = editor.rasterSurface?.renderLayers;
      if (!plane || !inverse || !render || editor.pixelSelection.isQuickMask)
        return false;
      const state = editor.nodes.all;
      const active = editor.nodes.activeLayerId;
      const selection = editor.pixelSelection.current;
      const output = await exportLayers(editor, [id], {
        raw: true,
        integer: true,
      });
      const rect = { x: 0, y: 0, width: plane.width, height: plane.height };
      const { data } = await render({
        svg: output.svg,
        alpha: true,
        rect,
        matrix: {
          ...inverse,
          e: inverse.e + inverse.a * output.x + inverse.c * output.y,
          f: inverse.f + inverse.b * output.x + inverse.d * output.y,
        },
      });
      if (
        !data ||
        editor.nodes.all !== state ||
        editor.nodes.activeLayerId !== active ||
        selection !== editor.pixelSelection.current
      )
        return false;
      const mask = createLayerSelection(plane.width, plane.height, rect);
      mask.data.set(data);
      return editor.pixelSelection.set(trimLayerSelection(mask), {
        planeId: plane.id,
        historyName: "load transparency",
        mode: shiftKey
          ? altKey
            ? "intersect"
            : "add"
          : altKey
            ? "subtract"
            : "replace",
      });
    }),
});

const attempt = async (editor: Editor, run: () => Promise<boolean>) => {
  try {
    return await run();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to render the chosen layers.";
    if (!editor.rasterSurface?.onLayerError) throw error;
    editor.rasterSurface.onLayerError(message);
    return false;
  }
};
