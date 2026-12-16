import type { KeyboardEvent, RefObject } from "react";
import { SettingsIcon } from "@/components/icons/editing";
import { glyph } from "@/components/icons/icon";
import { GridIcon, SearchIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBrowser } from "./use-font-browser";

export const Star = glyph(
  <path d="m12 2 3 6.4 7 1-5.1 5 1.2 7L12 18l-6.1 3.4 1.2-7L2 9.4l7-1Z" />
);
const Clock = glyph(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>
);
const List = glyph(<path d="M4 5h.5M9 5h11M4 12h.5M9 12h11M4 19h.5M9 19h11" />);

export const FontSearch = ({
  input,
}: {
  input: RefObject<HTMLInputElement | null>;
}) => {
  const b = useBrowser();
  const view = b.quick ? "Specimen sheet" : "Quick picker";
  const filtered =
    b.category !== "All styles" ||
    !["Favorites", "Recent", "All fonts"].includes(b.scope);
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (
      event.nativeEvent.isComposing ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey
    )
      return;
    if (b.panel) return;
    if (event.key === " " && b.active && b.page === "Browse") {
      event.preventDefault();
      b.setOriginal(true);
      return;
    }
    if (event.key === "Enter") {
      const font = b.active ?? b.rows[0]?.font;
      if (font) {
        event.preventDefault();
        b.choose(font);
      }
      return;
    }
    const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
    if (horizontal && (!b.active || b.quick || !b.keyboard)) return;
    if (!horizontal && event.key !== "ArrowUp" && event.key !== "ArrowDown")
      return;
    event.preventDefault();
    const at = b.rows.findIndex((row) => row.font.id === b.active?.id);
    const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
    const step = horizontal ? 1 : b.columns;
    const index =
      at < 0
        ? forward
          ? 0
          : b.rows.length - 1
        : at + (forward ? step : -step);
    b.setKeyboard(true);
    b.setActive(
      b.rows[Math.max(0, Math.min(index, b.rows.length - 1))]?.font ?? null
    );
  };
  return (
    <div className="flex items-center gap-0.5">
      <Input
        aria-label="Search fonts"
        placeholder={b.quick ? "Search" : "Search fonts"}
        nativeInput
        ref={input}
        className="min-w-0 flex-1"
        leading={<SearchIcon className="me-1.5 size-3.5" />}
        value={b.query}
        onChange={(e) => {
          b.setActive(null);
          b.setFiling(null);
          b.setPanel(null);
          b.setQuery(e.target.value);
        }}
        onKeyDown={keyDown}
      />
      {b.page === "Browse" && (
        <>
          {(["Favorites", "Recent"] as const).map((scope) => (
            <Button
              key={scope}
              title={scope}
              aria-label={scope}
              size="icon-chrome"
              variant={b.scope === scope ? "outline" : "ghost"}
              aria-pressed={b.scope === scope}
              onClick={() => {
                b.showScope(b.scope === scope ? "All fonts" : scope);
              }}
            >
              {scope === "Favorites" ? (
                <Star className={b.scope === scope ? "fill-current" : ""} />
              ) : (
                <Clock />
              )}
            </Button>
          ))}
          <Button
            title="Font options"
            aria-label="Font options"
            aria-expanded={b.options}
            size="icon-chrome"
            variant={b.options || filtered ? "outline" : "ghost"}
            onClick={() => {
              b.setPanel(null);
              b.setFiling(null);
              b.setOptions(!b.options);
              input.current?.focus();
            }}
          >
            <SettingsIcon />
          </Button>
          <Button
            size="icon-chrome"
            variant="ghost"
            title={view}
            aria-label={view}
            onClick={() => {
              b.setFiling(null);
              b.save({ ...b.library, quickPicker: !b.quick });
              input.current?.focus();
            }}
          >
            {b.quick ? <GridIcon /> : <List />}
          </Button>
        </>
      )}
    </div>
  );
};
