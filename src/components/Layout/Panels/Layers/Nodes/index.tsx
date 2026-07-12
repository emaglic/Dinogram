import React, { useState, useEffect, useRef, MouseEvent, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import { selectNodes, updateNodeOrder } from "@/state/Chart/chartSlice";
import NodeLayer from "@/components/Layout/Panels/Layers/Nodes/NodeLayer";
import { DragAndDrop, DragAndDropItem } from "@/components/DragAndDrop";
import useContextMenu from "@/hooks/useContextMenu";
import ContextMenu from "@/components/Controls/ContextMenu";
import { selectKeyboardKeys } from "@/state/Settings/settingsSlice";
import { ChartNode } from "@/types/chart/nodes";

const getParentId = (node: ChartNode) => (node as any).parentId as
  | string
  | undefined;

const isGroupNode = (node: ChartNode) => node.type === "group";

const getChildrenByParent = (nodes: ChartNode[]) => {
  const childrenByParent = new Map<string, ChartNode[]>();

  nodes.forEach((node) => {
    const parentId = getParentId(node);
    if (!parentId) return;

    const children = childrenByParent.get(parentId) ?? [];
    children.push(node);
    childrenByParent.set(parentId, children);
  });

  return childrenByParent;
};

const getNodeById = (nodes: ChartNode[]) =>
  new Map(nodes.map((node) => [node.id, node]));

const getTopLevelNodes = (nodes: ChartNode[]) => {
  const nodeIds = new Set(nodes.map((node) => node.id));
  return nodes.filter((node) => {
    const parentId = getParentId(node);
    return !parentId || !nodeIds.has(parentId);
  });
};

const removeFromOrder = (order: string[], id: string) =>
  order.filter((itemId) => itemId !== id);

const insertRelativeTo = (
  order: string[],
  id: string,
  overId: string,
  placeBefore: boolean
) => {
  const withoutId = removeFromOrder(order, id);
  const overIndex = withoutId.indexOf(overId);

  if (overIndex === -1) {
    return placeBefore ? [id, ...withoutId] : [...withoutId, id];
  }

  const insertIndex = placeBefore ? overIndex : overIndex + 1;
  return [
    ...withoutId.slice(0, insertIndex),
    id,
    ...withoutId.slice(insertIndex),
  ];
};

const getCanvasPosition = (
  node: ChartNode,
  nodeById: Map<string, ChartNode>
) => {
  const parentId = getParentId(node);
  const parent = parentId ? nodeById.get(parentId) : null;

  if (!parent) {
    return node.position;
  }

  return {
    x: parent.position.x + node.position.x,
    y: parent.position.y + node.position.y,
  };
};

const withParent = (
  node: ChartNode,
  parentId: string | undefined,
  nodeById: Map<string, ChartNode>
) => {
  const canvasPosition = getCanvasPosition(node, nodeById);

  if (!parentId) {
    const {
      parentId: _parentId,
      extent: _extent,
      expandParent: _expandParent,
      ...topLevelNode
    } = node as any;

    return {
      ...topLevelNode,
      position: canvasPosition,
    } as ChartNode;
  }

  const parent = nodeById.get(parentId);

  if (!parent) {
    return node;
  }

  return {
    ...node,
    parentId,
    position: {
      x: canvasPosition.x - parent.position.x,
      y: canvasPosition.y - parent.position.y,
    },
  } as ChartNode;
};

const getActiveBeforeOver = (
  movedItems: ChartNode[],
  activeId: string,
  overId: string
) => {
  const activeIndex = movedItems.findIndex((node) => node.id === activeId);
  const overIndex = movedItems.findIndex((node) => node.id === overId);

  return activeIndex !== -1 && overIndex !== -1 && activeIndex < overIndex;
};

const LayersPanel = () => {
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const theme = useTheme();
  const styles = Styles(theme);
  const dispatch = useDispatch();
  const nodes = useSelector(selectNodes);
  const [localNodes, setLocalNodes] = useState([...nodes]);
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(
    () => new Set()
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [
    handleContextMenuOpen,
    handleContextMenuClose,
    contextMenuPosition,
    contextMenuPayload,
  ] = useContextMenu();

  const childrenByParent = useMemo(
    () => getChildrenByParent(localNodes),
    [localNodes]
  );

  const topLevelLayerNodes = useMemo(() => {
    return getTopLevelNodes(localNodes).reverse();
  }, [localNodes]);

  const visibleLayerItems = useMemo(
    () =>
      topLevelLayerNodes.flatMap((node) => {
        const children = childrenByParent.get(node.id) ?? [];
        const layerItem = { node, depth: 0 };

        if (!isGroupNode(node) || !expandedGroupIds.has(node.id)) {
          return [layerItem];
        }

        return [
          layerItem,
          ...children
            .slice()
            .reverse()
            .map((child) => ({ node: child, depth: 1 })),
        ];
      }),
    [childrenByParent, expandedGroupIds, topLevelLayerNodes]
  );

  const handleDragEnd = (movedItems: ChartNode[], evt?: any) => {
    const activeId = evt?.active?.id as string | undefined;
    const overId = evt?.over?.id as string | undefined;

    if (!activeId || !overId || activeId === overId) {
      return;
    }

    const nodeById = getNodeById(localNodes);
    const activeNode = nodeById.get(activeId);
    const overNode = nodeById.get(overId);

    if (!activeNode || !overNode) {
      return;
    }

    const activeParentId = getParentId(activeNode);
    const overParentId = getParentId(overNode);
    const activeBeforeOver = getActiveBeforeOver(
      movedItems,
      activeId,
      overId
    );
    const nodeUpdates = new Map<string, ChartNode>();
    const topOrder = topLevelLayerNodes.map((node) => node.id);
    const childOrdersByParent = new Map(
      Array.from(childrenByParent.entries()).map(([parentId, children]) => [
        parentId,
        children.map((child) => child.id),
      ])
    );
    let nextTopOrder = removeFromOrder(topOrder, activeId);

    childOrdersByParent.forEach((order, parentId) => {
      childOrdersByParent.set(parentId, removeFromOrder(order, activeId));
    });

    const setNodeParent = (parentId: string | undefined) => {
      nodeUpdates.set(activeId, withParent(activeNode, parentId, nodeById));
    };

    if (isGroupNode(activeNode)) {
      const overTopLevelId = overParentId ?? overId;
      if (overTopLevelId === activeId) {
        return;
      }
      nextTopOrder = insertRelativeTo(
        nextTopOrder,
        activeId,
        overTopLevelId,
        activeBeforeOver
      );
    } else if (isGroupNode(overNode) && activeParentId === overNode.id) {
      setNodeParent(undefined);
      nextTopOrder = insertRelativeTo(
        nextTopOrder,
        activeId,
        overNode.id,
        activeBeforeOver
      );
    } else if (isGroupNode(overNode)) {
      setNodeParent(overNode.id);
      const childOrder = childOrdersByParent.get(overNode.id) ?? [];
      childOrdersByParent.set(overNode.id, [...childOrder, activeId]);
      setExpandedGroupIds((current) => new Set(current).add(overNode.id));
    } else if (overParentId) {
      setNodeParent(overParentId);
      const childOrder = childOrdersByParent.get(overParentId) ?? [];
      childOrdersByParent.set(
        overParentId,
        insertRelativeTo(childOrder, activeId, overId, !activeBeforeOver)
      );
      setExpandedGroupIds((current) => new Set(current).add(overParentId));
    } else {
      setNodeParent(undefined);
      nextTopOrder = insertRelativeTo(
        nextTopOrder,
        activeId,
        overId,
        activeBeforeOver
      );
    }

    const orderedIds = nextTopOrder
      .slice()
      .reverse()
      .flatMap((id) => [id, ...(childOrdersByParent.get(id) ?? [])]);
    const orderedIdSet = new Set(orderedIds);
    const remainingIds = localNodes
      .map((node) => node.id)
      .filter((id) => !orderedIdSet.has(id));
    const updatedArray = [...orderedIds, ...remainingIds]
      .map((id, index) => {
        const node = nodeUpdates.get(id) ?? nodeById.get(id);
        if (!node) {
          return null;
        }

        return {
          ...node,
          data: { ...node.data, zIndex: index },
        };
      })
      .filter((node): node is ChartNode => node !== null);

    dispatch(updateNodeOrder(updatedArray));
  };

  const handleToggleExpanded =
    (groupId: string) => (evt: MouseEvent<HTMLElement>) => {
      evt.stopPropagation();
      setExpandedGroupIds((current) => {
        const next = new Set(current);
        if (next.has(groupId)) {
          next.delete(groupId);
        } else {
          next.add(groupId);
        }
        return next;
      });
    };

  useEffect(() => {
    setLocalNodes([...nodes]);
  }, [nodes]);

  return (
    <>
      <ContextMenu
        position={contextMenuPosition}
        handleClose={handleContextMenuClose}
        payload={contextMenuPayload}
      />
      <DragAndDrop
        items={visibleLayerItems.map(({ node }) => node)}
        handleDragEnd={handleDragEnd}
        hoistDraggingState={setIsDragging}
      >
        <Box ref={containerRef} sx={styles.container}>
          {visibleLayerItems.map(({ node, depth }) => (
            <DragAndDropItem key={node.id} id={node.id}>
              <NodeLayer
                onContextMenu={(evt: MouseEvent<HTMLElement>): void => {
                  handleContextMenuOpen(evt, node);
                }}
                keyboardKeys={keyboardKeys}
                node={node}
                isDragging={isDragging}
                depth={depth}
                isGroup={isGroupNode(node)}
                isExpanded={expandedGroupIds.has(node.id)}
                onToggleExpanded={handleToggleExpanded(node.id)}
              />
            </DragAndDropItem>
          ))}
        </Box>
      </DragAndDrop>
    </>
  );
};

export default LayersPanel;
