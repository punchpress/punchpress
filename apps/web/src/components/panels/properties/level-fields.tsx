import { ScrubSlider } from "@/components/ui/scrub-slider";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";

const stops = {
  black: ["Black point", "#111"],
  gamma: ["Midtones", "#888"],
  white: ["White point", "#fff"],
  low: ["Output black", "#111"],
  high: ["Output white", "#fff"],
} as const;
type Stop = keyof typeof stops;
const input: Stop[] = ["black", "gamma", "white"];
const output: Stop[] = ["low", "high"];

export const LevelFields = () => {
  const { edit } = useEditor().pixelSelection;
  const session = useEditorSurfaceValue((e) => e.pixelSelection.edit.session);
  if (!session) return null;
  const { bins, settings: s } = session;
  const midpoint = s.black + (s.white - s.black) * 0.5 ** s.gamma;
  const position = (key: Stop) => (key === "gamma" ? midpoint : s[key]);
  const limits = (key: Stop) => {
    if (key === "gamma") return [0.1, 3, 0.01];
    if (key === "white") return [s.black + 1, 255, 1];
    if (key === "black") return [0, s.white - 1, 1];
    return [0, 255, 1];
  };
  const update = (key: Stop, n: number) => {
    const [min, max] = limits(key);
    edit.setAdjustment({ [key]: Math.min(max, Math.max(min, n)) });
  };
  const handle = (key: Stop) => {
    const [label, fill] = stops[key];
    return (
      <div
        key={key}
        className="group/stop pointer-events-none absolute inset-x-0 top-0 h-[18px] focus-within:z-10"
      >
        <input
          type="range"
          aria-label={label}
          aria-valuetext={String(s[key])}
          min={0}
          max={255}
          value={Math.round(position(key))}
          className="absolute -inset-x-[9px] top-0 m-0 h-[18px] w-[calc(100%+18px)] appearance-none opacity-0 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:cursor-ew-resize [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:cursor-ew-resize [&::-webkit-slider-thumb]:appearance-none"
          onChange={(e) => {
            const n = e.currentTarget.valueAsNumber;
            const fraction = Math.max(0, (n - s.black) / (s.white - s.black));
            update(
              key,
              key === "gamma" ? Math.round(-100 * Math.log2(fraction)) / 100 : n
            );
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" || e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") edit.cancel();
              else void edit.commit();
            }
          }}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 14 16"
          className="group-focus-within/stop:text-info group-hover/stop:text-info absolute top-0 h-4 w-3.5 -translate-x-1/2 overflow-visible"
          style={{ left: (position(key) / 255) * 100 + "%" }}
        >
          <path
            d="M1.5 7 7 1l5.5 6v6q0 1-1 1h-9q-1 0-1-1Z"
            stroke="currentColor"
            strokeWidth="1.2"
            fill={fill}
          />
          <path
            d="M3 7.5 7 3l4 4.5v5H3Z"
            stroke="white"
            strokeOpacity=".65"
            fill="none"
          />
        </svg>
      </div>
    );
  };
  const field = (key: Stop) => {
    const [min, max, step] = limits(key);
    const [label, color] = stops[key];
    return (
      <div key={key} className="relative min-w-0">
        <ScrubSlider
          ariaLabel={label + " value"}
          min={min}
          max={max}
          step={step}
          value={s[key]}
          formatValue={key === "gamma" ? (n) => n.toFixed(2) : undefined}
          size="field"
          onValueChange={(n) => update(key, n)}
        />
        <span
          aria-hidden="true"
          className="border-foreground/25 pointer-events-none absolute start-1.5 top-1/2 size-2 -translate-y-1/2 rounded-full border"
          style={{ backgroundColor: color }}
        />
      </div>
    );
  };
  const track = (keys: Stop[]) => (
    <>
      <div className="relative mx-2 h-5">{keys.map(handle)}</div>
      <div className="grid auto-cols-fr grid-flow-col gap-(--field-gap)">
        {keys.map(field)}
      </div>
    </>
  );
  return (
    <>
      <div className="mt-1 text-(length:--field-text)">Input levels</div>
      <div>
        <svg
          className="mx-2 w-[calc(100%-1rem)] rounded-(--field-radius) bg-(--control-surface)"
          viewBox="0 0 256 92"
          aria-label="Tonal histogram"
          role="img"
        >
          <path
            d="M64 0v92M128 0v92M192 0v92M0 46h256"
            stroke="currentColor"
            opacity=".1"
          />
          <path
            d={bins
              .map((h, i) => "M" + i * 2 + " 92v-" + h * 86 + "h2V92Z")
              .join("")}
            fill="currentColor"
            opacity=".56"
          />
          {input.map((key) => (
            <path
              key={key}
              d={"M" + position(key) + " 0V92"}
              stroke="var(--canvas-transform)"
              strokeWidth="1.5"
              strokeDasharray={key === "gamma" ? "3 2" : undefined}
            />
          ))}
        </svg>
        {track(input)}
      </div>
      <div className="mt-2 text-(length:--field-text)">Output levels</div>
      <div>
        <div className="border-foreground/10 mx-2 h-3 rounded-sm border bg-linear-to-r from-black to-white" />
        {track(output)}
      </div>
    </>
  );
};
