import { useState, useRef, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import "./dark-mode.css";
import BaseNode from "../BaseNode";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import useDebounce from "@/hooks/useDebounce";
import { updateNodeDataWithoutHistory } from "@/state/Chart/chartSlice";
import {
  selectIsDragging,
  setActiveKeyboardScope,
} from "@/state/Settings/settingsSlice";

interface RichTextNodeProps {
  id: string;
  selected: boolean;
  type: string;
  data: {
    label: string;
    content: string;
    rotation: number;
    visible: boolean;
    id: string;
    locked: boolean;
    baseNodeComponent?: {
      showHeader?: boolean;
      autoSize?: boolean;
    };
    [key: string]: any;
  };
}

const RichTextNode = ({ selected, type, data, id }: RichTextNodeProps) => {
  const dispatch = useDispatch();

  const isDragging = useSelector(selectIsDragging);
  const ref = useRef<ReactQuill | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(data?.content || "");
  const debouncedValue = useDebounce(value);

  useEffect(() => {
    if (!isEditing) {
      setValue(data.content);
    }
  }, [data.content]);

  useEffect(() => {
    dispatch(
      updateNodeDataWithoutHistory({ id, data: { content: debouncedValue } })
    );
  }, [debouncedValue]);

  useEffect(() => {
    if (!selected && isEditing) {
      setIsEditing(false);
      dispatch(setActiveKeyboardScope(null));
    }
  }, [selected, isEditing, dispatch]);

  const startEditing = () => {
    setIsEditing(true);
    dispatch(setActiveKeyboardScope("richText"));

    window.setTimeout(() => {
      ref.current?.focus();
    }, 0);
  };

  const stopEditing = () => {
    setIsEditing(false);
    dispatch(setActiveKeyboardScope(null));
  };

  return (
    <>
      <BaseNode
        id={id}
        type={type}
        data={data}
        label={data.label}
        selected={selected}
        minWidth={200}
        minHeight={200}
      >
        <EmbeddedEditorFrame
          editTooltip="Edit text"
          isDragging={isDragging}
          isEditing={isEditing}
          keyboardScope="richText"
          selected={selected}
          onStartEditing={startEditing}
          sx={{
            //margin: "1rem",
            backgroundColor: "#fff",
            boxSizing: "border-box",
            width: "100%",
            height: "100%",
            overflowY: "auto",
            position: "relative",
            "& .ql-toolbar": {
              display: isEditing ? "block" : "none",
            },
            "& .ql-container": {
              borderTop: isEditing ? undefined : "1px solid #ccc",
              height: isEditing ? "auto" : "100%",
              pointerEvents: isEditing ? "auto" : "none",
            },
            "& .ql-editor": {
              cursor: isEditing ? "text" : "move",
            },
          }}
        >
          <ReactQuill
            // className={theme.palette.mode === "dark" ? "dark-mode" : ""}
            style={{
              display: "grid",
              gridTemplateRows: isEditing ? "auto 1fr" : "1fr",
              height: "100%",
              color: "#000",
            }}
            onFocus={() => {
              setIsEditing(true);
              dispatch(setActiveKeyboardScope("richText"));
            }}
            onBlur={() => {
              stopEditing();
            }}
            ref={ref}
            readOnly={!isEditing}
            theme="snow"
            value={value}
            onChange={setValue}
          />
        </EmbeddedEditorFrame>
      </BaseNode>
    </>
  );
};

export default RichTextNode;
