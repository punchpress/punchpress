import type { KeyboardEvent, RefObject } from "react";
import { glyph } from "@/components/icons/icon";
import { SearchIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FontLayout } from "./font-layout";
import { useActiveFont, useBrowser } from "./use-font-browser";

export const Star = glyph(
  <path d="m12 2 3 6.4 7 1-5.1 5 1.2 7L12 18l-6.1 3.4 1.2-7L2 9.4l7-1Z" />
);
const Clock = glyph(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>
);
export const FontSearch = ({
  input,
}: {
  input: RefObject<HTMLInputElement | null>;
}) => {
  const b = useBrowser();
  const { active, keyboard } = useActiveFont();
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (
      event.nativeEvent.isComposing ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey
    )
      return;
    if (b.panel) return;
    if (event.key === " " && active && b.page === "Browse") {
      event.preventDefault();
      b.setOriginal(true);
      return;
    }
    if (event.key === "Enter") {
      const font = active ?? b.rows[0]?.font;
      if (font) {
        event.preventDefault();
        b.choose(font);
      }
      return;
    }
    const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
    if (horizontal && (!active || b.quick || !keyboard)) return;
    if (!horizontal && event.key !== "ArrowUp" && event.key !== "ArrowDown")
      return;
    event.preventDefault();
    const at = b.rows.findIndex((row) => row.font.id === active?.id);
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
        placeholder={
          b.family ? "Search styles" : b.quick ? "Search" : "Search fonts"
        }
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
          {!b.family &&
            (["Favorites", "Recent"] as const).map((scope) => (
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
          <FontLayout />
        </>
      )}
    </div>
  );
};
