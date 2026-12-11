import { PathCornerFields } from "@/components/panels/properties/path-corner-fields";
import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const nodeId = useEditor().selectedNodeIds[0];
  return (
    <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
      <SectionLookProvider look="card">
        <PathCornerFields nodeId={nodeId} />
      </SectionLookProvider>
    </div>
  );
};
