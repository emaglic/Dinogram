import React, { useEffect, useRef, useState } from "react";
import { Handle, Position, NodeResizer, type NodeResizerProps, useUpdateNodeInternals } from "@xyflow/react";
import { Box } from "@mui/material";
import NodeHeader from "./NodeHeader";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.styles";
import classes from "./index.module.css";
import { useDispatch, useSelector, useStore } from "react-redux";
import { beginNodeGesture, commitNodeGesture, onSelectNode, selectNodeById, selectNodes, selectSelectedNodes, selectSelectedEdges } from "@/state/Chart/chartSlice";
import { selectActiveKeyboardScope, selectDragLockAxis, selectKeyboardKeys, selectToolMode, setDragLockAxis, setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import type { RootState } from "@/state/store";
import type { ChartNode } from "@/types/chart/nodes";
import { connectionPoint, type Side } from "@/utils/rotation";
import TransformControls from "./TransformControls";

type ResizeEvent = Parameters<NonNullable<NodeResizerProps["onResize"]>>[0];
interface Props {
  id: string;
  children: React.ReactNode;
  minWidth: number;
  minHeight: number;
  selected?: boolean;
  label: string;
  data: {
    rotation: number; visible: boolean; label: string; id?: string; locked: boolean;
    baseNodeComponent?: { showHeader?: boolean; autoSize?: boolean };
  };
  type: string;
}
const positions = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left };
const sides: Side[] = ["top", "right", "bottom", "left"];

const BaseNode = ({ id, children, minWidth = 100, minHeight = 100, selected, label, data, type }: Props) => {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const theme = useTheme();
  const styles = Styles(theme);
  const [hovered, setHovered] = useState(false);
  const node = useSelector((state: RootState) => selectNodeById(state, id));
  const selectionCount = useSelector((state: RootState) => selectSelectedNodes(state).length + selectSelectedEdges(state).length);
  const dragLockAxis = useSelector(selectDragLockAxis);
  const mode = useSelector(selectToolMode);
  const editorScope = useSelector(selectActiveKeyboardScope);
  const rootRef = useRef<HTMLDivElement>(null);
  const nodeGestureStartNodesRef = useRef<ChartNode[] | null>(null);
  const updateNodeInternals = useUpdateNodeInternals();
  const rotation = data.rotation || 0;
  const width = node?.width ?? node?.measured?.width ?? minWidth;
  const height = node?.height ?? node?.measured?.height ?? minHeight;
  const editable = selected && !data.locked && data.visible && (!editorScope || editorScope === "transform");
  const [startingResizeMousePos, setStartingResizeMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => { updateNodeInternals(id); }, [id, rotation, width, height, updateNodeInternals]);
  const onResizeStart = (event: ResizeEvent) => {
    nodeGestureStartNodesRef.current = selectNodes(store.getState());
    dispatch(beginNodeGesture());
    if (event.sourceEvent.shiftKey) dispatch(setDragLockAxis(null));
    setStartingResizeMousePos({ x: event.x, y: event.y });
  };
  const onResize = (event: ResizeEvent) => {
    if (!event.sourceEvent.shiftKey) { dispatch(setDragLockAxis(null)); return; }
    if (dragLockAxis === null) dispatch(setDragLockAxis(Math.abs(event.x - startingResizeMousePos.x) > Math.abs(event.y - startingResizeMousePos.y) ? "x" : "y"));
  };
  const onResizeEnd = () => {
    dispatch(setDragLockAxis(null));
    const before = nodeGestureStartNodesRef.current;
    if (before) window.setTimeout(() => dispatch(commitNodeGesture(before)), 0);
    nodeGestureStartNodesRef.current = null;
  };

  return (
    <Box ref={rootRef} data-id="node-transform-root"
      sx={{ width: "100%", height: "100%", position: "relative", display: data.visible ? "block" : "none" }}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onContextMenu={() => { if (node && !node.selected) dispatch(onSelectNode({ id, keyboardKeys })); }}>
      {editable && mode === "select" && rotation % 360 === 0 ? <NodeResizer
        onResizeStart={onResizeStart} onResize={onResize} onResizeEnd={onResizeEnd}
        minWidth={minWidth} minHeight={minHeight} handleStyle={{ width: 20, height: 20 }} /> : null}
      {editable && node && ((mode === "rotate" && selectionCount === 1) || (mode === "select" && rotation % 360 !== 0)) ?
        <TransformControls node={node} kind={mode === "rotate" ? "rotate" : "resize"}
          rootRef={rootRef} minWidth={minWidth} minHeight={minHeight} /> : null}
      <Box data-id="rotated-node-content" sx={{ ...styles.container(selected, data.visible), transform: `rotate(${rotation}deg)` }}
        className={`${data.locked ? "nodrag" : ""} ${classes.rotatableNode}`}>
        {data.baseNodeComponent?.showHeader || type === "richText" || type === "code" ? <Box className={type === "richText" || type === "code" ? "editor-drag-handle" : undefined}
          tabIndex={type === "richText" || type === "code" ? 0 : undefined} aria-label={`Move ${label}`} title={`Drag to move ${label}`}
          onPointerDownCapture={() => {
            if (type !== "richText" && type !== "code") return;
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            dispatch(setActiveKeyboardScope(null));
          }} sx={!data.baseNodeComponent?.showHeader ? { height: 16, overflow: "hidden", cursor: "grab", flexShrink: 0, "& > div": { minHeight: 16, height: 16 }, "& svg": { fontSize: 16 } } : { cursor: "grab" }}>
          <NodeHeader label={data.baseNodeComponent?.showHeader ? label : ""} />
        </Box> : null}
        <Box sx={{ overflow: "hidden", display: "flex", width: "100%", height: "100%" }}>{children}</Box>
      </Box>
      {sides.flatMap((side) => {
        const anchor = connectionPoint(width, height, rotation, side);
        return (["target", "source"] as const).map((type) => <Handle
          key={`${side}-${type}`} id={`${side}-handle-${type}`} type={type} position={positions[anchor.direction]}
          className={`${classes.handle} ${hovered && mode === "select" ? "" : classes.handleHidden}`}
          isConnectable={mode === "select" && !data.locked && !editorScope}
          style={{ left: anchor.x, top: anchor.y, right: "auto", bottom: "auto", transform: "translate(-50%, -50%)" }} />);
      })}
    </Box>
  );
};
export default BaseNode;
