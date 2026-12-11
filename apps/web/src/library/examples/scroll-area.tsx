import { LayersIcon as Layers } from "@/components/icons/layers";

import { ScrollArea } from "@/components/ui/scroll-area";

export const Example = () => (
  <ScrollArea
    className="h-44 w-56 rounded-lg border bg-card"
    scrollbarGutter
    scrollFade
  >
    <div className="grid gap-3 p-3">
      {Array.from({ length: 24 }, (_, i) => (
        <div className="flex items-center gap-2" key={`Layer ${i + 1}`}>
          <Layers size={14} />
          Layer {i + 1}
        </div>
      ))}
    </div>
  </ScrollArea>
);
