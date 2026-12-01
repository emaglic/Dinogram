import test from 'node:test';
import assert from 'node:assert/strict';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { CellSelection, cellAround } from '@tiptap/pm/tables';
import { selectTableCell } from '../src/components/Nodes/RichText/tableSelection.ts';
const schema=getSchema([StarterKit,TableKit]);
function fixture(){
  const p=text=>({type:'paragraph',content:text?[{type:'text',text}]:[]});
  const doc=schema.nodeFromJSON({type:'doc',content:[p('Before'),{type:'table',content:[0,1].map(row=>({type:'tableRow',content:[0,1].map(col=>({type:'tableCell',content:[p(`${row}:${col}`)]}))}))},p('After')]});
  let state=EditorState.create({doc});const cells=[];doc.descendants((node,pos)=>{if(node.type.name==='tableCell')cells.push(pos)});
  return {cells,editor:{get state(){return state},view:{dispatch:tr=>{state=state.apply(tr)}}}};
}
test('table context target changes to the clicked cell rather than the previous cursor',()=>{
  const {editor,cells}=fixture();editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc,1)));
  assert.equal(selectTableCell(editor,cells[3]+1),true);assert.equal(cellAround(editor.state.selection.$from).pos,cells[3]);
});
test('right-click inside a selected cell range preserves it for merge commands',()=>{
  const {editor,cells}=fixture();editor.view.dispatch(editor.state.tr.setSelection(CellSelection.create(editor.state.doc,cells[0],cells[1])));const before=editor.state.selection;
  assert.equal(selectTableCell(editor,cells[1]+1),true);assert.equal(editor.state.selection,before);
});
test('right-click outside a selected range targets that single cell',()=>{
  const {editor,cells}=fixture();editor.view.dispatch(editor.state.tr.setSelection(CellSelection.create(editor.state.doc,cells[0],cells[1])));
  selectTableCell(editor,cells[2]+1);assert.ok(editor.state.selection instanceof TextSelection);assert.equal(cellAround(editor.state.selection.$from).pos,cells[2]);
});
test('ordinary text does not become a table context target',()=>{
  const {editor}=fixture();const before=editor.state.selection;assert.equal(selectTableCell(editor,1),false);assert.equal(editor.state.selection,before);
});
