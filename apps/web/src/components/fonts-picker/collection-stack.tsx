import type { LocalFontOption } from "@punchpress/punch-schema";
import { useState } from "react";
import { CheckIcon } from "@/components/icons/editing";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useSampleFamily } from "@/editor-react/use-sample-family";
import { cn } from "@/lib/utils";
import type { FontLibrary } from "@/platform/font-library";
import { useBrowser } from "./use-font-browser";

type Collection = FontLibrary["collections"][number];

export const CollectionStack = ({
  item,
  position,
  toggle,
}: {
  item: Collection;
  position: number;
  toggle?: (name: string, addOnly: boolean) => void;
}) => {
  const b = useBrowser();
  const [over, setOver] = useState(false);
  const included = Boolean(
    toggle && b.filing && item.ids.includes(b.filing.id)
  );
  const samples = item.ids.slice(-3).map((id) => b.byId.get(id)?.font);

  return (
    <button
      type="button"
      className={cn(
        "group/stack hover:bg-accent relative flex min-w-0 flex-col items-center justify-center rounded-(--chrome-radius) px-1 focus-visible:ring-1",
        included && "bg-popover shadow-xs",
        over && "bg-popover ring-foreground ring-1"
      )}
      aria-label={item.name}
      title={item.name + " · " + item.ids.length}
      aria-pressed={toggle ? included : undefined}
      onClick={() => {
        if (toggle) toggle(item.name, false);
        else b.showScope("Collection · " + item.name);
      }}
      onDragOver={(event) => {
        if (
          !toggle ||
          !event.dataTransfer.types.includes("application/x-punchpress-font")
        )
          return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        if (
          !toggle ||
          event.dataTransfer.getData("application/x-punchpress-font") !==
            b.filing?.id
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        setOver(false);
        toggle(item.name, true);
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none relative flex h-[52px] w-full items-center justify-center"
      >
        {samples.length === 0 && (
          <span className="border-foreground/30 h-9 w-7 rounded border border-dashed" />
        )}
        {samples.map((font, i) => (
          <span
            key={font?.id ?? i}
            className={cn(
              "absolute flex h-9 w-7 origin-bottom items-center justify-center overflow-hidden rounded-[4px] border border-black/10 text-[22px] leading-none text-neutral-900 shadow-sm motion-safe:transition-transform motion-safe:duration-150 motion-safe:starting:-translate-y-1 motion-safe:starting:scale-90",
              papers[position % papers.length]?.[samples.length - i - 1],
              i === 0 && samples.length > 1
                ? "-translate-x-4 -rotate-12 group-hover/stack:-translate-x-5 group-hover/stack:-rotate-18"
                : i === samples.length - 1 && samples.length > 1
                  ? "translate-x-4 rotate-12 group-hover/stack:translate-x-5 group-hover/stack:rotate-18"
                  : "group-hover/stack:-translate-y-1",
              over && "-translate-y-1"
            )}
          >
            {font ? <Letter font={font} /> : "–"}
          </span>
        ))}
      </span>
      {included && (
        <span className="bg-primary text-primary-foreground pointer-events-none absolute end-1 top-1 rounded-full p-0.5">
          <CheckIcon className="size-2.5" />
        </span>
      )}
      <span className="pointer-events-none flex max-w-full items-baseline gap-1 text-(length:--chrome-text-sm)">
        <span className="truncate">{item.name}</span>
        <span className="text-muted-foreground tabular-nums">
          {item.ids.length}
        </span>
      </span>
    </button>
  );
};
const papers = [
  ["bg-sky-200", "bg-sky-100", "bg-sky-300"],
  ["bg-orange-200", "bg-orange-100", "bg-orange-300"],
  ["bg-violet-200", "bg-violet-100", "bg-violet-300"],
  ["bg-emerald-200", "bg-emerald-100", "bg-emerald-300"],
  ["bg-rose-200", "bg-rose-100", "bg-rose-300"],
];
export const NewCollectionCard = ({ font }: { font: LocalFontOption }) => {
  const b = useBrowser();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "mx-1 flex h-10 w-8 shrink-0 -rotate-6 items-center justify-center overflow-hidden rounded-[4px] border border-black/10 text-[24px] leading-none text-neutral-900 shadow-sm",
        papers[b.library.collections.length % papers.length]?.[0]
      )}
    >
      <Letter font={font} />
    </span>
  );
};

const Letter = ({ font }: { font: LocalFontOption }) => {
  const { copy } = useBrowser();
  const letter = copy.match(/\p{L}|\p{N}/u)?.[0] || "A";
  const ready = useEditorValue(
    (e) => e.nodes.fonts.getPreviewState(font) === "ready"
  );
  const style = useSampleFamily(font, ready, false);
  return <span style={style}>{letter}</span>;
};
