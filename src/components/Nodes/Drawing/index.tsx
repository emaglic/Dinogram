import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/drawing';
import { useState } from "react";
import { useDispatch } from "react-redux";
import { Box } from "@mui/material";
import BaseNode from "../BaseNode";
import useDebouncedCallback from "@/hooks/useDebouncedCallback";
import { updateNodeData } from "@/state/Chart/chartSlice";
import FreehandCanvas from "./FreehandCanvas";
import hexToRgba from "@/utils/hexToRgba";

const DrawingNode = ({ selected, type, data, id }: CanvasNodeProps<ReturnType<typeof factory>["data"]>) => {
  const dispatch = useDispatch();

  const [value, setValue] = useState(data?.drawing?.base64 || null);
  const [previousImage, setPreviousImage] = useState(data.drawing.base64);
  if (previousImage !== data.drawing.base64) {
    setPreviousImage(data.drawing.base64);
    setValue(data.drawing.base64);
  }
  const saveDrawing = useDebouncedCallback((base64: string) => {
    if (base64 !== data.drawing.base64) {
      dispatch(updateNodeData({ id, data: { drawing: { ...data.drawing, base64 } } }));
    }
  });

  const onChange = (newBase64: string) => {
    setValue(newBase64);
    saveDrawing(newBase64);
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
      <Box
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
        <FreehandCanvas
          selected={selected}
          imageBase64={value}
          onChange={onChange}
        />
      </Box>
    </BaseNode>
  );
};

export default DrawingNode;
