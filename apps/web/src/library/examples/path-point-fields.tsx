import { PathPointFields } from "@/components/panels/properties/path-point-fields";
import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const nodeId = useEditor().selectedNodeIds[0];
  return (
    <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
      <SectionLookProvider look="card">
        <PathPointFields nodeId={nodeId} />
      </SectionLookProvider>
    </div>
  );
};
