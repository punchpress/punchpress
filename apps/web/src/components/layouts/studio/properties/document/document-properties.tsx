import { ArtboardsCard } from "./artboards-card";
import { CanvasCard } from "./canvas-card";
import { FontsCard } from "./fonts-card";

// What the right column shows with nothing selected: the document's own
// properties, the way Figma and Framer fill the inspector with page settings.
export const DocumentProperties = () => {
  return (
    <div
      className="studio-inspector flex max-h-full min-h-0 flex-col overflow-y-auto"
      data-document-properties=""
    >
      <ArtboardsCard />
      <CanvasCard />
      <FontsCard />
    </div>
  );
};
