import { ChartNode } from "@/types/chart/nodes";
import getBaseNode from "./baseNode";

const getNewWebNode = (nodes: ChartNode[]) => {
  const baseNode = getBaseNode(nodes);
  return {
    ...baseNode,
    width: 400,
    height: 200,
    data: {
      ...baseNode.data,
      baseNodeComponent: {
        showHeader: true,
        autoSize: false,
      },
      iconKey: "web",
      label: `Web [${nodes.length}]`,
      url: "",
    },
    type: "web",
  };
};

export default getNewWebNode;
