import type { Editor } from "@punchpress/engine";
import { CHECKER_SCREEN_PX } from "../canvas-artboard-selectors";

const CHECKER_LIGHT = "#ffffff";
const CHECKER_DARK = "#e5e5e5";

let checker: HTMLCanvasElement | null = null;

export const paintArtboardBackground = (
  context: CanvasRenderingContext2D,
  editor: Editor,
  artboardId: string,
  frame: { height: number; width: number; x: number; y: number }
) => {
  const node = editor.nodes.get(artboardId);
  const background = node?.type === "artboard" ? node.background : null;
  context.fillStyle =
    background && !editor.nodes.isTransparentArtboardBackground(background)
      ? background
      : getCheckerPattern(context, frame);
  context.fillRect(frame.x, frame.y, frame.width, frame.height);
};

const getCheckerPattern = (
  context: CanvasRenderingContext2D,
  origin: { x: number; y: number }
) => {
  checker ??= createChecker();
  const pattern = context.createPattern(checker, "repeat");
  pattern?.setTransform(new DOMMatrix().translate(origin.x, origin.y));
  return pattern ?? CHECKER_LIGHT;
};

const createChecker = () => {
  const canvas = document.createElement("canvas");
  const half = CHECKER_SCREEN_PX / 2;
  canvas.width = CHECKER_SCREEN_PX;
  canvas.height = CHECKER_SCREEN_PX;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = CHECKER_LIGHT;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = CHECKER_DARK;
    context.fillRect(half, 0, half, half);
    context.fillRect(0, half, half, half);
  }
  return canvas;
};
