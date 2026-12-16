import { type KeyboardEvent, useRef, useState } from "react";
import {
  CANVAS_TOOLS,
  LASSO_OPTIONS,
  MARQUEE_OPTIONS,
  SHAPE_OPTIONS,
} from "@/components/canvas/canvas-tools";
import { SearchIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { SettingsHeader } from "./settings-header";

const { quickSelection, magicWand, ...tools } = CANVAS_TOOLS;
const groups = [
  { label: "Canvas", tools: Object.values(tools) },
  {
    label: "Selection",
    tools: [quickSelection, magicWand, ...MARQUEE_OPTIONS, ...LASSO_OPTIONS],
  },
  { label: "Shapes", tools: SHAPE_OPTIONS },
];
function keystroke(event: KeyboardEvent) {
  if (["Shift", "Meta", "Control", "Alt"].includes(event.key)) return "";
  return [
    event.ctrlKey ? "Ctrl+" : "",
    event.metaKey ? "Cmd+" : "",
    event.altKey ? "Alt+" : "",
    event.shiftKey ? "⇧" : "",
    event.key === " " ? "Space" : event.key.toUpperCase(),
  ].join("");
}
export const ShortcutSettings = () => {
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const [capture, setCapture] = useState(false);
  const term = query
    .trim()
    .toLowerCase()
    .replace(/^shift\s*\+?\s*/, "⇧");
  const matches = groups
    .map((group) => ({
      label: group.label,
      tools: group.tools.filter(({ label, shortcut }) => {
        const key = shortcut.toLowerCase();
        if (capture && term) return key === term;
        return term.length === 1
          ? key.includes(term)
          : key === term ||
              label.toLowerCase().includes(term) ||
              group.label.toLowerCase().includes(term);
      }),
    }))
    .filter((group) => group.tools.length);
  return (
    <>
      <SettingsHeader
        title="Shortcuts"
        action={
          <div className="flex items-center gap-2" data-setting="shortcut">
            <Input
              ref={field}
              readOnly={capture}
              className="w-32 gap-1.5 sm:w-48"
              leading={<SearchIcon className="size-(--chrome-icon)" />}
              type="search"
              aria-label="Find a tool"
              placeholder={capture ? "Press keys…" : "Tool or key"}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && (query || capture)) {
                  event.preventDefault();
                  event.stopPropagation();
                  setCapture(false);
                  setQuery("");
                  return;
                }
                if (capture && event.key !== "Tab") {
                  event.preventDefault();
                  event.stopPropagation();
                  const keys = keystroke(event);
                  if (keys) setQuery(keys);
                }
              }}
            />
            <Button
              size="chrome"
              variant={capture ? "default" : "outline"}
              aria-pressed={capture}
              aria-label="Search by keystroke"
              onClick={() => {
                setCapture(!capture);
                setQuery("");
                field.current?.focus();
              }}
            >
              {capture ? "Done" : "Press keys"}
            </Button>
          </div>
        }
      />
      <div className="px-(--dialog-pad) py-2">
        {matches.map((group) => (
          <section key={group.label} className="pb-2">
            <h3 className="py-2">{group.label}</h3>
            <div className="divide-y divide-(--pane-divider)">
              {group.tools.map((tool) => (
                <div
                  key={tool.label}
                  className="flex h-7 items-center gap-2.5 px-1"
                >
                  <tool.icon className="text-muted-foreground size-(--chrome-icon) shrink-0" />
                  {tool.label}
                  {tool.shortcut.startsWith("⇧") && (
                    <span className="text-muted-foreground text-(length:--chrome-text-sm)">
                      Cycle tools
                    </span>
                  )}
                  <KbdGroup className="ms-auto">
                    {Array.from(tool.shortcut).map((key) => (
                      <Kbd key={key} className="border border-(--pane-border)">
                        {key}
                      </Kbd>
                    ))}
                  </KbdGroup>
                </div>
              ))}
            </div>
          </section>
        ))}
        {!matches.length && (
          <p className="text-muted-foreground" role="status">
            {capture ? "No tool uses this shortcut." : "No matching tools"}
          </p>
        )}
      </div>
    </>
  );
};
