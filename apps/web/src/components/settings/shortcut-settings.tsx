import { type KeyboardEvent, useRef, useState } from "react";
import {
  CANVAS_TOOLS,
  LASSO_OPTIONS,
  MARQUEE_OPTIONS,
  SHAPE_OPTIONS,
} from "@/components/canvas/canvas-tools";
import { CloseIcon } from "@/components/icons/editing";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  GridIcon,
  SearchIcon,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { navigationCommands } from "../layouts/studio/navigation-commands";
import { SettingsHeader } from "./settings-header";

const { quickSelection, magicWand, ...tools } = CANVAS_TOOLS;
const groups = [
  { label: "Navigation", tools: [...navigationCommands] },
  { label: "Canvas", tools: Object.values(tools) },
  {
    label: "Selection",
    tools: [quickSelection, magicWand, ...MARQUEE_OPTIONS, ...LASSO_OPTIONS],
  },
  { label: "Shapes", tools: SHAPE_OPTIONS },
  {
    label: "Tabs",
    tools: [
      { icon: CloseIcon, label: "Close tab", shortcut: "⌘W" },
      { icon: ArrowRightIcon, label: "Next tab", shortcut: "⌃⇥" },
      { icon: ArrowLeftIcon, label: "Previous tab", shortcut: "⌃⇧⇥" },
      { icon: ArrowRightIcon, label: "Next tab", shortcut: "⌘⇧]" },
      { icon: ArrowLeftIcon, label: "Previous tab", shortcut: "⌘⇧[" },
      { icon: GridIcon, label: "Go to tab", shortcut: "⌘1–8" },
      { icon: GridIcon, label: "Last tab", shortcut: "⌘9" },
    ],
  },
];
const TAB_NUMBER = /^⌘[1-8]$/;

function keystroke(event: KeyboardEvent) {
  if (["Shift", "Meta", "Control", "Alt"].includes(event.key)) return "";
  if (event.ctrlKey && event.key === "Tab")
    return event.shiftKey ? "⌃⇧⇥" : "⌃⇥";
  const bracket =
    event.code === "BracketLeft"
      ? "["
      : event.code === "BracketRight"
        ? "]"
        : null;
  return [
    event.ctrlKey || event.metaKey ? "⌘" : "",
    event.altKey ? "Alt+" : "",
    event.shiftKey ? "⇧" : "",
    event.key === " "
      ? "Space"
      : (bracket ??
        (event.code.startsWith("Digit")
          ? event.code.slice(5)
          : event.key.toUpperCase())),
  ].join("");
}
export const ShortcutSettings = () => {
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const [capture, setCapture] = useState(false);
  const term = query
    .trim()
    .toLowerCase()
    .replace(/^ctrl\+(shift\+)?tab$/, (_, shift) => (shift ? "⌃⇧⇥" : "⌃⇥"))
    .replace(/^(cmd|ctrl)\+/, "⌘")
    .replace(/shift\s*\+?\s*/, "⇧");
  const matches = groups
    .map((group) => ({
      label: group.label,
      tools: group.tools.filter(({ label, shortcut }) => {
        const key = shortcut.toLowerCase();
        if (key === "⌘1–8" && TAB_NUMBER.test(term)) return true;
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
              placeholder={capture ? "Press keys…" : "Action or key"}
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
                if (capture && (event.key !== "Tab" || event.ctrlKey)) {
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
                  key={tool.label + tool.shortcut}
                  className="flex h-7 items-center gap-2.5 px-1"
                >
                  <tool.icon className="text-muted-foreground size-(--chrome-icon) shrink-0" />
                  {tool.label}
                  {group.label === "Selection" &&
                    tool.shortcut.startsWith("⇧") && (
                      <span className="text-muted-foreground text-(length:--chrome-text-sm)">
                        Cycle tools
                      </span>
                    )}
                  <KbdGroup className="ms-auto">
                    {(tool.shortcut === "⌘1–8"
                      ? ["⌘", "1–8"]
                      : Array.from(tool.shortcut)
                    ).map((key) => (
                      <Kbd key={key} className="border border-(--pane-border)">
                        {key === "⇥" ? "Tab" : key === "⌃" ? "Ctrl" : key}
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
            {capture ? "No action uses this shortcut." : "No matching actions"}
          </p>
        )}
      </div>
    </>
  );
};
