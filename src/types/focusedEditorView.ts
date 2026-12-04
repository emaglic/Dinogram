import type { ISelection } from 'monaco-editor';
export interface RichEditorView { from:number;to:number;scrollTop:number;scrollLeft:number }
export interface CodeEditorView { selection:ISelection|null;scrollTop:number;scrollLeft:number }
export interface FocusedEditorView { rich?:RichEditorView;code?:CodeEditorView|null }
