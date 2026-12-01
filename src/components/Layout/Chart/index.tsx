import type { ChartNode } from "@/types/chart/nodes";
import { MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import type { RootState } from "@/state/store";
import { flushPendingEdits } from "@/storage/pendingEdits";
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
import { getStackedNodes } from "@/utils/layerOrder";
import CanvasFileInput from "@/components/ProjectFiles/CanvasFileInput";
import "./selection.css";

const editorDragNodes = new WeakMap<ChartNode, ChartNode>();
function withEditorDragHandle(node: ChartNode) {
  if (node.type !== "richText" && node.type !== "code") return node;
  let projected = editorDragNodes.get(node);
  if (!projected) { projected = { ...node, dragHandle: ".editor-drag-handle" }; editorDragNodes.set(node, projected); }
  return projected;
}

function Chart() {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const nodes = useSelector(selectNodes);
  const canvasNodes = useMemo(() => getStackedNodes(nodes).map(withEditorDragHandle), [nodes]);
  // Fit existing diagrams on open, without queuing a zoom jump for an empty
  // diagram's first insertion after the user has already panned or zoomed.
  const [fitInitialView] = useState(() => nodes.length > 0);
  const edges = useSelector(selectEdges);
  const nodeGestureStartNodesRef = useRef<typeof nodes | null>(null);
  const selectionGuard = useRef(false);
  const beginCanvasGesture = useCallback(() => {
    selectionGuard.current = true;
    document.body.classList.add("dinogram-canvas-gesture");
    window.getSelection()?.removeAllRanges();
  }, []);
  const endCanvasGesture = useCallback(() => {
    if (!selectionGuard.current) return;
    window.getSelection()?.removeAllRanges();
    selectionGuard.current = false;
    document.body.classList.remove("dinogram-canvas-gesture");
  }, []);
  useEffect(() => {
    const preventSelection = (event: Event) => { if (selectionGuard.current && event.cancelable) event.preventDefault(); };
    const finish = (event: Event) => { preventSelection(event); endCanvasGesture(); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") endCanvasGesture(); };
    window.addEventListener("selectstart", preventSelection, true);
    window.addEventListener("pointerup", finish, true);
    window.addEventListener("pointercancel", finish, true);
    window.addEventListener("mouseup", finish, true);
    window.addEventListener("blur", endCanvasGesture);
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("selectstart", preventSelection, true);
      window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", finish, true);
      window.removeEventListener("mouseup", finish, true);
      window.removeEventListener("blur", endCanvasGesture);
      window.removeEventListener("keydown", escape, true);
      endCanvasGesture();
    };
  }, [endCanvasGesture]);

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
    beginCanvasGesture();
    clearActiveEditorScope();
    flushPendingEdits();
    nodeGestureStartNodesRef.current = selectNodes(store.getState()).map((node) => ({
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
    endCanvasGesture();
    dispatch(setDragLockAxis(null));

    if (nodeGestureStartNodesRef.current) {
      dispatch(commitNodeGesture(nodeGestureStartNodesRef.current));
      nodeGestureStartNodesRef.current = null;
    }
  };

  return (
    <>
      <CanvasFileInput><Box sx={{ height: "100%" }}
        onPointerDownCapture={event => {
          if (event.button !== 0 || !event.shiftKey || !(event.target instanceof Element)) return;
          if (event.target.closest('input,textarea,select,[contenteditable="true"],.monaco-editor,.editor-drag-handle')) return;
          beginCanvasGesture();
        }}
        onContextMenu={(evt: MouseEvent<HTMLElement>): void => {
          evt.preventDefault();
          const id = evt.target instanceof Element ? evt.target.closest(".react-flow__node")?.getAttribute("data-id") : null;
          handleContextMenuOpen(evt, nodes.find(node => node.id === id));
        }}
      >
        <ReactFlow
          nodes={canvasNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          colorMode={colorMode}
          selectionOnDrag={true}
          onSelectionStart={() => { clearActiveEditorScope(); beginCanvasGesture(); }}
          onSelectionEnd={endCanvasGesture}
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
          fitView={fitInitialView}
        >
          <Controls />
          <Background />
        </ReactFlow>
      </Box></CanvasFileInput>
      <ContextMenu
        position={contextMenuPosition}
        handleClose={handleContextMenuClose}
        payload={contextMenuPayload}
      />
    </>
  );
}

export default Chart;
