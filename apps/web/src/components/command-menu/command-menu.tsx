import { Fragment, useCallback, useMemo, useState } from "react";
import { AssetSearchPanel } from "@/components/assets/asset-search-panel";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ReturnIcon,
} from "@/components/icons/navigation";
import { useStudioPanels } from "@/components/layouts/studio/studio-panels";
import { useAutocompleteFilter } from "@/components/ui/autocomplete";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandCollection,
  CommandDialog,
  CommandDialogPopup,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useEditor } from "@/editor-react/use-editor";
import { useFocusedEditorKeyDown } from "@/embed/use-focused-editor-key-down";
import { round } from "@/lib/math";
import type { Asset, ImportedAsset } from "@/platform/assets/magnific-assets";
import { useWorkspaceCommand } from "@/platform/desktop-menu/use-workspace-command";
import { createImageNodeFromDataUrl } from "@/platform/image-import";
import { shouldIgnoreGlobalShortcutTarget } from "@/platform/shortcut-target";
import {
  type CommandGroupModel,
  type CommandItemModel,
  getCommandGroups,
} from "./command-groups";

type CommandView = "commands" | "assets";

export const CommandMenu = () => {
  const editor = useEditor();
  const panels = useStudioPanels();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<CommandView>("commands");
  const [searchQuery, setSearchQuery] = useState("");
  const { contains } = useAutocompleteFilter({ sensitivity: "base" });

  const reset = useCallback(() => {
    setView("commands");
    setSearchQuery("");
  }, []);

  const closeMenu = useCallback(() => {
    setOpen(false);
    reset();
  }, [reset]);

  const handleBackdropPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) {
        return;
      }

      event.preventDefault();
      closeMenu();
    },
    [closeMenu]
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        setOpen(true);
        return;
      }

      closeMenu();
    },
    [closeMenu]
  );

  useFocusedEditorKeyDown((event) => {
    if (
      event.defaultPrevented ||
      event.shiftKey ||
      event.altKey ||
      !(event.metaKey || event.ctrlKey) ||
      event.key.toLowerCase() !== "k" ||
      (shouldIgnoreGlobalShortcutTarget(event.target) &&
        !(
          event.target instanceof Element &&
          event.target.closest("[data-slot='command-dialog-popup']")
        ))
    ) {
      return;
    }

    event.preventDefault();
    if (open) {
      closeMenu();
    } else {
      setOpen(true);
    }
  });

  const openAssets = useCallback(() => {
    reset();
    setView("assets");
  }, [reset]);

  useWorkspaceCommand((action) => {
    if (action !== "assets" && action !== "commands") return;
    if (action === "assets") openAssets();
    setOpen(true);
  });
  const commandGroups = useMemo(
    () =>
      open ? getCommandGroups(editor, { closeMenu, openAssets }, panels) : [],
    [closeMenu, editor, open, openAssets, panels]
  );

  const filterItem = useCallback(
    (itemValue: unknown, query: string): boolean => {
      if (typeof itemValue !== "object" || itemValue === null) {
        return false;
      }

      const item = itemValue as CommandItemModel;

      return (
        contains(item.label, query) ||
        contains(item.value, query) ||
        item.keywords.some((keyword) => contains(keyword, query))
      );
    },
    [contains]
  );

  const hasResults = useMemo(() => {
    return (
      !searchQuery.trim() ||
      commandGroups.some((group) =>
        group.items.some((item) => filterItem(item, searchQuery))
      )
    );
  }, [commandGroups, filterItem, searchQuery]);

  const addAsset = useCallback(
    async (asset: Asset, importedAsset: ImportedAsset) => {
      const center = editor.viewport.getCenter();
      if (!center) {
        return;
      }
      const targetCenter = {
        x: round(center.x, 2),
        y: round(center.y, 2),
      };

      if (importedAsset.svg) {
        await editor.putExternalContent({
          name: asset.title || undefined,
          point: targetCenter,
          text: importedAsset.svg,
          type: "svg-text",
        });
        return;
      }

      if (!(importedAsset.dataUrl && importedAsset.mimeType)) {
        return;
      }

      const imageNode = await createImageNodeFromDataUrl({
        mimeType: importedAsset.mimeType,
        name: asset.title || "Image",
        src: importedAsset.dataUrl,
        targetCenter,
      });
      const shouldFocusImportedImage = editor.nodes.all.every(
        (node: { type: string }) => node.type === "empty"
      );

      editor.nodes.insert([imageNode], { at: targetCenter });

      if (shouldFocusImportedImage) {
        editor.viewport.scheduleFocus([imageNode.id]);
      }
    },
    [editor]
  );

  return (
    <CommandDialog onOpenChange={handleOpenChange} open={open}>
      <CommandDialogPopup onBackdropPointerDown={handleBackdropPointerDown}>
        {view === "commands" ? (
          <Command filter={filterItem} items={commandGroups}>
            <CommandInput
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Type a command or search..."
              value={searchQuery}
            />
            <CommandPanel>
              <CommandEmpty>
                {searchQuery.trim() ? "No results found." : null}
              </CommandEmpty>
              <CommandList>
                {(group: CommandGroupModel) => (
                  <Fragment key={group.value}>
                    <CommandGroup items={group.items}>
                      <CommandGroupLabel>{group.value}</CommandGroupLabel>
                      <CommandCollection>
                        {(item: CommandItemModel) => {
                          const Icon = item.icon;

                          return (
                            <CommandItem
                              key={item.value}
                              onClick={item.onSelect}
                              value={item}
                            >
                              {Icon ? (
                                <Icon className="text-muted-foreground" />
                              ) : null}
                              <span className="flex-1">{item.label}</span>
                              {item.shortcut ? (
                                <CommandShortcut>
                                  {item.shortcut}
                                </CommandShortcut>
                              ) : null}
                            </CommandItem>
                          );
                        }}
                      </CommandCollection>
                    </CommandGroup>
                    <CommandSeparator />
                  </Fragment>
                )}
              </CommandList>
            </CommandPanel>
            <CommandFooter>
              {hasResults ? (
                <>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <KbdGroup>
                        <Kbd>
                          <ArrowUpIcon />
                        </Kbd>
                        <Kbd>
                          <ArrowDownIcon />
                        </Kbd>
                      </KbdGroup>
                      <span>Navigate</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Kbd>
                        <ReturnIcon />
                      </Kbd>
                      <span>Open</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Kbd>Esc</Kbd>
                    <span>Close</span>
                  </div>
                </>
              ) : (
                <div className="ms-auto flex items-center gap-2">
                  <Kbd>Esc</Kbd>
                  <span>Close</span>
                </div>
              )}
            </CommandFooter>
          </Command>
        ) : (
          <div className="bg-background relative z-10 flex h-[min(720px,calc(100vh-64px))] min-h-0 flex-col overflow-hidden rounded-[inherit]">
            <div className="border-border flex shrink-0 items-center gap-2 border-b p-(--menu-pad)">
              <Button onClick={reset} size="chrome" variant="ghost">
                <ArrowLeftIcon />
                Back
              </Button>
              <div className="text-muted-foreground min-w-0 flex-1 truncate text-(length:--chrome-text)">
                Assets
              </div>
            </div>
            <AssetSearchPanel onAddAsset={addAsset} onAdded={closeMenu} />
          </div>
        )}
      </CommandDialogPopup>
    </CommandDialog>
  );
};
