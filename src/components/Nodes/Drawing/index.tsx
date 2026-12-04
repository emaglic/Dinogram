import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/drawing';
import { useState } from "react";
import { useDispatch } from "react-redux";
import { Box } from "@mui/material";
import BaseNode from "../BaseNode";
import useNodeInteraction from "@/hooks/useNodeInteraction";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import Brush from "@mui/icons-material/Brush";
import { updateNodeData } from "@/state/Chart/chartSlice";
import FreehandCanvas from "./FreehandCanvas";
import hexToRgba from "@/utils/hexToRgba";

const DrawingNode = ({ selected = false, type, data, id }: CanvasNodeProps<ReturnType<typeof factory>["data"]>) => {
  const dispatch = useDispatch();
  const {container,eligible,interactive,dragging,start,stop} = useNodeInteraction(id,selected,'drawing');

  const [value, setValue] = useState(data?.drawing?.base64 || null);
  const [previousImage, setPreviousImage] = useState(data.drawing.base64);
  if (previousImage !== data.drawing.base64) {
    setPreviousImage(data.drawing.base64);
    setValue(data.drawing.base64);
  }
  const onChange = (newBase64: string) => {
    setValue(newBase64);
    if (newBase64 !== data.drawing.base64) dispatch(updateNodeData({ id, data: { drawing: { ...data.drawing, base64: newBase64 } } }));
  };

  return (
    <BaseNode
      id={id}
      type={type}
      data={data}
      label={data.label}
      selected={selected}
      minWidth={200}
      minHeight={200}
    >
      <Box ref={container}
        sx={{
          backgroundColor: data.drawing.displayBackgroundColor
            ? data.drawing.backgroundColor
            : "transparent",
          boxSizing: "border-box",
          width: "100%",
          height: "100%",
          overflowY: "hidden",
          display: "flex",
          position: "relative",
          border: `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        <EmbeddedEditorFrame editorId={id} selected={eligible} isEditing={interactive}
          isDragging={dragging} keyboardScope="drawing" editTooltip="Edit drawing" stopTooltip="Stop editing drawing"
          inactiveTooltip="Double-click to edit drawing" startIcon={<Brush fontSize="small" />}
          onStartEditing={start} onStopEditing={() => stop(true)} sx={{cursor:interactive?'default':'grab'}}>
        <FreehandCanvas
          selected={interactive}
          imageBase64={value}
          onChange={onChange}
        />
        </EmbeddedEditorFrame>
      </Box>
    </BaseNode>
  );
};

export default DrawingNode;
