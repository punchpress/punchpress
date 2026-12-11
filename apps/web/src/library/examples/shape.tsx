import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { ShapeFields } from "@/components/panels/properties/shape-fields";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const nodeId = useEditor().selectedNodeIds[0];
  return (
    <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
      <SectionLookProvider look="card">
        <ShapeFields nodeId={nodeId} />
      </SectionLookProvider>
    </div>
  );
};
