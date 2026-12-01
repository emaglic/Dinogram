import { useDispatch, useSelector } from "react-redux";
import Styles from "./index.style";
import { Box, Typography, TextField, FormControlLabel, Switch } from "@mui/material";
import {
  selectCanGroupSelectedNodes,
  selectCanUngroupSelectedNodes,
  selectSelectedNodes,
  selectSelectedEdges,
  updateNodeData,
} from "@/state/Chart/chartSlice";
import CustomTextField from "@/components/Form/CustomComponents/CustomTextField";
import { UpdateType } from "@/components/Form/CustomComponents/updateType";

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
  GroupSelected,
  UngroupSelected,
} from "@/components/Controls";

const MultiLayerOpts = () => {
  const styles = Styles();
  const dispatch = useDispatch();
  const nodes = useSelector(selectSelectedNodes);
  const edges = useSelector(selectSelectedEdges);
  const group = nodes.length === 1 && edges.length === 0 && nodes[0].type === "group" ? nodes[0] : null;
  const canGroup = useSelector(selectCanGroupSelectedNodes);
  const canUngroup = useSelector(selectCanUngroupSelectedNodes);
  const showMultiNodeTools = nodes.length > 1;

  return (
    <Box sx={styles.container}>
      {group && (
        <Box sx={styles.toolRow}>
          <Typography>Properties</Typography>
          <CustomTextField
            key={group.id}
            label="Label"
            type="text"
            value={group.data.label}
            updateType={UpdateType.CHANGE}
            updateValue={(label) => dispatch(updateNodeData({ id: group.id, data: { label: String(label) } }))}
          />
          <FormControlLabel label="Background" control={<Switch checked={!!group.data.groupBackground}
            onChange={(_,checked)=>dispatch(updateNodeData({id:group.id,data:{groupBackground:checked?{color:"#7cb342",opacity:0.15}:undefined}}))} />} />
          {group.data.groupBackground && <>
            <TextField type="color" label="Background color" value={group.data.groupBackground.color}
              onChange={e=>dispatch(updateNodeData({id:group.id,data:{groupBackground:{...group.data.groupBackground,color:e.target.value}}}))} />
            <TextField type="number" label="Opacity (%)" value={Math.round(group.data.groupBackground.opacity*100)}
              slotProps={{htmlInput:{min:0,max:100}}} onChange={e=>dispatch(updateNodeData({id:group.id,data:{groupBackground:{...group.data.groupBackground,opacity:Math.max(0,Math.min(100,Number(e.target.value)))/100}}}))} />
          </>}
        </Box>
      )}
      {(canGroup || canUngroup) && (
        <Box sx={styles.toolRow}>
          <Typography>Group</Typography>
          <Box sx={styles.row}>
            <GroupSelected />
            <UngroupSelected />
          </Box>
        </Box>
      )}
      {showMultiNodeTools && (
        <Box sx={styles.toolRow}>
          <Typography>Alignment</Typography>
          <Box sx={styles.row}>
            <AlignLeft />
            <AlignCenterHorz />
            <AlignRight />
            <AlignTop />
            <AlignCenterVert />
            <AlignBottom />
          </Box>
        </Box>
      )}
      {showMultiNodeTools && (
        <Box sx={styles.toolRow}>
          <Typography>Distribute</Typography>
          <Box sx={styles.row}>
            <DistributeHorizontal />
            <DistributeVertical />
          </Box>
        </Box>
      )}
      {showMultiNodeTools && (
        <Box sx={styles.toolRow}>
          <Typography>Transform</Typography>
          <Box sx={styles.row}>
            <CompressHorizontal />
            <CompressVertical />
            <ExpandHorizontal />
            <ExpandVertical />
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default MultiLayerOpts;
