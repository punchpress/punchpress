import type { UniqueIdentifier } from "@dnd-kit/core";
import {
  closestCenter,
  pointerWithin,
  type DragMoveEvent,
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";

type SortableListProps<T extends UniqueIdentifier = string> = {
  activationDistance?: number;
  children: ReactNode;
  items: T[];
  onMove?: (move: { activeId: T; overId: T; fraction: number }) => void;
  onDropPreview?: (
    move: { activeId: T; overId: T; fraction: number } | null
  ) => void;
  onReorder?: (items: T[]) => void;
  onReorderEnd?: (activeId?: T) => void;
  onReorderStart?: (activeId: T) => void;
  renderDragOverlay?: (activeId: T) => ReactNode;
};

export const SortableList = <T extends UniqueIdentifier = string>({
  activationDistance = 5,
  children,
  items,
  onMove,
  onDropPreview,
  onReorder,
  onReorderEnd,
  onReorderStart,
  renderDragOverlay,
}: SortableListProps<T>) => {
  const [activeId, setActiveId] = useState<T | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: activationDistance,
      },
    })
  );

  const destination = ({
    active,
    over,
    activatorEvent,
    delta,
  }: DragMoveEvent) => {
    if (!over || active.id === over.id) return null;
    const start =
      activatorEvent instanceof PointerEvent
        ? activatorEvent.clientY
        : over.rect.top;
    return {
      activeId: active.id as T,
      overId: over.id as T,
      fraction: (start + delta.y - over.rect.top) / over.rect.height,
    };
  };
  return (
    <DndContext
      collisionDetection={onDropPreview ? pointerWithin : closestCenter}
      onDragMove={(event) => onDropPreview?.(destination(event))}
      onDragOver={(event) => onDropPreview?.(destination(event))}
      onDragCancel={() => {
        setActiveId(null);
        onReorderEnd?.();
      }}
      onDragEnd={(event) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
          if (onMove) {
            const move = destination(event);
            if (move) onMove(move);
          } else {
            const oldIndex = items.indexOf(active.id as T);
            const newIndex = items.indexOf(over.id as T);

            if (!(oldIndex < 0 || newIndex < 0)) {
              onReorder?.(arrayMove(items, oldIndex, newIndex));
            }
          }
        }

        setActiveId(null);
        onReorderEnd?.(active.id as T);
      }}
      onDragStart={({ active }) => {
        setActiveId(active.id as T);
        onReorderStart?.(active.id as T);
      }}
      sensors={sensors}
    >
      <SortableContext
        items={items}
        strategy={onDropPreview ? () => null : verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
      <DragOverlay>
        {activeId && renderDragOverlay ? renderDragOverlay(activeId) : null}
      </DragOverlay>
    </DndContext>
  );
};

type SortableItemRenderProps = {
  dragHandleProps: SyntheticListenerMap | Record<string, never>;
  isDragging: boolean;
  itemStyle: CSSProperties;
  setItemRef: (node: HTMLElement | null) => void;
};

export const SortableItem = ({
  children,
  id,
}: {
  children: (props: SortableItemRenderProps) => ReactNode;
  id: UniqueIdentifier;
}) => {
  const { listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  return children({
    dragHandleProps: {
      ...listeners,
    },
    isDragging,
    itemStyle: {
      transform: CSS.Translate.toString(transform),
      transition,
      zIndex: isDragging ? 20 : undefined,
    },
    setItemRef: setNodeRef,
  });
};
