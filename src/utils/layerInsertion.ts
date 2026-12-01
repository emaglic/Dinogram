/** A visible layer-tree row, measured in viewport coordinates. */
export interface InsertionRow {
  id: string;
  parentId: string | null;
  isGroup?: boolean;
  expanded?: boolean;
  empty?: boolean;
  top: number;
  bottom: number;
  left: number;
}

export interface LayerPlacement {
  parentId: string | null;
  /** The next sibling in the visible (front-to-back) list; null means last. */
  beforeId: string | null;
}

export interface InsertionProjection {
  placement: LayerPlacement | null;
  line: { rowId: string; edge: "top" | "bottom"; depth: number } | null;
  hoverGroupId: string | null;
}

export const noInsertion: InsertionProjection = { placement: null, line: null, hoverGroupId: null };
export const GROUP_EXPAND_DELAY = 500;
export const LAYER_INDENT = 20;

/** Resolve order and membership together so the drawn line is the actual drop. */
export function projectLayerInsertion(
  rows: InsertionRow[], active: { id: string; isGroup?: boolean }, point: { x: number; y: number }
): InsertionProjection {
  if (!rows.length) return noInsertion;
  const index = rows.findIndex(row => point.y < row.bottom);
  const row = rows[index < 0 ? rows.length - 1 : index];
  const before = point.y < (row.top + row.bottom) / 2;
  const roots = rows.filter(item => !item.parentId);
  const rootId = row.parentId ?? row.id;
  const rootIndex = roots.findIndex(item => item.id === rootId);
  const root = roots[rootIndex];
  if (!root) return noInsertion;
  const inside = !active.isGroup && point.x >= row.left + LAYER_INDENT + 8;
  const insert = (parentId: string | null, beforeId: string | null, anchor: InsertionRow, edge: "top" | "bottom", depth: number): InsertionProjection => ({
    placement: { parentId, beforeId }, line: { rowId: anchor.id, edge, depth }, hoverGroupId: null,
  });
  const outside = (above: boolean) => {
    const block = rows.filter(item => item.id === rootId || item.parentId === rootId);
    return above
      ? insert(null, rootId, root, "top", 0)
      : insert(null, roots[rootIndex + 1]?.id ?? null, block[block.length - 1], "bottom", 0);
  };

  if (row.isGroup) {
    if (active.id === row.id) return noInsertion;
    const fraction = (point.y - row.top) / (row.bottom - row.top);
    if (!row.expanded && inside && fraction >= 0.25 && fraction <= 0.75) {
      return { placement: null, line: null, hoverGroupId: row.id };
    }
    if (row.expanded && inside && fraction >= 0.25) {
      const firstChild = rows.find(item => item.parentId === row.id && !item.empty);
      return insert(row.id, firstChild?.id ?? null, row, "bottom", 1);
    }
    return outside(before);
  }
  if (row.parentId && inside) {
    if (row.empty) return insert(row.parentId, null, row, "top", 1);
    const siblings = rows.filter(item => item.parentId === row.parentId && !item.empty);
    const next = siblings[siblings.findIndex(item => item.id === row.id) + 1];
    return insert(row.parentId, before ? row.id : next?.id ?? null, row, before ? "top" : "bottom", 1);
  }
  return outside(before);
}
