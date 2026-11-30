import type { ChartNode } from "@/types/chart/nodes";

export const GROUP_PADDING = 24;

/** Bounds in the parent's coordinate space, including rotated visual corners. */
export function getGroupBounds(children: ChartNode[]) {
  if (!children.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const child of children) {
    const width = child.width ?? child.measured?.width ?? 0;
    const height = child.height ?? child.measured?.height ?? 0;
    const radians = (child.data.rotation || 0) * Math.PI / 180;
    const halfWidth = (Math.abs(Math.cos(radians)) * width + Math.abs(Math.sin(radians)) * height) / 2;
    const halfHeight = (Math.abs(Math.sin(radians)) * width + Math.abs(Math.cos(radians)) * height) / 2;
    const x = child.position.x + width / 2, y = child.position.y + height / 2;
    left = Math.min(left, x - halfWidth); top = Math.min(top, y - halfHeight);
    right = Math.max(right, x + halfWidth); bottom = Math.max(bottom, y + halfHeight);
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
    byId.set(id, { ...group, position: { x: group.position.x + bounds.x, y: group.position.y + bounds.y },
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
