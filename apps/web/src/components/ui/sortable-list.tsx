import type { UniqueIdentifier } from "@dnd-kit/core";
import {
  closestCenter,
  type CollisionDetection,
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
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePortalContainer } from "@/embed/container-context";

const rowUnderPointer: CollisionDetection = (args) => {
  const pointer = args.pointerCoordinates;
  if (!pointer) return [];
  return pointerWithin(args).map(({ id, data }) => ({
    id,
    data: { ...data, pointerY: pointer.y },
  }));
};

type SortableListProps<T extends UniqueIdentifier = string> = {
  activationDistance?: number;
  children: ReactNode;
  disabled?: boolean;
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
  disabled = false,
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
    collisions,
    activatorEvent,
    delta,
  }: DragMoveEvent) => {
    if (!over || active.id === over.id) return null;
    const start =
      activatorEvent instanceof PointerEvent
        ? activatorEvent.clientY
        : over.rect.top;
    const pointerY = collisions?.find((hit) => hit.id === over.id)?.data
      ?.pointerY;
    const y = typeof pointerY === "number" ? pointerY : start + delta.y;
    return {
      activeId: active.id as T,
      overId: over.id as T,
      fraction: (y - over.rect.top) / over.rect.height,
    };
  };
  const host = usePortalContainer();
  const overlay = (
    <DragOverlay
      dropAnimation={onDropPreview ? null : undefined}
      style={onDropPreview ? { pointerEvents: "none" } : undefined}
    >
      {activeId && renderDragOverlay ? renderDragOverlay(activeId) : null}
    </DragOverlay>
  );
  return (
    <DndContext
      autoScroll={
        onDropPreview
          ? { threshold: { x: 0.05, y: 0.05 }, acceleration: 6 }
          : undefined
      }
      collisionDetection={onDropPreview ? rowUnderPointer : closestCenter}
      onDragMove={(event) => onDropPreview?.(destination(event))}
      onDragOver={(event) => onDropPreview?.(destination(event))}
      onDragCancel={() => {
        setActiveId(null);
        onReorderEnd?.(activeId ?? undefined);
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
        disabled={disabled}
        items={items}
        strategy={onDropPreview ? () => null : verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
      {onDropPreview && host ? createPortal(overlay, host) : overlay}
    </DndContext>
  );
};

type SortableItemRenderProps = {
  dragHandleProps: SyntheticListenerMap | Record<string, never>;
  isDragging: boolean;
  itemStyle: CSSProperties;
  setItemRef: (node: HTMLElement | null) => void;
};

const EMPTY_DRAG_HANDLE_PROPS: Record<string, never> = {};
const EMPTY_ITEM_STYLE: CSSProperties = {};

const neverAnimate = () => false;
export const SortableItem = ({
  stationary = false,
  children,
  disabled = false,
  id,
}: {
  stationary?: boolean;
  children: (props: SortableItemRenderProps) => ReactNode;
  disabled?: boolean;
  id: UniqueIdentifier;
}) => {
  const { listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      disabled,
      id,
      animateLayoutChanges: stationary ? neverAnimate : undefined,
    });

  const translate = disabled || stationary ? undefined : CSS.Translate.toString(transform);
  const motion = disabled || stationary ? undefined : transition;
  return useMemo(
    () =>
      children({
        dragHandleProps: disabled ? EMPTY_DRAG_HANDLE_PROPS : {
          ...listeners,
        },
        isDragging: !disabled && isDragging,
        itemStyle: disabled || stationary ? EMPTY_ITEM_STYLE : {
          transform: translate,
          transition: motion,
          zIndex: isDragging ? 20 : undefined,
        },
        setItemRef: setNodeRef,
      }),
    [children, disabled, stationary, listeners, isDragging, translate, motion, setNodeRef]
  );
};
