import type { ReactNode } from "react";

// A properties section hosted in a popover. The sections carry their own
// headers (and add buttons), so the body only pads and scrolls them.
export const StudioPopoverBody = ({ children }: { children: ReactNode }) => {
  return (
    <div
      className="max-h-[min(70vh,560px)] w-64 overflow-y-auto px-(--panel-px) pt-(--panel-pt) pb-(--panel-pb)"
      data-properties-panel=""
    >
      {children}
    </div>
  );
};
