import { Tooltip } from "@mui/material";
import { useSelector, useDispatch } from "react-redux";
import { createNode } from "@/state/Chart/chartSlice";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import { selectNodes } from "@/state/Chart/chartSlice";
import useViewportCenteredNode, { type SizedNode } from "@/hooks/useViewportCenteredNode";

const BasicNodeGenerator = ({ type, label, Icon, defaultData }: { type: string; label: string; Icon: React.ElementType; defaultData: (nodes: import("@/types/chart/nodes").ChartNode[]) => SizedNode }) => {
  const theme = useTheme();
  (Styles(theme));
  const dispatch = useDispatch();
  const nodes = useSelector(selectNodes);
  const centerNode = useViewportCenteredNode();

  const handleCreateNode = () => {
    dispatch(createNode(centerNode(defaultData(nodes))));
  };

  return (
    <Tooltip
      placement="right"
      arrow
      title={`Create ${label} Element`}
      key={`${type}-${label}`}
    >
      <Icon sx={{ cursor: "pointer" }} onClick={() => handleCreateNode()} />
    </Tooltip>
  );
};

export default BasicNodeGenerator;
