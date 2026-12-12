import type { Editor } from "@punchpress/engine";
import { useEditorValue } from "../../../editor-react/use-editor-value";

interface Bounds {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
}

const OUTLINE_SCREEN_PX = 2;
const LABEL_GAP_PX = 28;

// Paper/Cape "agent working" shimmer: a pulsing outline on a frame or node
// the agent holds, with "<name> is working" over its top-right.
export const CollaboratorWorking = ({
  color,
  name,
  nodeId,
  zoom,
}: {
  color: string;
  name: string;
  nodeId: string;
  zoom: number;
}) => {
  const bounds = useEditorValue(selectBounds(nodeId)) as Bounds | null;

  if (!bounds) {
    return null;
  }

  const outline = OUTLINE_SCREEN_PX / zoom;

  return (
    <>
      <div
        className="canvas-agent-working-glow absolute rounded-[2px]"
        data-agent-working={nodeId}
        style={{
          boxShadow: `0 0 0 ${outline}px ${color}, 0 0 ${12 / zoom}px ${4 / zoom}px color-mix(in srgb, ${color} 45%, transparent)`,
          height: `${bounds.maxY - bounds.minY}px`,
          left: `${bounds.minX}px`,
          top: `${bounds.minY}px`,
          width: `${bounds.maxX - bounds.minX}px`,
        }}
      />
      <div
        className="absolute flex h-6 items-center gap-1.5 rounded-[3px] px-1.5 text-[12px] leading-none font-medium whitespace-nowrap text-white"
        style={{
          backgroundColor: color,
          left: `${bounds.maxX}px`,
          top: `${bounds.minY - LABEL_GAP_PX / zoom}px`,
          transform: `scale(${1 / zoom}) translateX(-100%)`,
          transformOrigin: "top left",
        }}
      >
        <span className="canvas-agent-working-glow size-1.5 rounded-full bg-white" />
        {name} is working
      </div>
    </>
  );
};

const selectBounds = (nodeId: string) => (editor: Editor) => {
  const bounds = editor.getNode(nodeId)
    ? editor.getNodeWorldBounds(nodeId)
    : null;
  return bounds
    ? {
        maxX: bounds.maxX,
        maxY: bounds.maxY,
        minX: bounds.minX,
        minY: bounds.minY,
      }
    : null;
};
