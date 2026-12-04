import { useCallback, useEffect, useRef, type PointerEvent, type RefObject } from "react";
import { useDispatch, useStore } from "react-redux";
import { useTheme } from "@mui/material/styles";
import { useViewport } from "@xyflow/react";
import {
  beginNodeGesture, cancelNodeGesture, commitNodeGesture, previewNodeTransform,
  selectNodes, updateNode, updateNodeData,
} from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import type { ChartNode } from "@/types/chart/nodes";
import { setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import { normalizeRotation, rotationCursor, resizeCursor, resizeRotatedBounds, rotationDelta, snapRotation, type Corner } from "@/utils/rotation";

interface Props {
  node: ChartNode;
  kind: "rotate" | "resize";
  rootRef: RefObject<HTMLDivElement | null>;
  minWidth: number;
  minHeight: number;
}
interface Gesture {
  before: ChartNode;
  beforeNodes: ChartNode[];
  corner: Corner;
  kind: Props["kind"];
  pointerId: number;
  element: HTMLButtonElement;
  startX: number;
  startY: number;
  centerX: number;
  centerY: number;
  zoom: number;
  pointerAngle: number;
  rawRotation: number;
  minWidth: number;
  minHeight: number;
  moved: boolean;
}

const corners: Corner[] = ["top-left", "top-right", "bottom-left", "bottom-right"];

export default function TransformControls({ node, kind, rootRef, minWidth, minHeight }: Props) {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const theme = useTheme();
  const { zoom } = useViewport();
  const gesture = useRef<Gesture | null>(null);
  const rotation = node.data.rotation || 0;

  const cancel = useCallback((releaseCapture = true) => {
    const current = gesture.current;
    if (!current) return;
    gesture.current = null;
    dispatch(cancelNodeGesture(current.before));
    dispatch(setActiveKeyboardScope(null));
    if (releaseCapture && current.element.hasPointerCapture(current.pointerId)) current.element.releasePointerCapture(current.pointerId);
  }, [dispatch]);

  const applyRotation = useCallback((current: Gesture, shift: boolean) => {
    dispatch(previewNodeTransform({ id: current.before.id, rotation: snapRotation(current.rawRotation, shift) }));
  }, [dispatch]);

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (!gesture.current) return;
      if (event.key === "Escape") {
        // Keep capture until pointer-up so cancellation cannot click the canvas underneath.
        event.preventDefault(); event.stopPropagation(); cancel(false);
      } else if (event.key === "Shift" && gesture.current.kind === "rotate") {
        applyRotation(gesture.current, true);
      }
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift" && gesture.current?.kind === "rotate") applyRotation(gesture.current, false);
    };
    window.addEventListener("keydown", keyDown, true);
    window.addEventListener("keyup", keyUp, true);
    const onBlur = () => cancel();
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", keyDown, true);
      window.removeEventListener("keyup", keyUp, true);
      window.removeEventListener("blur", onBlur);
      cancel();
    };
  }, [cancel, applyRotation]);

  const start = (event: PointerEvent<HTMLButtonElement>, corner: Corner) => {
    if (event.button !== 0 || gesture.current || !rootRef.current) return;
    event.preventDefault(); event.stopPropagation();
    const beforeNodes = selectNodes(store.getState());
    const before = beforeNodes.find((item) => item.id === node.id);
    if (!before || before.data.locked || !before.data.visible) return;
    const rect = rootRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2, centerY = rect.top + rect.height / 2;
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      before, beforeNodes, corner, kind, pointerId: event.pointerId, element: event.currentTarget,
      startX: event.clientX, startY: event.clientY, centerX, centerY,
      zoom: rect.width / before.width || 1,
      pointerAngle: Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180 / Math.PI,
      rawRotation: before.data.rotation || 0, minWidth, minHeight, moved: false,
    };
    dispatch(setActiveKeyboardScope("transform"));
    dispatch(beginNodeGesture());
  };

  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.pointerId) return;
    event.preventDefault(); event.stopPropagation();
    if (current.kind === "rotate") {
      const angle = Math.atan2(event.clientY - current.centerY, event.clientX - current.centerX) * 180 / Math.PI;
      current.rawRotation += rotationDelta(current.pointerAngle, angle);
      current.pointerAngle = angle;
      applyRotation(current, event.shiftKey);
    } else {
      if (!current.moved && event.clientX === current.startX && event.clientY === current.startY) return;
      current.moved = true;
      const bounds = resizeRotatedBounds(
        { ...current.before, rotation: current.before.data.rotation || 0 }, current.corner,
        { x: (event.clientX - current.startX) / current.zoom, y: (event.clientY - current.startY) / current.zoom },
        current.minWidth, current.minHeight
      );
      dispatch(previewNodeTransform({ id: current.before.id, ...bounds }));
    }
  };

  const finish = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.pointerId) return;
    move(event);
    gesture.current = null;
    dispatch(commitNodeGesture(current.beforeNodes));
    dispatch(setActiveKeyboardScope(null));
    if (current.element.hasPointerCapture(current.pointerId)) current.element.releasePointerCapture(current.pointerId);
  };

  return (
    <div className="nodrag nopan" data-id="transform-controls" style={{
      position: "absolute", inset: 0, transform: `rotate(${rotation}deg)`, transformOrigin: "center",
      pointerEvents: "none", zIndex: 110,
    }}>
      {corners.map((corner) => (
        <button key={corner} type="button" className="nodrag nopan" data-corner={corner}
          aria-label={`${kind === "rotate" ? "Rotate" : "Resize"} from ${corner.replace("-", " ")}`}
          title={`${kind === "rotate" ? "Rotate" : "Resize"} from ${corner.replace("-", " ")}`}
          onPointerDown={(event) => start(event, corner)} onPointerMove={move} onPointerUp={finish}
          onPointerCancel={() => cancel()} onLostPointerCapture={() => cancel()}
          onBlur={() => cancel()}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            const directions = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
            const direction = directions[event.key as keyof typeof directions];
            if (!direction || gesture.current) return;
            event.preventDefault(); event.stopPropagation();
            if (event.repeat) return;
            if (kind === "rotate") {
              dispatch(updateNodeData({ id: node.id, data: { rotation: normalizeRotation(rotation + (direction.x || direction.y) * (event.shiftKey ? 15 : 1)) } }));
            } else {
              const amount = event.shiftKey ? 10 : 1;
              const bounds = resizeRotatedBounds({ ...node, rotation }, corner, { x: direction.x * amount, y: direction.y * amount }, minWidth, minHeight);
              dispatch(updateNode({ ...node, position: bounds.position, width: bounds.width, height: bounds.height }));
            }
          }}
          style={{
            position: "absolute", left: corner.endsWith("left") ? 0 : "100%", top: corner.startsWith("top") ? 0 : "100%",
            transform: "translate(-50%, -50%)", width: (kind === "rotate" ? 28 : 24) / zoom, height: (kind === "rotate" ? 28 : 24) / zoom,
            borderRadius: kind === "rotate" ? "50%" : 2 / zoom, border: `${2 / zoom}px solid ${theme.palette.primary.main}`,
            background: theme.palette.background.paper, color: theme.palette.text.primary,
            pointerEvents: "auto", touchAction: "none", cursor: kind === "rotate" ? rotationCursor : resizeCursor(rotation, corner), padding: 0,
            fontSize: 18 / zoom, lineHeight: 1,
          }}>
          {kind === "rotate" ? "↻" : null}
        </button>
      ))}
    </div>
  );
}
