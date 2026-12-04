import type { RootState } from "@/state/store";
import { flushPendingEdits } from "@/storage/pendingEdits";
import { useCallback, useEffect, useRef, useState } from "react";
import BaseNode from "@/components/Nodes/BaseNode";
import { Box } from "@mui/material";
import hexToRgba from "@/utils/hexToRgba";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import Editor, { type OnMount, type OnChange } from "@monaco-editor/react";
import { useDispatch, useSelector, useStore } from "react-redux";
import useDebouncedCallback from "@/hooks/useDebouncedCallback";
import { selectNodes, updateNodeDataWithoutHistory, updateContentAsset, undoContentAsset, redoContentAsset } from "@/state/Chart/chartSlice";
import {
  selectIsDragging,
  selectEnteredGroup,
  setActiveKeyboardScope,
} from "@/state/Settings/settingsSlice";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import { registerEditorHistory } from "@/utils/editorHistory";
import type { CodeEditorView } from '@/types/focusedEditorView';

const minWidth = 10;
const minHeight = 10;

interface CodeNodeProps {
  id: string;
  selected?: boolean;
  type: string;
  data: {
    label: string;
    rotation: number;
    visible: boolean;
    id?: string;
    locked: boolean;
    baseNodeComponent?: {
      showHeader?: boolean;
      autoSize?: boolean;
    };
    code: {
      value: string;
      language?: string;
    };
    stroke: {
      width: number;
      color: string;
      opacity: number;
    };
    [key: string]: unknown;
  };
}

const CodeNode = ({ id, selected = false, type, data }: CodeNodeProps) => (
  <BaseNode id={id} type={type} data={data} label={data.label} selected={selected} minWidth={minWidth} minHeight={minHeight}>
    <CodeEditor id={id} data={data} selected={selected} />
  </BaseNode>
);

export const CodeEditor = ({ id, selected = false, data, focused = false, initialView, onViewReady }: Pick<CodeNodeProps, "id" | "selected" | "data"> & {
  focused?: boolean;initialView?:CodeEditorView|null;onViewReady?:(capture:(()=>CodeEditorView|null)|null)=>void;
}) => {
  const theme = useTheme();
  const styles = Styles(theme);

  const dispatch = useDispatch();
  const store=useStore<RootState>();
  const projectId=useSelector((state:RootState)=>state.project.id);
  const contentAssetId=(data as typeof data & {contentAssetId?:string}).contentAssetId;
  const assetUndo=(redo=false)=>{if(!contentAssetId)return;flushPendingEdits();dispatch(redo?redoContentAsset(contentAssetId):undoContentAsset(contentAssetId));};

  const isDragging = useSelector(selectIsDragging);
  const enteredGroup = useSelector(selectEnteredGroup);
  const nodes = useSelector(selectNodes);
  const currentNode = nodes.find(node => node.id === id);
  const eligible = focused || selected && !data.locked && data.visible && (currentNode?.parentId ?? null) === enteredGroup;
  const frame = useRef<HTMLDivElement>(null);

  const pendingValue=useRef<string|null>(null);
  const applyingShared=useRef(false);
  const ref = useRef<Parameters<OnMount>[0] | null>(null);
  const [isEditing, setIsEditing] = useState(focused);
  const [value, setValue] = useState(data?.code.value || "");
  const [previousCode, setPreviousCode] = useState(data.code.value);
  if (data.code.value !== previousCode) {
    setPreviousCode(data.code.value);
    setValue(data.code.value);
  }
  if (!eligible && isEditing) setIsEditing(false);

  const commitCode = (value: string) => {
    if (store.getState().project.id !== projectId) return;
    pendingValue.current=null;
    if (value !== data.code.value) {
      if(contentAssetId)dispatch(updateContentAsset({id:contentAssetId,content:value}));
      else dispatch(updateNodeDataWithoutHistory({ id, data: { code: { ...data.code, value } } }));
    }
  };
  const saveCode = useDebouncedCallback(commitCode);
  useEffect(() => {
    if (focused) return () => { dispatch(setActiveKeyboardScope(null)); };
  }, [dispatch, focused]);

  const stopEditing = useCallback(() => {
    flushPendingEdits();
    if (!focused) { setIsEditing(false); dispatch(setActiveKeyboardScope(null)); }
  }, [dispatch, focused]);
  const startEditing = useCallback((coords?: {left:number;top:number}) => {
    const editor = ref.current;
    if (!eligible || !editor) return;
    editor.updateOptions({readOnly:false, domReadOnly:false});
    const hit = coords ? editor.getTargetAtClientPoint(coords.left, coords.top) : null;
    if (hit?.position) editor.setPosition(hit.position);
    setIsEditing(true); dispatch(setActiveKeyboardScope("code"));
    requestAnimationFrame(() => { if (!editor.getRawOptions().readOnly) editor.focus(); });
  }, [dispatch, eligible]);
  useEffect(() => {
    if (isEditing && eligible) return;
    flushPendingEdits();
    if (ref.current?.hasWidgetFocus()) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      dispatch(setActiveKeyboardScope(null));
    }
  }, [isEditing, eligible, dispatch]);
  useEffect(() => {
    if (!isEditing || focused) return;
    const outside = (event:PointerEvent) => {
      if (!(event.target instanceof Element) || frame.current?.contains(event.target) || event.target.closest(".application-menu-paper,[role=menubar]")) return;
      stopEditing();
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [isEditing, focused, stopEditing]);

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    ref.current = editor;
    const element = editor.getDomNode();
    if (element) {
      const unregister = registerEditorHistory(element, {
        release: stopEditing,
        undo: () => { if(contentAssetId)assetUndo();else editor.trigger("application-menu", "undo", null); requestAnimationFrame(() => editor.focus()); },
        redo: () => { if(contentAssetId)assetUndo(true);else editor.trigger("application-menu", "redo", null); requestAnimationFrame(() => editor.focus()); },
        focus: () => editor.focus(), canUndo: () => !editor.getOption(monaco.editor.EditorOption.readOnly) && (contentAssetId?(pendingValue.current!==null||!!store.getState().chart.contentHistory.find(h=>h.id===contentAssetId)?.past.length):!!editor.getModel()?.canUndo()), canRedo: () => !editor.getOption(monaco.editor.EditorOption.readOnly) && (contentAssetId?(pendingValue.current===null&&!!store.getState().chart.contentHistory.find(h=>h.id===contentAssetId)?.future.length):!!editor.getModel()?.canRedo()),
      });
      editor.onDidDispose(unregister);
    }

    editor.onDidFocusEditorText(() => {
      if (!editor.getOption(monaco.editor.EditorOption.readOnly)) dispatch(setActiveKeyboardScope("code"));
    });

    editor.onDidBlurEditorWidget(() => {
      stopEditing();
    });
    if (focused) {
      if(initialView){
        if(initialView.selection)editor.setSelection(initialView.selection);
        editor.setScrollPosition({scrollTop:initialView.scrollTop,scrollLeft:initialView.scrollLeft});
      }
      onViewReady?.(()=>({selection:editor.getSelection(),scrollTop:editor.getScrollTop(),scrollLeft:editor.getScrollLeft()}));
      editor.onDidDispose(()=>onViewReady?.(null));
      editor.focus();
    }
  };

  const handleEditorChange:OnChange = (newValue,event) => {
    if(applyingShared.current)return;
    if(contentAssetId&&(event.isUndoing||event.isRedoing)){
      assetUndo(event.isRedoing);
      const canonical=store.getState().chart.contentAssets.find(asset=>asset.id===contentAssetId)?.content??"";
      applyingShared.current=true;ref.current?.setValue(canonical);applyingShared.current=false;setValue(canonical);return;
    }
    const nextValue = newValue || "";
    setValue(nextValue);
    pendingValue.current=nextValue;
    if (focused) commitCode(nextValue); else saveCode(nextValue);
  };

  return (
      <EmbeddedEditorFrame
        editorId={id}
        editTooltip="Edit code"
        isDragging={isDragging}
        isEditing={isEditing}
        keyboardScope="code"
        selected={eligible}
        onStartEditing={startEditing}
        sx={{
          ...(focused ? {} : styles.container),
          border: focused ? undefined : `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        <Box ref={frame}
          onKeyDownCapture={event => {
            if(contentAssetId&&(event.ctrlKey||event.metaKey)&&!event.altKey&&["z","y"].includes(event.key.toLowerCase())){event.preventDefault();event.stopPropagation();assetUndo(event.key.toLowerCase()==="y"||event.shiftKey);return;}
            if (!focused && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); stopEditing(); }
          }}
          sx={{
            width: "100%",
            height: "100%",
            pointerEvents: "auto",
            cursor: "text",
          }}
        >
          <Editor
            onMount={handleEditorDidMount}
            saveViewState={!focused}
            height="100%"
            width="100%"
            language={data.code.language || "plaintext"}
            value={value}
            theme={theme.palette.mode === "dark" ? "vs-dark" : "vs-light"}
            options={{
              automaticLayout: true,
              minimap: { enabled: !focused },
              padding: { top: focused ? 24 : 0, bottom: focused ? 24 : 0 },
              scrollBeyondLastLine: false,
              readOnly: !isEditing || !eligible,
              domReadOnly: !isEditing || !eligible,
            }}
            onChange={handleEditorChange}
          />
        </Box>
      </EmbeddedEditorFrame>
  );
};

export default CodeNode;
