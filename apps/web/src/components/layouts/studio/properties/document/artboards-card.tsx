import { ArtboardIcon } from "@/components/canvas/tool-glyphs";
import { PlusIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";

import { Button } from "@/components/ui/button";
import { useEditor } from "../../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../../editor-react/use-editor-value";
import { addArtboardToCurrentView } from "../../../../canvas/canvas-tools";
import { StudioCard } from "../studio-card";

// The document's artboards. A row selects its artboard and brings it into view.
export const ArtboardsCard = () => {
  const editor = useEditor();
  const artboards = useEditorValue(selectArtboards);

  return (
    <StudioCard icon={ArtboardIcon} title="Artboards">
      <div className="flex flex-col gap-0.5">
        {artboards.map((artboard) => (
          <button
            className="text-(length:--chrome-text) -mx-1.5 flex h-(--field-height) items-center justify-between gap-2 rounded-(--field-radius) px-1.5 text-start hover:bg-accent"
            key={artboard.id}
            onClick={() => {
              editor.select(artboard.id);
              editor.scheduleViewportFocus([artboard.id]);
            }}
            type="button"
          >
            <span className="truncate">{artboard.name}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {Math.round(artboard.width)} × {Math.round(artboard.height)}
            </span>
          </button>
        ))}
        <Button
          className="mt-1 justify-start"
          onClick={() => addArtboardToCurrentView(editor)}
          size="toolbar"
          variant="outline"
        >
          <Icon icon={PlusIcon} strokeWidth={1.7} />
          Add artboard
        </Button>
      </div>
    </StudioCard>
  );
};

const selectArtboards = (_editor, state) =>
  state.nodes.filter((node) => node.type === "artboard");
