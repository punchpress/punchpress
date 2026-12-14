import { shouldIgnoreGlobalShortcutTarget } from "@punchpress/engine";
import { useRef, useState, useMemo } from "react";
import newFile from "@/assets/new-file.webp";
import open from "@/assets/open.webp";
import scratchpad from "@/assets/scratchpad.webp";
import { CloseIcon, SettingsIcon } from "@/components/icons/editing";
import { SearchIcon } from "@/components/icons/navigation";
import { StudioTitleBar } from "@/components/layouts/studio/studio-title-bar";
import type { useDocumentCommands } from "@/components/panels/document-commands/use-document-commands";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuCheckboxItem,
} from "@/components/ui/menu";
import { useFocusedEditorKeyDown } from "@/embed/use-focused-editor-key-down";
import { useWorkspace } from "../use-workspace";
import { LightTable } from "./light-table";
import "./workspace-home.css";

const sizes = { Small: 175, Medium: 224, Large: 295 };

export const WorkspaceHome = ({
  commands,
}: {
  commands: ReturnType<typeof useDocumentCommands>;
}) => {
  const workspace = useWorkspace();
  const [query, setQuery] = useState("");
  const [size, setSize] = useState<keyof typeof sizes>("Medium");
  const [tidy, setTidy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const files = useMemo(
    () =>
      commands.recentDocuments.filter((entry) =>
        entry.fileName.toLowerCase().includes(query.trim().toLowerCase())
      ),
    [commands.recentDocuments, query]
  );
  const pad = workspace.tabs[0];
  useFocusedEditorKeyDown((event) => {
    if (
      event.key === "/" &&
      !event.metaKey &&
      !event.ctrlKey &&
      (!shouldIgnoreGlobalShortcutTarget(event.target) ||
        (event.target instanceof HTMLInputElement &&
          event.target.type === "range")) &&
      !event.defaultPrevented &&
      !commands.newFileDialogProps.open
    ) {
      event.preventDefault();
      input.current?.focus();
    }
  });
  const controls = (
    <>
      <div className="no-drag home-search">
        <SearchIcon className="size-4" />
        <input
          aria-label="Search designs"
          placeholder="Search designs"
          ref={input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setQuery("");
              event.currentTarget.blur();
            }
            if (event.key === "Enter" && files[0])
              void commands.openRecentDocumentSafely(files[0]);
          }}
        />
        {query ? (
          <Button
            aria-label="Clear search"
            variant="ghost"
            size="icon-field"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
          >
            <CloseIcon />
          </Button>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      <div className="no-drag flex flex-1 items-center justify-end gap-2">
        <span className="text-muted-foreground text-xs">Recents</span>
        <Menu>
          <Button
            aria-label="View options"
            render={<MenuTrigger />}
            variant="ghost"
            size="icon-toolbar"
          >
            <SettingsIcon />
          </Button>
          <MenuPopup align="end">
            <MenuGroup>
              <MenuGroupLabel>Preview size</MenuGroupLabel>
              <MenuRadioGroup value={size} onValueChange={setSize}>
                {Object.keys(sizes).map((name) => (
                  <MenuRadioItem key={name} value={name}>
                    {name}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuGroup>
            <MenuSeparator />
            <MenuCheckboxItem checked={tidy} onCheckedChange={setTidy}>
              Tidy up
            </MenuCheckboxItem>
          </MenuPopup>
        </Menu>
      </div>
    </>
  );
  return (
    <div className="home-screen absolute inset-0">
      <StudioTitleBar documentCommands={commands} homeControls={controls} />
      <section className="home-canvas" aria-label="Recent designs">
        {files.length ? (
          <LightTable
            entries={files}
            width={sizes[size]}
            tidy={tidy}
            key={[query, size, tidy].join(":")}
            onOpen={commands.openRecentDocumentSafely}
          />
        ) : (
          <div
            className="flex h-full flex-col items-center justify-center gap-2"
            role="status"
          >
            {!query && <img alt="" width="82" height="82" src={newFile} />}
            <strong className="text-sm">
              {query ? "No matching designs" : "No recent files"}
            </strong>
            {query ? (
              <Button
                size="toolbar"
                variant="outline"
                onClick={() => setQuery("")}
              >
                Clear search
              </Button>
            ) : (
              <span className="text-muted-foreground text-xs">
                Files you open or save will appear here.
              </span>
            )}
          </div>
        )}
        <div className="home-actions">
          <Button
            size="toolbar"
            variant="ghost"
            onClick={() => commands.runDocumentCommandSafely("new")}
          >
            <img alt="" src={newFile} />
            New File
          </Button>
          <Button
            size="toolbar"
            variant="ghost"
            onClick={() => commands.runDocumentCommandSafely("open")}
          >
            <img alt="" src={open} />
            Open
          </Button>
          {pad && (
            <Button
              size="toolbar"
              variant="ghost"
              onClick={() => workspace.focusTab(pad.id)}
            >
              <img alt="" src={scratchpad} />
              {pad.title}
            </Button>
          )}
        </div>
      </section>
    </div>
  );
};
