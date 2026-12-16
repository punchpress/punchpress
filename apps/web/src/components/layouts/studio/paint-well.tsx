import { useMemo, useState } from "react";
import { renderLayerThumbnail } from "@/components/panels/layers-panel/layer-thumbnail-render";
import {
  PaintActions,
  PaintColors,
} from "@/components/panels/properties/paint-fields";
import { ActionHint } from "@/components/pixel-selection/action-hint";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useLayerThumbnail } from "@/editor-react/use-layer-thumbnail";
import { feedback } from "@/sound/interface-audio";

export const PaintWell = () => {
  const [open, setOpen] = useState(false);
  const [front, back] = useEditorSurfaceValue((e) => [
    e.pixelSelection.paint.foreground,
    e.pixelSelection.paint.background,
  ]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label="Paint colors"
        title="Paint colors"
        className="hover:bg-accent focus-visible:ring-ring relative flex size-(--toolbar-button) items-center justify-center rounded-(--chrome-radius) outline-none focus-visible:ring-2"
      >
        <span className="relative size-[23px]">
          {[back, front].map((color, i) => (
            <span
              key={i === 0 ? "background" : "foreground"}
              className={
                "layer-transparency ring-card absolute size-4 rounded-full ring-1 " +
                (i === 0 ? "end-0 bottom-0" : "start-0 top-0")
              }
            >
              <span
                className="absolute inset-0 rounded-full border border-black/20"
                style={{ backgroundColor: color }}
              />
            </span>
          ))}
        </span>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={10}
        className="grid w-64 gap-(--field-gap)"
      >
        <div className="mb-1 flex items-center justify-between">
          <PopoverTitle className="text-foreground text-(length:--chrome-text) tracking-normal normal-case">
            Paint colors
          </PopoverTitle>
          <div className="flex items-center gap-0.5">
            <PaintActions onSample={() => setOpen(false)} />
          </div>
        </div>
        <PaintColors scope="dock-" />
        <ArtworkColors />
      </PopoverContent>
    </Popover>
  );
};

const ArtworkColors = () => {
  const editor = useEditor();
  const foreground = useEditorValue((e) => e.pixelSelection.paint.foreground);
  const nodeId = useEditorValue((e) => e.nodes.activeLayerId);
  const canvas = useLayerThumbnail(
    nodeId ?? "",
    "content",
    renderLayerThumbnail
  );
  const colors = useMemo(() => {
    if (!canvas || typeof canvas === "string") return [];
    try {
      const data = canvas
        .getContext("2d")
        ?.getImageData(0, 0, canvas.width, canvas.height);
      return data ? editor.pixelSelection.paint.swatches(data.data) : [];
    } catch {
      return [];
    }
  }, [canvas, editor]);
  if (!colors.length) return null;
  return (
    <>
      <span className="text-muted-foreground mt-1.5 text-(length:--field-text)">
        From this layer
      </span>
      <div className="flex gap-1">
        {colors.map((color) => (
          <ActionHint
            key={color}
            label={color}
            shortcut={
              navigator.platform.includes("Mac")
                ? "⌥ Background"
                : "Alt Background"
            }
          >
            <button
              aria-label={"Use " + color}
              aria-pressed={foreground.toUpperCase() === color}
              type="button"
              className="ring-ring ring-offset-popover aria-pressed:ring-info h-6 max-w-8 flex-1 rounded-(--field-radius) border border-black/10 ring-offset-1 outline-none hover:ring-1 focus-visible:ring-2 aria-pressed:ring-2"
              style={{ backgroundColor: color }}
              onClick={(event) => {
                if (event.altKey)
                  editor.pixelSelection.paint.setBackground(color);
                else editor.tools.setBrushSettings({ color }, "brush");
                feedback("click");
              }}
            />
          </ActionHint>
        ))}
      </div>
    </>
  );
};
