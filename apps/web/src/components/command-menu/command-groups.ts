import type { Editor } from "@punchpress/engine";
import { ImagesIcon } from "lucide-react";
import { PIXEL_SELECTION_COMMANDS } from "./pixel-selection-commands";

export interface CommandItemModel {
  icon?: typeof ImagesIcon;
  keywords: string[];
  label: string;
  onSelect: () => void;
  shortcut?: string;
  value: string;
}

export interface CommandGroupModel {
  items: CommandItemModel[];
  value: string;
}

const canUseAssetSearch = () => {
  return (
    import.meta.env.DEV || Boolean(window.electron?.assets?.isSearchAvailable)
  );
};

export const getCommandGroups = (
  editor: Editor,
  { closeMenu, openAssets }: { closeMenu: () => void; openAssets: () => void }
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
    ...["Select", "Edit"].map((group) => ({
      items: PIXEL_SELECTION_COMMANDS.filter(
        (command) =>
          command.group === group && editor.pixelSelection.canRun(command.id)
      ).map((command) => ({
        keywords: command.keywords,
        label: command.label,
        onSelect: () => {
          closeMenu();
          editor.pixelSelection.run(command.id);
        },
        shortcut: command.shortcut,
        value: command.id,
      })),
      value: group,
    })),
  ].filter((group) => group.items.length > 0);
