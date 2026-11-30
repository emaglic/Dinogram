import type { ChartNode } from "@/types/chart/nodes";
import { MouseEvent, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ReactFlow, Controls, Background, SelectionMode } from "@xyflow/react";
import {
  onNodesChange,
  onEdgesChange,
  onConnect,
  selectNodes,
  selectEdges,
  beginNodeGesture,
  commitNodeGesture,
} from "@/state/Chart/chartSlice";

import "@xyflow/react/dist/style.css";
import { nodeTypes } from "@/components/Nodes/nodeTypes";
import { edgeTypes } from "@/components/Edges";
import {
  selectActiveKeyboardScope,
  selectToolMode,
  selectDragLockAxis,
  setActiveKeyboardScope,
  setDragging,
  setDragLockAxis,
} from "@/state/Settings/settingsSlice";
import { selectProject } from "@/state/Project/projectSlice";
import { Box, useMediaQuery } from "@mui/material";
import useContextMenu from "@/hooks/useContextMenu";
import ContextMenu from "@/components/Controls/ContextMenu";

function Chart() {
  const dispatch = useDispatch();
  const nodes = useSelector(selectNodes);
  const edges = useSelector(selectEdges);
  const nodeGestureStartNodesRef = useRef<typeof nodes | null>(null);

  // For light / dark mode
  const mode = useSelector(selectProject).mode;
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");
  const colorMode = mode ? mode : prefersDarkMode.toString() ? "dark" : "light";
  const dragLockAxis = useSelector(selectDragLockAxis);
  const activeKeyboardScope = useSelector(selectActiveKeyboardScope);
  const toolMode = useSelector(selectToolMode);

  const [
    handleContextMenuOpen,
    handleContextMenuClose,
    contextMenuPosition,
    contextMenuPayload,
  ] = useContextMenu();

  const clearActiveEditorScope = () => {
    dispatch(setActiveKeyboardScope(null));

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const onNodeDragStart = (event: globalThis.MouseEvent | TouchEvent) => {
    clearActiveEditorScope();
    nodeGestureStartNodesRef.current = nodes.map((node) => ({
      ...node,
      position: { ...node.position },
    }));
    dispatch(beginNodeGesture());

    if (event.shiftKey) {
      // Lock axis based on initial drag movement
      dispatch(setDragLockAxis(null)); // Reset previous lock
    }
  };

  const onNodeDrag = (evt: globalThis.MouseEvent | TouchEvent, node: ChartNode) => {
    if (!evt.shiftKey) {
      dispatch(setDragLockAxis(null));
      return;
    }

    const originalNode = nodes.find((n) => n.id === node.id);
    if (!originalNode) return;

    // Determine initial drag direction
    if (dragLockAxis === null) {
      if (
        Math.abs(node.position.x - originalNode.position.x) >
        Math.abs(node.position.y - originalNode.position.y)
      ) {
        dispatch(setDragLockAxis("x"));
      } else {
        dispatch(setDragLockAxis("y"));
      }
    }
  };

  const onNodeDragStop = () => {
    dispatch(setDragLockAxis(null));

    if (nodeGestureStartNodesRef.current) {
      dispatch(commitNodeGesture(nodeGestureStartNodesRef.current));
      nodeGestureStartNodesRef.current = null;
    }
  };

  return (
    <>
      <Box
        onContextMenu={(evt: MouseEvent<HTMLElement>): void => {
          handleContextMenuOpen(evt);
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          colorMode={colorMode}
          selectionOnDrag={true}
          nodesDraggable={toolMode === "select"}
          selectionMode={SelectionMode.Partial}
          // Monaco's native edit context is a div, which canvas input detection misses.
          panActivationKeyCode={activeKeyboardScope ? null : "Space"}
          onPaneClick={clearActiveEditorScope}
          onNodesChange={(evt) => dispatch(onNodesChange([evt, dragLockAxis]))}
          onEdgesChange={(evt) => dispatch(onEdgesChange(evt))}
          onNodeDragStart={(evt) => {
            onNodeDragStart(evt);
            dispatch(setDragging(true));
          }}
          onNodeDrag={(evt, node) => {
            onNodeDrag(evt, node);
          }}
          onNodeDragStop={() => {
            onNodeDragStop();
            dispatch(setDragging(false));
          }}
          onConnect={(evt) => dispatch(onConnect(evt))}
          fitView
        >
          <Controls />
          <Background />
        </ReactFlow>
      </Box>
      <ContextMenu
        position={contextMenuPosition}
        handleClose={handleContextMenuClose}
        payload={contextMenuPayload}
      />
    </>
  );
}

export default Chart;
