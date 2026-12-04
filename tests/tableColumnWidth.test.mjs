import test from 'node:test';
import assert from 'node:assert/strict';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { history, undo, redo } from '@tiptap/pm/history';
import { CellSelection } from '@tiptap/pm/tables';
import { activeTableColumn, setTableColumnWidth } from '../src/components/Nodes/RichText/tableColumnWidth.ts';
const schema = getSchema([StarterKit, TableKit]);
const p = text => ({type:'paragraph',content:text?[{type:'text',text}]:[]});
const cell = (text,colwidth,colspan=1,rowspan=1) => ({type:'tableCell',attrs:{colwidth,colspan,rowspan},content:[p(text)]});
function fixture(rows,measured){
  const doc=schema.nodeFromJSON({type:'doc',content:[p('Before'),{type:'table',content:rows.map(content=>({type:'tableRow',content}))},p('After')]});
  let state=EditorState.create({doc,plugins:[history()]});
  const positions={};doc.descendants((node,pos)=>{if(node.type.name==='tableCell')positions[node.textContent]=pos});
  const dispatch=tr=>{state=state.apply(tr)};
  const editor={isEditable:true,get state(){return state},view:{dispatch,nodeDOM:()=>measured?{nodeType:1,matches:()=>true,querySelectorAll:()=>measured.map(offsetWidth=>({offsetWidth}))}:null}};
  const select=name=>dispatch(state.tr.setSelection(TextSelection.create(state.doc,positions[name]+2)));
  return {editor,select,positions,dispatch};
}
function widths(editor){const result={};editor.state.doc.descendants(node=>{if(node.type.name==='tableCell')result[node.textContent]=node.attrs.colwidth});return result;}

test('column sizing changes all rows once and supports undo/redo without changing text or selection',()=>{
  const {editor,select,dispatch}=fixture([[cell('A',[90]),cell('B',[110])],[cell('C',[90]),cell('D',[110])]]);select('B');
  const before=editor.state.doc.toJSON(),selection=editor.state.selection.toJSON();
  assert.equal(setTableColumnWidth(editor,180),true);assert.deepEqual(widths(editor),{A:[90],B:[180],C:[90],D:[180]});
  assert.deepEqual(editor.state.selection.toJSON(),selection);
  undo(editor.state,dispatch);assert.deepEqual(editor.state.doc.toJSON(),before);
  redo(editor.state,dispatch);assert.equal(widths(editor).D[0],180);
});

test('merged cells and row spans retain their structure and unrelated logical column widths',()=>{
  const {editor,select}=fixture([[cell('Merged',[90,110],2),cell('Top right',[150])],[cell('Tall',[90],1,2),cell('Middle',[110]),cell('Right',[150])],[cell('Bottom middle',[110]),cell('Bottom right',[150])]]);
  select('Merged');assert.equal(activeTableColumn(editor).column,0);setTableColumnWidth(editor,130);
  assert.deepEqual(widths(editor),{'Merged':[130,110],'Top right':[150],Tall:[130],Middle:[110],Right:[150],'Bottom middle':[110],'Bottom right':[150]});
  select('Bottom middle');setTableColumnWidth(editor,170);assert.deepEqual(widths(editor).Merged,[130,170]);assert.equal(editor.state.doc.nodeAt(activeTableColumn(editor).table.start+activeTableColumn(editor).map.map[3]).attrs.rowspan,2);
});

test('cell ranges use the active head cell and measured layout pixels preserve other columns',()=>{
  const {editor,positions,dispatch}=fixture([[cell('A',null),cell('B',null)],[cell('C',null),cell('D',null)]],[240,260]);
  dispatch(editor.state.tr.setSelection(CellSelection.create(editor.state.doc,positions.A,positions.D)));
  assert.equal(activeTableColumn(editor).column,1);assert.deepEqual(activeTableColumn(editor).widths,[240,260]);
  setTableColumnWidth(editor,175);assert.deepEqual(widths(editor),{A:[240],B:[175],C:[240],D:[175]});
});

test('invalid sizes, read-only editors and non-table selections make no changes',()=>{
  const {editor,select}=fixture([[cell('A',[90])]]);select('A');const before=editor.state.doc;
  for(const width of [0,24,2001,NaN,Infinity,100.5])assert.equal(setTableColumnWidth(editor,width),false);
  editor.isEditable=false;assert.equal(setTableColumnWidth(editor,100),false);editor.isEditable=true;
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc,1)));
  assert.equal(activeTableColumn(editor),null);assert.equal(setTableColumnWidth(editor,100),false);assert.equal(editor.state.doc,before);
});
