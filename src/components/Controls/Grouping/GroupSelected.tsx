import React from "react";
import { useDispatch, useSelector } from "react-redux";
import GroupWorkIcon from "@mui/icons-material/GroupWork";
import { useTheme } from "@mui/material/styles";
import Styles from "../index.style";
import { Box, Tooltip, TooltipProps } from "@mui/material";
import {
  groupSelectedNodes,
  selectCanGroupSelectedNodes,
} from "@/state/Chart/chartSlice";

interface Props {
  tooltipPlacement?: TooltipProps["placement"];
}

const GroupSelected = ({ tooltipPlacement = "top" }: Props) => {
  const theme = useTheme();
  const styles = Styles(theme);
  const dispatch = useDispatch();
  const canGroup = useSelector(selectCanGroupSelectedNodes);

  const handleClick = () => {
    if (!canGroup) return;
    dispatch(groupSelectedNodes());
  };

  if (!canGroup) {
    return null;
  }

  return (
    <Tooltip title="Group" arrow placement={tooltipPlacement}>
      <Box sx={styles.icon} onClick={handleClick}>
        <GroupWorkIcon sx={styles.svg} />
      </Box>
    </Tooltip>
  );
};

export default GroupSelected;
