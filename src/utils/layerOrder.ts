import type { ChartNode } from "@/types/chart/nodes";
import { reparentNode, validHierarchy } from "./groupHierarchy.ts";
import type { LayerPlacement } from "./layerInsertion";

const stackedNodes = new WeakMap<ChartNode, { index: number; node: ChartNode }>();

/** React Flow needs explicit z-indices across parent boundaries. Cache derived
 * nodes so a single edit keeps every unchanged canvas node's reference stable. */
export function getStackedNodes(nodes: ChartNode[]): ChartNode[] {
  return nodes.map((node, index) => {
    if (node.zIndex === index) return node;
    const cached = stackedNodes.get(node);
    if (cached?.index === index) return cached.node;
    const result = { ...node, zIndex: index };
    stackedNodes.set(node, { index, node: result });
    return result;
  });
}

export const getChildrenByParent = (nodes: ChartNode[]) => {
  const result = new Map<string, ChartNode[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const children = result.get(node.parentId) ?? [];
    children.push(node); result.set(node.parentId, children);
  }
  return result;
};

export const getTopLevelNodes = (nodes: ChartNode[]) => {
  const ids = new Set(nodes.map(node => node.id));
  return nodes.filter(node => !node.parentId || !ids.has(node.parentId));
};

/** Commit the exact sibling slot shown by the insertion indicator. */
export function placeLayer(nodes: ChartNode[], activeId: string, placement: LayerPlacement): ChartNode[] {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const active = byId.get(activeId);
  const { parentId, beforeId } = placement;
  if (!active || beforeId === activeId) return nodes;
  const parent = parentId ? byId.get(parentId) : undefined;
  if (parentId && (parent?.type !== "group")) return nodes;
  if (!validHierarchy(nodes.map(n => n.id===activeId ? {...n,parentId:parentId??undefined} : n))) return nodes;
  const children = getChildrenByParent(nodes);
  const orders = new Map<string | null, string[]>([
    [null, getTopLevelNodes(nodes).reverse().map(node => node.id)],
    ...Array.from(children, ([id, items]) => [id, items.slice().reverse().map(node => node.id)] as [string, string[]]),
  ]);
  const destination = orders.get(parentId) ?? [];
  if (beforeId !== null && !destination.includes(beforeId)) return nodes;
  orders.forEach((order, id) => orders.set(id, order.filter(id => id !== activeId)));
  const target = orders.get(parentId) ?? [];
  target.splice(beforeId === null ? target.length : target.indexOf(beforeId), 0, activeId);
  orders.set(parentId, target);
  const flatten=(parent:string|null):string[] => (orders.get(parent)??[]).slice().reverse().flatMap(id=>[id,...flatten(id)]);
  const ids = flatten(null);
  const included = new Set(ids);
  ids.push(...nodes.filter(node => !included.has(node.id)).map(node => node.id));
  const changesParent = (active.parentId ?? null) !== parentId;
  if (!changesParent && ids.every((id, index) => id === nodes[index]?.id)) return nodes;
  let updated = active;
  if (changesParent) {
    updated = reparentNode(nodes,activeId,parentId).find(n=>n.id===activeId)!;
  }
  return ids.map((id, index) => {
    const node = id === activeId ? updated : byId.get(id)!;
    return node.data.zIndex === index ? node : { ...node, data: { ...node.data, zIndex: index } };
  });
}

/** Ordinary row drops only reorder siblings. A supplied parent (null = root)
 * represents an explicit membership target, never an inferred row drop. */
export function reorderLayers(
  nodes: ChartNode[], activeId: string, overId: string, before: boolean,
  membershipParentId?: string | null
): ChartNode[] {
  const active=nodes.find(n=>n.id===activeId),over=nodes.find(n=>n.id===overId);
  if(!active)return nodes;
  if(membershipParentId!==undefined){
    if((active.parentId??null)===membershipParentId)return nodes;
    const first=membershipParentId?nodes.filter(n=>n.parentId===membershipParentId).slice(-1)[0]?.id??null:null;
    return placeLayer(nodes,activeId,{parentId:membershipParentId,beforeId:first});
  }
  if(!over||activeId===overId)return nodes;
  let target=over;
  if(active.parentId){if(over.parentId!==active.parentId)return nodes;}
  else while(target.parentId){const parent=nodes.find(n=>n.id===target.parentId);if(!parent)return nodes;target=parent;}
  const siblings=nodes.filter(n=>n.parentId===active.parentId).reverse();
  return placeLayer(nodes,activeId,{parentId:active.parentId??null,beforeId:before?target.id:siblings[siblings.findIndex(n=>n.id===target.id)+1]?.id??null});
}
