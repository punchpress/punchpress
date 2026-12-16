import type { LocalFontOption } from "@punchpress/punch-schema";
import { useEditor } from "@/editor-react/use-editor";
import { useSampleFamily } from "@/editor-react/use-sample-family";
import { useBrowser } from "./use-font-browser";

export const FontSample = ({
  font,
  ready,
  label,
}: {
  font: LocalFontOption;
  ready: boolean;
  label: string;
}) => {
  const { size, copy, quick, inspecting, letter } = useBrowser();
  const editor = useEditor();
  const style = useSampleFamily(font, ready, inspecting);
  const detail =
    inspecting && letter && ready
      ? editor.nodes.fonts.inspect(font, letter)
      : null;
  return (
    <>
      {inspecting && (
        <span className="bg-foreground/[0.035] relative my-1 flex h-24 w-full items-center justify-center overflow-hidden rounded-(--chrome-radius)">
          {detail ? (
            <svg
              aria-hidden="true"
              viewBox="-72 -68 144 96"
              className="h-full w-full"
            >
              <path
                d="M-72 0H72 M-72 -46H72"
                fill="none"
                stroke="currentColor"
                strokeOpacity=".18"
                strokeDasharray="2 3"
              />
              <path
                transform={"translate(" + detail.offset + " 0)"}
                d={detail.path}
                fill="currentColor"
              />
            </svg>
          ) : (
            <span className="text-muted-foreground">
              {ready ? "No glyph" : "Loading…"}
            </span>
          )}
        </span>
      )}
      <span
        dir="auto"
        className="w-full truncate leading-[1.4] [font-kerning:none] [font-synthesis:none] [font-variant-ligatures:none]"
        style={{ ...style, fontSize: quick ? 17 : size }}
      >
        {quick ? label : copy}
      </span>
    </>
  );
};
