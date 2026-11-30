import {
  Box, OutlinedInput,
  Slider, Tooltip
} from "@mui/material";
import { useRef, useState, useEffect } from "react";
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
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#000000");
  const [thickness, setThickness] = useState(4);
  const [mode, setMode] = useState("draw");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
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
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
    }
  }, [imageBase64, backgroundColor]);

  const getMouseCoordinates = (event: React.MouseEvent<HTMLCanvasElement>) => {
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

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!selected || !ctxRef.current) return;
    setDrawing(true);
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

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing || !ctxRef.current) return;
    const { x, y } = getMouseCoordinates(e);

    ctxRef.current.lineTo(x, y);
    ctxRef.current.stroke();
  };

  const stopDrawing = () => {
    setDrawing(false);
    if (!ctxRef.current || !canvasRef.current) return;
    ctxRef.current.closePath();

    // ✅ Return updated Base64 PNG with transparency support
    const canvas = canvasRef.current;
    const updatedBase64 = canvas.toDataURL("image/png");
    onChange(updatedBase64);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !ctxRef.current) return;
    ctxRef.current.clearRect(0, 0, canvas.width, canvas.height);

    // ✅ Apply background if NOT transparent
    if (backgroundColor !== "transparent") {
      ctxRef.current.fillStyle = backgroundColor;
      ctxRef.current.fillRect(0, 0, canvas.width, canvas.height);
    }

    // ✅ Return empty Base64 PNG (transparent if applicable)
    onChange(canvas.toDataURL("image/png"));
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
                  aria-label="Volume"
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
          background:
            backgroundColor === "transparent" ? "none" : backgroundColor, // ✅ Set correct background
        }}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseOut={stopDrawing}
      />
    </Box>
  );
};

export default FreehandCanvas;
