import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useDispatch, useSelector } from "react-redux";
import {
  onSelectNode,
  selectNodes,
} from "@/state/Chart/chartSlice";
import { selectKeyboardKeys } from "@/state/Settings/settingsSlice";
import { getGroupBounds } from "@/utils/groupBounds";
import type { CanvasNodeProps } from "@/types/chart/nodes/props";
import type { BaseNodeData } from "@/types/chart/nodes/base";
import "./index.css";

const Group = ({ id, data }: CanvasNodeProps<BaseNodeData>) => {
  const dispatch = useDispatch();
  const theme = useTheme();
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const nodes = useSelector(selectNodes);
  const bounds = getGroupBounds(nodes.filter(node => node.parentId === id));

  const handleSelectNode = () => {
    dispatch(onSelectNode({ id, keyboardKeys }));
  };

  return (
    <Box
      onContextMenu={handleSelectNode}
      sx={{
        boxSizing: "border-box",
        display: data?.visible ? "flex" : "none",
        position: "absolute",
        left: bounds?.x ?? 0,
        top: bounds?.y ?? 0,
        width: bounds?.width ?? "100%",
        height: bounds?.height ?? "100%",
        border: `2px dashed ${theme.palette.primary.main}`,
        backgroundColor:
          theme.palette.mode === "dark"
            ? "rgba(124, 179, 66, 0.08)"
            : "rgba(124, 179, 66, 0.05)",
        backgroundImage: "linear-gradient(var(--xy-node-group-background-color, var(--xy-node-group-background-color-default)), var(--xy-node-group-background-color, var(--xy-node-group-background-color-default)))",
        pointerEvents: data?.locked ? "none" : "auto",
      }}
    />
  );
};

export default Group;
