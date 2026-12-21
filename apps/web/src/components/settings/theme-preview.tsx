import { useState } from "react";
import sample from "@/assets/settings-print.svg";
import {
  HandIcon,
  PointerIcon,
  PenIcon,
  TextIcon,
  RectangleIcon,
  ArtboardIcon,
  BrushIcon,
} from "@/components/canvas/tool-glyphs";
import { NavigatorCanvas } from "@/components/layouts/studio/navigator-canvas";
import { useTabPreview } from "@/editor-react/use-tab-preview";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/workspace/use-workspace";

export const ThemePreview = ({ color }: { color: string }) => {
  const { activeEditor, isHome } = useWorkspace();
  const { ref, preview } = useTabPreview(activeEditor);
  const artwork = isHome ? null : preview;
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  return (
    <div
      className={cn("settings-preview", "pp-selection-" + color)}
      aria-hidden="true"
    >
      <span
        ref={isHome ? undefined : ref}
        className="settings-paper"
        data-light-ink={artwork?.dark}
      >
        <span className="settings-selection">
          <img
            key={artwork?.src ?? sample}
            src={artwork?.src ?? sample}
            draggable={false}
            alt=""
            onLoad={(event) => setImage(event.currentTarget)}
          />
          {[
            "top-0 left-0",
            "top-0 left-full",
            "top-full left-0",
            "top-full left-full",
          ].map((pos) => (
            <span
              key={pos}
              className={cn(
                "absolute size-1.5 -translate-1/2 rounded-full border border-current bg-white",
                pos
              )}
            />
          ))}
          <PointerIcon
            className="absolute -right-3 -bottom-4 size-5 stroke-white text-black drop-shadow-sm"
            strokeWidth={1.4}
          />
        </span>
      </span>
      <span className="settings-preview-tools">
        <span className="grid size-5 place-items-center rounded-full bg-(--pp-canvas-selected) text-white">
          <PointerIcon className="size-3.5" />
        </span>
        <HandIcon className="size-3.5" />
        <span className="h-3 w-px bg-(--pane-border)" />
        <BrushIcon className="size-3.5" />
        <PenIcon className="size-3.5" />
        <TextIcon className="size-3.5" />
        <RectangleIcon className="size-3.5" />
        <ArtboardIcon className="size-3.5" />
      </span>
      <span className="settings-navigator">
        <NavigatorCanvas
          width={96}
          height={60}
          paint={(canvas) => {
            const ctx = canvas.getContext("2d");
            if (!image || !ctx) return;
            const scale =
              Math.min(
                canvas.width / image.naturalWidth,
                canvas.height / image.naturalHeight
              ) * 0.84;
            const width = image.naturalWidth * scale;
            const height = image.naturalHeight * scale;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(
              image,
              (canvas.width - width) / 2,
              (canvas.height - height) / 2,
              width,
              height
            );
          }}
        />
      </span>
    </div>
  );
};
