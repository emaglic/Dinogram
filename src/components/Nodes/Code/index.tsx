import { useRef, useState } from "react";
import BaseNode from "@/components/Nodes/BaseNode";
import { Box } from "@mui/material";
import hexToRgba from "@/utils/hexToRgba";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import Editor, { type OnMount } from "@monaco-editor/react";
import { useDispatch, useSelector } from "react-redux";
import useDebouncedCallback from "@/hooks/useDebouncedCallback";
import { updateNodeDataWithoutHistory } from "@/state/Chart/chartSlice";
import {
  selectIsDragging,
  setActiveKeyboardScope,
} from "@/state/Settings/settingsSlice";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import { registerEditorHistory } from "@/utils/editorHistory";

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

const CodeNode = ({ id, selected = false, type, data }: CodeNodeProps) => {
  const theme = useTheme();
  const styles = Styles(theme);

  const dispatch = useDispatch();

  const isDragging = useSelector(selectIsDragging);

  const ref = useRef<Parameters<OnMount>[0] | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(data?.code.value || "");
  const [previousCode, setPreviousCode] = useState(data.code.value);
  if (data.code.value !== previousCode) {
    setPreviousCode(data.code.value);
    if (!isEditing) setValue(data.code.value);
  }
  if (!selected && isEditing) setIsEditing(false);

  const saveCode = useDebouncedCallback((value: string) => {
    if (value !== data.code.value) {
      dispatch(updateNodeDataWithoutHistory({ id, data: { code: { ...data.code, value } } }));
    }
  });

  const stopEditing = () => {
    setIsEditing(false);
    dispatch(setActiveKeyboardScope(null));
  };

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    ref.current = editor;
    const element = editor.getDomNode();
    if (element) {
      const unregister = registerEditorHistory(element, {
        release: stopEditing,
        undo: () => { editor.trigger("application-menu", "undo", null); requestAnimationFrame(() => editor.focus()); },
        redo: () => { editor.trigger("application-menu", "redo", null); requestAnimationFrame(() => editor.focus()); },
        focus: () => editor.focus(), canUndo: () => !editor.getOption(monaco.editor.EditorOption.readOnly) && !!editor.getModel()?.canUndo(), canRedo: () => !editor.getOption(monaco.editor.EditorOption.readOnly) && !!editor.getModel()?.canRedo(),
      });
      editor.onDidDispose(unregister);
    }

    editor.onDidFocusEditorText(() => {
      setIsEditing(true);
      dispatch(setActiveKeyboardScope("code"));
    });

    editor.onDidBlurEditorText(() => {
      stopEditing();
    });
  };

  const handleEditorChange = (newValue?: string) => {
    const nextValue = newValue || "";
    setValue(nextValue);
    saveCode(nextValue);
  };

  return (
    <BaseNode
      id={id}
      type={type}
      data={data}
      label={data.label}
      selected={selected}
      minWidth={minWidth}
      minHeight={minHeight}
    >
      <EmbeddedEditorFrame
        directEditing
        editTooltip="Edit code"
        isDragging={isDragging}
        isEditing={isEditing}
        keyboardScope="code"
        selected={selected}
        onStartEditing={() => {}}
        sx={{
          ...styles.container,
          border: `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        <Box
          onKeyDownCapture={event => {
            if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); stopEditing(); }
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
            height="100%"
            width="100%"
            key={data.code.language || "plaintext"}
            defaultLanguage={data.code.language || "plaintext"}
            value={value}
            theme={theme.palette.mode === "dark" ? "vs-dark" : "vs-light"}
            options={{
              readOnly: data.locked,
              domReadOnly: data.locked,
            }}
            onChange={handleEditorChange}
          />
        </Box>
      </EmbeddedEditorFrame>
    </BaseNode>
  );
};

export default CodeNode;
