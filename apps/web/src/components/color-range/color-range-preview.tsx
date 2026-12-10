import type { ColorRangeState } from "@punchpress/engine";
import { useEffect, useRef } from "react";

// The dialog's grayscale preview: white is selected, black is not.
export const ColorRangePreview = ({
  preview,
}: {
  preview: ColorRangeState["preview"];
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!(canvas && context)) {
      return;
    }

    if (!preview) {
      context.fillStyle = "black";
      context.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }

    canvas.width = preview.planeWidth;
    canvas.height = preview.planeHeight;
    context.putImageData(drawCoverage(context, preview), 0, 0);
  }, [preview]);

  return (
    <canvas
      aria-label="Selection preview"
      className="aspect-square w-full rounded-(--field-radius) bg-black object-contain"
      height={240}
      ref={canvasRef}
      role="img"
      width={240}
    />
  );
};

const drawCoverage = (
  context: CanvasRenderingContext2D,
  mask: NonNullable<ColorRangeState["preview"]>
) => {
  const image = context.createImageData(mask.planeWidth, mask.planeHeight);
  const { rect } = mask;

  for (let index = 3; index < image.data.length; index += 4) {
    image.data[index] = 255;
  }

  for (let row = 0; row < rect.height; row += 1) {
    for (let column = 0; column < rect.width; column += 1) {
      const value = mask.data[row * rect.width + column];
      const offset = ((rect.y + row) * mask.planeWidth + rect.x + column) * 4;

      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
    }
  }

  return image;
};
