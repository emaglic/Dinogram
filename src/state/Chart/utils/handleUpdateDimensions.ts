import type { NodeChange } from "@xyflow/react";
import type { ChartNode } from "@/types/chart/nodes";

const handleUpdateDimensions = (payload: NodeChange<ChartNode>[], currentNodes: ChartNode[]) => {
  if (payload.some((node) => node.type === "dimensions" && node.resizing)) {
    const resizingPayload = payload.find(
      (node) => node.type === "dimensions" && node.resizing
    );
    const positioningPayload = payload.find((node) => node.type === "position");

    if (!resizingPayload || resizingPayload.type !== "dimensions" || !resizingPayload.dimensions) return currentNodes;
    const firstChange = payload[0];
    if (!firstChange || !("id" in firstChange)) return currentNodes;
    const resizingNode = currentNodes.find((node) => node.id === firstChange.id);
    if (!resizingNode) return currentNodes;

    const { width: oWidth, height: oHeight } = resizingPayload.dimensions;
    const { width: nWidth, height: nHeight } = resizingNode;
    const width = oWidth - nWidth;
    const height = oHeight - nHeight;

    const { x: oX, y: oY } = positioningPayload?.position || {
      x: null,
      y: null,
    };
    const { x: nX, y: nY } = resizingNode.position;
    const x = oX ? oX - nX : 0;
    const y = oX && oY !== null ? oY - nY : 0;

    const updatedNodes = currentNodes.map((node) =>
      node.selected && node.id !== resizingNode.id
        ? {
            ...node,
            width: node.width + width,
            height: node.height + height,
            position: {
              x: node.position.x + x,
              y: node.position.y + y,
            },
          }
        : node
    );

    return updatedNodes;
  } else {
    return currentNodes;
  }
};

export default handleUpdateDimensions;
