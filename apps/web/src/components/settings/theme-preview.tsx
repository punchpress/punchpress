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
import { useTabPreview } from "@/editor-react/use-tab-preview";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/workspace/use-workspace";

export const ThemePreview = ({ color }: { color: string }) => {
  const { activeEditor, isHome } = useWorkspace();
  const { ref, preview } = useTabPreview(activeEditor);
  const artwork = isHome ? null : preview;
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
          <img src={artwork?.src ?? sample} draggable={false} alt="" />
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
    </div>
  );
};
