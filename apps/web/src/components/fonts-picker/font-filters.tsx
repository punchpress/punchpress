import { getLocalFontId } from "@punchpress/punch-schema";
import { CloseIcon } from "@/components/icons/editing";
import { ChevronDownIcon, ChevronUpIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { categories } from "./catalog";
import { CollectionStack } from "./collection-stack";
import { useBrowser } from "./use-font-browser";

export const FilterButton = ({
  field,
  label,
  value,
}: {
  field: "style" | "library" | "source";
  label: string;
  value?: string;
}) => {
  const b = useBrowser();
  const expanded = b.panel === field;
  return (
    <Button
      variant={field === "source" || expanded ? "outline" : "ghost"}
      size="field"
      className="min-w-0 shrink justify-between"
      aria-label={label}
      aria-expanded={expanded}
      onClick={() => {
        b.setActive(null);
        b.setFiling(null);
        b.setPanel(expanded ? null : field);
      }}
    >
      <span className="truncate">{value ?? label}</span>
      {expanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
    </Button>
  );
};

export const FontFilters = () => {
  const b = useBrowser();
  if (b.panel === "source")
    return (
      <div className="flex min-h-0 flex-col gap-1 overflow-auto">
        {b.usage.map(({ font, count }) => {
          const id = getLocalFontId(font);
          return (
            <Button
              key={id}
              className="justify-between"
              variant={b.source === id ? "outline" : "ghost"}
              onClick={() => {
                b.setSource(id);
                b.setPanel(null);
                b.focusSearch();
              }}
            >
              <span className="truncate">{font.fullName}</span>
              <span className="tabular-nums">{count}</span>
            </Button>
          );
        })}
      </div>
    );
  if (b.panel === "style")
    return (
      <div className="grid min-h-0 grid-cols-2 gap-1 overflow-auto">
        {categories.map((style) => (
          <Button
            key={style}
            variant={style === b.category ? "default" : "outline"}
            size="toolbar"
            onClick={() => {
              b.setCategory(style);
              b.focusSearch();
              b.setPanel(null);
            }}
          >
            <span className="truncate">{style}</span>
          </Button>
        ))}
      </div>
    );
  return (
    <div className="min-h-0 overflow-auto">
      <div className="grid grid-cols-2 gap-1">
        {["All fonts", "In document", "Favorites", "Recent"].map((scope) => (
          <Button
            key={scope}
            variant={b.scope === scope ? "default" : "outline"}
            size="toolbar"
            onClick={() => b.showScope(scope)}
          >
            {scope}
          </Button>
        ))}
      </div>
      {b.library.collections.length > 0 && (
        <>
          <div className="mt-3 mb-1 ps-1 font-medium">Collections</div>
          <div
            className={cn(
              "grid auto-rows-[78px] gap-1",
              b.quick ? "grid-cols-2" : "grid-cols-3"
            )}
          >
            {b.library.collections.map((item, i) => (
              <CollectionStack item={item} key={item.name} position={i} />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export const ActiveFilters = () => {
  const b = useBrowser();
  const scope =
    b.scope.startsWith("Collection · ") || b.scope === "In document"
      ? b.scope.replace("Collection · ", "")
      : "";
  const style = b.category === "All styles" ? "" : b.category;
  if (!scope && !style) return null;
  return (
    <div className="flex gap-1">
      {scope && (
        <Button
          size="field"
          variant="outline"
          title={scope}
          aria-label={"Clear " + scope}
          className="min-w-0 shrink"
          onClick={() => b.showScope("All fonts")}
        >
          <span className="truncate">{scope}</span>
          <CloseIcon />
        </Button>
      )}
      {style && (
        <Button
          size="field"
          variant="outline"
          title={style}
          aria-label={"Clear " + style}
          className="min-w-0 shrink"
          onClick={() => {
            b.setActive(null);
            b.setFiling(null);
            b.setCategory("All styles");
            b.focusSearch();
          }}
        >
          <span className="truncate">{style}</span>
          <CloseIcon />
        </Button>
      )}
    </div>
  );
};
