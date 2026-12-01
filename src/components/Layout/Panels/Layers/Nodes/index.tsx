import { useState, MouseEvent, useMemo, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { selectNodes, updateNodeOrder } from "@/state/Chart/chartSlice";
import NodeLayer from "@/components/Layout/Panels/Layers/Nodes/NodeLayer";
import InsertionList from "@/components/DragAndDrop/InsertionList";
import useContextMenu from "@/hooks/useContextMenu";
import ContextMenu from "@/components/Controls/ContextMenu";
import { selectKeyboardKeys } from "@/state/Settings/settingsSlice";
import { ChartNode } from "@/types/chart/nodes";
import { getChildrenByParent, getTopLevelNodes, placeLayer } from "@/utils/layerOrder";
import type { LayerPlacement } from "@/utils/layerInsertion";

const isGroupNode = (node: ChartNode) => node.type === "group";

const LayersPanel = () => {
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const dispatch = useDispatch();
  const nodes = useSelector(selectNodes);
  const localNodes = nodes;
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(
    () => new Set()
  );
  const expandGroup = useCallback((id: string) => {
    setExpandedGroupIds(current => new Set(current).add(id));
  }, []);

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
        const layerItem = { id: node.id, node, depth: 0, isGroup: isGroupNode(node) };

        if (!isGroupNode(node) || !expandedGroupIds.has(node.id)) {
          return [layerItem];
        }

        return [
          layerItem,
          ...children
            .slice()
            .reverse()
            .map((child) => ({ id: child.id, parentId: node.id, node: child, depth: 1, isGroup: false })),
        ];
      }),
    [childrenByParent, expandedGroupIds, topLevelLayerNodes]
  );

  const handleDrop = (activeId: string, placement: LayerPlacement) => {
    const updated = placeLayer(localNodes, activeId, placement);
    if (updated === localNodes) return;
    dispatch(updateNodeOrder(updated));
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


  return (
    <>
      <ContextMenu
        position={contextMenuPosition}
        handleClose={handleContextMenuClose}
        payload={contextMenuPayload}
      />
      <InsertionList
        label="Elements"
        items={visibleLayerItems}
        expandedIds={expandedGroupIds}
        onExpand={expandGroup}
        onDrop={handleDrop}
        getLabel={({ node }) => node.data.label}
        renderItem={({ node, depth }, isDragging) => <NodeLayer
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
                />}
      />
    </>
  );
};

export default LayersPanel;
