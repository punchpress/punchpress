import type { RasterPoint, RasterRect } from "../contracts";
import { featherMask } from "./feather";
import {
  createFullMask,
  invertMask,
  type SelectionMask,
  translateMask,
} from "./mask";
import { type ContractOptions, type ModifyCommand, modifyMask } from "./modify";
import { PixelSelectionCore } from "./pixel-selection-core";
import type { PixelSelectionShapeOptions } from "./pixel-selection-state";
import { resolveSelectionPlane, type SelectionPlane } from "./plane";
import { rasterizeEllipse, rasterizePolygon, rasterizeRect } from "./rasterize";

export class PixelSelectionOperations extends PixelSelectionCore {
  selectRect(rect: RasterRect, options: PixelSelectionShapeOptions = {}) {
    return this.selectShape(rasterizeRect, rect, options);
  }

  selectEllipse(rect: RasterRect, options: PixelSelectionShapeOptions = {}) {
    return this.selectShape(rasterizeEllipse, rect, options);
  }

  selectPolygon(
    points: readonly RasterPoint[],
    options: PixelSelectionShapeOptions = {}
  ) {
    return this.selectShape(rasterizePolygon, points, options);
  }

  replaceInStep(planeId: string, mask: SelectionMask | null) {
    const before = this.state;
    const after = {
      ...before,
      current: mask ? this.toSelection(planeId, mask) : null,
    };
    this.apply(after);
    return { redo: () => this.apply(after), undo: () => this.apply(before) };
  }
  deselectInStep(reselect?: SelectionMask | null) {
    const before = this.state;
    const previous =
      before.current && reselect !== undefined
        ? reselect && this.toSelection(before.current.planeId, reselect)
        : before.current;
    const after = before.current
      ? { ...before, current: null, previous }
      : before;

    this.apply(after);
    return { redo: () => this.apply(after), undo: () => this.apply(before) };
  }

  selectAll() {
    const plane = this.getPlane();

    return plane
      ? this.set(createFullMask(plane.width, plane.height), {
          historyName: "select all",
          planeId: plane.id,
        })
      : false;
  }

  deselect() {
    const { current } = this.state;

    return current
      ? this.commit(
          { ...this.state, current: null, previous: current },
          "deselect"
        )
      : false;
  }

  reselect() {
    const { current } = this.state;
    const { previous } = this;

    return previous && previous !== current
      ? this.commit({ ...this.state, current: previous }, "reselect")
      : false;
  }

  invert() {
    const plane = this.getPlane();
    const mask = this.getMask();

    return plane && mask
      ? this.set(invertMask(mask, plane.width, plane.height), {
          historyName: "inverse selection",
          planeId: plane.id,
        })
      : false;
  }

  translate(dx: number, dy: number) {
    const mask = this.getMask();
    const planeId = this.state.current?.planeId;

    if (!(mask && planeId) || (Math.round(dx) === 0 && Math.round(dy) === 0)) {
      return false;
    }

    return this.set(translateMask(mask, dx, dy), {
      historyName: "move selection",
      planeId,
    });
  }

  feather(radius: number) {
    return this.modify("feather", radius);
  }

  expand(radius: number) {
    return this.modify("expand", radius);
  }

  contract(radius: number, options?: ContractOptions) {
    return this.modify("contract", radius, options);
  }

  smooth(radius: number) {
    return this.modify("smooth", radius);
  }

  border(width: number) {
    return this.modify("border", width);
  }

  modify(command: ModifyCommand, amount: number, options?: ContractOptions) {
    const mask = this.getMask();
    const planeId = this.state.current?.planeId;

    return mask && planeId
      ? this.set(modifyMask(mask, command, amount, options), {
          historyName: command,
          planeId,
        })
      : false;
  }

  private selectShape<T>(
    rasterize: (
      plane: SelectionPlane,
      shape: T,
      antiAlias?: boolean
    ) => SelectionMask | null,
    shape: T,
    { antiAlias = true, feather = 0, ...options }: PixelSelectionShapeOptions
  ) {
    const plane = options.planeId
      ? resolveSelectionPlane(this.editor, options.planeId)
      : this.getPlane();

    if (!plane) {
      return false;
    }

    const mask = featherMask(rasterize(plane, shape, antiAlias), feather);

    return this.set(mask, { ...options, planeId: plane.id });
  }
}
