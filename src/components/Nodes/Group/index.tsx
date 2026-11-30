import { useRef } from "react";
import { NodeResizer } from "@xyflow/react";
import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useDispatch, useSelector } from "react-redux";
import {
  beginNodeGesture,
  commitNodeGesture,
  onSelectNode,
  selectNodes,
} from "@/state/Chart/chartSlice";
import { selectKeyboardKeys, selectToolMode } from "@/state/Settings/settingsSlice";
import type { CanvasNodeProps } from "@/types/chart/nodes/props";
import type { BaseNodeData } from "@/types/chart/nodes/base";

const Group = ({ id, data, selected }: CanvasNodeProps<BaseNodeData>) => {
  const dispatch = useDispatch();
  const theme = useTheme();
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const mode = useSelector(selectToolMode);
  const nodes = useSelector(selectNodes);
  const nodeGestureStartNodesRef = useRef<typeof nodes | null>(null);

  const handleSelectNode = () => {
    dispatch(onSelectNode({ id, keyboardKeys }));
  };

  const onResizeStart = () => {
    nodeGestureStartNodesRef.current = nodes.map((node) => ({
      ...node,
      position: { ...node.position },
    }));
    dispatch(beginNodeGesture());
  };

  const onResizeEnd = () => {
    if (nodeGestureStartNodesRef.current) {
      const startNodes = nodeGestureStartNodesRef.current;
      window.setTimeout(() => {
        dispatch(commitNodeGesture(startNodes));
      }, 0);
      nodeGestureStartNodesRef.current = null;
    }
  };

  return (
    <Box
      onContextMenu={handleSelectNode}
      sx={{
        boxSizing: "border-box",
        display: data?.visible ? "flex" : "none",
        width: "100%",
        height: "100%",
        border: `2px dashed ${theme.palette.primary.main}`,
        backgroundColor:
          theme.palette.mode === "dark"
            ? "rgba(124, 179, 66, 0.08)"
            : "rgba(124, 179, 66, 0.05)",
        pointerEvents: data?.locked ? "none" : "auto",
      }}
    >
      {selected && !data?.locked && mode === "select" ? (
        <NodeResizer
          minWidth={80}
          minHeight={80}
          onResizeStart={onResizeStart}
          onResizeEnd={onResizeEnd}
          handleStyle={{
            width: "16px",
            height: "16px",
          }}
        />
      ) : null}
    </Box>
  );
};

export default Group;
