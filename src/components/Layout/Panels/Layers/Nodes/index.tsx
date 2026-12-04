import { scopePath, isNodeLocked } from "@/utils/groupScope";
import { useState, MouseEvent, useMemo, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { selectNodes, updateNodeOrder } from "@/state/Chart/chartSlice";
import NodeLayer from "@/components/Layout/Panels/Layers/Nodes/NodeLayer";
import InsertionList from "@/components/DragAndDrop/InsertionList";
import useContextMenu from "@/hooks/useContextMenu";
import ContextMenu from "@/components/Controls/ContextMenu";
import { selectKeyboardKeys, selectEnteredGroup } from "@/state/Settings/settingsSlice";
import { ChartNode } from "@/types/chart/nodes";
import { getChildrenByParent, getTopLevelNodes, placeLayer } from "@/utils/layerOrder";
import type { LayerPlacement } from "@/utils/layerInsertion";

const isGroupNode = (node: ChartNode) => node.type === "group";

const LayersPanel = () => {
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const dispatch = useDispatch();
  const nodes = useSelector(selectNodes);
  const localNodes = nodes;
  const enteredGroup=useSelector(selectEnteredGroup);
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(
    () => new Set()
  );
  const visibleExpandedGroupIds=useMemo(()=>new Set([...expandedGroupIds,...scopePath(nodes,enteredGroup).map(n=>n.id)]),[expandedGroupIds,nodes,enteredGroup]);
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

  const visibleLayerItems = useMemo(() => {
    const walk=(items:ChartNode[],depth:number):{id:string;parentId?:string;node:ChartNode;depth:number;isGroup:boolean}[] => items.flatMap(node=>[
      {id:node.id,parentId:node.parentId,node,depth,isGroup:isGroupNode(node)},
      ...(isGroupNode(node)&&visibleExpandedGroupIds.has(node.id)?walk((childrenByParent.get(node.id)??[]).slice().reverse(),depth+1):[])
    ]);
    return walk(topLevelLayerNodes,0);
  },[childrenByParent,visibleExpandedGroupIds,topLevelLayerNodes]);
  const handleDrop = (activeId: string, placement: LayerPlacement) => {
    if(isNodeLocked(nodes,activeId)||(placement.parentId&&isNodeLocked(nodes,placement.parentId)))return;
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
        canDrag={id=>!isNodeLocked(nodes,id)}
        canDrop={(id,placement)=>!isNodeLocked(nodes,id)&&(!placement.parentId||!isNodeLocked(nodes,placement.parentId))&&placeLayer(localNodes,id,placement)!==localNodes}
        label="Elements"
        items={visibleLayerItems}
        expandedIds={visibleExpandedGroupIds}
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
                  isExpanded={visibleExpandedGroupIds.has(node.id)}
                  onToggleExpanded={handleToggleExpanded(node.id)}
                />}
      />
    </>
  );
};

export default LayersPanel;
