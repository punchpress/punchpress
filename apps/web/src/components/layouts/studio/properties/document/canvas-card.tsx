import { MagnetIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Toggle } from "@/components/ui/toggle";
import { useEditor } from "../../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../../editor-react/use-editor-value";
import { StudioCard } from "../studio-card";

// Canvas behavior that applies to the whole document.
export const CanvasCard = () => {
  const editor = useEditor();
  const snappingEnabled = useEditorValue(selectSnappingEnabled);

  return (
    <StudioCard icon={MagnetIcon} title="Canvas">
      <div className="text-(length:--chrome-text) flex items-center justify-between gap-2">
        <span>Snap to objects</span>
        <Toggle
          aria-label="Snap to objects"
          onPressedChange={(pressed) => editor.setSnapping(pressed)}
          pressed={snappingEnabled}
          variant="accent"
        >
          {snappingEnabled ? "On" : "Off"}
        </Toggle>
      </div>
    </StudioCard>
  );
};

const selectSnappingEnabled = (_editor, state) => state.snappingEnabled;
