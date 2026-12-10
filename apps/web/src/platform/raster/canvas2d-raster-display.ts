export interface Canvas2dRasterPresentation {
  canvas: HTMLCanvasElement;
  height: number;
  sourceBounds: { height: number; width: number; x: number; y: number };
  width: number;
  x: number;
  y: number;
}

// Where a resident Canvas sits in surface-local units for `sourceBounds`.
export const getCanvas2dRasterDisplay = (
  presentation: Canvas2dRasterPresentation,
  sourceBounds = presentation.sourceBounds
) => {
  const scaleX = sourceBounds.width / presentation.sourceBounds.width;
  const scaleY = sourceBounds.height / presentation.sourceBounds.height;

  return {
    height: presentation.height * scaleY,
    width: presentation.width * scaleX,
    x: sourceBounds.x + (presentation.x - presentation.sourceBounds.x) * scaleX,
    y: sourceBounds.y + (presentation.y - presentation.sourceBounds.y) * scaleY,
  };
};
