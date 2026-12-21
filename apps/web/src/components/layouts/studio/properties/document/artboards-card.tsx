import type { ArtboardNodeDocument } from "@punchpress/punch-schema";
import { ArtboardIcon } from "@/components/canvas/tool-glyphs";
import { PlusIcon } from "@/components/icons/editing";
import { ChevronDownIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { addArtboardToCurrentView } from "../../../../canvas/canvas-tools";

export const ArtboardsCard = () => {
  const editor = useEditor();
  const artboards = useEditorValue((_, state) =>
    state.nodes.filter((node: { type: string }) => node.type === "artboard")
  ) as ArtboardNodeDocument[];
  const add = () => addArtboardToCurrentView(editor);

  return (
    <div className="flex items-center gap-1 px-(--panel-px) pb-2">
      {artboards.length ? (
        <Menu modal={false}>
          <Button
            className="flex-1"
            render={<MenuTrigger />}
            size="toolbar"
            variant="outline"
          >
            <ArtboardIcon />
            Artboards
            <span className="text-muted-foreground ms-auto tabular-nums">
              {artboards.length}
            </span>
            <ChevronDownIcon />
          </Button>
          <MenuPopup align="end" className="w-72 max-w-[90vw]">
            {artboards.map((artboard) => (
              <MenuItem
                key={artboard.id}
                onClick={() => {
                  editor.selection.select(artboard.id);
                  editor.viewport.navigate("frame", [artboard.id]);
                }}
              >
                <span className="truncate" title={artboard.name}>
                  {artboard.name}
                </span>
                <span className="text-muted-foreground ms-auto shrink-0 ps-3 tabular-nums">
                  {Math.round(artboard.width)} × {Math.round(artboard.height)}
                </span>
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      ) : null}
      <Button
        aria-label="Add artboard"
        className={artboards.length ? "" : "flex-1"}
        onClick={add}
        size={artboards.length ? "icon-toolbar" : "toolbar"}
        title="Add artboard"
        variant="outline"
      >
        <PlusIcon />
        {artboards.length ? null : "Add artboard"}
      </Button>
    </div>
  );
};
