import { useAgentPresence } from "../../editor-react/use-agent-presence";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";

const OUTLINE_SCREEN_PX = 2;
const LABEL_GAP_PX = 28;

// Paper/Cape "agent working" shimmer: a pulsing outline on each frame or
// node an agent has claimed, with the agent's name over its top-right.
export const CanvasAgentPresence = () => {
  const presence = useAgentPresence();
  const zoom = useEditorViewportValue((editor) => editor.zoom);
  const targets = presence.flatMap((agent) =>
    agent.nodeIds.map((nodeId) => ({
      agentId: agent.id,
      name: agent.name,
      nodeId,
    }))
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {targets.map((target) => (
        <AgentWorkingOutline
          key={`${target.agentId}:${target.nodeId}`}
          name={target.name}
          nodeId={target.nodeId}
          zoom={zoom}
        />
      ))}
    </div>
  );
};

const selectBounds = (nodeId) => (editor) => {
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

const AgentWorkingOutline = ({ name, nodeId, zoom }) => {
  const bounds = useEditorValue(selectBounds(nodeId));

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
          boxShadow: `0 0 0 ${outline}px var(--canvas-agent-working), 0 0 ${12 / zoom}px ${4 / zoom}px color-mix(in srgb, var(--canvas-agent-working) 45%, transparent)`,
          height: `${bounds.maxY - bounds.minY}px`,
          left: `${bounds.minX}px`,
          top: `${bounds.minY}px`,
          width: `${bounds.maxX - bounds.minX}px`,
        }}
      />
      <div
        className="absolute flex h-6 items-center gap-1.5 whitespace-nowrap rounded-[3px] bg-[var(--canvas-agent-working)] px-1.5 font-medium text-[12px] text-white leading-none"
        style={{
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
