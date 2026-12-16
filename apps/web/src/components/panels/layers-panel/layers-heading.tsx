import { PlusIcon, SettingsIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { LayersIcon } from "@/components/icons/layers";
import { ChevronDownIcon, SearchIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuSeparator,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
} from "@/components/ui/menu";
import { useEditor } from "@/editor-react/use-editor";
import { cn } from "@/lib/utils";
import { LayerFilter } from "./layer-filter";
import { densities, type Density } from "./layer-layout";

export function LayersHeading({
  open,
  onOpenChange,
  search,
  setSearch,
  density,
  setDensity,
  filters,
  setFilters,
  expand,
  collapse,
  reveal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  search: string | null;
  setSearch: (s: string | null) => void;
  density: Density;
  setDensity: (d: Density) => void;
  filters: string[];
  setFilters: (filters: string[]) => void;
  expand: () => void;
  collapse: () => void;
  reveal: () => void;
}) {
  const editor = useEditor();
  return (
    <>
      <div className="flex h-9 shrink-0 items-center gap-0.5 ps-2.5 pe-2">
        <h2 className="me-auto">
          <button
            aria-expanded={open}
            className="flex items-center gap-1.5 text-(length:--chrome-text) font-semibold"
            onClick={() => onOpenChange(!open)}
            type="button"
          >
            <Icon icon={LayersIcon} size={15} strokeWidth={1.7} /> Layers
            <Icon
              className={cn("opacity-60", !open && "-rotate-90")}
              icon={ChevronDownIcon}
              size={12}
              strokeWidth={2}
            />
          </button>
        </h2>
        {open && (
          <>
            <Button
              variant="ghost"
              size="icon-chrome"
              aria-label="Search layers"
              title="Search layers"
              aria-pressed={search !== null}
              onClick={() => setSearch(search === null ? "" : null)}
            >
              <SearchIcon />
            </Button>
            <Menu modal={false}>
              <MenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-chrome"
                    aria-label="Layer view options"
                    title="Layer view options"
                  />
                }
              >
                <SettingsIcon />
              </MenuTrigger>
              <MenuPopup align="end">
                <MenuItem onClick={collapse}>Collapse all</MenuItem>
                <MenuItem onClick={expand}>Expand all</MenuItem>
                <MenuItem onClick={reveal}>Reveal active layer</MenuItem>
                <MenuSeparator />
                <MenuGroup>
                  <MenuGroupLabel>Row size</MenuGroupLabel>
                  <MenuRadioGroup
                    value={density}
                    onValueChange={(value) => {
                      if (
                        value === "Compact" ||
                        value === "Standard" ||
                        value === "Gallery"
                      ) {
                        setDensity(value);
                        try {
                          localStorage.setItem(
                            "punchpress.layerDensity",
                            value
                          );
                        } catch {
                          return;
                        }
                      }
                    }}
                  >
                    {Object.keys(densities).map((name) => (
                      <MenuRadioItem closeOnClick key={name} value={name}>
                        {name}
                      </MenuRadioItem>
                    ))}
                  </MenuRadioGroup>
                </MenuGroup>
              </MenuPopup>
            </Menu>
          </>
        )}
        <Button
          variant="ghost"
          size="icon-chrome"
          aria-label="New layer"
          title="New layer"
          onClick={() => editor.nodes.addEmptyLayer()}
        >
          <PlusIcon strokeWidth={2} />
        </Button>
      </div>
      {open && search !== null && (
        <div className="flex items-center gap-1 px-2.5 pb-2">
          <Input
            className="min-w-0 flex-1"
            nativeInput
            size="field"
            autoFocus
            aria-label="Filter layers"
            placeholder="Name, type or color"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSearch(null);
            }}
          />
          <LayerFilter filters={filters} onChange={setFilters} />
        </div>
      )}
    </>
  );
}
