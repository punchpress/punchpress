import type { LocalFontOption } from "@punchpress/punch-schema";
import { FolderIcon } from "@/components/icons/documents";
import { CheckIcon } from "@/components/icons/editing";
import { ChevronRightIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { cn } from "@/lib/utils";
import { matchesFamily } from "./catalog";
import { FontSample } from "./font-sample";
import { Star } from "./font-search";
import { useBrowser, toggleId } from "./use-font-browser";

export const FontRow = ({
  font,
  styles,
}: {
  font: LocalFontOption;
  styles: number;
}) => {
  const b = useBrowser();

  const status = useEditorValue((e) => e.nodes.fonts.getPreviewState(font));

  const selected =
    (b.page === "Replace" ? b.target : b.props.value)?.id === font.id;
  const active = b.active?.id === font.id;

  const group =
    b.page === "Browse" &&
    !b.family &&
    matchesFamily(font.family, b.query) &&
    b.scope === "All fonts" &&
    (b.category === "All styles" || b.category === "Multiple styles");
  const label = b.family
    ? font.style
        .replace(/(\S)(Italic|Oblique)$/i, "$1 $2")
        .replace(/^Regular (Italic|Oblique)$/i, "$1")
    : group
      ? font.family
      : font.fullName;
  const open = b.filing?.id === font.id;
  const included = b.library.collections.some((c) => c.ids.includes(font.id));
  const hasStyles = group && styles > 1;
  return (
    <div
      className={cn(
        "group hover:bg-accent relative flex h-full min-w-0 items-center rounded-(--chrome-radius)",
        open
          ? "rounded-b-none bg-(--control-surface)"
          : selected
            ? "bg-(--control-surface-active)"
            : active && "bg-accent",
        b.quick ? "px-1" : "flex-col justify-center px-0.5"
      )}
      onPointerMove={() => {
        if (!active && b.page !== "Replace") {
          b.setKeyboard(false);
          b.setActive(font);
        }
      }}
    >
      <button
        type="button"
        title={font.fullName}
        aria-label={font.fullName}
        aria-pressed={selected}
        draggable={b.page === "Browse"}
        onDragStart={(event) => {
          event.dataTransfer.setData("application/x-punchpress-font", font.id);
          event.dataTransfer.effectAllowed = "copy";
          b.setFiling(font);
        }}
        disabled={status === "error"}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) b.setActive(font);
        }}
        onClick={() => b.choose(font)}
        className={cn(
          "focus-visible:ring-ring flex min-h-0 min-w-0 items-center rounded-(--chrome-radius) outline-none focus-visible:ring-1",
          b.quick
            ? "h-full flex-1 ps-1 text-left"
            : b.family
              ? "h-full w-full flex-col gap-1 py-1 text-center"
              : "h-full w-full flex-col justify-center gap-0.5 pt-4 pb-2 text-center"
        )}
      >
        {status === "error" ? (
          <span className="text-muted-foreground w-full truncate text-(length:--chrome-text-sm)">
            {b.quick ? label + " · unavailable" : "Unavailable"}
          </span>
        ) : (
          <FontSample font={font} ready={status === "ready"} label={label} />
        )}
        {!b.quick && (
          <span
            className={cn(
              "text-foreground/70 w-full truncate text-(length:--chrome-text-sm)",
              hasStyles && (b.columns === 3 ? "pe-7" : "pe-15"),
              b.family &&
                "text-foreground order-first font-medium group-focus-within:px-5 group-hover:px-5"
            )}
          >
            {status === "loading" ? "Loading…" : label}
          </span>
        )}
      </button>
      {selected && !open && (
        <CheckIcon
          className={cn(
            "text-foreground/80 size-3 shrink-0",
            !b.quick &&
              "pointer-events-none absolute start-1 top-1 group-focus-within:hidden group-hover:hidden"
          )}
        />
      )}
      {hasStyles && (
        <Button
          aria-label={"Show styles of " + font.family}
          title={styles + " styles"}
          size="field"
          variant="ghost"
          className={cn(
            "text-foreground/75 gap-0 px-1",
            !b.quick && "absolute end-0 bottom-1"
          )}
          onClick={() => b.openFamily(font.family)}
        >
          {styles}
          {!b.quick && b.columns < 3 ? " styles" : ""}
          <ChevronRightIcon />
        </Button>
      )}
      {b.page === "Browse" && (
        <div
          className={cn(
            "flex shrink-0 items-center [&_button[aria-pressed=false]]:opacity-0 group-focus-within:[&_button[aria-pressed=false]]:opacity-100 group-hover:[&_button[aria-pressed=false]]:opacity-100 pointer-coarse:[&_button[aria-pressed=false]]:opacity-100",
            !b.quick &&
              "pointer-events-none absolute inset-x-0 top-0 justify-between [&_button]:pointer-events-auto"
          )}
        >
          <Button
            aria-label={"Collections for " + font.fullName}
            aria-pressed={open}
            aria-expanded={open}
            title={included ? "Edit collections" : "Add to a collection"}
            size="icon-field"
            variant="ghost"
            onClick={() => b.setFiling(open ? null : font)}
          >
            <FolderIcon
              className={
                included || open ? "fill-current" : "text-muted-foreground"
              }
            />
          </Button>
          <Favorite id={font.id} />
        </div>
      )}
    </div>
  );
};

const Favorite = ({ id }: { id: string }) => {
  const b = useBrowser();
  const star = b.library.favorites.includes(id);
  return (
    <Button
      aria-label="Favorite"
      title={star ? "Remove favorite" : "Add favorite"}
      variant="ghost"
      size="icon-field"
      aria-pressed={star}
      onClick={() =>
        b.save({ ...b.library, favorites: toggleId(b.library.favorites, id) })
      }
    >
      <Star className={star ? "fill-current" : "text-muted-foreground"} />
    </Button>
  );
};
