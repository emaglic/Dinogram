import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Box } from "@mui/material";
import { closestCenter, DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, PointerSensor, useSensor, useSensors, type DragMoveEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { getEventCoordinates } from "@dnd-kit/utilities";
import { GROUP_EXPAND_DELAY, LAYER_INDENT, noInsertion, projectLayerInsertion, type InsertionProjection, type InsertionRow, type LayerPlacement } from "@/utils/layerInsertion";

interface ListItem {
  id: string;
  parentId?: string;
  isGroup?: boolean;
}

function StationaryRow({ id, children, register, pending, disabled }: {
  id: string; children: ReactNode; register: (element: HTMLDivElement | null) => void; pending: boolean; disabled?: boolean;
}) {
  const { setNodeRef, attributes, listeners, isDragging } = useSortable({ id, disabled: {draggable: disabled ?? false} });
  return <Box ref={setNodeRef} {...attributes} {...listeners}
    data-layer-row={id} sx={{ position: "relative", opacity: isDragging ? 0.4 : 1, touchAction: "none" }}>
    <Box ref={register} data-hover-expand={pending || undefined}
      sx={pending ? { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" } : undefined}>
      {children}
    </Box>
  </Box>;
}

const stationaryRows = () => null;

/** Shared stationary destinations and exact insertion feedback for both sidebar lists. */
export default function InsertionList<T extends ListItem>({ items, expandedIds, onExpand, onDrop, renderItem, getLabel, label, canDrop, canDrag }: {
  items: T[];
  canDrag?: (id: string) => boolean;
  canDrop?: (id:string,placement:LayerPlacement)=>boolean;
  expandedIds?: Set<string>;
  onExpand?: (id: string) => void;
  onDrop: (id: string, placement: LayerPlacement) => void;
  renderItem: (item: T, dragging: boolean) => ReactNode;
  getLabel: (item: T) => string;
  label: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [{ projection, lineTop }, setFeedback] = useState<{ projection: InsertionProjection; lineTop: number | null }>({ projection: noInsertion, lineTop: null });
  const contentRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<string, HTMLDivElement>());
  const drag = useRef<{ id: string; point: { x: number; y: number } | null; keyboard: boolean } | null>(null);
  const projectionRef = useRef(noInsertion);
  const entries = useMemo(() => items.flatMap((item, index) => {
    const row = { id: item.id, parentId: item.parentId ?? null, isGroup: item.isGroup, expanded: expandedIds?.has(item.id) };
    return row.isGroup && row.expanded && items[index + 1]?.parentId !== item.id
      ? [row, { id: `empty:${item.id}`, parentId: item.id, empty: true }]
      : [row];
  }), [items, expandedIds]);

  const calculate = useCallback((): InsertionProjection => {
    const current = drag.current;
    const bounds = scrollRef.current?.getBoundingClientRect();
    if (!current?.point || !bounds) return noInsertion;
    const { x, y } = current.point;
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return noInsertion;
    const rows: InsertionRow[] = entries.flatMap(entry => {
      const rect = elements.current.get(entry.id)?.getBoundingClientRect();
      return rect ? [{ ...entry, top: rect.top, bottom: rect.bottom, left: rect.left }] : [];
    });
    const active = items.find(item => item.id === current.id);
    const result = projectLayerInsertion(rows, { id: current.id, isGroup: active?.isGroup }, current.point);
    if(result.placement&&canDrop&&!canDrop(current.id,result.placement))return noInsertion;
    if(result.hoverGroupId&&canDrop&&!canDrop(current.id,{parentId:result.hoverGroupId,beforeId:null}))return noInsertion;
    // Arrow-key sorting retains membership; grouping controls remain available.
    return current.keyboard && result.placement && result.placement.parentId !== (active?.parentId ?? null) ? noInsertion : result;
  }, [entries, items, canDrop]);

  const refresh = useCallback(() => {
    const next = calculate();
    projectionRef.current = next;
    const rect = next.line ? elements.current.get(next.line.rowId)?.getBoundingClientRect() : undefined;
    const content = contentRef.current?.getBoundingClientRect();
    const top = rect && content && next.line ? (next.line.edge === "top" ? rect.top : rect.bottom) - content.top - 1 : null;
    const feedback = { projection: next, lineTop: top };
    setFeedback(previous => JSON.stringify(previous) === JSON.stringify(feedback) ? previous : feedback);
  }, [calculate]);

  // Re-measure after a hover opens a group, even if the pointer stays still.
  useEffect(() => {
    if (!activeId) return;
    const frame = requestAnimationFrame(refresh);
    return () => cancelAnimationFrame(frame);
  }, [activeId, refresh]);

  useEffect(() => {
    if (!activeId) return;
    const move = (event: PointerEvent) => {
      if (!drag.current || drag.current.keyboard) return;
      drag.current.point = { x: event.clientX, y: event.clientY };
      refresh();
    };
    document.addEventListener("pointermove", move);
    return () => document.removeEventListener("pointermove", move);
  }, [activeId, refresh]);

  useEffect(() => {
    const id = projection.hoverGroupId;
    if (!id || !onExpand || !activeId) return;
    const timer = setTimeout(() => {
      if (drag.current && projectionRef.current.hoverGroupId === id) onExpand(id);
    }, GROUP_EXPAND_DELAY);
    return () => clearTimeout(timer);
  }, [projection.hoverGroupId, onExpand, activeId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const reset = () => {
    drag.current = null;
    projectionRef.current = noInsertion;
    setActiveId(null);
    setFeedback({ projection: noInsertion, lineTop: null });
  };
  const move = (event: DragMoveEvent) => {
    if (!drag.current) return;
    if (drag.current.keyboard) {
      const rect = event.over ? elements.current.get(String(event.over.id))?.getBoundingClientRect() : undefined;
      const active = items.find(item => item.id === drag.current?.id);
      if (rect) drag.current.point = { x: rect.left + (active?.parentId ? LAYER_INDENT + 12 : 12), y: rect.top + rect.height / 2 + Math.sign(event.delta.y) };
    } else if (!drag.current.point) {
      const origin = getEventCoordinates(event.activatorEvent);
      if (origin) drag.current.point = { x: origin.x + event.delta.x, y: origin.y + event.delta.y };
    }
    refresh();
  };
  const active = items.find(item => item.id === activeId);
  const target = projection.placement;
  const name = (id: string) => { const item = items.find(item => item.id === id); return item ? getLabel(item) : "group"; };
  const targetLabel = target ? `${target.parentId ? `Inside ${name(target.parentId)}` : "Outside groups"}, ${target.beforeId ? `before ${name(target.beforeId)}` : "at the end"}` : "";
  const register = (id: string) => (element: HTMLDivElement | null) => {
    if (element) elements.current.set(id, element);
    else elements.current.delete(id);
  };

  return <Box ref={scrollRef} onScroll={refresh} aria-label={label}
    data-layer-list={label} sx={{ height: "100%", overflowY: "auto", overflowX: "hidden" }}>
    <DndContext sensors={sensors} collisionDetection={closestCenter}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={event => {
        const id = String(event.active.id);
        drag.current = { id, point: null, keyboard: event.activatorEvent instanceof KeyboardEvent };
        setActiveId(id);
      }} onDragMove={move} onDragOver={move} onDragCancel={reset}
      onDragEnd={() => {
        const current = drag.current;
        const destination = calculate().placement;
        reset();
        if (current && destination) onDrop(current.id, destination);
      }}
      accessibility={{ screenReaderInstructions: { draggable: "Press Space to pick up a layer. Use Up and Down to choose an insertion position. Press Space to drop or Escape to cancel." } }}>
      <SortableContext items={items} strategy={stationaryRows}>
        <Box ref={contentRef} sx={{ position: "relative", minHeight: "100%", pb: 1, boxSizing: "border-box" }}>
          {items.map((item, index) => <Fragment key={item.id}>
            <StationaryRow disabled={canDrag ? !canDrag(item.id) : false} id={item.id} register={register(item.id)} pending={projection.hoverGroupId === item.id}>
              {renderItem(item, activeId !== null)}
            </StationaryRow>
            {item.isGroup && expandedIds?.has(item.id) && items[index + 1]?.parentId !== item.id &&
              <Box ref={register(`empty:${item.id}`)} data-empty-group={item.id}
                sx={{ height: 28, pl: `${LAYER_INDENT + 8}px`, color: "text.secondary", fontSize: "0.75rem", display: "flex", alignItems: "center" }}>Empty group</Box>}
          </Fragment>)}
          {projection.line && lineTop !== null && <Box aria-hidden="true" data-layer-insertion="true"
            data-parent-id={target?.parentId ?? "root"} data-before-id={target?.beforeId ?? "end"}
            sx={{ position: "absolute", pointerEvents: "none", zIndex: 2,
              top: lineTop,
              left: 8 + projection.line.depth * LAYER_INDENT, right: 4, height: 2, bgcolor: "primary.main",
              "&::before": { content: '""', position: "absolute", width: 6, height: 6, borderRadius: "50%", bgcolor: "primary.main", top: -2, left: -3 } }} />}
        </Box>
      </SortableContext>
      <DragOverlay dropAnimation={null} zIndex={1} style={{ pointerEvents: "none" }}
        modifiers={[({ transform }) => ({ ...transform, x: transform.x + 16, y: transform.y + 16 })]}>
        {active ? <Box aria-hidden="true" sx={{ width: "fit-content", maxWidth: 220, px: 1, py: 0.5, border: "1px solid", borderColor: "primary.main", bgcolor: "background.paper", boxShadow: 3, fontSize: "0.8rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{getLabel(active)}</Box> : null}
      </DragOverlay>
      <Box role="status" aria-live="polite" sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>
        {activeId ? projection.hoverGroupId ? "Keep holding to expand group" : targetLabel : ""}
      </Box>
    </DndContext>
  </Box>;
}
