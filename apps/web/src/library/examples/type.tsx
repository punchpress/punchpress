import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { TextFields } from "@/components/panels/properties/text-fields";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const nodeId = useEditor().selectedNodeIds[0];
  return (
    <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
      <SectionLookProvider look="card">
        <TextFields nodeId={nodeId} />
      </SectionLookProvider>
    </div>
  );
};
