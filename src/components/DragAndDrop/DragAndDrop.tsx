import { useState, useEffect } from "react";
import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import { Box } from "@mui/material";
import type { CollisionDetection, DragEndEvent, UniqueIdentifier } from "@dnd-kit/core";
import type { ReactNode } from "react";

const getLayerPosition = <T extends { id: UniqueIdentifier },>(items: T[], id: UniqueIdentifier) =>
  items.findIndex((item) => item.id === id);

const DragAndDrop = <T extends { id: UniqueIdentifier },>({
  children,
  items,
  handleDragEnd,
  hoistDraggingState,
  collisionDetection = closestCorners,
  sortingStrategy = verticalListSortingStrategy,
}: {
  children: ReactNode;
  items: T[];
  handleDragEnd: (items: T[], event: DragEndEvent) => void;
  hoistDraggingState: (isDragging: boolean) => void;
  collisionDetection?: CollisionDetection;
  sortingStrategy?: SortingStrategy;
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const internalHandleDragEnd = (evt: DragEndEvent) => {
    const { active, over } = evt;
    setIsDragging(false);
    if (!active?.id || !over?.id) return;
    if (active.id === over.id) return;

    const originalPos = getLayerPosition(items, active.id);
    const newPos = getLayerPosition(items, over.id);
    handleDragEnd(newPos < 0 ? items : arrayMove(items, originalPos, newPos), evt);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 0.01,
      },
    }),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    hoistDraggingState(isDragging);
  }, [isDragging, hoistDraggingState]);

  return (
    <Box
      sx={{ height: "100%", overflowY: "auto", overflowX: "hidden" }}
      data-id="DragAndDrop"
    >
      <DndContext
        sensors={sensors}
        onDragStart={() => {
          setIsDragging(true);
        }}
        onDragEnd={internalHandleDragEnd}
        onDragCancel={() => setIsDragging(false)}
        collisionDetection={collisionDetection}
      >
        <SortableContext items={items} strategy={sortingStrategy}>
          {children}
        </SortableContext>
      </DndContext>
    </Box>
  );
};

export default DragAndDrop;
