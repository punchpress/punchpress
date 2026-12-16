import { applyMatrixToPoint } from "../../affine-matrix";
import type { Editor } from "../../editor";
import type { RasterPoint } from "../contracts";
import {
  adjust,
  defaults,
  type Adjustment,
  type Family,
  histogram,
} from "./adjustments";
import { commitPixels } from "./commit-pixels";
import { duplicatePixels } from "./duplicate-pixels";
import { getMaskCoverage, type SelectionMask } from "./mask";
import { readBuffer, writableImage, type PixelBuffer } from "./pixel-buffer";
import { getPlaneToWorldMatrix, worldToPlanePoint } from "./plane";
import {
  boxQuad,
  dragQuad,
  editQuad,
  handles,
  measureQuad,
  nearestGrip,
  projectToSource,
  originPoints,
  type CornerMode,
  type Drag,
  type Quad,
} from "./quad";
import { liftPixels, warpSelection } from "./warp-pixels";

type Mode = Family | "Free Transform" | "Move" | "Duplicate";
type Session = {
  mode: Mode;
  cornerMode: CornerMode;
  comparing: boolean;
  source: PixelBuffer;
  quad: Quad | null;
  warp: ReturnType<typeof liftPixels> | null;
  mask: SelectionMask | null;
  settings: Adjustment;
  bins: number[];
  output?: Uint8ClampedArray;
};

export class PixelEdit {
  private readonly editor: Editor;
  private pending = 0;
  session: Session | null = null;
  linked = true;
  constructor(editor: Editor) {
    this.editor = editor;
  }
  get canAdjust() {
    return (
      !!writableImage(this.editor) &&
      !this.editor.rasterStrokeRuntime.hasActiveSession()
    );
  }
  get canTransform() {
    return (
      this.canAdjust &&
      this.editor.pixelSelection.isActive &&
      !writableImage(this.editor)?.alphaLocked
    );
  }
  get active() {
    return !!this.session;
  }
  viewport(id: string) {
    const s = this.session;
    if (s?.quad && s.source.node.id === id && s.source.plane.kind === "frame") {
      const { bounds } = s.source;
      return { bounds, clipBounds: [bounds] };
    }
    return null;
  }
  get values() {
    return this.session?.quad ? measureQuad(this.session.quad) : null;
  }
  get overlay() {
    const s = this.session;
    if (!s?.quad || s.mode !== "Free Transform") return null;
    const matrix = getPlaneToWorldMatrix(this.editor, s.source.plane);
    if (!matrix) return null;
    return [...handles(s.quad), s.quad.pivot].map((p) =>
      applyMatrixToPoint(matrix, p)
    );
  }
  async begin(mode: Mode = "Free Transform") {
    if (this.editor.pixelSelection.isModal || !this.canAdjust) return false;
    const token = ++this.pending;
    const transform =
      mode === "Free Transform" || mode === "Move" || mode === "Duplicate";
    if (transform && mode !== "Duplicate" && !this.canTransform) return false;
    const source = await readBuffer(this.editor, transform);
    if (!source || token !== this.pending) return false;
    const mask = transform ? source.mask : null;
    if (transform && !mask) return false;
    this.session = {
      mode,
      cornerMode: "Scale",
      comparing: false,
      source,
      mask,
      quad: mask ? boxQuad(mask.rect) : null,
      warp: mask ? liftPixels(source, mask, mode === "Duplicate") : null,
      settings: defaults,
      bins: mode === "Levels" ? histogram(source) : [],
    };
    this.notify();
    return true;
  }
  setCornerMode(mode: CornerMode) {
    if (!this.session?.quad) return;
    this.session.cornerMode = mode;
    this.notify();
  }
  get originIndex() {
    const q = this.session?.quad;
    return q
      ? originPoints(q).findIndex(
          (p) => Math.hypot(p.x - q.pivot.x, p.y - q.pivot.y) < 1e-6
        )
      : -1;
  }
  setOrigin(index: number) {
    const q = this.session?.quad;
    const pivot = q && originPoints(q)[index];
    if (q && pivot) this.preview({ ...q, pivot });
  }
  compare(showOriginal: boolean) {
    const s = this.session;
    if (!s || s.quad || s.comparing === showOriginal) return;
    s.comparing = showOriginal;
    this.show(s);
  }
  toggleLink() {
    this.linked = !this.linked;
    this.notify();
  }
  reset() {
    const s = this.session;
    if (s?.quad && s.source.mask) this.preview(boxQuad(s.source.mask.rect));
    else this.setAdjustment(null);
  }
  setValue(key: keyof ReturnType<typeof measureQuad>, value: number) {
    const q = this.session?.quad;
    if (q) this.preview(editQuad(q, key, value, this.linked));
  }
  setAdjustment(patch: Partial<Adjustment> | null) {
    const s = this.session;
    if (!s || s.quad) return;
    s.comparing = false;
    s.settings = patch ? { ...s.settings, ...patch } : defaults;
    s.output = adjust(s.source, s.settings);
    this.show(s);
  }
  cancel() {
    this.pending++;
    const s = this.session;
    if (!s) return;
    this.session = null;
    this.editor.rasterSurface?.previewSurfacePixels?.(s.source.node.id, null);
    this.notify();
  }
  sync() {
    const s = this.session;
    if (
      s &&
      (s.source.node !== writableImage(this.editor) ||
        s.source.mask !== this.editor.pixelSelection.getMask())
    )
      this.cancel();
  }
  async commit() {
    this.sync();
    const s = this.session;
    if (!s) return;
    const { source, quad, warp, mask, mode } = s;
    if (quad && source.mask) {
      const origin = boxQuad(source.mask.rect);
      if (
        quad.points.every(
          (p, i) =>
            Math.abs(p.x - origin.points[i].x) +
              Math.abs(p.y - origin.points[i].y) <
            1e-7
        )
      ) {
        this.cancel();
        return;
      }
      if (mode === "Duplicate") {
        await duplicatePixels(
          this.editor,
          source,
          {
            x: quad.points[0].x - origin.points[0].x,
            y: quad.points[0].y - origin.points[0].y,
          },
          () => this.session === s
        );
        if (this.session === s) this.cancel();
        return;
      }
    }
    const data = quad && warp ? warp(quad, true) : s.output;
    this.cancel();
    if (data)
      commitPixels(this.editor, source, data, {
        mode,
        mask: quad ? mask : undefined,
      });
  }
  hit(point: RasterPoint) {
    const s = this.session;
    const plane = s?.source.plane ?? this.editor.pixelSelection.getPlane();
    const p = plane ? worldToPlanePoint(this.editor, plane, point) : null;
    if (!p) return -1;
    if (!s) {
      return !this.editor.pixelSelection.isModal &&
        this.editor.tools.active === "pointer" &&
        this.editor.pixelSelection.canEditPixels &&
        getMaskCoverage(this.editor.pixelSelection.getMask(), p.x, p.y) > 0
        ? 9
        : -1;
    }
    if (!s.quad) return -1;
    const grip = nearestGrip(
      this.overlay ?? [],
      point,
      this.editor.viewport.zoom
    );
    if (grip >= 0) return grip;
    const uv = projectToSource(s.quad.points)(p.x, p.y);
    return uv.x >= 0 && uv.x <= 1 && uv.y >= 0 && uv.y <= 1 ? 9 : 10;
  }
  press(point: RasterPoint, copy = false) {
    const grip = this.hit(point);
    if (grip < 0) return null;
    const direct = !this.active;
    const plane = this.editor.pixelSelection.getPlane();
    const start = plane ? worldToPlanePoint(this.editor, plane, point) : null;
    if (!plane || !start) return null;
    const ready = direct
      ? this.begin(copy ? "Duplicate" : "Move")
      : Promise.resolve(true);
    let initial = this.session?.quad;
    const update = async (info: Drag) => {
      if (!(await ready) || !this.session?.quad) return;
      initial ??= this.session.quad;
      const next = worldToPlanePoint(this.editor, plane, info.point);
      if (next)
        this.preview(
          dragQuad(initial, grip, start, {
            ...info,
            point: next,
            cornerMode: this.session.cornerMode,
            linked: this.linked,
          })
        );
    };
    return {
      cancelOnEscape: true,
      cancel: () => this.cancel(),
      update,
      complete: async (info: Drag) => {
        await update(info);
        if (direct) await this.commit();
      },
    };
  }
  private preview(quad: Quad) {
    const s = this.session;
    if (!s?.warp || !s.source.mask) return;
    const unchanged = s.quad?.points.every(
      (p, i) => p.x === quad.points[i].x && p.y === quad.points[i].y
    );
    s.quad = quad;
    if (unchanged) {
      this.notify();
      return;
    }
    s.mask = warpSelection(s.source.mask, quad);
    s.output = s.mask === s.source.mask ? s.source.data : s.warp(quad, false);
    this.show(s);
  }
  private show(s: Session) {
    this.editor.rasterSurface?.previewSurfacePixels?.(
      s.source.node.id,
      s.comparing ? null : (s.output ?? null),
      s.source.extension ?? undefined
    );
    this.notify();
  }
  private notify() {
    this.editor.selection.preview.notifyInteractionChanged();
  }
}
