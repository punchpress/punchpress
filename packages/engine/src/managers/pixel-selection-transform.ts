import type { Editor } from "../editor";
import {
  type AffineMatrix,
  getPlaneToWorldMatrix,
  resolveSelectionPlane,
  type SelectionPlane,
  worldToPlanePoint,
} from "../pixel-selection/plane";
import { resampleMask } from "../pixel-selection/resample";
import {
  createTransformSession,
  dragTransform,
  getTransformHandles,
  getTransformMatrix,
  hitTestTransform,
  type SelectionTransformSession,
} from "../pixel-selection/transform-session";
import type { RasterPoint } from "../raster/contracts";
import {
  applyMatrixToPoint,
  multiplyMatrix,
} from "../transform/node-transform-matrix";

/** Handle hit radius in screen px. */
const HANDLE_HIT_PX = 8;

type TransformPointerUpdate = {
  altKey?: boolean;
  point: RasterPoint;
  preserveAspectRatio?: boolean;
};

/**
 * `editor.pixelSelection.transform`: Select > Transform Selection. While a
 * session is open every canvas press drives it; Enter commits one undo
 * step, Esc cancels.
 */
export class PixelSelectionTransform {
  private readonly editor: Editor;
  private current: SelectionTransformSession | null = null;

  constructor(editor: Editor) {
    this.editor = editor;
  }

  /** The open session; hidden with the selection when another plane is active. */
  get session() {
    return this.current && this.editor.pixelSelection.getMask()
      ? this.current
      : null;
  }

  begin() {
    const mask = this.editor.pixelSelection.getMask();
    const planeId = this.editor.pixelSelection.current?.planeId;

    if (
      !(mask && planeId) ||
      this.current ||
      this.editor.pixelSelection.isQuickMask
    ) {
      return false;
    }

    this.update(createTransformSession(planeId, mask));
    return true;
  }

  commit() {
    const session = this.current;

    if (!session) {
      return false;
    }

    this.update(null);
    return session.box === session.origin
      ? true
      : this.editor.pixelSelection.set(
          resampleMask(session.source, getTransformMatrix(session)),
          { historyName: "transform selection", planeId: session.planeId }
        );
  }

  cancel() {
    if (!this.current) {
      return false;
    }

    this.update(null);
    return true;
  }

  /** Drops the session when the selection under it changed (undo, delete). */
  sync() {
    if (
      this.current &&
      this.editor.pixelSelection.current?.mask !== this.current.source
    ) {
      this.update(null);
    }
  }

  /** Arrow keys: moves the box by whole plane px. */
  nudge(dx: number, dy: number) {
    const session = this.session;

    if (!session) {
      return false;
    }

    const { center } = session.box;

    this.update({
      ...session,
      box: { ...session.box, center: { x: center.x + dx, y: center.y + dy } },
    });
    return true;
  }

  /** Composes the live transform onto `planeId`'s plane-to-world matrix. */
  applyTo(planeId: string, planeToWorld: AffineMatrix) {
    const session = this.session;

    return session?.planeId === planeId
      ? multiplyMatrix(planeToWorld, getTransformMatrix(session))
      : planeToWorld;
  }

  /** The box outline and scale handles in world units. */
  getOverlay() {
    const session = this.session;
    const plane = this.getPlane();
    const planeToWorld = plane
      ? getPlaneToWorldMatrix(this.editor, plane)
      : null;

    if (!(session && planeToWorld)) {
      return null;
    }

    return {
      handles: getTransformHandles(session.box).map(({ handle, point }) => ({
        handle,
        point: applyMatrixToPoint(planeToWorld, point),
      })),
    };
  }

  /** A pointer session for any canvas press while transforming. */
  onPointerDown({ point }: { point: RasterPoint }) {
    const session = this.session;
    const plane = this.getPlane();
    const start = plane ? worldToPlanePoint(this.editor, plane, point) : null;

    if (!(session && plane && start)) {
      return null;
    }

    const box = session.box;
    const grip = hitTestTransform(box, start, this.getHitTolerance(plane));
    const drag = (info: TransformPointerUpdate) => {
      const next = worldToPlanePoint(this.editor, plane, info.point);

      if (next && this.current) {
        this.update({
          ...this.current,
          box: dragTransform(box, grip, start, next, {
            constrain: info.preserveAspectRatio,
            fromCenter: info.altKey,
          }),
        });
      }
    };

    return {
      cancel: () => {
        if (this.current) {
          this.update({ ...this.current, box });
        }
      },
      cancelOnEscape: true,
      complete: drag,
      update: drag,
    };
  }

  private getPlane() {
    return this.session
      ? resolveSelectionPlane(this.editor, this.session.planeId)
      : null;
  }

  private getHitTolerance(plane: SelectionPlane) {
    const matrix = getPlaneToWorldMatrix(this.editor, plane);
    const scale = matrix
      ? Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c))
      : 1;

    return HANDLE_HIT_PX / ((this.editor.zoom || 1) * (scale || 1));
  }

  private update(session: SelectionTransformSession | null) {
    this.current = session;
    this.editor.notifyInteractionPreviewChanged();
  }
}
