import { MagnetIcon } from "@/components/canvas/tool-glyphs";
import { CheckIcon, SettingsIcon } from "@/components/icons/editing";
import { Toggle } from "@/components/ui/toggle";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";

export const CanvasCard = () => {
  const editor = useEditor();
  const snappingEnabled = useEditorValue((_, state) => state.snappingEnabled);
  return (
    <div className="px-(--panel-px) pb-1 text-(length:--chrome-text)">
      <h2 className="flex h-(--panel-heading-height) items-center gap-1.5 font-semibold">
        <SettingsIcon size={14} />
        Canvas
      </h2>
      <Toggle
        className="w-full justify-start gap-1.5 px-2"
        onPressedChange={(next) => editor.selection.setSnapping(next)}
        pressed={snappingEnabled}
        size="field"
      >
        <MagnetIcon />
        Snap to objects
        {snappingEnabled ? (
          <span className="ms-auto">
            <CheckIcon />
          </span>
        ) : null}
      </Toggle>
    </div>
  );
};
