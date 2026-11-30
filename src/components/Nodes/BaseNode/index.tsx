import React, { useEffect, useRef, useState } from "react";
import {
  Handle,
  Position,
  NodeResizer,
  type NodeResizerProps,
  useUpdateNodeInternals,
} from "@xyflow/react";
import { Box } from "@mui/material";
import NodeHeader from "./NodeHeader";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.styles";
import classes from "./index.module.css";
import { useDispatch, useSelector } from "react-redux";
import {
  beginNodeGesture,
  commitNodeGesture,
  onSelectNode,
  selectNodeById,
  selectNodes,
  updateNodeData,
} from "@/state/Chart/chartSlice";
import {
  selectDragLockAxis,
  selectKeyboardKeys,
  setDragLockAxis,
} from "@/state/Settings/settingsSlice";
import { RootState } from "@/state/store";
import { drag } from "d3-drag";
import { select } from "d3-selection";
import useDebouncedCallback from "@/hooks/useDebouncedCallback";

type ResizeEvent = Parameters<NonNullable<NodeResizerProps["onResize"]>>[0];

interface Props {
  id: string;
  children: React.ReactNode;
  minWidth: number;
  minHeight: number;
  selected?: boolean;
  label: string;
  data: {
    rotation: number;
    visible: boolean;
    label: string;
    id?: string;
    locked: boolean;
    baseNodeComponent?: {
      showHeader?: boolean;
      autoSize?: boolean;
    };
  };
  type: string;
}

const BaseNode = ({
  id,
  children,
  minWidth = 100,
  minHeight = 100,
  selected,
  label,
  data,
}: Props) => {
  const dispatch = useDispatch();
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const theme = useTheme();
  const styles = Styles(theme);
  const [hovered, setHovered] = useState(false);
  const node = useSelector((state: RootState) => selectNodeById(state, id));
  const nodes = useSelector(selectNodes);
  const dragLockAxis = useSelector(selectDragLockAxis);

  const rotateControlRef = useRef<HTMLDivElement>(null);
  const nodeGestureStartNodesRef = useRef<typeof nodes | null>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  const [rotation, setRotation] = useState(data.rotation || 0);
  const [previousRotation, setPreviousRotation] = useState(data.rotation);
  if (data.rotation !== previousRotation) {
    setPreviousRotation(data.rotation);
    setRotation(data.rotation || 0);
  }
  const saveRotation = useDebouncedCallback((rotation: number) => {
    dispatch(updateNodeData({ id, data: { rotation } }));
  });

  const [startingResizeMousePos, setStartingResizeMousePos] = useState({
    x: 0,
    y: 0,
  });

  const handleSelectNode = () => {
    if (node && !node.selected) {
      dispatch(onSelectNode({ id: node.id, keyboardKeys }));
    }
  };

  const onResizeStart = (evt: ResizeEvent) => {
    nodeGestureStartNodesRef.current = nodes.map((node) => ({
      ...node,
      position: { ...node.position },
    }));
    dispatch(beginNodeGesture());

    if (evt.sourceEvent.shiftKey) {
      // Lock axis based on initial drag movement
      dispatch(setDragLockAxis(null)); // Reset previous lock
    }
    setStartingResizeMousePos({ x: evt.x, y: evt.y });
  };

  const onResize = (evt: ResizeEvent) => {
    if (!evt.sourceEvent.shiftKey) {
      dispatch(setDragLockAxis(null));
      return;
    }

    // Determine initial drag direction
    if (dragLockAxis === null) {
      if (
        Math.abs(evt.x - startingResizeMousePos.x) >
        Math.abs(evt.y - startingResizeMousePos.y)
      ) {
        dispatch(setDragLockAxis("x"));
      } else {
        dispatch(setDragLockAxis("y"));
      }
    }
  };

  const onResizeEnd = (evt: ResizeEvent) => {
    setStartingResizeMousePos({ x: evt.x, y: evt.y });
    dispatch(setDragLockAxis(null));

    if (nodeGestureStartNodesRef.current) {
      const startNodes = nodeGestureStartNodesRef.current;
      window.setTimeout(() => {
        dispatch(commitNodeGesture(startNodes));
      }, 0);
      nodeGestureStartNodesRef.current = null;
    }
  };

  useEffect(() => {
    if (!rotateControlRef.current) {
      return;
    }

    const selection = select(rotateControlRef.current);
    const dragHandler = drag<HTMLDivElement, unknown>().on("drag", (evt) => {
      const dx = evt.x - 100;
      const dy = evt.y - 100;
      const rad = Math.atan2(dx, dy);
      const deg = rad * (180 / Math.PI);

      const nextRotation = 180 - parseInt(String(deg), 10);
      setRotation(nextRotation);
      saveRotation(nextRotation);
      updateNodeInternals(id);
    });

    selection.call(dragHandler);
    return () => { selection.on(".drag", null); };
  }, [id, updateNodeInternals, selected, saveRotation]);


  return (
    <>
      <Box
        sx={{
          width: "100%",
          height: "100%",
        }}
      >
        {selected && (
          <NodeResizer
            onResizeStart={onResizeStart}
            onResize={onResize}
            onResizeEnd={onResizeEnd}
            minWidth={minWidth}
            minHeight={minHeight}
            handleStyle={{
              width: "20px",
              height: "20px",
            }}
          />
        )}
        <Box
          sx={styles.container(
            rotation,
            selected,
            data.visible
          )}
          className={`${
            data?.locked || !data?.visible ? "nodrag" : undefined
          } ${classes.rotatableNode}`}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onContextMenu={handleSelectNode}
        >
          {data?.baseNodeComponent?.showHeader ? (
            <NodeHeader label={label} />
          ) : null}

          {selected ? (
            <div
              ref={rotateControlRef}
              data-id="rotate-control"
              className={`nodrag ${classes.rotatableNode__handle}`}
            />
          ) : null}

          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="target"
            position={Position.Top}
            id="top-handle-target"
          />
          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="target"
            position={Position.Right}
            id="right-handle-target"
          />
          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="target"
            position={Position.Bottom}
            id="bottom-handle-target"
          />
          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="target"
            position={Position.Left}
            id="left-handle-target"
          />

          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="source"
            position={Position.Top}
            id="top-handle-source"
          />
          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="source"
            position={Position.Right}
            id="right-handle-source"
          />
          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="source"
            position={Position.Bottom}
            id="bottom-handle-source"
          />
          <Handle
            className={hovered ? classes.handle : classes.handleHidden}
            type="source"
            position={Position.Left}
            id="left-handle-source"
          />
          <Box
            sx={{
              overflow: "hidden",
              display: "flex",
              width: "100%",
              height: "100%",
            }}
          >
            {children}
          </Box>
        </Box>
      </Box>
    </>
  );
};

export default BaseNode;
