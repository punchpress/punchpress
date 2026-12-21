import type { Editor } from "@punchpress/engine";
import { MarqueeIcon } from "@/components/canvas/tool-glyphs";
import { ImagesIcon } from "@/components/icons/documents";
import { navigationCommands } from "../layouts/studio/navigation-commands";
import type { useStudioPanels } from "../layouts/studio/studio-panels";
import {
  canRunSelectCommand,
  runSelectCommand,
  SELECT_COMMANDS,
} from "../pixel-selection/select-commands";

export interface CommandItemModel {
  icon?: typeof ImagesIcon;
  keywords: readonly string[];
  label: string;
  onSelect: () => void;
  shortcut?: string;
  value: string;
}

export interface CommandGroupModel {
  items: CommandItemModel[];
  value: string;
}

export const canUseAssetSearch = () => {
  return (
    import.meta.env.DEV || Boolean(window.electron?.assets?.isSearchAvailable)
  );
};

export const getCommandGroups = (
  editor: Editor,
  { closeMenu, openAssets }: { closeMenu: () => void; openAssets: () => void },
  panels: ReturnType<typeof useStudioPanels>
): CommandGroupModel[] =>
  [
    {
      items: canUseAssetSearch()
        ? [
            {
              icon: ImagesIcon,
              keywords: ["assets", "artwork", "svg", "image"],
              label: "Assets",
              onSelect: openAssets,
              shortcut: "Open",
              value: "assets",
            },
          ]
        : [],
      value: "Actions",
    },
    {
      value: "View",
      items: [
        ...navigationCommands
          .filter(({ id }) => editor.viewport.canNavigate(id))
          .map(({ id, icon, label, shortcut }) => ({
            label,
            icon,
            shortcut,
            value: "view-" + id,
            keywords:
              id === "selection"
                ? ["fit selection", "zoom to selection", "canvas", "navigator"]
                : ["zoom", "canvas", "navigator"],
            onSelect: () => {
              closeMenu();
              editor.viewport.navigate(id);
            },
          })),
        ...(panels
          ? [
              {
                label: panels.navigator ? "Hide Navigator" : "Show Navigator",
                value: "toggle-navigator",
                keywords: ["overview", "minimap", "canvas"],
                onSelect: () => {
                  closeMenu();
                  panels.toggleNavigator();
                },
              },
            ]
          : []),
      ],
    },
    ...["Select", "Edit", "Image"].map((group) => ({
      items: SELECT_COMMANDS.filter(
        (command) =>
          ("group" in command ? command.group : "Select") === group &&
          canRunSelectCommand(editor, command.id)
      ).map((command) => ({
        icon: "icon" in command ? command.icon : MarqueeIcon,
        keywords: command.keywords,
        label: command.label,
        onSelect: () => {
          closeMenu();
          runSelectCommand(editor, command.id);
        },
        shortcut: "shortcut" in command ? command.shortcut : undefined,
        value: command.id,
      })),
      value: group,
    })),
  ].filter((group) => group.items.length > 0);
