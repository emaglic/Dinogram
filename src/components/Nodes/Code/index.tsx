import { useEffect, useRef, useState } from "react";
import BaseNode from "@/components/Nodes/BaseNode";
import { Box } from "@mui/material";
import hexToRgba from "@/utils/hexToRgba";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import Editor from "@monaco-editor/react";
import { useDispatch, useSelector } from "react-redux";
import useDebounce from "@/hooks/useDebounce";
import { updateNodeDataWithoutHistory } from "@/state/Chart/chartSlice";
import {
  selectIsDragging,
  setActiveKeyboardScope,
} from "@/state/Settings/settingsSlice";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";

const minWidth = 10;
const minHeight = 10;

interface CodeNodeProps {
  id: string;
  selected: boolean;
  type: string;
  data: {
    label: string;
    rotation: number;
    visible: boolean;
    id: string;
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
    [key: string]: any;
  };
}

const CodeNode = ({ id, selected, type, data }: CodeNodeProps) => {
  const theme = useTheme();
  const styles = Styles(theme);

  const dispatch = useDispatch();

  const isDragging = useSelector(selectIsDragging);

  const ref = useRef<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(data?.code.value || "");
  const debouncedValue = useDebounce(value);

  useEffect(() => {
    if (!isEditing) {
      setValue(data.code.value);
    }
  }, [data.code.value]);

  useEffect(() => {
    const newData = { ...data, code: { ...data.code, value: debouncedValue } };
    dispatch(updateNodeDataWithoutHistory({ id, data: newData }));
  }, [debouncedValue]);

  useEffect(() => {
    if (!selected && isEditing) {
      setIsEditing(false);
      dispatch(setActiveKeyboardScope(null));
    }
  }, [selected, isEditing, dispatch]);

  const startEditing = () => {
    setIsEditing(true);
    dispatch(setActiveKeyboardScope("code"));

    window.setTimeout(() => {
      ref.current?.focus();
    }, 0);
  };

  const stopEditing = () => {
    setIsEditing(false);
    dispatch(setActiveKeyboardScope(null));
  };

  const handleEditorDidMount = (editor: any, _monaco: any) => {
    ref.current = editor;

    editor.onDidFocusEditorText(() => {
      setIsEditing(true);
      dispatch(setActiveKeyboardScope("code"));
    });

    editor.onDidBlurEditorText(() => {
      stopEditing();
    });
  };

  const handleEditorChange = (newValue?: string) => {
    setValue(newValue || "");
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
        editTooltip="Edit code"
        isDragging={isDragging}
        isEditing={isEditing}
        keyboardScope="code"
        selected={selected}
        onStartEditing={startEditing}
        sx={{
          ...styles.container,
          border: `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        <Box
          sx={{
            width: "100%",
            height: "100%",
            pointerEvents: isEditing ? "auto" : "none",
            cursor: isEditing ? "text" : "move",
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
              readOnly: !isEditing,
              domReadOnly: !isEditing,
            }}
            onChange={handleEditorChange}
          />
        </Box>
      </EmbeddedEditorFrame>
    </BaseNode>
  );
};

export default CodeNode;
