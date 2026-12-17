import type { ImageNodeDocument, NodeDocument } from "@punchpress/punch-schema";
import {
  type createRasterStroke,
  ensureResidentRasterSurface,
  getImageLocalPoint,
  getRasterStrokeTarget,
  type ManagedRasterStrokeSession,
  materializeBrushTarget,
  type RasterHistoryPatch,
  type RasterOperation,
  type RasterPoint,
  type RasterStrokeSettings,
  type RasterSurface,
  type RasterTarget,
} from "../../raster";
import { getNow } from "./brush-runtime";
import {
  buildPresentationViewport,
  commitPreparedRasterStroke,
  includePresentationPointBounds,
  type RasterStrokeSessionHost,
  resolveImmediateRasterSurface,
  startPreparedRasterStroke,
} from "./stable-raster-stroke-helpers";

export interface StableRasterStrokeSessionInput {
  isNewBlankTarget?: boolean;
  node: ImageNodeDocument;
  operation: RasterOperation;
  point: RasterPoint;
  settings: RasterStrokeSettings;
  tool: RasterStrokeSessionHost;
}

export class StableRasterStrokeSession implements ManagedRasterStrokeSession {
  readonly requiresFiniteInputClipping = true;
  readonly preservePointerSamples = true;
  readonly ready: Promise<unknown>;
  private cancelled = false;
  private committedDocumentNodes: readonly NodeDocument[];
  private completed = false;
  private completionPoint: RasterPoint | null = null;
  private readonly historyMark: string;
  private readonly restoreSelection: (() => void) | undefined;
  private isNewBlankTarget: boolean;
  private node: ImageNodeDocument;
  private operation: RasterOperation;
  private pendingPoints: RasterPoint[];
  private presentationDirtyBounds: RasterTarget["bounds"] | null = null;
  private settings: RasterStrokeSettings;
  private startedAt: number;
  private stroke: ReturnType<typeof createRasterStroke> | null = null;
  private surfaceExtension: RasterHistoryPatch | null = null;
  private target: RasterTarget;
  private tool: RasterStrokeSessionHost;

  constructor({
    isNewBlankTarget = false,
    node,
    operation,
    point,
    settings,
    tool,
  }: StableRasterStrokeSessionInput) {
    this.startedAt = getNow();
    this.isNewBlankTarget = isNewBlankTarget;
    this.committedDocumentNodes = tool.editor.nodes.all;
    this.node = node;
    this.operation = operation;
    this.pendingPoints = [point];
    this.settings = settings;
    this.tool = tool;
    this.historyMark = tool.editor.history.mark(
      operation === "erase" ? "erase brush stroke" : "paint brush stroke"
    );

    this.restoreSelection = tool.editor.run(() =>
      materializeBrushTarget(tool.editor, node)
    );
    const materialized = tool.editor.nodes.get(node.id);
    this.node = materialized?.type === "image" ? materialized : node;
    this.target = getRasterStrokeTarget(tool.editor, this.node);
    this.includePresentationPoint(point);

    const immediate = resolveImmediateRasterSurface({
      editor: this.tool.editor,
      isNewBlankTarget: this.isNewBlankTarget,
      node: this.node,
      target: this.target,
    });
    this.surfaceExtension = immediate.surfaceExtension;
    this.target = immediate.target;

    if (immediate.surface) {
      this.startStroke(immediate.surface);
      this.ready = Promise.resolve();
      return;
    }

    this.ready = this.prepareAsync().catch((error) => {
      if (!this.cancelled) {
        this.cancelled = true;
        this.pendingPoints = [];
        this.revert();
        this.tool.clearActiveSession(this);
      }

      throw error;
    });
  }

  update({ point }: { point: RasterPoint }) {
    if (this.cancelled || this.completed) {
      return;
    }

    this.includePresentationPoint(point);
    if (this.stroke) {
      this.stroke.append([getImageLocalPoint(this.node, point)]);
      return;
    }

    this.pendingPoints.push(point);
  }

  updateBatch(inputs: readonly { point: RasterPoint }[]) {
    if (this.cancelled || this.completed || inputs.length === 0) {
      return;
    }

    const points = inputs.map(({ point }) => point);

    for (const point of points) {
      this.includePresentationPoint(point);
    }
    if (this.stroke) {
      this.stroke.append(
        points.map((point) => getImageLocalPoint(this.node, point))
      );
      return;
    }

    this.pendingPoints.push(...points);
  }

  restart({ point }: { point: RasterPoint }) {
    this.update({ point });
  }

  settle() {
    if (!(this.cancelled || this.completed)) {
      this.stroke?.catchUp();
    }
  }

  complete({ point }: { point: RasterPoint }) {
    if (this.completed) {
      return this.ready;
    }

    this.completed = true;
    this.completionPoint = point;
    return this.ready.then(() => this.commitPreparedStroke());
  }

  completeCurrent() {
    if (this.completed) {
      return this.ready;
    }

    this.completed = true;
    return this.ready.then(() => this.commitPreparedStroke());
  }

  getPresentationViewport() {
    return buildPresentationViewport(
      this.node,
      this.target,
      this.presentationDirtyBounds
    );
  }

  getCommittedDocumentNodes() {
    return this.committedDocumentNodes;
  }

  cancel() {
    if (this.cancelled || this.completed) {
      return;
    }

    this.cancelled = true;
    this.pendingPoints = [];
    this.stroke?.cancel();
    this.revert();
    this.tool.clearActiveSession(this);
  }

  private revert() {
    this.discardSurfaceExtension();
    const { editor } = this.tool;
    const restore = editor.nodes.activeLayerId === this.node.id;
    if (editor.history.revertToMark(this.historyMark) && restore) {
      this.restoreSelection?.();
    }
  }

  private discardSurfaceExtension() {
    this.surfaceExtension?.undo();
    this.surfaceExtension = null;
  }

  private async prepareAsync() {
    const resident = await ensureResidentRasterSurface(
      this.tool.editor,
      this.node,
      this.target
    );
    const { surface } = resident;
    this.target = resident.target;

    if (this.cancelled) {
      return;
    }

    if (!surface) {
      this.revert();
      this.cancelled = true;
      this.tool.clearActiveSession(this);
      throw new Error(`Raster ${this.node.id} has no resident Canvas surface.`);
    }

    this.startStroke(surface);
  }

  private startStroke(surface: RasterSurface) {
    const stroke = startPreparedRasterStroke({
      editor: this.tool.editor,
      node: this.node,
      operation: this.operation,
      pendingPoints: this.pendingPoints,
      settings: this.settings,
      startedAt: this.startedAt,
      surface,
      target: this.target,
    });

    if (!stroke) {
      return;
    }

    this.stroke = stroke;
    this.pendingPoints = [];
  }

  private includePresentationPoint(point: RasterPoint) {
    const nextBounds = includePresentationPointBounds({
      currentBounds: this.presentationDirtyBounds,
      node: this.node,
      point,
      settings: this.settings,
      target: this.target,
    });

    if (!nextBounds) {
      return;
    }

    this.presentationDirtyBounds = nextBounds;
    this.tool.editor.selection.preview.notifyInteractionChanged();
  }

  private commitPreparedStroke() {
    if (this.cancelled || !this.stroke) {
      this.discardSurfaceExtension();
      return null;
    }

    const commit = commitPreparedRasterStroke({
      completionPoint: this.completionPoint,
      revert: () => this.revert(),
      editor: this.tool.editor,
      historyMark: this.historyMark,
      node: this.node,
      operation: this.operation,
      stroke: this.stroke,
      surfaceExtension: this.surfaceExtension,
      target: this.target,
    });

    this.tool.clearActiveSession(this);

    return commit;
  }
}
