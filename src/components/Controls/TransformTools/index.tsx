import { useDispatch, useSelector } from "react-redux";
import { Box, IconButton, Tooltip } from "@mui/material";
import NearMe from "@mui/icons-material/NearMe";
import RotateRight from "@mui/icons-material/RotateRight";
import { selectToolMode, setToolMode, setActiveKeyboardScope, type ToolMode } from "@/state/Settings/settingsSlice";

export default function TransformTools() {
  const dispatch = useDispatch();
  const mode = useSelector(selectToolMode);
  const choose = (tool: ToolMode) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    dispatch(setActiveKeyboardScope(null));
    dispatch(setToolMode(tool));
  };
  return <Box role="group" aria-label="Editing tools" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
    <Tooltip title="Select and resize"><IconButton aria-label="Select tool" aria-pressed={mode === "select"}
      color={mode === "select" ? "primary" : "default"} onClick={() => choose("select")}><NearMe /></IconButton></Tooltip>
    <Tooltip title="Rotate one element"><IconButton aria-label="Rotate tool" aria-pressed={mode === "rotate"}
      color={mode === "rotate" ? "primary" : "default"} onClick={() => choose("rotate")}><RotateRight /></IconButton></Tooltip>
  </Box>;
}
