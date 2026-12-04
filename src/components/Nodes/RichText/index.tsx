import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { useDispatch, useSelector, useStore } from "react-redux";
import BaseNode from "../BaseNode";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import { selectNodes, selectContentHistory, updateContentAsset, undoContentAsset, redoContentAsset, updateNodeDataWithoutHistory } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import useProjectFiles from "@/hooks/useProjectFiles";
import { flushPendingEdits, registerPendingEditor } from "@/storage/pendingEdits";
import { richTextAssetSource } from "@/storage/richTextAssets";
import { fileMediaKind } from "@/utils/mediaTarget";
import { selectIsDragging, selectEnteredGroup, setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import type { CanvasNodeProps } from "@/types/chart/nodes/props";
import type factory from "@/base/nodes/richText";
import { richTextExtensions } from "./editorExtensions";
import Toolbar from "./Toolbar";
import DocumentTools, { type DocumentToolsHandle } from "./DocumentTools";
import "./editor.css";
import { registerEditorHistory } from "@/utils/editorHistory";
import type { RichEditorView } from '@/types/focusedEditorView';

type Props = CanvasNodeProps<ReturnType<typeof factory>["data"]>;

export default function RichTextNode({ selected = false, type, data, id }: Props) {
  return <BaseNode id={id} type={type} data={data} label={data.label} selected={selected} minWidth={200} minHeight={200}>
    <RichTextEditor id={id} data={data} selected={selected} />
  </BaseNode>;
}

export function RichTextEditor({ selected = false, data, id, focused = false, initialView, onViewReady }: Pick<Props, "id" | "selected"> & {
  data: Props["data"] & { contentAssetId?: string }; focused?: boolean;
  initialView?:RichEditorView;onViewReady?:(capture:(()=>RichEditorView)|null)=>void;
}) {
  const dispatch = useDispatch();
  const files = useProjectFiles();
  const store = useStore<RootState>();
  const isDragging = useSelector(selectIsDragging);
  const projectId=useSelector((state:RootState)=>state.project.id);
  const [isEditing, setIsEditing] = useState(focused);
  const enteredGroup = useSelector(selectEnteredGroup);
  const nodes = useSelector(selectNodes);
  const currentNode = nodes.find(node=>node.id===id);
  const eligible = focused || selected && !data.locked && !!data.visible && (currentNode?.parentId ?? null) === enteredGroup;
  const contentAssetId=data.contentAssetId ?? currentNode?.data.contentAssetId;
  const contentHistory=useSelector(selectContentHistory);
  const frame = useRef<HTMLDivElement>(null);
  // Edit ownership is transient and belongs to one selected, accessible document.
  if (isEditing && !eligible) setIsEditing(false);
  const pendingHtml = useRef<string | null>(null);
  const lastInput = useRef(data.content || "");
  const saveTimer = useRef<number | null>(null);
  const documentTools = useRef<DocumentToolsHandle>(null);

  const flush = useCallback(() => {
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (pendingHtml.current === null) return;
    const content = pendingHtml.current;
    pendingHtml.current = null;
    lastInput.current = content;
    if(store.getState().project.id!==projectId)return;
    if(contentAssetId)dispatch(updateContentAsset({id:contentAssetId,content}));
    else dispatch(updateNodeDataWithoutHistory({ id, data: { content } }));
  }, [dispatch, id, contentAssetId, store, projectId]);

  const editor = useEditor({
    extensions: richTextExtensions, content: data.content || "", editable: false, immediatelyRender: false,
    editorProps: { attributes: { class: "rich-text-document", "aria-label": "Rich text content" } },
    onUpdate: ({ editor: current, transaction }) => {
      if (!transaction.docChanged) return;
      pendingHtml.current = current.getHTML();
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
      if (focused) flush();
      else saveTimer.current = window.setTimeout(flush, 250);
    },
    onBlur: flush,
  });

  const stopEditing = useCallback(() => {
    flush(); if (!focused) { setIsEditing(false); dispatch(setActiveKeyboardScope(null)); }
  }, [dispatch, flush, focused]);

  useEffect(() => {
    editor?.setEditable(isEditing && eligible, false);
    if (isEditing && eligible) dispatch(setActiveKeyboardScope("richText"));
    else {
      flush();
      if (editor?.isFocused) { editor.commands.blur(); dispatch(setActiveKeyboardScope(null)); }
    }
  }, [editor, isEditing, eligible, flush, dispatch]);
  useEffect(() => {
    if (!focused || !editor) return;
    editor.commands.focus();
    return () => { dispatch(setActiveKeyboardScope(null)); };
  }, [focused, editor, dispatch]);
  const startEditing = useCallback((coords?: {left:number;top:number}) => {
    if (!eligible || !editor) return;
    editor.setEditable(true, false); setIsEditing(true); dispatch(setActiveKeyboardScope("richText"));
    const position=coords?editor.view.posAtCoords(coords):null;
    if(position)editor.commands.setTextSelection(position.pos);
    editor.commands.focus();
  }, [eligible,editor,dispatch]);
  useEffect(()=>{
    const element=frame.current;if(!element)return;
    const start=()=>startEditing();element.addEventListener("dinogram-edit",start);
    return ()=>element.removeEventListener("dinogram-edit",start);
  },[startEditing]);
  useEffect(()=>{
    if(!isEditing || focused)return;
    const outside=(event:PointerEvent)=>{
      const target=event.target;
      if(!(target instanceof Element)||frame.current?.contains(target)||target.closest(`[data-rich-text-owner="${id}"],.application-menu-paper,[role="menubar"]`))return;
      stopEditing();
    };
    document.addEventListener("pointerdown",outside,true);
    return ()=>document.removeEventListener("pointerdown",outside,true);
  },[isEditing,id,stopEditing,focused]);
  useEffect(() => {
    if (!editor || pendingHtml.current !== null || data.content === lastInput.current) return;
    const {from,to}=editor.state.selection;
    editor.commands.setContent(data.content || "", { emitUpdate: false });
    editor.commands.setTextSelection({from:Math.min(from,editor.state.doc.content.size),to:Math.min(to,editor.state.doc.content.size)});
    lastInput.current = data.content || "";
  }, [editor, data.content, isEditing]);
  useEffect(() => () => flush(), [flush]);
  useEffect(() => registerPendingEditor(flush), [flush]);
  const assetUndo=useCallback((redo=false)=>{
    if(!contentAssetId)return;
    flushPendingEdits();dispatch(redo?redoContentAsset(contentAssetId):undoContentAsset(contentAssetId));
    editor?.commands.focus();
  },[contentAssetId,dispatch,editor]);
  const assetHistory=contentAssetId?{
    undo:()=>assetUndo(),redo:()=>assetUndo(true),
    canUndo:()=>pendingHtml.current!==null||!!contentHistory.find(h=>h.id===contentAssetId)?.past.length,
    canRedo:()=>pendingHtml.current===null&&!!contentHistory.find(h=>h.id===contentAssetId)?.future.length,
  }:undefined;
  useEffect(() => {
    if (!editor) return;
    return registerEditorHistory(editor.view.dom, {
      release: stopEditing,
      undo: () => { if(contentAssetId)assetUndo();else editor.chain().focus().undo().run(); }, redo: () => { if(contentAssetId)assetUndo(true);else editor.chain().focus().redo().run(); },
      focus: () => { if (!editor.isDestroyed) editor.commands.focus(); }, canUndo: () => !editor.isDestroyed && editor.isEditable && (contentAssetId?(pendingHtml.current!==null||!!store.getState().chart.contentHistory.find(h=>h.id===contentAssetId)?.past.length):editor.can().undo()), canRedo: () => !editor.isDestroyed && editor.isEditable && (contentAssetId?(pendingHtml.current===null&&!!store.getState().chart.contentHistory.find(h=>h.id===contentAssetId)?.future.length):editor.can().redo()),
    });
  }, [editor, stopEditing, contentAssetId, assetUndo, store]);

  useEffect(()=>{
    if(!focused||!editor)return;
    const scroll=frame.current?.querySelector<HTMLElement>('.rich-text-body');
    onViewReady?.(()=>({from:editor.state.selection.from,to:editor.state.selection.to,scrollTop:scroll?.scrollTop??0,scrollLeft:scroll?.scrollLeft??0}));
    const restore=requestAnimationFrame(()=>{
      if(!initialView||editor.isDestroyed)return;
      const limit=editor.state.doc.content.size;
      editor.commands.setTextSelection({from:Math.min(initialView.from,limit),to:Math.min(initialView.to,limit)});
      if(scroll){scroll.scrollTop=initialView.scrollTop;scroll.scrollLeft=initialView.scrollLeft;}
    });
    return()=>{cancelAnimationFrame(restore);onViewReady?.(null);};
  },[focused,editor,initialView,onViewReady]);

  const insertImages = (picked: File[]) => {
    if (!editor || editor.isDestroyed || !editor.isEditable || files.busy) return;
    const projectId = store.getState().project.id;
    let bookmark = editor.state.selection.getBookmark();
    // Keep the insertion point attached to edits made while decoding/storing files.
    const track: Parameters<typeof editor.on<"transaction">>[1] = ({ transaction }) => { bookmark = bookmark.map(transaction.mapping); };
    editor.on("transaction", track);
    void files.run("Adding document images…", async () => {
      if (!picked.length || picked.some(file => fileMediaKind(file) !== "image")) throw new Error("Choose image files to insert into this document.");
      const assets = await files.importAssets(picked);
      if (assets.some(asset => asset.kind !== "image")) throw new Error("Use a supported image format such as PNG, JPEG, GIF or WebP. Other files remain in Assets.");
      const state = store.getState(), target = selectNodes(state).find(node => node.id === id);
      if (editor.isDestroyed || state.project.id !== projectId || (focused ? !state.chart.contentAssets.some(asset => asset.id === contentAssetId) : !target || target.data.locked || !target.data.visible)) {
        throw new Error("The document changed while importing. The images remain in the original project's Assets.");
      }
      const selection = bookmark.resolve(editor.state.doc);
      editor.commands.insertContentAt({ from: selection.from, to: selection.to }, assets.map(asset => ({
        type: "image", attrs: { src: richTextAssetSource(asset.id), alt: "", title: asset.name, width: Math.min(480, asset.width || 480) },
      })));
    }).finally(() => { editor.off("transaction", track); });
  };


  return (
    <EmbeddedEditorFrame editorId={id} editTooltip="Edit text" isDragging={isDragging} isEditing={isEditing}
        keyboardScope="richText" selected={eligible} onStartEditing={startEditing}
        sx={{ backgroundColor: "#fff", boxSizing: "border-box", width: "100%", height: "100%", overflowY: "auto", position: "relative" }}>
        <div ref={frame} data-rich-text-node={id} data-editing={isEditing ? "true" : "false"} title={!isEditing ? "Double-click to edit text" : undefined}
          className={`rich-text-frame nodrag nopan nowheel${isEditing ? " is-editing" : ""}${focused ? " focused-rich-text" : ""}`}
          onPointerDownCapture={event => {
            if (!isEditing && event.button===0) event.preventDefault();
          }}
          onDoubleClick={event => {
            if(isEditing || !eligible)return;
            event.preventDefault();event.stopPropagation();startEditing({left:event.clientX,top:event.clientY});
          }}
          onClick={event=>{if(!isEditing)event.preventDefault();}}
          onBlur={event => {
            const next = event.relatedTarget;
            if (event.currentTarget.contains(next as Node | null)) return;
            if (next instanceof Element && next.closest(`[data-rich-text-owner="${id}"]`)) return;
            if (document.querySelector(`[data-rich-text-owner="${id}"][data-rich-text-modal="true"]`)) return;
            stopEditing();
          }}
          onContextMenu={event => { if (isEditing) event.stopPropagation(); }}
          onKeyDownCapture={(event) => {
            if (event.target instanceof Element && event.target.closest(".rich-text-popup")) return;
            if(contentAssetId&&(event.ctrlKey||event.metaKey)&&!event.altKey&&["z","y"].includes(event.key.toLowerCase())){event.preventDefault();event.stopPropagation();assetUndo(event.key.toLowerCase()==="y"||event.shiftKey);return;}
            if (!focused && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); stopEditing(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }
          }}
          onBeforeInputCapture={event=>{
            const inputType=(event.nativeEvent as InputEvent).inputType;
            if(contentAssetId&&(inputType==="historyUndo"||inputType==="historyRedo")){event.preventDefault();event.stopPropagation();assetUndo(inputType==="historyRedo");}
          }}
          onPasteCapture={event => {
            const picked = Array.from(event.clipboardData.files);
            if (!isEditing || !picked.length || event.target instanceof Element && event.target.closest("input,textarea,select")) return;
            event.preventDefault(); event.stopPropagation(); insertImages(picked);
          }}
          onDragOver={event => {
            if (isEditing && event.dataTransfer.types.includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; }
          }}
          onDropCapture={event => {
            if (!isEditing || !event.dataTransfer.types.includes("Files")) return;
            event.preventDefault(); event.stopPropagation();
            const position = editor?.view.posAtCoords({ left: event.clientX, top: event.clientY });
            if (position) editor?.commands.setTextSelection(position.pos);
            insertImages(Array.from(event.dataTransfer.files));
          }}>
          {isEditing && editor ? <Toolbar assetHistory={assetHistory} editor={editor} owner={id} assets={files.assets} busy={!!files.busy} onImages={insertImages} onTableMenu={anchor => documentTools.current?.openTable(anchor)} /> : null}
          {editor ? <DocumentTools ref={documentTools} editor={editor} enabled={isEditing} owner={id}><EditorContent editor={editor} /></DocumentTools> : null}
        </div>
      </EmbeddedEditorFrame>
  );
}
