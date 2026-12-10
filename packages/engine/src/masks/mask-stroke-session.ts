import type { HistoryEffect } from "../history/history-manager";
import type {
  RasterOperation,
  RasterPoint,
  RasterStrokeSettings,
} from "../raster/contracts";
import { createRasterStroke, type RasterStroke } from "../raster/stroke";
import { createMaskPaintSurface } from "./mask-paint-surface";
import { createMaskPlane } from "./mask-plane";
import { getDocumentToMask, getMaskAllocationBounds } from "./mask-space";

interface MaskStrokeInput {
  editor: any;
  nodeId: string;
  onEnd: (session: MaskStrokeSession) => void;
  operation: RasterOperation;
  point: RasterPoint;
  settings: RasterStrokeSettings;
}

// One Brush or Eraser stroke on a layer mask: one undo step whose effect
// patches exactly the pixels the stroke changed. The first stroke on an
// unpainted mask allocates its pixels in the same step.
export class MaskStrokeSession {
  readonly preservePointerSamples = true;
  readonly ready = Promise.resolve();
  private readonly allocation: HistoryEffect | null;
  private readonly committedNodes: readonly unknown[];
  private readonly editor: any;
  private readonly historyMark: string;
  private readonly onEnd: (session: MaskStrokeSession) => void;
  private readonly stroke: RasterStroke;
  private readonly toMask: (point: RasterPoint) => RasterPoint;
  private ended = false;

  static begin(input: MaskStrokeInput) {
    const node = input.editor.getNode(input.nodeId);
    const mask = node?.mask;

    // Pixels the editor cannot decode (a host URL) are left alone.
    if (!mask || (mask.src && !input.editor.maskSurfaces.get(node.id, mask))) {
      return null;
    }

    return new MaskStrokeSession(input);
  }

  private constructor({
    editor,
    nodeId,
    onEnd,
    operation,
    point,
    settings,
  }: MaskStrokeInput) {
    this.editor = editor;
    this.onEnd = onEnd;
    this.committedNodes = editor.nodes;
    this.historyMark = editor.markHistoryStep(
      operation === "erase" ? "erase layer mask" : "paint layer mask"
    );

    const node = editor.getNode(nodeId);
    let plane = editor.maskSurfaces.get(nodeId, node.mask);
    let allocation: HistoryEffect | null = null;

    if (!plane) {
      const bounds = getMaskAllocationBounds(editor, node, node.mask) ?? {
        height: 1,
        width: 1,
        x: 0,
        y: 0,
      };

      editor.getState().updateNodeById(nodeId, (current) => ({
        ...current,
        mask: { ...current.mask, bounds },
      }));
      plane = createMaskPlane(bounds, node.mask.outside);
      allocation = editor.maskSurfaces.install(
        nodeId,
        editor.getNode(nodeId).mask,
        plane
      );
    }

    this.allocation = allocation;
    this.toMask = getDocumentToMask(editor, node, node.mask);
    this.stroke = createRasterStroke({
      operation,
      point: this.toMask(point),
      settings,
      surface: createMaskPaintSurface(nodeId, plane, editor.maskSurfaces),
      target: {
        bounds: plane.bounds,
        id: `${nodeId}:mask`,
        pixelSize: { height: plane.bounds.height, width: plane.bounds.width },
      },
    });
  }

  update({ point }: { point: RasterPoint }) {
    if (!this.ended) {
      this.stroke.append([this.toMask(point)]);
    }
  }

  updateBatch(inputs: readonly { point: RasterPoint }[]) {
    if (!this.ended) {
      this.stroke.append(inputs.map(({ point }) => this.toMask(point)));
    }
  }

  settle() {
    if (!this.ended) {
      this.stroke.catchUp();
    }
  }

  complete({ point }: { point: RasterPoint }) {
    this.update({ point });
    return this.completeCurrent();
  }

  completeCurrent() {
    if (this.ended) {
      return this.ready;
    }

    this.ended = true;
    const { patch } = this.stroke.commit();
    const allocation = this.allocation;
    const effect =
      patch || allocation
        ? {
            redo: () => {
              allocation?.redo();
              patch?.redo();
            },
            undo: () => {
              patch?.undo();
              allocation?.undo();
            },
          }
        : null;

    this.editor.commitHistoryStep(this.historyMark, effect);
    this.onEnd(this);
    return this.ready;
  }

  cancel() {
    if (this.ended) {
      return;
    }

    this.ended = true;
    this.stroke.cancel();
    this.allocation?.undo();
    this.editor.revertToMark(this.historyMark);
    this.onEnd(this);
  }

  getCommittedDocumentNodes() {
    return this.committedNodes;
  }

  getPresentationViewport() {
    return null;
  }
}
