import { PaletteIcon } from "@/components/icons/color";
import { ExportIcon } from "@/components/icons/documents";
import { CurveIcon } from "@/components/icons/paths";
import { SendIcon } from "@/components/icons/status";
import { BotIcon, BugIcon, CommandIcon } from "@/components/icons/system";
import { SettingsAgentsPanel } from "../settings-agents/settings-agents-panel";
import { SettingsDialogAppearancePanel } from "../settings-dialog-appearance-panel";
import { SettingsExportTargetsPanel } from "../settings-export-targets/settings-export-targets-panel";
import { Diagnostics } from "./diagnostics";
import { ShortcutSettings } from "./shortcut-settings";
import { SizeSettings } from "./size-settings";
import { VectorizerSettings } from "./vectorizer";

export const sections = [
  {
    group: "Workspace",
    label: "Appearance",
    settings: [
      { id: "theme", name: "Theme", terms: "light dark system" },
      {
        id: "selection",
        name: "Selection color",
        terms: "accent handles guides outline colour",
      },
      {
        id: "navigator",
        name: "Navigator",
        terms: "map minimap overview preview miniature pixel art",
      },
      { id: "volume", name: "Interface sounds", terms: "volume mute audio" },
    ],
    icon: PaletteIcon,
    Panel: SettingsDialogAppearancePanel,
  },
  {
    group: "Workspace",
    label: "Shortcuts",
    settings: [
      {
        id: "shortcut",
        name: "Find a shortcut",
        terms: "keyboard hotkeys keys commands tools keystroke",
      },
    ],
    icon: CommandIcon,
    Panel: ShortcutSettings,
  },
  {
    group: "Export",
    label: "Size presets",
    settings: [
      {
        id: "presets",
        name: "Saved sizes",
        terms: "dimensions pixels longest edge scale resolution percent",
      },
    ],
    icon: ExportIcon,
    Panel: SizeSettings,
  },
  {
    group: "Export",
    label: "Send To",
    settings: [
      {
        id: "destinations",
        name: "Destinations",
        terms: "command folder design proof print",
      },
    ],
    icon: SendIcon,
    Panel: SettingsExportTargetsPanel,
    available: () => Boolean(window.electron?.exportTargets),
  },
  {
    group: "Advanced",
    label: "Vectorizer",
    settings: [
      {
        id: "vectorizer-key",
        name: "API key",
        terms: "credentials image trace vectorize cloud",
      },
    ],
    icon: CurveIcon,
    Panel: VectorizerSettings,
    available: () =>
      Boolean(window.electron?.vectorizer) &&
      import.meta.env.VITE_VECTORIZER_ENABLED !== "true",
  },
  {
    group: "Advanced",
    label: "Agents",
    settings: [
      { id: "server", name: "MCP server", terms: "address url" },
      {
        id: "agents",
        name: "Local agents",
        terms:
          "connect codex claude cursor vscode copilot opencode antigravity",
      },
    ],
    icon: BotIcon,
    Panel: SettingsAgentsPanel,
    available: () => Boolean(window.electron?.agents),
  },
  {
    group: "Advanced",
    label: "Diagnostics",
    settings: [
      {
        id: "report",
        name: "Diagnostic report",
        terms:
          "debug dump copy editor developer json include document contents system information application font catalog display scale version",
      },
    ],
    icon: BugIcon,
    Panel: Diagnostics,
  },
];

type Section = (typeof sections)[number];
type Result = { section: Section; setting?: { id: string; name: string } };
export function findSettings(available: Section[], query: string): Result[] {
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = (text: string) =>
    terms.every((term) => text.toLowerCase().includes(term));
  return available.flatMap<Result>((section) => {
    const title = section.group + " " + section.label;
    if (matches(title)) return [{ section }];
    return section.settings
      .filter((item) => matches([title, item.name, item.terms].join(" ")))
      .map((setting) => ({ section, setting }));
  });
}

const key = "punchpress.settings.section";
export function lastSection(available: Section[]) {
  try {
    const label = localStorage.getItem(key);
    return available.find((section) => section.label === label) ?? sections[0];
  } catch {
    return sections[0];
  }
}

export function rememberSection(section: Section) {
  try {
    localStorage.setItem(key, section.label);
  } catch {
    return;
  }
}

export function revealSetting(panel: HTMLElement | null, id: string) {
  const row = panel?.querySelector<HTMLElement>('[data-setting="' + id + '"]');
  if (!row) return;
  row.scrollIntoView({ block: "nearest" });
  row
    .querySelector<HTMLElement>(
      'input:not([type="hidden"]),button:not([data-reset])'
    )
    ?.focus({ preventScroll: true });
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const label = row.querySelector<HTMLElement>("[data-setting-label],h3");
  if (!label) return;
  const tint = "color-mix(in srgb, var(--color-amber-400) 30%, transparent)";
  const match = { backgroundColor: tint, boxShadow: "0 0 0 4px " + tint };
  const clear = {
    backgroundColor: "transparent",
    boxShadow: "0 0 0 4px transparent",
  };
  label.animate(
    [clear, { ...match, offset: 0.08 }, { ...match, offset: 0.42 }, clear],
    {
      duration: 1650,
      easing: "ease-out",
    }
  );
}
