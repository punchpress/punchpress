import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { MARQUEE_OPTIONS } from "../../../canvas/canvas-tools";
import { AntiAliasField, FeatherField } from "./selection-edge-fields";
import { ToolVariantField } from "./tool-variant-field";

export const MarqueeFields = () => {
  const editor = useEditor();
  const marqueeShape = useEditorValue(
    (_, state) => state.selectionToolSettings.marqueeShape
  );

  return (
    <>
      <ToolVariantField
        onChange={(key) => {
          editor.tools.setSelectionToolSettings({
            marqueeShape: key as typeof marqueeShape,
          });
        }}
        value={marqueeShape}
        variants={MARQUEE_OPTIONS}
      />
      <FeatherField />
      <AntiAliasField />
    </>
  );
};
