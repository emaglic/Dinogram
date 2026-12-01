import type { ChartNode } from "@/types/chart/nodes";

import { bounds as affineBounds, localMatrix, point, withMatrix } from "./affine.ts";

export const GROUP_PADDING = 24;

/** Bounds in the parent's coordinate space, including rotated visual corners. */
export function getGroupBounds(children: ChartNode[]) {
  if (!children.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const child of children) {
    const b = affineBounds(localMatrix(child), child.width, child.height);
    left=Math.min(left,b.x);top=Math.min(top,b.y);
    right=Math.max(right,b.x+b.width);bottom=Math.max(bottom,b.y+b.height);
  }
  return { x: left - GROUP_PADDING, y: top - GROUP_PADDING,
    width: right - left + 2 * GROUP_PADDING, height: bottom - top + 2 * GROUP_PADDING };
}

/** Rebase direct children when fitting a group, preserving every canvas position. */
export function fitGroupBounds(nodes: ChartNode[]): ChartNode[] {
  if (!nodes.some(node => node.type === "group")) return nodes;
  const byId = new Map(nodes.map(node => [node.id, node]));
  const children = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const list = children.get(node.parentId) ?? [];
    list.push(node.id); children.set(node.parentId, list);
  }
  const visited = new Set<string>();
  const fit = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    const group = byId.get(id)!;
    if (group.type !== "group") return;
    const ids = children.get(id) ?? [];
    ids.forEach(fit);
    const bounds = getGroupBounds(ids.map(childId => byId.get(childId)!));
    if (!bounds) return; // Keep empty groups usable until members are added.
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-8;
    if (close(bounds.x, 0) && close(bounds.y, 0) && close(bounds.width, group.width) && close(bounds.height, group.height)) return;
    const matrix=localMatrix(group), origin=point(matrix,bounds.x,bounds.y);
    matrix[4]=origin.x;matrix[5]=origin.y;
    byId.set(id, { ...withMatrix(group,matrix),
      width: bounds.width, height: bounds.height, measured: { width: bounds.width, height: bounds.height } });
    for (const childId of ids) {
      const child = byId.get(childId)!;
      byId.set(childId, { ...child, position: { x: child.position.x - bounds.x, y: child.position.y - bounds.y } });
    }
  };
  nodes.filter(node => node.type === "group").forEach(node => fit(node.id));
  const result = nodes.map(node => byId.get(node.id)!);
  return result.every((node, index) => node === nodes[index]) ? nodes : result;
}
