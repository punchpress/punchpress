import type { ComponentProps } from "react";
import { CurveIcon } from "@/components/icons/paths";

type IconProps = ComponentProps<"svg">;

const defaults = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 1.65,
  viewBox: "0 0 24 24",
} as const;

export const WarpArchIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <title>Arch warp</title>
    <path d="M2.5 18V9Q12 0 21.5 9v9q-9.5-9-19 0Z" />
    <path d="M12 4.5v9" />
  </svg>
);
export const WarpWaveIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <title>Wave warp</title>
    <path d="M2.5 8C9-1 15 17 21.5 8v8C15 25 9 7 2.5 16Z" />
    <path d="M12 8v8" />
  </svg>
);
export const WarpCircleIcon = (props: IconProps) => (
  <CurveIcon strokeWidth={1.75} {...props} />
);
export const WarpSlantIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <title>Slant warp</title>
    <path d="M3 20V10l18-6v10Z M12 7v10" />
  </svg>
);

export const warpIcons = {
  arch: { icon: WarpArchIcon, label: "Arch" },
  circle: { icon: WarpCircleIcon, label: "Circle" },
  slant: { icon: WarpSlantIcon, label: "Slant" },
  wave: { icon: WarpWaveIcon, label: "Wave" },
} as const;
