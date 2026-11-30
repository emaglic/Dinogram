import { ChartNode } from "@/types/chart/nodes";
import getBaseNode from "./baseNode";

const getNewRichTextNode = (nodes: ChartNode[]) => {
  const baseNode = getBaseNode(nodes);
  return {
    ...baseNode,
    width: 640,
    height: 360,
    data: {
      ...baseNode.data,
      baseNodeComponent: {
        showHeader: true,
      },
      iconKey: "richText",
      label: `Rich Text [${nodes.length}]`,
      content: "",
    },
    type: "richText",
  };
};

export default getNewRichTextNode;
