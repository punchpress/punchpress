import { useState } from "react";
import { DesignerPane } from "../../designer/designer";
import { LayersList } from "../../panels/layers-panel/layers-list";

// Layers as the bottom panel of the right column, Photoshop- and
// Affinity-style: a fixed height so it never jumps as the list or the
// selection changes, collapsing to its header like an inspector section.
export const StudioLayers = () => {
  const [isOpen, setOpen] = useState(true);

  return (
    <DesignerPane
      className={
        isOpen
          ? "h-(--layers-height) shrink-0 [--layers-list-max-height:calc(var(--layers-height)-44px)]"
          : "shrink-0"
      }
      data-layers-panel=""
    >
      <LayersList onOpenChange={setOpen} open={isOpen} />
    </DesignerPane>
  );
};
