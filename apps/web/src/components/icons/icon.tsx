import type { ComponentType, ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };
export type Glyph = ComponentType<IconProps>;
export function glyph(content: ReactNode) {
  return function GlyphIcon({
    size = 24,
    strokeWidth = 1.9,
    ...props
  }: IconProps) {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        height={size}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        viewBox="0 0 24 24"
        width={size}
        {...props}
      >
        {content}
      </svg>
    );
  };
}
export const Icon = ({
  icon: SymbolIcon,
  ...props
}: IconProps & { icon: Glyph }) => <SymbolIcon {...props} />;
