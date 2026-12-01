import type { Editor } from "@tiptap/core";
import { CellSelection, cellAround } from "@tiptap/pm/tables";
import { TextSelection } from "@tiptap/pm/state";

/** Target the clicked cell while keeping a multi-cell selection right-clicked inside it. */
export function selectTableCell(editor: Editor, position: number) {
  const cell = cellAround(editor.state.doc.resolve(position));
  if (!cell) return false;
  const selection = editor.state.selection;
  let alreadySelected = false;
  if (selection instanceof CellSelection) selection.forEachCell((_node, pos) => { if (pos === cell.pos) alreadySelected = true; });
  if (!alreadySelected) editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(cell.pos + 1))));
  return true;
}
