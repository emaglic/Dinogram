import type { ChartNode } from "@/types/chart/nodes";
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

const insertRelativeTo = (order: string[], id: string, overId: string, before: boolean) => {
  const result = order.filter(item => item !== id);
  const index = result.indexOf(overId);
  if (index < 0) return order;
  result.splice(index + (before ? 0 : 1), 0, id);
  return result;
};

const canvasPosition = (node: ChartNode, byId: Map<string, ChartNode>) => {
  let { x, y } = node.position;
  const visited = new Set([node.id]);
  let parentId = node.parentId;
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) break;
    x += parent.position.x; y += parent.position.y;
    parentId = parent.parentId;
  }
  return { x, y };
};

/** Commit the exact sibling slot shown by the insertion indicator. */
export function placeLayer(nodes: ChartNode[], activeId: string, placement: LayerPlacement): ChartNode[] {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const active = byId.get(activeId);
  const { parentId, beforeId } = placement;
  if (!active || beforeId === activeId) return nodes;
  const parent = parentId ? byId.get(parentId) : undefined;
  if (parentId && (parent?.type !== "group" || active.type === "group")) return nodes;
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
  const ids = (orders.get(null) ?? []).slice().reverse().flatMap(id => [id, ...(orders.get(id) ?? []).slice().reverse()]);
  const included = new Set(ids);
  ids.push(...nodes.filter(node => !included.has(node.id)).map(node => node.id));
  const changesParent = (active.parentId ?? null) !== parentId;
  if (!changesParent && ids.every((id, index) => id === nodes[index]?.id)) return nodes;
  let updated = active;
  if (changesParent) {
    const world = canvasPosition(active, byId);
    const origin = parent ? canvasPosition(parent, byId) : { x: 0, y: 0 };
    updated = { ...active, position: { x: world.x - origin.x, y: world.y - origin.y } };
    delete updated.parentId;
    delete updated.extent;
    delete updated.expandParent;
    if (parentId) updated.parentId = parentId;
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
  const byId = new Map(nodes.map(node => [node.id, node]));
  const active = byId.get(activeId), over = byId.get(overId);
  if (!active) return nodes;
  const children = getChildrenByParent(nodes);
  let topOrder = getTopLevelNodes(nodes).reverse().map(node => node.id);
  const childOrders = new Map(Array.from(children, ([id, items]) => [id, items.map(node => node.id)]));
  let updated: ChartNode | undefined;

  if (membershipParentId !== undefined) {
    if (active.type === "group" || (active.parentId ?? null) === membershipParentId) return nodes;
    const parent = membershipParentId ? byId.get(membershipParentId) : undefined;
    if (membershipParentId && parent?.type !== "group") return nodes;
    const position = canvasPosition(active, byId);
    updated = { ...active, position };
    delete updated.parentId; delete updated.extent; delete updated.expandParent;
    if (parent) {
      const origin = canvasPosition(parent, byId);
      updated.parentId = parent.id;
      updated.position = { x: position.x - origin.x, y: position.y - origin.y };
    }
    topOrder = topOrder.filter(id => id !== activeId);
    childOrders.forEach((order, id) => childOrders.set(id, order.filter(item => item !== activeId)));
    if (parent) childOrders.set(parent.id, [...(childOrders.get(parent.id) ?? []), activeId]);
    else topOrder.push(activeId);
  } else {
    if (!over || activeId === overId) return nodes;
    if (active.parentId) {
      // Crossing a group boundary requires the explicit membership target.
      if (over.parentId !== active.parentId) return nodes;
      childOrders.set(active.parentId, insertRelativeTo(childOrders.get(active.parentId) ?? [], activeId, overId, !before));
    } else {
      const overTopId = over.parentId ?? overId;
      if (overTopId === activeId) return nodes;
      topOrder = insertRelativeTo(topOrder, activeId, overTopId, before);
    }
  }

  const orderedIds = topOrder.slice().reverse().flatMap(id => [id, ...(childOrders.get(id) ?? [])]);
  const included = new Set(orderedIds);
  const ids = [...orderedIds, ...nodes.filter(node => !included.has(node.id)).map(node => node.id)];
  if (!updated && ids.every((id, index) => id === nodes[index]?.id)) return nodes;
  return ids.map((id, index) => {
    const node = updated?.id === id ? updated : byId.get(id)!;
    return node.data.zIndex === index ? node : { ...node, data: { ...node.data, zIndex: index } };
  });
}
