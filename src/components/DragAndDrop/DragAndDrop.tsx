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
} from "@dnd-kit/sortable";
import { Box } from "@mui/material";
import type { DragEndEvent, UniqueIdentifier } from "@dnd-kit/core";
import type { ReactNode } from "react";

const getLayerPosition = <T extends { id: UniqueIdentifier },>(items: T[], id: UniqueIdentifier) =>
  items.findIndex((item) => item.id === id);

const DragAndDrop = <T extends { id: UniqueIdentifier },>({
  children,
  items,
  handleDragEnd,
  hoistDraggingState,
}: {
  children: ReactNode;
  items: T[];
  handleDragEnd: (items: T[], event: DragEndEvent) => void;
  hoistDraggingState: (isDragging: boolean) => void;
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const internalHandleDragEnd = (evt: DragEndEvent) => {
    const { active, over } = evt;
    setIsDragging(false);
    if (!active?.id || !over?.id) return;
    if (active.id === over.id) return;

    const originalPos = getLayerPosition(items, active.id);
    const newPos = getLayerPosition(items, over.id);
    handleDragEnd(arrayMove(items, originalPos, newPos), evt);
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
        collisionDetection={closestCorners}
      >
        <SortableContext items={items} strategy={verticalListSortingStrategy}>
          {children}
        </SortableContext>
      </DndContext>
    </Box>
  );
};

export default DragAndDrop;
