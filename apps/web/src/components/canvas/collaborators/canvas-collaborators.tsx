import { memo, type ReactNode } from "react";
import shallow from "zustand/shallow";
import { incrementPerfCounter, PERF_COUNTERS } from "@/performance/telemetry";
import { useCollaborators } from "../../../editor-react/use-collaborators";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";
import { CanvasArtboards } from "../canvas-artboards";
import { CollaboratorCursor } from "./collaborator-cursor";
import { CollaboratorSelection } from "./collaborator-selection";
import { CollaboratorWorking } from "./collaborator-working";

const Artboards = memo(CanvasArtboards, (before, after) =>
  shallow(before.workingIds, after.workingIds)
);

export const CanvasCollaborators = ({ children }: { children: ReactNode }) => {
  const collaborators = useCollaborators();
  const agents = new Map<string, string[]>();
  for (const presence of collaborators) {
    if (presence.kind !== "agent") continue;
    for (const id of presence.workingNodeIds) {
      agents.set(id, [...(agents.get(id) ?? []), presence.userName]);
    }
  }
  return (
    <>
      <Artboards workingIds={[...agents.keys()]} />
      {children}
      {collaborators.length > 0 ? (
        <ActiveCanvasCollaborators
          agents={agents}
          collaborators={collaborators}
        />
      ) : null}
    </>
  );
};

const ActiveCanvasCollaborators = ({
  agents,
  collaborators,
}: {
  agents: Map<string, string[]>;
  collaborators: ReturnType<typeof useCollaborators>;
}) => {
  incrementPerfCounter(PERF_COUNTERS.renderCollaboratorsOverlay);
  const zoom = useEditorViewportValue((editor) => editor.viewport.zoom);

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {Array.from(agents, ([nodeId, names]) => (
        <CollaboratorWorking
          key={nodeId}
          names={names}
          nodeId={nodeId}
          zoom={zoom}
        />
      ))}
      {collaborators.map((presence) => (
        <div data-collaborator={presence.userId} key={presence.userId}>
          {presence.selectedNodeIds.map((nodeId) => (
            <CollaboratorSelection
              color={presence.color}
              key={nodeId}
              nodeId={nodeId}
              zoom={zoom}
            />
          ))}
          <CollaboratorCursor presence={presence} zoom={zoom} />
        </div>
      ))}
    </div>
  );
};
