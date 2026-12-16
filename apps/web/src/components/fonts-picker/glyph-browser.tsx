import { useMemo, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { cn } from "@/lib/utils";
import { useBrowser } from "./use-font-browser";

const groups = {
  All: /./u,
  Letters: /\p{L}/u,
  Numbers: /\p{N}/u,
  Symbols: /[\p{S}\p{P}]/u,
  Private: /\p{Co}/u,
};
const pageSize = 84;
const codeLabel = (code: number) =>
  "U+" + code.toString(16).toUpperCase().padStart(4, "0");

export const GlyphBrowser = () => {
  const { node } = useBrowser();
  const fonts = useEditor().nodes.fonts;
  const status = useEditorValue(
    (e) => node && e.nodes.fonts.getPreviewState(node.font)
  );
  const [index, setIndex] = useState(0);
  const [group, setGroup] = useState("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const codes = useMemo(
    () => (status === "ready" && node ? fonts.glyphs() : []),
    [fonts, node, status]
  );
  const filtered = useMemo(() => {
    const pattern = groups[group as keyof typeof groups];
    return codes.filter((code) => {
      const char = String.fromCodePoint(code);
      return (
        pattern.test(char) &&
        (!query ||
          char === query ||
          (query.length > 1 && codeLabel(code).includes(query.toUpperCase())))
      );
    });
  }, [codes, group, query]);
  if (!node || status !== "ready")
    return (
      <output className="text-muted-foreground p-2">
        {status === "loading"
          ? "Reading glyphs…"
          : "Load the selected font to browse its glyphs."}
      </output>
    );
  const characters = [...node.text];
  const selected = characters[index];
  const choices = fonts.alternates(index);
  const family = fonts.getPreviewFamily(node.font);
  const current = node.characterStyles?.[index]?.alternate;
  const insert = (code: number) => {
    if (fonts.insertGlyph(index, String.fromCodePoint(code)))
      setIndex(index + 1);
  };
  return (
    <>
      <div className="truncate font-medium">{node.font.fullName}</div>
      <div className="flex shrink-0 gap-0.5 overflow-auto pb-1">
        {characters.map((char, i) => (
          <button
            type="button"
            key={i}
            className={cn(
              "min-w-7 rounded-(--chrome-radius) px-1 text-lg",
              index === i
                ? "bg-primary text-primary-foreground"
                : "hover:bg-accent bg-(--control-surface)"
            )}
            style={{ fontFamily: family }}
            aria-label={"Character " + (i + 1) + " " + char}
            aria-pressed={index === i}
            onClick={() => setIndex(i)}
          >
            {char === " " ? "␣" : char}
          </button>
        ))}
        <Button
          type="button"
          variant={index === characters.length ? "default" : "outline"}
          size="toolbar"
          onClick={() => setIndex(characters.length)}
        >
          End
        </Button>
      </div>
      {selected && (
        <div>
          <div className="text-muted-foreground mb-1 text-(length:--chrome-text-sm)">
            {choices.length
              ? "OpenType alternates"
              : "No single-character alternates for " + selected}
          </div>
          {choices.length > 0 && (
            <div className="flex gap-1 overflow-auto pb-1">
              <button
                className={tile(!current)}
                type="button"
                onClick={() => fonts.applyAlternate(index)}
              >
                <span className="text-2xl" style={{ fontFamily: family }}>
                  {selected}
                </span>
                Default
              </button>
              {choices.map((item) => (
                <button
                  className={tile(current === item.key)}
                  type="button"
                  key={item.key}
                  onClick={() => fonts.applyAlternate(index, item.key)}
                >
                  <svg
                    aria-hidden="true"
                    viewBox={item.viewBox}
                    className="size-7 fill-current"
                  >
                    <path d={item.path} />
                  </svg>
                  {item.tag === "aalt" || item.tag === "salt"
                    ? "Alternate"
                    : item.tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="flex items-center gap-1 text-(length:--chrome-text-sm)">
        <span className="shrink-0">
          {selected ? "Insert before " + selected : "Append glyph"}
        </span>
        <Input
          nativeInput
          aria-label="Find glyph"
          placeholder="Character or U+ code"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
        />
      </div>
      <div className="flex items-center justify-between">
        {Object.keys(groups).map((name) => (
          <Button
            key={name}
            type="button"
            size="field"
            variant={group === name ? "outline" : "ghost"}
            onClick={() => {
              setGroup(name);
              setPage(0);
            }}
          >
            {name}
          </Button>
        ))}
      </div>
      <div
        key={group + page + query}
        className="grid min-h-0 flex-1 auto-rows-[40px] grid-cols-7 gap-1 overflow-auto"
      >
        {filtered.slice(page * pageSize, (page + 1) * pageSize).map((code) => (
          <button
            key={code}
            type="button"
            className="hover:bg-accent overflow-hidden rounded-(--chrome-radius) bg-(--control-surface) text-[22px] focus-visible:ring-1"
            title={codeLabel(code)}
            aria-label={"Insert " + codeLabel(code)}
            style={{ fontFamily: family }}
            onClick={() => insert(code)}
          >
            {String.fromCodePoint(code)}
          </button>
        ))}
        {!filtered.length && (
          <span className="text-muted-foreground col-span-full">
            No glyphs match. Try another group or code.
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <span className="text-muted-foreground me-auto">
          {filtered.length} glyphs
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-chrome"
          aria-label="Previous glyphs"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeftIcon />
        </Button>
        {page + 1} / {Math.max(1, Math.ceil(filtered.length / pageSize))}
        <Button
          type="button"
          variant="ghost"
          size="icon-chrome"
          aria-label="Next glyphs"
          disabled={(page + 1) * pageSize >= filtered.length}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRightIcon />
        </Button>
      </div>
    </>
  );
};

const tile = (selected: boolean) =>
  cn(
    "flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-(--chrome-radius) text-(length:--chrome-text-sm)",
    selected
      ? "bg-primary text-primary-foreground"
      : "hover:bg-accent bg-(--control-surface)"
  );
