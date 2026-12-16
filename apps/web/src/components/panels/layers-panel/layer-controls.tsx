import { BLEND_MODES, type BlendMode } from "@punchpress/punch-schema";
import { ChevronsIcon } from "@/components/icons/navigation";
import { selectTriggerVariants } from "@/components/ui/select-styles";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { LayerPercentage } from "./layer-percentage";

export const LayerControls = () => {
  const editor = useEditor();
  const node = useEditorValue((e) =>
    e.nodes.activeLayerId && e.nodes.isLocked(e.nodes.activeLayerId)
      ? null
      : e.nodes.activeLayer
  );
  const isVectorChild = useEditorValue((e) =>
    node ? e.nodes.get(node.parentId)?.type === "vector" : false
  );
  const target =
    !isVectorChild && node && node.type !== "empty" && node.type !== "artboard"
      ? node
      : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(78px,34%)] items-center gap-1.5 px-2.5 pt-1 pb-2">
      <div className="relative flex min-w-0">
        <select
          aria-label="Blend mode"
          title="Blend mode (Shift + or −)"
          className={selectTriggerVariants({
            size: "field",
            className:
              "h-7 appearance-none truncate ps-2 pe-6 text-(length:--chrome-text)",
          })}
          disabled={!target}
          value={target?.blendMode ?? "normal"}
          onChange={(event) => {
            editor.nodes.setBlend(event.currentTarget.value as BlendMode);
            event.currentTarget.blur();
          }}
        >
          {BLEND_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {mode
                .split("-")
                .map((word) => word[0].toUpperCase() + word.slice(1))
                .join(" ")}
            </option>
          ))}
        </select>
        <ChevronsIcon className="text-muted-foreground pointer-events-none absolute end-1.5 top-1/2 size-3.5 -translate-y-1/2" />
      </div>
      <LayerPercentage
        label="Opacity"
        compact
        ariaLabel="Layers panel opacity"
        disabled={!target}
        value={target?.opacity ?? 1}
        onChange={(value) => {
          if (!target) return;
          const ids = editor.selection.ids;
          editor.selection.setProperty(
            "opacity",
            value,
            ids.length ? ids : [target.id]
          );
        }}
      />
    </div>
  );
};
