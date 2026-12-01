import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { useDispatch, useSelector, useStore } from "react-redux";
import BaseNode from "../BaseNode";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import { selectNodes, updateNodeDataWithoutHistory } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import useProjectFiles from "@/hooks/useProjectFiles";
import { registerPendingEditor } from "@/storage/pendingEdits";
import { richTextAssetSource } from "@/storage/richTextAssets";
import { fileMediaKind } from "@/utils/mediaTarget";
import { selectIsDragging, setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import type { CanvasNodeProps } from "@/types/chart/nodes/props";
import type factory from "@/base/nodes/richText";
import { richTextExtensions } from "./editorExtensions";
import Toolbar from "./Toolbar";
import DocumentTools, { type DocumentToolsHandle } from "./DocumentTools";
import "./editor.css";
import { registerEditorHistory } from "@/utils/editorHistory";

type Props = CanvasNodeProps<ReturnType<typeof factory>["data"]>;

export default function RichTextNode({ selected = false, type, data, id }: Props) {
  const dispatch = useDispatch();
  const files = useProjectFiles();
  const store = useStore<RootState>();
  const isDragging = useSelector(selectIsDragging);
  const [isEditing, setIsEditing] = useState(false);
  // Canvas selection can update after DOM focus (or remain elsewhere while typing).
  // Only locking disables the focused document's controls; blur handles focus loss.
  if (isEditing && data.locked) setIsEditing(false);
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
    dispatch(updateNodeDataWithoutHistory({ id, data: { content } }));
  }, [dispatch, id]);

  const editor = useEditor({
    extensions: richTextExtensions, content: data.content || "", editable: !data.locked, immediatelyRender: false,
    editorProps: { attributes: { class: "rich-text-document", "aria-label": "Rich text content" } },
    onUpdate: ({ editor: current, transaction }) => {
      if (!transaction.docChanged) return;
      pendingHtml.current = current.getHTML();
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(flush, 250);
    },
    onBlur: flush,
  });

  const stopEditing = useCallback(() => {
    flush(); setIsEditing(false); dispatch(setActiveKeyboardScope(null));
  }, [dispatch, flush]);

  useEffect(() => { editor?.setEditable(!data.locked, false); }, [editor, data.locked]);
  useEffect(() => {
    if (!editor || isEditing || pendingHtml.current !== null || data.content === lastInput.current) return;
    editor.commands.setContent(data.content || "", { emitUpdate: false });
    lastInput.current = data.content || "";
  }, [editor, data.content, isEditing]);
  useEffect(() => () => flush(), [flush]);
  useEffect(() => registerPendingEditor(flush), [flush]);
  useEffect(() => {
    if (!editor) return;
    return registerEditorHistory(editor.view.dom, {
      release: stopEditing,
      undo: () => { editor.chain().focus().undo().run(); }, redo: () => { editor.chain().focus().redo().run(); },
      focus: () => { if (!editor.isDestroyed) editor.commands.focus(); }, canUndo: () => !editor.isDestroyed && editor.isEditable && editor.can().undo(), canRedo: () => !editor.isDestroyed && editor.isEditable && editor.can().redo(),
    });
  }, [editor, stopEditing]);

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
      if (editor.isDestroyed || state.project.id !== projectId || !target || target.data.locked || !target.data.visible) {
        throw new Error("The document changed while importing. The images remain in the original project's Assets.");
      }
      const selection = bookmark.resolve(editor.state.doc);
      editor.commands.insertContentAt({ from: selection.from, to: selection.to }, assets.map(asset => ({
        type: "image", attrs: { src: richTextAssetSource(asset.id), alt: "", title: asset.name, width: Math.min(480, asset.width || 480) },
      })));
    }).finally(() => { editor.off("transaction", track); });
  };


  return (
    <BaseNode id={id} type={type} data={data} label={data.label} selected={selected} minWidth={200} minHeight={200}>
      <EmbeddedEditorFrame directEditing editTooltip="Edit text" isDragging={isDragging} isEditing={isEditing}
        keyboardScope="richText" selected={selected} onStartEditing={() => {}}
        sx={{ backgroundColor: "#fff", boxSizing: "border-box", width: "100%", height: "100%", overflowY: "auto", position: "relative" }}>
        <div className={`rich-text-frame nodrag${!data.locked ? " is-editing" : ""}`}
          onPointerDownCapture={event => {
            if (data.locked || !(event.target instanceof Element) || !event.target.closest(".rich-text-document")) return;
            setIsEditing(true); dispatch(setActiveKeyboardScope("richText"));
          }}
          onFocusCapture={event => {
            if (data.locked || event.target instanceof Element && event.target.closest(".rich-text-popup")) return;
            setIsEditing(true); dispatch(setActiveKeyboardScope("richText"));
          }}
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
            if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); stopEditing(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }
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
          {isEditing && editor ? <Toolbar editor={editor} owner={id} assets={files.assets} busy={!!files.busy} onImages={insertImages} onTableMenu={anchor => documentTools.current?.openTable(anchor)} /> : null}
          {editor ? <DocumentTools ref={documentTools} editor={editor} enabled={isEditing} owner={id}><EditorContent editor={editor} /></DocumentTools> : null}
        </div>
      </EmbeddedEditorFrame>
    </BaseNode>
  );
}
