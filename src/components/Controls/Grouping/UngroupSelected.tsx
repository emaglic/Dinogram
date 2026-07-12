import React from "react";
import { useDispatch, useSelector } from "react-redux";
import CallSplitIcon from "@mui/icons-material/CallSplit";
import { useTheme } from "@mui/material/styles";
import Styles from "../index.style";
import { Box, Tooltip, TooltipProps } from "@mui/material";
import {
  selectCanUngroupSelectedNodes,
  ungroupSelectedNodes,
} from "@/state/Chart/chartSlice";

interface Props {
  tooltipPlacement?: TooltipProps["placement"];
}

const UngroupSelected = ({ tooltipPlacement = "top" }: Props) => {
  const theme = useTheme();
  const styles = Styles(theme);
  const dispatch = useDispatch();
  const canUngroup = useSelector(selectCanUngroupSelectedNodes);

  const handleClick = () => {
    if (!canUngroup) return;
    dispatch(ungroupSelectedNodes());
  };

  if (!canUngroup) {
    return null;
  }

  return (
    <Tooltip title="Ungroup" arrow placement={tooltipPlacement}>
      <Box sx={styles.icon} onClick={handleClick}>
        <CallSplitIcon sx={styles.svg} />
      </Box>
    </Tooltip>
  );
};

export default UngroupSelected;
