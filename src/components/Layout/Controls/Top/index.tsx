import { useDispatch } from "react-redux";
import { IconButton, Tooltip } from "@mui/material";
import LinkIcon from "@mui/icons-material/Link";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import { selectProportionalResize, setProportionalResize } from "@/state/Settings/settingsSlice";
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
  const dispatch=useDispatch();
  const proportional=useSelector(selectProportionalResize);
  const theme = useTheme();
  const styles = Styles(theme);
  const nodes = useSelector(selectSelectedNodes);
  const canGroup = useSelector(selectCanGroupSelectedNodes);
  const canUngroup = useSelector(selectCanUngroupSelectedNodes);

  return (
    <Box sx={styles.container} aria-label="Canvas actions">
      <Box sx={styles.primary} role="group" aria-label="Main canvas tools">
      <Box sx={styles.section} data-toolbar-group="history" role="group" aria-label="Canvas history">
        <Undo />
        <Redo />
      </Box>
      <Box sx={styles.section} data-toolbar-group="tools"><TransformTools /></Box>
      </Box>
      <Box sx={styles.contextual} role="group" aria-label="Selection actions">
      {nodes.length>0 && <Box sx={styles.section} data-toolbar-group="resize" role="group" aria-label="Resize options">
        <Tooltip title={`${proportional?"Proportional":"Free"} resize · Shift temporarily switches mode`}>
          <IconButton size="small" aria-label="Maintain proportions" aria-pressed={proportional} onClick={()=>{
            dispatch(setProportionalResize(!proportional));
            try { localStorage.setItem("dinogram-proportional-resize",String(!proportional)); } catch { /* The session preference still works without storage. */ }
          }}
            sx={{width:30,height:30,borderRadius:1,bgcolor:proportional?"primary.main":"action.hover",color:proportional?"primary.contrastText":"text.primary"}}>
            {proportional?<LinkIcon fontSize="small"/>:<LinkOffIcon fontSize="small"/>}
          </IconButton>
        </Tooltip>
      </Box>}
      {nodes.length > 1 && (
        <>
          <Box sx={styles.section} data-toolbar-group="alignment" role="group" aria-label="Alignment">
            <AlignLeft />
            <AlignCenterHorz />
            <AlignRight />
            <AlignTop />
            <AlignCenterVert />
            <AlignBottom />
          </Box>
          <Box sx={styles.section} data-toolbar-group="distribution" role="group" aria-label="Distribution">
            <DistributeHorizontal />
            <DistributeVertical />
          </Box>
          <Box sx={styles.section} data-toolbar-group="spacing" role="group" aria-label="Spacing">
            <CompressHorizontal />
            <CompressVertical />
            <ExpandHorizontal />
            <ExpandVertical />
          </Box>
          {(canGroup || canUngroup) && (
            <Box sx={styles.section} data-toolbar-group="grouping" role="group" aria-label="Grouping">
              <GroupSelected />
              <UngroupSelected />
            </Box>
          )}
        </>
      )}
      {nodes.length <= 1 && canUngroup && (
        <Box sx={styles.section} data-toolbar-group="grouping" role="group" aria-label="Grouping">
          <UngroupSelected />
        </Box>
      )}
      </Box>
    </Box>
  );
};

export default TopControls;
