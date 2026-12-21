import { useThemePreference } from "@/theme/theme-provider";

export const NavigatorCanvas = ({
  width,
  height,
  paint,
}: {
  width: number;
  height: number;
  paint: (canvas: HTMLCanvasElement) => void | (() => void);
}) => {
  const pixelated = useThemePreference()?.navigatorStyle === "Pixel art";
  const density = pixelated ? 0.5 : 2;
  return (
    <canvas
      aria-hidden="true"
      className="size-full"
      style={{ imageRendering: pixelated ? "pixelated" : "auto" }}
      width={width * density}
      height={height * density}
      ref={(canvas) => {
        if (canvas) return paint(canvas);
      }}
    />
  );
};
