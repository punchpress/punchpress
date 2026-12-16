import type { Editor } from "../../editor";
import type { RasterPoint } from "../contracts";
import { floodSelect } from "./flood";
import { combineMasks, getMaskCoverage } from "./mask";
import { writableImage } from "./pixel-buffer";
import { fillRegion } from "./pixel-operations";
import { worldToPlanePoint } from "./plane";
import { regionToMask } from "./region-to-mask";
import { samplePlane } from "./sample-plane";

export class Paint {
  private readonly editor: Editor;
  background = "#ffffff";
  bucket = { tolerance: 32, contiguous: true };
  sampling = false;
  constructor(editor: Editor) {
    this.editor = editor;
  }
  get foreground() {
    return this.editor.getState().brushSettings.color;
  }
  swatches(pixels: Uint8ClampedArray) {
    const counts = new Map<number, number>();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 230) continue;
      const rgb = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
      counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
    }
    const colors: number[] = [];
    for (const [rgb, count] of [...counts].sort((a, b) => b[1] - a[1])) {
      if (count < 2 || colors.length >= 8) break;
      if (
        colors.some((other) =>
          [16, 8, 0].every(
            (shift) =>
              Math.abs(((rgb >> shift) & 255) - ((other >> shift) & 255)) < 26
          )
        )
      )
        continue;
      colors.push(rgb);
    }
    return colors.map(
      (color) => "#" + color.toString(16).padStart(6, "0").toUpperCase()
    );
  }
  setBackground(color: string) {
    this.background = color;
    this.notify();
  }
  swap() {
    const color = this.foreground;
    this.editor.tools.setBrushSettings({ color: this.background }, "brush");
    this.setBackground(color);
  }
  reset() {
    this.editor.tools.setBrushSettings({ color: "#000000" }, "brush");
    this.setBackground("#ffffff");
  }
  setBucket(options: Partial<typeof this.bucket>) {
    this.bucket = { ...this.bucket, ...options };
    this.notify();
  }
  setSampling(value: boolean) {
    if (value !== this.sampling) {
      this.sampling = value;
      this.notify();
    }
  }
  async click(point: RasterPoint, sample: boolean) {
    const editor = this.editor;
    const plane = editor.pixelSelection.getPlane();
    const p = plane ? worldToPlanePoint(editor, plane, point) : null;
    if (
      !p ||
      !plane ||
      p.x < 0 ||
      p.y < 0 ||
      p.x >= plane.width ||
      p.y >= plane.height
    )
      return;
    const node = writableImage(editor);
    const mask = editor.pixelSelection.getMask();
    if (!sample && (!node || (mask && !getMaskCoverage(mask, p.x, p.y))))
      return;
    const pixels = await samplePlane(editor, plane, {
      sampleAllLayers: sample,
    });
    if (
      !pixels ||
      writableImage(editor) !== node ||
      mask !== editor.pixelSelection.getMask()
    )
      return;
    if (sample) {
      const i = 4 * (Math.floor(p.y) * pixels.width + Math.floor(p.x));
      if (pixels.data[i + 3]) {
        const hex = Array.from(pixels.data.slice(i, i + 3), (v) =>
          v.toString(16).padStart(2, "0")
        ).join("");
        editor.tools.setBrushSettings({ color: "#" + hex }, "brush");
      }
      return;
    }
    const area = regionToMask(floodSelect(pixels, [p], this.bucket), false);
    const region = mask ? combineMasks(mask, area, "intersect") : area;
    if (node && region) await fillRegion(editor, node, plane, region);
  }
  private notify() {
    this.editor.selection.preview.notifyInteractionChanged();
  }
}
