import { useSelector } from "react-redux";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import { Box } from "@mui/material";
import TransformTools from "@/components/Controls/TransformTools";
import {
  AlignTop,
  AlignBottom,
  AlignLeft,
  AlignRight,
  AlignCenterHorz,
  AlignCenterVert,
  DistributeHorizontal,
  DistributeVertical,
  CompressHorizontal,
  CompressVertical,
  ExpandHorizontal,
  ExpandVertical,
  Undo,
  Redo,
  GroupSelected,
  UngroupSelected,
} from "@/components/Controls";
import {
  selectCanGroupSelectedNodes,
  selectCanUngroupSelectedNodes,
  selectSelectedNodes,
} from "@/state/Chart/chartSlice";

const TopControls = () => {
  const theme = useTheme();
  const styles = Styles(theme);
  const nodes = useSelector(selectSelectedNodes);
  const canGroup = useSelector(selectCanGroupSelectedNodes);
  const canUngroup = useSelector(selectCanUngroupSelectedNodes);

  return (
    <Box sx={styles.container}>
      <Box sx={styles.section}>
        <Undo />
        <Redo />
        <TransformTools />
      </Box>
      {nodes.length > 1 && (
        <>
          <Box sx={styles.section}>
            <AlignLeft />
            <AlignCenterHorz />
            <AlignRight />
            <AlignTop />
            <AlignCenterVert />
            <AlignBottom />
          </Box>
          <Box sx={styles.section}>
            <DistributeHorizontal />
            <DistributeVertical />
          </Box>
          <Box sx={styles.section}>
            <CompressHorizontal />
            <CompressVertical />
            <ExpandHorizontal />
            <ExpandVertical />
          </Box>
          {(canGroup || canUngroup) && (
            <Box sx={styles.section}>
              <GroupSelected />
              <UngroupSelected />
            </Box>
          )}
        </>
      )}
      {nodes.length <= 1 && canUngroup && (
        <Box sx={styles.section}>
          <UngroupSelected />
        </Box>
      )}
    </Box>
  );
};

export default TopControls;
