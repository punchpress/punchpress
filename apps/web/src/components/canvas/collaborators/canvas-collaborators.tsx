import { incrementPerfCounter, PERF_COUNTERS } from "@punchpress/engine";
import { useCollaborators } from "../../../editor-react/use-collaborators";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";
import { CollaboratorCursor } from "./collaborator-cursor";
import { CollaboratorSelection } from "./collaborator-selection";
import { CollaboratorWorking } from "./collaborator-working";

export const CanvasCollaborators = () => {
  const collaborators = useCollaborators();

  if (collaborators.length === 0) {
    return null;
  }

  return <ActiveCanvasCollaborators collaborators={collaborators} />;
};

const ActiveCanvasCollaborators = ({
  collaborators,
}: {
  collaborators: ReturnType<typeof useCollaborators>;
}) => {
  incrementPerfCounter(PERF_COUNTERS.renderCollaboratorsOverlay);
  const zoom = useEditorViewportValue((editor) => editor.zoom);

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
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
          {presence.kind === "agent"
            ? presence.workingNodeIds.map((nodeId) => (
                <CollaboratorWorking
                  color={presence.color}
                  key={nodeId}
                  name={presence.userName}
                  nodeId={nodeId}
                  zoom={zoom}
                />
              ))
            : null}
          <CollaboratorCursor presence={presence} zoom={zoom} />
        </div>
      ))}
    </div>
  );
};
