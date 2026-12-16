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
  const {
    size,
    copy,
    quick,
    inspecting,
    letter,
    lines,
    lineHeight,
    detailHeight,
  } = useBrowser();
  const editor = useEditor();
  const style = useSampleFamily(font, ready, inspecting);
  const detail =
    inspecting && letter && ready
      ? editor.nodes.fonts.inspect(font, letter)
      : null;
  return (
    <>
      {inspecting && (
        <span
          className="bg-foreground/[0.035] relative flex w-full shrink-0 items-center justify-center overflow-hidden rounded-(--chrome-radius)"
          style={{ height: detailHeight }}
        >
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
      {quick ? (
        <span
          className="w-full truncate leading-[1.4] [font-synthesis:none]"
          style={{ ...style, fontSize: 17 }}
        >
          {label}
        </span>
      ) : (
        <span className="flex min-h-0 w-[calc(100%-10px)] flex-1 items-center justify-center overflow-hidden">
          <span
            dir="auto"
            ref={fitSpecimen}
            className="w-max shrink-0 overflow-hidden text-balance [overflow-wrap:anywhere] whitespace-pre-line [font-kerning:none] [font-synthesis:none] [font-variant-ligatures:none]"
            style={{
              ...style,
              wordBreak: copy.includes(" ") ? "normal" : "break-all",
              fontSize: size,
              lineHeight: lines === 1 ? 1.45 : lineHeight,
              maxWidth: lines === 1 ? "166%" : "128%",
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: lines,
            }}
          >
            {copy}
          </span>
        </span>
      )}
    </>
  );
};

const fitSpecimen = (sample: HTMLSpanElement | null) => {
  if (!sample) return;
  const container = sample.parentElement;
  if (!container) return;
  const observer = new ResizeObserver(() => {
    const scale = Math.min(
      1,
      container.clientWidth / Math.max(1, sample.offsetWidth)
    );
    sample.style.scale = String(scale);
  });
  observer.observe(container);
  observer.observe(sample);
  return () => observer.disconnect();
};
