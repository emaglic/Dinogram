import getBaseNode from "./baseNode";
import { getDefaultThemeModeColor } from "../utils";
import { ChartNode } from "@/types/chart/nodes";

const getNewTextNode = (nodes: ChartNode[]) => {
  const baseNode = getBaseNode(nodes);

  return {
    ...baseNode,
    width: 200,
    height: 75,
    data: {
      ...baseNode.data,
      baseNodeComponent: {
        showHeader: false,
        autoSize: true,
      },
      label: `Text [${nodes.length}]`,
      iconKey: "text",
      text: {
        value: `Text Content [${nodes.length}]`,
        align: "left" as const,
        size: "h1" as const,
        color: getDefaultThemeModeColor(),
        opacity: 100,
      },
      fill: {
        color: getDefaultThemeModeColor(),
        opacity: 0,
      },
      stroke: {
        width: 0,
        color: getDefaultThemeModeColor(),
        opacity: 100,
      },
    },
    type: "text",
  };
};

export default getNewTextNode;
