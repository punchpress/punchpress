import { ArtboardsCard } from "./artboards-card";
import { CanvasCard } from "./canvas-card";
import { FontsCard } from "./fonts-card";

export const DocumentProperties = () => {
  return (
    <div
      className="studio-inspector flex max-h-full min-h-0 flex-col overflow-y-auto"
      data-document-properties=""
    >
      <CanvasCard />
      <ArtboardsCard />
      <FontsCard />
    </div>
  );
};
