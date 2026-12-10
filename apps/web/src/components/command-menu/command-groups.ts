import type { Editor } from "@punchpress/engine";
import { ImagesIcon, SquareDashedIcon } from "lucide-react";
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
    ...["Select", "Edit", "Image"].map((group) => ({
      items: SELECT_COMMANDS.filter(
        (command) =>
          ("group" in command ? command.group : "Select") === group &&
          canRunSelectCommand(editor, command.id)
      ).map((command) => ({
        icon: "icon" in command ? command.icon : SquareDashedIcon,
        keywords: command.keywords,
        label: command.label,
        onSelect: () => {
          closeMenu();
          runSelectCommand(editor, command.id);
        },
        shortcut: command.shortcut,
        value: command.id,
      })),
      value: group,
    })),
  ].filter((group) => group.items.length > 0);
