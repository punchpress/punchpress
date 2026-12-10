import { ArtboardFields } from "./artboard-fields";
import { ImageFields } from "./image-fields";
import { ShapeFields } from "./shape-fields";
import { TextFields } from "./text-fields";

// The inspected node's own section, by node type.
export const NodeFields = ({
  nodeId,
  nodeType,
}: {
  nodeId: string;
  nodeType: string | null;
}) => {
  if (nodeType === "text") {
    return <TextFields nodeId={nodeId} />;
  }

  if (nodeType === "artboard") {
    return <ArtboardFields nodeId={nodeId} />;
  }

  if (nodeType === "shape") {
    return <ShapeFields nodeId={nodeId} />;
  }

  return nodeType === "image" ? <ImageFields nodeId={nodeId} /> : null;
};
