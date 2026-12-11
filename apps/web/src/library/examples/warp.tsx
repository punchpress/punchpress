import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { TextWarpFields } from "@/components/panels/properties/text-warp-fields";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const nodeId = useEditor().selectedNodeIds[0];
  return (
    <div className="min-h-44">
      <div
        className="studio-inspector w-(--pane-width)"
        data-properties-panel=""
      >
        <SectionLookProvider look="card">
          <TextWarpFields nodeId={nodeId} />
        </SectionLookProvider>
      </div>
    </div>
  );
};
