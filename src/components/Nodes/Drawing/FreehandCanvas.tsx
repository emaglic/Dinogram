import {
  Box, OutlinedInput,
  Slider, Tooltip
} from "@mui/material";
import { useRef, useState, useEffect, useCallback } from "react";
import { registerPendingEditor } from "@/storage/pendingEdits";
import DragHandleIcon from "@mui/icons-material/DragHandle";
import { useTheme } from "@mui/material/styles";
import Styles from "./FreehandCanvas.style";
import { useSelector } from "react-redux";
import { selectIsDragging } from "@/state/Settings/settingsSlice";
import BrushIcon from "@mui/icons-material/Brush";
import EraseIcon from "@mui/icons-material/AutoFixNormal";
import DeleteIcon from "@mui/icons-material/Delete";
const FreehandCanvas = ({
  imageBase64,
  onChange,
  backgroundColor = "transparent",
  selected,
}: {
  imageBase64?: string | null;
  onChange: (image: string) => void;
  backgroundColor?: string;
  selected?: boolean;
}) => {
  const theme = useTheme();
  const styles = Styles(theme);
  const isDragging = useSelector(selectIsDragging);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const drawing = useRef(false), pointerId = useRef<number | null>(null);
  const renderedImage = useRef<string | null | undefined>(undefined), renderedBackground = useRef<string | undefined>(undefined);
  const ready = useRef(false);
  const [color, setColor] = useState("#000000");
  const [thickness, setThickness] = useState(4);
  const [mode, setMode] = useState("draw");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // A stroke was already painted locally; do not erase/reload it on its own save.
    if (ctxRef.current && renderedImage.current === imageBase64 && renderedBackground.current === backgroundColor) return;
    renderedImage.current = imageBase64;
    renderedBackground.current = backgroundColor;
    ready.current = false;
    let disposed = false;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set up canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.clearRect(0, 0, canvas.width, canvas.height); // Always start with a clean slate

    // ✅ Apply background only if it's NOT "transparent"
    if (backgroundColor !== "transparent") {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctxRef.current = ctx;

    // ✅ Load the provided Base64 image if available
    if (imageBase64) {
      const img = new Image();
      img.src = imageBase64;
      img.onload = () => {
        if (disposed) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ready.current = true;
      };
      img.onerror = () => { if (!disposed) ready.current = true; };
    } else {
      ready.current = true;
    }
    return () => { disposed = true; };
  }, [imageBase64, backgroundColor]);

  const getMouseCoordinates = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!selected || !ctxRef.current || !ready.current || e.button !== 0 || drawing.current) return;
    e.preventDefault(); e.stopPropagation();
    pointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const { x, y } = getMouseCoordinates(e);

    ctxRef.current.beginPath();
    ctxRef.current.moveTo(x, y);

    ctxRef.current.lineWidth = thickness;
    if (mode === "erase") {
      ctxRef.current.globalCompositeOperation = "destination-out"; // ✅ Properly erase pixels
    } else {
      ctxRef.current.globalCompositeOperation = "source-over";
      ctxRef.current.strokeStyle = color;
    }
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !ctxRef.current || e.pointerId !== pointerId.current) return;
    e.preventDefault(); e.stopPropagation();
    const { x, y } = getMouseCoordinates(e);

    ctxRef.current.lineTo(x, y);
    ctxRef.current.stroke();
  };

  const stopDrawing = useCallback(() => {
    if (!drawing.current || !ctxRef.current || !canvasRef.current) return;
    drawing.current = false;
    ctxRef.current.closePath();

    // ✅ Return updated Base64 PNG with transparency support
    const canvas = canvasRef.current;
    const updatedBase64 = canvas.toDataURL("image/png");
    renderedImage.current = updatedBase64;
    onChange(updatedBase64);
    const captured = pointerId.current; pointerId.current = null;
    if (captured !== null && canvas.hasPointerCapture(captured)) canvas.releasePointerCapture(captured);
  }, [onChange]);
  useEffect(() => registerPendingEditor(stopDrawing), [stopDrawing]);
  useEffect(() => { if (!selected) stopDrawing(); }, [selected, stopDrawing]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!selected || !canvas || !ctxRef.current) return;
    ctxRef.current.clearRect(0, 0, canvas.width, canvas.height);

    // ✅ Apply background if NOT transparent
    if (backgroundColor !== "transparent") {
      ctxRef.current.fillStyle = backgroundColor;
      ctxRef.current.fillRect(0, 0, canvas.width, canvas.height);
    }

    // ✅ Return empty Base64 PNG (transparent if applicable)
    const image = canvas.toDataURL("image/png");
    renderedImage.current = image;
    onChange(image);
  };

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        position: "relative",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {selected ? (
        // Top Control Bar
        <Box sx={styles.controlContainer} data-id="control-container">
          <DragHandleIcon />
          <Box sx={styles.controlContainerInner}>
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Tooltip title="Color" placement="top" arrow>
                <OutlinedInput
                  fullWidth
                  sx={{
                    width: "1.5rem",
                    height: "1.5rem",
                    cursor: "pointer",
                    padding: 0,
                    "& input": { padding: 0, width: "100%", height: "100%" },
                  }}
                  type="color"
                  size="small"
                  value={color}
                  onChange={(e) => {
                    setColor(e.target.value);
                  }}
                  disabled={mode === "erase"}
                />
              </Tooltip>
            </Box>
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Tooltip title="Draw" placement="top" arrow>
                <BrushIcon
                  onClick={() => setMode("draw")}
                  sx={{
                    opacity: mode === "draw" ? 0.5 : 1,
                    cursor: mode === "draw" ? "default" : "pointer",
                  }}
                />
              </Tooltip>
            </Box>
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Tooltip title="Erase" placement="top" arrow>
                <EraseIcon
                  onClick={() => setMode("erase")}
                  sx={{
                    opacity: mode === "erase" ? 0.5 : 1,
                    cursor: mode === "erase" ? "default" : "pointer",
                    transform: "scale(-1)",
                  }}
                />
              </Tooltip>
            </Box>

            <Box
              className="nodrag"
              sx={{
                maxWidth: "200px",
                width: "15%",
                margin: "0 1rem",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Tooltip title="Brush Size" placement="top" arrow>
                <Slider
                  aria-label="Brush size"
                  color="secondary"
                  min={1}
                  max={50}
                  value={thickness}
                  onChange={(_evt, value) =>
                    setThickness(Array.isArray(value) ? value[0] : value)
                  }
                />
              </Tooltip>
            </Box>

            <Box
              sx={{
                marginLeft: "auto",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Tooltip title="Clear" placement="top" arrow>
                <DeleteIcon
                  onClick={clearCanvas}
                  sx={{
                    cursor: "pointer",
                  }}
                />
              </Tooltip>
            </Box>
          </Box>
          <DragHandleIcon />
        </Box>
      ) : null}
      <canvas
        className={isDragging ? undefined : "nodrag"}
        ref={canvasRef}
        style={{
          width: "100%",
          height: "100%",
          cursor: selected ? (mode === "erase" ? "cell" : "crosshair") : "grab",
          touchAction: selected ? "none" : undefined,
          background:
            backgroundColor === "transparent" ? "none" : backgroundColor, // ✅ Set correct background
        }}
        onPointerDown={startDrawing}
        onPointerMove={draw}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
        onLostPointerCapture={stopDrawing}
      />
    </Box>
  );
};

export default FreehandCanvas;
