import { useSelector } from "react-redux";
import { Box, Typography } from "@mui/material";
import {
  selectSelectedEdges,
  selectSelectedNodes,
} from "@/state/Chart/chartSlice";
import ElementProperties from "@/components/Layout/Panels/LayerSettings/LayerProps";
import MultiLayerOpts from "./MultiLayerOpts";
import Styles from "./index.style";

const Content = ({ nodes, edges }: { nodes: import("@/types/chart/nodes").ChartNode[]; edges: import("@/types/chart/edges").ChartEdge[] }) => {
  const styles = Styles();

  if (!nodes.length && !edges.length) {
    return (
      <Box sx={styles.innerContainer}>
        <Typography>Nothing Selected</Typography>
      </Box>
    );
  }

  if (nodes.length > 1 || nodes.some((node) => node.type === "group")) {
    return <MultiLayerOpts />;
  }

  if (edges.length > 1) {
    return (
      <Box sx={styles.innerContainer}>
        <Typography>Multiple Edges Selected</Typography>
      </Box>
    );
  }

  if (edges.length && nodes.length) {
    return (
      <Box sx={styles.innerContainer}>
        <Typography>Incompatible Selection</Typography>
      </Box>
    );
  }

  return <ElementProperties selectedChartElements={[...nodes, ...edges]} />;
};

const LayerSettings = () => {
  const styles = Styles();
  const nodes = useSelector(selectSelectedNodes);
  const edges = useSelector(selectSelectedEdges);

  return <Box sx={styles.container}>{<Content nodes={nodes} edges={edges} />}</Box>;
};

export default LayerSettings;
