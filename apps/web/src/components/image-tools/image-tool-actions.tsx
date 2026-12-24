import { useState } from "react";
import { SearchIcon } from "@/components/icons/navigation";
import { CurveIcon, CutoutIcon } from "@/components/icons/paths";
import { Button } from "@/components/ui/button";
import { VectorizeDialog } from "@/components/vectorize/vectorize-dialog";
import { useEditorValue } from "@/editor-react/use-editor-value";
import {
  canVectorizeHere,
  isToolAvailable,
} from "@/platform/image-tools/availability";
import { AnalysisDialog } from "./analysis-dialog";
import { CutoutDialog } from "./cutout-dialog";

const tools = [
  {
    Dialog: VectorizeDialog,
    Icon: CurveIcon,
    available: canVectorizeHere,
    name: "Vectorize",
  },
  {
    Dialog: CutoutDialog,
    Icon: CutoutIcon,
    available: () => isToolAvailable("remove-background"),
    name: "Remove background",
  },
  {
    Dialog: AnalysisDialog,
    Icon: SearchIcon,
    available: () => isToolAvailable("analyze") || isToolAvailable("inspect"),
    name: "Analyze",
  },
];

export const ImageToolActions = ({
  nodeId,
  pending,
}: {
  nodeId: string;
  pending: boolean;
}) => {
  const [open, setOpen] = useState<string>();
  const { enabled, ratio } = useEditorValue((editor) => {
    const node = editor.nodes.get(nodeId);
    return {
      enabled: editor.document.images.canReplace(nodeId),
      ratio: node?.type === "image" ? node.width / node.height : 1,
    };
  });
  const available = tools.filter((tool) => tool.available());
  const active = available.find(({ name }) => name === open);

  if (available.length === 0) return null;

  return (
    <>
      <div className="grid gap-1">
        {available.map(({ Icon, name }) => (
          <Button
            disabled={pending || !enabled}
            key={name}
            onClick={() => setOpen(name)}
            size="field"
            variant="secondary"
          >
            <Icon />
            {name}
          </Button>
        ))}
      </div>
      {active && (
        <active.Dialog
          nodeId={nodeId}
          onClose={() => setOpen(undefined)}
          ratio={ratio}
        />
      )}
    </>
  );
};
