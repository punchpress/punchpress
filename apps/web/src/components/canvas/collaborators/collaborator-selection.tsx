import type { Editor } from "@punchpress/engine";
import { useEditorValue } from "../../../editor-react/use-editor-value";

const STROKE_SCREEN_PX = 1.5;

// tldraw `CollaboratorShapeIndicatorOverlayUtil`: the node's rotated box,
// outlined in the collaborator's color.
export const CollaboratorSelection = ({
  color,
  nodeId,
  zoom,
}: {
  color: string;
  nodeId: string;
  zoom: number;
}) => {
  const points = useEditorValue(selectCornerPoints(nodeId)) as string | null;

  if (!points) {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      className="absolute top-0 left-0 overflow-visible"
      data-collaborator-selection={nodeId}
      height="1"
      width="1"
    >
      <polygon
        fill="none"
        points={points}
        stroke={color}
        strokeWidth={STROKE_SCREEN_PX / zoom}
      />
    </svg>
  );
};

const selectCornerPoints = (nodeId: string) => (editor: Editor) => {
  if (!editor.getNode(nodeId)) {
    return null;
  }

  const corners = editor.getNodeWorldCorners(nodeId);

  return corners.length > 0
    ? corners
        .map((point: { x: number; y: number }) => `${point.x},${point.y}`)
        .join(" ")
    : null;
};
