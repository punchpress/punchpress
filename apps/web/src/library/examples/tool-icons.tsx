import { useState } from "react";
import type { Glyph } from "@/components/icons/icon";
import { ToolDock } from "@/components/layouts/studio/studio-tool-rail";
import { warpIcons } from "@/components/panels/properties/warp-icons";
import { Input } from "@/components/ui/input";
import { useShowToast } from "@/components/ui/toast";

const modules = import.meta.glob<Record<string, Glyph>>(
  [
    "../../components/icons/*.tsx",
    "!../../components/icons/icon.tsx",
    "../../components/canvas/tool-glyphs.tsx",
  ],
  { eager: true }
);
const families = {
  Tools: modules["../../components/canvas/tool-glyphs.tsx"],
  Layers: modules["../../components/icons/layers.tsx"],
  Paths: modules["../../components/icons/paths.tsx"],
  Type: modules["../../components/icons/type.tsx"],
  Warp: Object.fromEntries(
    Object.values(warpIcons).map(({ icon, label }) => [
      `Warp${label}Icon`,
      icon,
    ])
  ),
  Effects: modules["../../components/icons/effects.tsx"],
  Color: modules["../../components/icons/color.tsx"],
  Editing: modules["../../components/icons/editing.tsx"],
  Documents: modules["../../components/icons/documents.tsx"],
  Navigation: modules["../../components/icons/navigation.tsx"],
  Status: modules["../../components/icons/status.tsx"],
  System: modules["../../components/icons/system.tsx"],
};
const suffix = /Icon$/;
const capitals = /([a-z])([A-Z])/g;
const entries = Object.entries(families).map(([family, icons]) => ({
  family,
  items: Object.entries(icons).map(([name, SymbolIcon]) => ({
    name,
    SymbolIcon,
    label: name.replace(suffix, "").replace(capitals, "$1 $2"),
  })),
}));
export const Example = () => {
  const [query, setQuery] = useState("");
  const [size, setSize] = useState(24);
  const [filter, setFilter] = useState("All");
  const show = useShowToast();
  const visible = entries
    .filter(({ family }) => filter === "All" || filter === family)
    .map(({ family, items }) => ({
      family,
      items: items.filter(({ label }) =>
        `${family} ${label}`.toLowerCase().includes(query.toLowerCase().trim())
      ),
    }))
    .filter(({ items }) => items.length);
  return (
    <div className="icon-browser grid w-full min-w-0 gap-6 text-xs">
      <div className="flex min-w-0 justify-center">
        <ToolDock />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Find an icon"
          className="max-w-56"
          onChange={(e: { target: { value: string } }) =>
            setQuery(e.target.value)
          }
          placeholder="Find an icon…"
          type="search"
          value={query}
        />
        <span className="mr-auto text-muted-foreground">
          {visible.reduce((n, g) => n + g.items.length, 0)} icons
        </span>
        <div className="flex gap-1">
          {[16, 20, 24, 32].map((n) => (
            <button
              aria-pressed={size === n}
              key={n}
              onClick={() => setSize(n)}
              type="button"
            >
              {n}px
            </button>
          ))}
        </div>
        <div className="flex w-full flex-wrap gap-1">
          {["All", ...Object.keys(families)].map((name) => (
            <button
              aria-pressed={filter === name}
              key={name}
              onClick={() => setFilter(name)}
              type="button"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {visible.map(({ family, items }) => (
        <section className="grid gap-3" key={family}>
          <h2 className="flex items-center gap-2 font-semibold text-[13px]">
            {family}
            <span className="font-normal text-muted-foreground">
              {items.length}
            </span>
          </h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-1">
            {items.map(({ SymbolIcon, name, label }) => (
              <button
                aria-label={`Copy ${label} icon`}
                className="icon-cell"
                key={name}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(name);
                    show({ message: `${name} copied`, type: "success" });
                  } catch {
                    show({ message: name });
                  }
                }}
                title={name}
                type="button"
              >
                <SymbolIcon
                  className={
                    name === "LoadingIcon"
                      ? "motion-safe:animate-spin"
                      : undefined
                  }
                  height={size}
                  width={size}
                />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {!visible.length && (
        <button
          onClick={() => {
            setFilter("All");
            setQuery("");
          }}
          type="button"
        >
          Clear filters
        </button>
      )}
    </div>
  );
};
