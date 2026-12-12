import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  RasterOperation,
  RasterPoint,
  RasterRect,
  RasterStrokeSettings,
} from "../../raster/contracts";
import { createRasterStroke, type RasterStroke } from "../../raster/stroke";
import { createMaskPaintSurface } from "./mask-paint-surface";
import { createMaskPlane } from "./mask-plane";
import { getDocumentToMask, getMaskAllocationBounds } from "./mask-space";
import type { MaskableNode } from "./mask-target";

interface MaskStrokeInput {
  editor: Editor;
  nodeId: string;
  onEnd: (session: MaskStrokeSession) => void;
  operation: RasterOperation;
  point: RasterPoint;
  settings: RasterStrokeSettings;
}

export class MaskStrokeSession {
  readonly preservePointerSamples = true;
  readonly ready = Promise.resolve();
  private readonly committedNodes: readonly NodeDocument[];
  private readonly editor: Editor;
  private readonly historyMark: string;
  private readonly onEnd: (session: MaskStrokeSession) => void;
  private readonly stroke: RasterStroke;
  private readonly toMask: (point: RasterPoint) => RasterPoint;
  private ended = false;

  static begin(input: MaskStrokeInput) {
    const node = input.editor.getNode(input.nodeId) as MaskableNode | null;
    const mask = node?.mask;

    if (
      !(node && mask) ||
      (mask.src && !input.editor.maskSurfaces.get(node.id, mask))
    ) {
      return null;
    }

    const bounds =
      input.editor.maskSurfaces.get(node.id, mask)?.bounds ??
      getMaskAllocationBounds(input.editor, node, mask);

    return bounds ? new MaskStrokeSession(input, bounds) : null;
  }

  private constructor(
    { editor, nodeId, onEnd, operation, point, settings }: MaskStrokeInput,
    bounds: RasterRect
  ) {
    this.editor = editor;
    this.onEnd = onEnd;
    this.committedNodes = editor.nodes;
    this.historyMark = editor.markHistoryStep(
      operation === "erase" ? "erase layer mask" : "paint layer mask"
    );

    const node = editor.getNode(nodeId) as MaskableNode;
    this.toMask = getDocumentToMask(editor, node, node.mask!);
    this.stroke = createRasterStroke({
      operation,
      point: this.toMask(point),
      settings,
      surface: createMaskPaintSurface(
        nodeId,
        { bounds, resolve: () => resolvePlane(editor, nodeId, bounds) },
        editor.maskSurfaces
      ),
      target: {
        bounds,
        id: `${nodeId}:mask`,
        pixelSize: { height: bounds.height, width: bounds.width },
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

    if (patch) {
      this.editor.commitHistoryStep(this.historyMark, patch);
    } else {
      this.editor.revertToMark(this.historyMark);
    }

    this.onEnd(this);
    return this.ready;
  }

  cancel() {
    if (this.ended) {
      return;
    }

    this.ended = true;
    this.stroke.cancel();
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

const resolvePlane = (editor: Editor, nodeId: string, bounds: RasterRect) => {
  const existingNode = editor.getNode(nodeId) as MaskableNode | null;
  const resident = editor.maskSurfaces.get(nodeId, existingNode?.mask);

  if (resident) {
    return resident;
  }

  editor.getState().updateNodeById(nodeId, (current: NodeDocument) => {
    const maskable = current as MaskableNode;
    return {
      ...current,
      mask: maskable.mask ? { ...maskable.mask, bounds } : maskable.mask,
    };
  });
  const mask = (editor.getNode(nodeId) as MaskableNode).mask!;
  const plane = createMaskPlane(bounds, mask.outside);

  editor.maskSurfaces.install(nodeId, mask, plane);
  return plane;
};
