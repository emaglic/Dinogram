import { useReactFlow, useStoreApi } from "@xyflow/react";

export type SizedNode = { width: number; height: number };

/** Read the current canvas rectangle at insertion time, including sidebar changes. */
export default function useViewportCenteredNode() {
  const store = useStoreApi();
  const { screenToFlowPosition } = useReactFlow();

  return <T extends SizedNode>(node: T) => {
    const canvas = store.getState().domNode;
    if (!canvas) return node;
    const rect = canvas.getBoundingClientRect();
    const center = screenToFlowPosition(
      { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      { snapToGrid: false }
    );
    return { ...node, position: { x: center.x - node.width / 2, y: center.y - node.height / 2 } };
  };
}
