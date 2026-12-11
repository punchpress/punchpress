import { useState } from "react";
import { DesignerPane } from "../../designer/designer";
import { LayersList } from "../../panels/layers-panel/layers-list";

export const StudioLayers = () => {
  const [isOpen, setOpen] = useState(true);

  return (
    <DesignerPane className="max-h-full" data-layers-panel="">
      <LayersList onOpenChange={setOpen} open={isOpen} />
    </DesignerPane>
  );
};
