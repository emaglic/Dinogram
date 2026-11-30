import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { useDispatch, useSelector } from "react-redux";
import BaseNode from "../BaseNode";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import { updateNodeDataWithoutHistory } from "@/state/Chart/chartSlice";
import { selectIsDragging, setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import type { CanvasNodeProps } from "@/types/chart/nodes/props";
import type factory from "@/base/nodes/richText";
import { richTextExtensions } from "./editorExtensions";
import Toolbar from "./Toolbar";
import "./editor.css";

type Props = CanvasNodeProps<ReturnType<typeof factory>["data"]>;

export default function RichTextNode({ selected = false, type, data, id }: Props) {
  const dispatch = useDispatch();
  const isDragging = useSelector(selectIsDragging);
  const [isEditing, setIsEditing] = useState(false);
  // Keep this local UI state aligned during rendering, rather than cascading an effect update.
  if (isEditing && !selected) setIsEditing(false);
  const pendingHtml = useRef<string | null>(null);
  const lastInput = useRef(data.content || "");
  const saveTimer = useRef<number | null>(null);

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
    extensions: richTextExtensions, content: data.content || "", editable: false, immediatelyRender: false,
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
    flush(); editor?.setEditable(false, false); setIsEditing(false); dispatch(setActiveKeyboardScope(null));
  }, [dispatch, editor, flush]);

  useEffect(() => {
    if (!selected && editor?.isEditable) {
      flush();
      editor.setEditable(false, false);
      dispatch(setActiveKeyboardScope(null));
    }
  }, [selected, editor, flush, dispatch]);
  useEffect(() => {
    if (!editor || isEditing || pendingHtml.current !== null || data.content === lastInput.current) return;
    editor.commands.setContent(data.content || "", { emitUpdate: false });
    lastInput.current = data.content || "";
  }, [editor, data.content, isEditing]);
  useEffect(() => () => flush(), [flush]);

  const startEditing = () => {
    if (!editor) return;
    setIsEditing(true); dispatch(setActiveKeyboardScope("richText"));
    editor.setEditable(true, false); editor.commands.focus();
  };

  return (
    <BaseNode id={id} type={type} data={data} label={data.label} selected={selected} minWidth={200} minHeight={200}>
      <EmbeddedEditorFrame editTooltip="Edit text" isDragging={isDragging} isEditing={isEditing}
        keyboardScope="richText" selected={selected} onStartEditing={startEditing}
        sx={{ backgroundColor: "#fff", boxSizing: "border-box", width: "100%", height: "100%", overflowY: "auto", position: "relative" }}>
        <div className={`rich-text-frame${isEditing ? " is-editing nodrag" : ""}`}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) stopEditing(); }}
          onKeyDownCapture={(event) => {
            if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); stopEditing(); }
          }}>
          {isEditing && editor ? <Toolbar editor={editor} /> : null}
          <EditorContent editor={editor} />
        </div>
      </EmbeddedEditorFrame>
    </BaseNode>
  );
}
