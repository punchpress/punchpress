import { type CSSProperties, type Ref, useState } from "react";
import { GripIcon as GripVertical } from "@/components/icons/editing";
import { SortableItem, SortableList } from "@/components/ui/sortable-list";

interface SortableRenderProps {
  dragHandleProps: Record<string, unknown>;
  itemStyle: CSSProperties;
  setItemRef: Ref<HTMLDivElement>;
}

export const Example = () => {
  const [items, setItems] = useState([
    "Lettering",
    "Highlights",
    "Peach",
    "Cut line",
  ]);
  return (
    <div className="grid w-60 gap-1">
      <SortableList items={items} onReorder={setItems}>
        {items.map((id: string) => (
          <SortableItem id={id} key={id}>
            {({ dragHandleProps, setItemRef, itemStyle }: SortableRenderProps) => (
              <div
                className="flex items-center gap-2 rounded-md border bg-card px-2 py-1"
                ref={setItemRef}
                style={itemStyle}
              >
                <button
                  aria-label={`Move ${id}`}
                  className="cursor-grab touch-none p-1 text-muted-foreground"
                  type="button"
                  {...dragHandleProps}
                >
                  <GripVertical size={14} />
                </button>
                {id}
              </div>
            )}
          </SortableItem>
        ))}
      </SortableList>
    </div>
  );
};
