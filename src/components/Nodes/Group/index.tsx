import { Box, alpha } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useDispatch, useSelector } from "react-redux";
import {
  onSelectNode,
} from "@/state/Chart/chartSlice";
import { selectKeyboardKeys, selectEnteredGroup } from "@/state/Settings/settingsSlice";

import type { CanvasNodeProps } from "@/types/chart/nodes/props";
import type { BaseNodeData } from "@/types/chart/nodes/base";
import "./index.css";

const Group = ({ id, data }: CanvasNodeProps<BaseNodeData>) => {
  const dispatch = useDispatch();
  const theme = useTheme();
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const render=data._render;
  const entered=useSelector(selectEnteredGroup)===id;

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
        left: 0,
        top: 0,
        width: render?.width ?? "100%",
        height: render?.height ?? "100%",
        border: `${entered?3:2}px ${entered?"solid":"dashed"} ${theme.palette.primary.main}`,
        boxShadow:entered?`0 0 0 2px ${alpha(theme.palette.primary.main,0.18)}`:undefined,
        transformOrigin:"0 0",
        transform:render?`matrix(${render.matrix.join(",")})`:undefined,
        backgroundColor:data.groupBackground?alpha(data.groupBackground.color,data.groupBackground.opacity):"transparent",
        pointerEvents: data?.locked ? "none" : "auto",
      }}
    />
  );
};

export default Group;
