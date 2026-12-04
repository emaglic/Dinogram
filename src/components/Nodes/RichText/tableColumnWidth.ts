import type { Editor } from "@tiptap/core";
import { CellSelection, cellAround, findTable, TableMap } from "@tiptap/pm/tables";

export const MIN_COLUMN_WIDTH = 25;
export const MAX_COLUMN_WIDTH = 2000;

/** Logical column widths use layout pixels, unaffected by canvas zoom/rotation. */
export function activeTableColumn(editor: Editor) {
  const selection = editor.state.selection;
  const cell = selection instanceof CellSelection ? selection.$headCell : cellAround(selection.$from);
  if (!cell) return null;
  const table = findTable(cell);
  if (!table) return null;
  const map = TableMap.get(table.node);
  const column = map.findCell(cell.pos - table.start).left;
  const dom = editor.view.nodeDOM(table.pos);
  const element = dom?.nodeType === 1 ? dom as Element : null;
  const tableDOM = element ? (element.matches("table") ? element : element.querySelector("table")) : null;
  const columns = tableDOM?.querySelectorAll<HTMLElement>(":scope > colgroup > col");
  const widths = Array.from({length:map.width}, (_,index) => {
    const position = map.map[index], node = table.node.nodeAt(position)!;
    const stored = node.attrs.colwidth?.[index - map.colCount(position)] as number | undefined;
    return Math.max(MIN_COLUMN_WIDTH, Math.round(columns?.[index]?.offsetWidth || stored || MIN_COLUMN_WIDTH));
  });
  return {table, map, column, widths, colspan:cell.nodeAfter?.attrs.colspan as number};
}

/** Resize one logical column across rows/spans in a single undoable transaction. */
export function setTableColumnWidth(editor: Editor, width: number) {
  if (!editor.isEditable || !Number.isInteger(width) || width < MIN_COLUMN_WIDTH || width > MAX_COLUMN_WIDTH) return false;
  const layout = activeTableColumn(editor);
  if (!layout) return false;
  const {table, map, column, widths} = layout;
  widths[column] = width;
  const transaction = editor.state.tr;
  for (const position of new Set(map.map)) {
    const cell = table.node.nodeAt(position)!;
    const startColumn = map.colCount(position);
    const colwidth = widths.slice(startColumn, startColumn + cell.attrs.colspan);
    if (colwidth.every((value,index) => value === cell.attrs.colwidth?.[index])) continue;
    transaction.setNodeMarkup(table.start + position, null, {...cell.attrs,colwidth});
  }
  if (transaction.docChanged) editor.view.dispatch(transaction);
  return true;
}
